import { expect, type Page, test } from "@playwright/test";
import { API, open, signedIn, sql } from "../admin/backend";
import { openTab, save, state } from "../admin/helpers";
import { colourOf, photo } from "../files";
import { answers, shows, SITE, visit } from "./helpers";

const SLUG = "double-head-stone-engraving-cnc";
const PATH = `/machines/stone-cnc/${SLUG}`;
const SYNCED = "All changes saved and synced to website";

type Machine = { id: number; version: number; slug: string; status: string; specs: object[]; media: { mediaId: number; role: string }[] };

const machineId = (slug = SLUG) => Number(sql(`select id from machines where slug = '${slug}'`));
const rowsBefore = () => sql("select count(*) || ' ' || max(id) from machines");
const cacheOf = async (path: string) => (await fetch(SITE + path)).headers.get("x-vinext-cache");

async function uploadMain(page: Page, colour: "purple" | "green") {
  const main = page.locator("section").filter({ has: page.getByRole("heading", { name: "Main photo", exact: true }) });
  await main.getByRole("button", { name: "Replace", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("We own this file or may use it").check();
  await dialog.getByLabel("Upload: Photo").setInputFiles(photo(colour));
  await expect(dialog).toHaveCount(0);
}

test("a new photo on a published machine reaches the website by itself: same record, same address", async ({ page }) => {
  const id = machineId();
  const rows = rowsBefore();
  const content = await signedIn("CONTENT");
  const before = await content<Machine>(`/admin/machines/${id}`);
  const oldKey = sql(`select a.storage_key from machine_media l join media_assets a on a.id = l.media_id where l.machine_id = ${id} and l.role = 'HERO'`).replace(".webp", "");
  for (const path of [PATH, `/hi${PATH}`, "/machines"]) expect((await visit(path)).html, path).toContain(oldKey);
  await visit("/about");
  await visit("/blog");

  await open(page, `/admin/machines/${id}?tab=files`, "CONTENT");
  await uploadMain(page, "purple");
  await expect(state(page)).toHaveText("Saved successfully — updating website…");
  await expect(state(page)).toHaveText(SYNCED);

  // The moment the panel says so, it is true: in both languages, in the data for Google and for shared links.
  const newKey = sql(`select a.storage_key from machine_media l join media_assets a on a.id = l.media_id where l.machine_id = ${id} and l.role = 'HERO'`).replace(".webp", "");
  for (const path of [PATH, `/hi${PATH}`]) {
    const { html } = await visit(path);
    expect(html, path).not.toContain(oldKey);
    expect(/<meta property="og:image" content="([^"]+)"/.exec(html)?.[1], path).toContain(newKey);
    expect(/"@type":"Product".*?"image":\["([^"]+)"/.exec(html)?.[1], path).toContain(newKey);
  }
  for (const path of ["/", "/machines", "/hi/machines", "/machines/stone-cnc", "/machines/stone-cnc/single-head-stone-engraving-cnc"]) await shows(path, oldKey, false);
  // Pages without machine cards were left alone.
  expect(await cacheOf("/about")).toBe("HIT");
  expect(await cacheOf("/blog")).toBe("HIT");

  const after = await content<Machine>(`/admin/machines/${id}`);
  expect(after).toMatchObject({ id, slug: SLUG, status: "PUBLISHED" });
  expect(after.media.filter((file) => file.role === "HERO")).toHaveLength(1);
  expect(after.media.filter((file) => file.role !== "HERO")).toEqual(before.media.filter((file) => file.role !== "HERO"));
  expect(rowsBefore()).toBe(rows);
  await page.goto(PATH);
  expect(await colourOf(page.locator("main img").first())).toBe("purple");
  // The replaced file itself is still there: others may use it.
  expect(sql(`select count(*) from media_assets where storage_key = '${oldKey}.webp'`)).toBe("1");

  await content(`/admin/machines/${id}/media`, "PUT", { version: after.version, items: before.media.map(({ mediaId, role }) => ({ mediaId, role })) });
  await shows(PATH, oldKey);
});

test("without a main photo the first extra photo stands in on cards, on the page and for Google", async ({ page }) => {
  const content = await signedIn("CONTENT");
  const id = machineId("single-head-stone-engraving-cnc");
  const before = await content<Machine>(`/admin/machines/${id}`);
  const [first, second] = sql("select id || ' ' || storage_key from media_assets where kind = 'IMAGE' order by id limit 2").split("\n").map((line) => line.trim().split(" "));
  const items = [first!, second!].map(([mediaId]) => ({ mediaId: Number(mediaId), role: "GALLERY" }));
  await content(`/admin/machines/${id}/media`, "PUT", { version: before.version, items });
  const key = first![1]!.replace(".webp", "");
  const path = "/machines/stone-cnc/single-head-stone-engraving-cnc";
  await shows(path, key);
  expect(/<meta property="og:image" content="([^"]+)"/.exec((await visit(path)).html)?.[1]).toContain(key);
  await shows("/machines", key);
  await open(page, `/admin/machines/${id}?tab=files`, "CONTENT");
  await expect(page.getByText("No main photo is chosen.")).toBeVisible();
  await page.getByRole("button", { name: "Make main photo: 2" }).click();
  await expect(state(page)).toHaveText(SYNCED);
  expect(/<meta property="og:image" content="([^"]+)"/.exec((await visit(path)).html)?.[1]).toContain(second![1]!.replace(".webp", ""));
  const now = await content<Machine>(`/admin/machines/${id}`);
  await content(`/admin/machines/${id}/media`, "PUT", { version: now.version, items: before.media.map(({ mediaId, role }) => ({ mediaId, role })) });
});

test("the panel never claims a website update that did not happen", async ({ page }) => {
  const id = machineId();
  await open(page, `/admin/machines/${id}?tab=specs`, "CONTENT");
  const old = (await visit(PATH)).html;
  // The panel keeps getting the old page, as from a cache that was not cleared.
  await page.route(`**${PATH}`, (route) => route.fulfill({ contentType: "text/html", body: old }));
  const value = page.getByLabel("Value in English").first();
  const before = await value.inputValue();
  await value.fill("Changed 55");
  await save(page);
  await expect(state(page)).toHaveText("Saved. Website sync delayed", { timeout: 30_000 });
  await page.unroute(`**${PATH}`);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(state(page)).toHaveText(SYNCED);
  await value.fill(before);
  await save(page);
  await expect(state(page)).toHaveText(SYNCED);
});

test("many quick edits: the last one is what visitors see, and it stays", async () => {
  const content = await signedIn("CONTENT");
  const id = machineId("5-axis-stone-bridge-saw");
  const path = "/machines/stone-cnc/5-axis-stone-bridge-saw";
  const before = await content<Machine>(`/admin/machines/${id}`);
  let { version } = before;
  for (let i = 0; i < 8; i++) {
    const items = [{ labelEn: "Quick", valueEn: `Round ${i} of the test`, highlight: true, needsReview: false }];
    [{ version }] = await Promise.all([
      content<Machine>(`/admin/machines/${id}/specs`, "PUT", { version, items }),
      visit(path),
      visit("/machines"),
    ]);
    await new Promise((done) => setTimeout(done, i * 60));
  }
  for (const place of [path, `/hi${path}`, "/machines"]) await shows(place, "Round 7 of the test");
  await new Promise((done) => setTimeout(done, 5000));
  for (const place of [path, `/hi${path}`, "/machines"]) expect((await visit(place)).html, place).toContain("Round 7 of the test");
  await content(`/admin/machines/${id}/specs`, "PUT", { version, items: before.specs });
});

test("the 3D model belongs to the machine, not to its address", async () => {
  const content = await signedIn("CONTENT");
  const source = machineId("5-axis-stone-bridge-saw");
  const copy = await content<Machine>(`/admin/machines/${source}/duplicate`, "POST");
  const moved = await content<Machine>(`/admin/machines/${copy.id}/address`, "PUT", { version: copy.version, slug: `quite-different-${copy.id}` });
  await content(`/admin/machines/${moved.id}/publish`, "POST");
  await shows(`/machines/stone-cnc/${moved.slug}`, "/models/bridge-saw.glb");
  expect((await visit("/machines/stone-cnc/dual-pillar-basic-cnc-lathe")).html).not.toContain('id="view-3d"');
  await content(`/admin/machines/${moved.id}`, "DELETE");
  await answers(`/machines/stone-cnc/${moved.slug}`, 404);
});

test("an archived copy disappears everywhere and its address leads to the original for good", async () => {
  const content = await signedIn("CONTENT");
  const copy = await content<Machine>(`/admin/machines/${machineId()}/duplicate`, "POST");
  const path = `/machines/stone-cnc/${copy.slug}`;
  await content(`/admin/machines/${copy.id}/publish`, "POST");
  await answers(path, 200);
  await shows("/sitemap.xml", copy.slug);
  await content(`/admin/machines/${copy.id}`, "DELETE");
  await content("/admin/redirects", "POST", { fromPath: path, toPath: PATH, temporary: false });
  for (const language of ["", "/hi"]) {
    await expect.poll(async () => (await visit(language + path)).to ?? "").toContain(language + PATH);
    expect([301, 308]).toContain((await visit(language + path)).status);
  }
  for (const place of ["/", "/machines", "/quote", "/sitemap.xml", PATH, "/machines/stone-cnc/category/engraving"]) await shows(place, copy.slug, false);
  expect((await visit(PATH)).html).toContain(`<link rel="canonical" href="${SITE}${PATH}"`);
  expect((await content<Machine>(`/admin/machines/${copy.id}`)).status).toBe("ARCHIVED");
});

test("nothing private is stored for others", async ({ page }) => {
  await open(page, "/admin/enquiries");
  await expect(page.getByText("Ravi Example").first()).toBeVisible();
  for (const path of ["/admin", "/admin/enquiries", `/admin/machines/${machineId()}`]) {
    const html = (await visit(path)).html;
    expect(html, path).not.toContain("Ravi Example");
    expect(html, path).not.toContain("super@example.com");
  }
  const answer = await page.request.get(`${API}/admin/enquiries`);
  expect(answer.status()).toBe(401);
  const admin = await signedIn("SUPER_ADMIN");
  expect(await admin("/admin/enquiries")).toBeTruthy();
  const { accessToken } = (await (await page.request.post(`${API}/auth/refresh`)).json()) as { accessToken: string };
  const list = await page.request.get(`${API}/admin/enquiries`, { headers: { Authorization: `Bearer ${accessToken}` } });
  expect(list.headers()["cache-control"]).toMatch(/no-store/);
  // A wrong secret cannot clear the cache.
  const refused = await fetch(`${SITE}/api/revalidate`, { method: "POST", body: '{"tags":["machine"]}' });
  expect(refused.status).toBe(401);
});

test("specs typed while the save is running are not lost", async ({ page }) => {
  await open(page, `/admin/machines/${machineId()}`, "CONTENT");
  await openTab(page, "Specs");
  const value = page.getByLabel("Value in English").first();
  const before = await value.inputValue();
  await page.route("**/admin/machines/*/specs", async (route) => {
    await new Promise((done) => setTimeout(done, 1200));
    await route.continue();
  });
  await value.fill("First");
  await save(page);
  await expect(state(page)).toHaveText("Saving changes…");
  await value.fill("Second");
  await expect(state(page)).toHaveText("Unsaved changes");
  await expect(value).toHaveValue("Second");
  await value.fill(before);
  await save(page);
  await expect(state(page)).toHaveText(SYNCED);
});
