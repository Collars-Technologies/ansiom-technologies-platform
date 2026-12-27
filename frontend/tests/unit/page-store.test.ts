import { beforeEach, expect, test, vi } from "vitest";
import { PageStore, type Bucket } from "../../page-cache/store";

/** Behaves like R2: everybody sees the newest file at once, and a conditional write can be refused. */
class FakeBucket implements Bucket {
  files = new Map<string, { etag: string; bytes: Uint8Array }>();
  writes = 0;
  broken = false;
  hangs = false;
  private count = 0;

  private async answer() {
    await new Promise((done) => setTimeout(done, Math.random() * 3));
    if (this.hangs) await new Promise(() => undefined);
    if (this.broken) throw new Error("R2 is down");
  }
  async get(key: string) {
    await this.answer();
    const file = this.files.get(key);
    return file ? { etag: file.etag, arrayBuffer: async () => file.bytes.slice().buffer as ArrayBuffer } : null;
  }
  async put(key: string, value: string | Uint8Array, options?: { onlyIf: { etagMatches?: string; etagDoesNotMatch?: string } }) {
    await this.answer();
    const etag = this.files.get(key)?.etag;
    if (options?.onlyIf.etagMatches && options.onlyIf.etagMatches !== etag) return null;
    if (options?.onlyIf.etagDoesNotMatch && etag) return null;
    this.writes++;
    this.files.set(key, { etag: `e${++this.count}`, bytes: typeof value === "string" ? new TextEncoder().encode(value) : value.slice() });
    return {};
  }
}

let bucket: FakeBucket;
/** What the backend would answer now. */
let truth: number;
const work: Promise<unknown>[] = [];

/** One visit of the website. Each visit, like each place in the world, has its own memory. */
function visit() {
  const request = { waitUntil: (one: Promise<unknown>) => void work.push(one) };
  const store = new PageStore(bucket, () => request);
  return { store, get: (key: string) => store.get(key), set: (key: string, version: number, tags: string[]) => store.set(key, page(version), { tags, revalidate: 3600 }) };
}
const page = (version: number) => ({
  kind: "APP_PAGE" as const, html: `<p>हिन्दी machine-2-${version}</p>`, rscData: new Uint8Array([version, 0, 255]).buffer,
  headers: { a: "b" }, postponed: undefined, status: 200,
});
const version = (found: Awaited<ReturnType<PageStore["get"]>>) => Number(/machine-2-(\d+)/.exec((found?.value as { html?: string } | null)?.html ?? "")?.[1] ?? NaN);

/** Draws a page as the website does: from the store, or from the backend. */
async function see(key: string, tags = ["category-engraving"], takes = 0): Promise<number> {
  const mine = visit();
  const found = version(await mine.get(key));
  if (found) return found;
  const read = truth;
  await new Promise((done) => setTimeout(done, takes));
  await mine.set(key, read, tags);
  return read;
}
async function edit(...tags: string[]) {
  truth++;
  await visit().store.revalidateTag(tags.length ? tags : ["category-engraving"]);
}

beforeEach(() => {
  bucket = new FakeBucket();
  truth = 1;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

test("a kept page comes back unchanged", async () => {
  await see("/en");
  const found = await visit().get("/en");
  expect(found?.value).toEqual({ ...page(1) });
  expect(found?.cacheState).toBeUndefined();
});

test("after an edit every language shows it at the next visit, twenty times in a row", async () => {
  for (let i = 0; i < 20; i++) {
    await Promise.all([see("/en"), see("/hi")]);
    await edit();
    expect(await Promise.all([see("/en"), see("/hi"), see("/en"), see("/hi")])).toEqual([truth, truth, truth, truth]);
  }
});

test("an edit writes one file, however many pages show it, and leaves the other pages alone", async () => {
  await Promise.all(Array.from({ length: 90 }, (_, i) => see(`/page-${i}`, i < 10 ? ["category-engraving"] : ["category-saws"])));
  bucket.writes = 0;
  await edit();
  expect(bucket.writes).toBe(1);
  const kept = await Promise.all(Array.from({ length: 90 }, (_, i) => visit().get(`/page-${i}`)));
  expect(kept.filter(Boolean)).toHaveLength(80);
});

test("a page that was begun before an edit never comes back, however late it is finished", async () => {
  const late = see("/en", undefined, 80);
  await new Promise((done) => setTimeout(done, 20));
  await edit();
  expect(await see("/en")).toBe(2);
  await late;
  // The new page is still kept: the late one did not take its place.
  expect(version(await visit().get("/en"))).toBe(2);
});

test("visits and edits at the same moment never leave an old page behind", async () => {
  for (let round = 0; round < 15; round++) {
    const visits = Array.from({ length: 12 }, (_, i) => see(i % 2 ? "/hi" : "/en", undefined, Math.random() * 15));
    await Promise.all([...visits, edit(), edit("category-saws"), edit("settings")]);
    expect(await Promise.all([see("/en"), see("/hi")])).toEqual([truth, truth]);
  }
});

test("edits at the same moment do not overwrite each other", async () => {
  const names = Array.from({ length: 6 }, (_, i) => `category-${i}`);
  await Promise.all(names.map((name) => see(`/${name}`, [name])));
  await Promise.all(names.map((name) => visit().store.revalidateTag(name)));
  expect((await Promise.all(names.map((name) => visit().get(`/${name}`)))).filter(Boolean)).toEqual([]);
});

test("without storage every page is drawn afresh, and an edit is not reported as done", async () => {
  await see("/en");
  bucket.broken = true;
  truth++;
  expect(await see("/en")).toBe(2);
  await expect(visit().store.revalidateTag("category-engraving")).rejects.toThrow("cannot be written");
  bucket.broken = false;
  await visit().store.revalidateTag("category-engraving");
  expect(await see("/en")).toBe(2);
}, 20_000);

test("a storage that hangs does not hold up a visitor", async () => {
  await see("/en");
  bucket.hangs = true;
  truth++;
  const start = Date.now();
  expect(await see("/en")).toBe(2);
  expect(Date.now() - start).toBeLessThan(4000);
});

test("a damaged file counts as missing", async () => {
  await see("/en");
  for (const [name, file] of bucket.files) if (!name.endsWith("json")) file.bytes = file.bytes.slice(0, 200);
  expect(await visit().get("/en")).toBeNull();
});

test("a page is renewed in the background after its hour, and an answer that must not be kept is not", async () => {
  await see("/en");
  vi.useFakeTimers({ now: Date.now() + 3_601_000, toFake: ["Date"] });
  expect((await visit().get("/en"))?.cacheState).toBe("stale");
  vi.useRealTimers();
  const mine = visit();
  await mine.get("/x");
  await mine.store.set("/x", page(1), { revalidate: 0 });
  expect(await visit().get("/x")).toBeNull();
});
