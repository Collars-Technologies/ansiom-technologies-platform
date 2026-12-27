import type { CacheHandler, CacheHandlerValue, IncrementalCacheValue } from "vinext/shims/cache-handler";

/**
 * Keeps finished pages and answers of the API in the R2 bucket of the website.
 *
 * One small file, the register, holds a number for every tag. An edit writes the next number behind
 * its tags: one write, however many pages show the change. A page is kept together with the number
 * the register had before the first piece of its content was read. It counts only while none of its
 * tags has a higher number. So:
 *
 * - R2 gives every place in the world the newest file, so an edit counts everywhere at once.
 * - A page that was begun before an edit and finished after it is old from the start.
 * - When R2 does not answer, the page is drawn afresh and not kept. An old page is never shown.
 *
 * It replaces a store that wrote about 150 database rows for each page an edit touched, and stopped for
 * the rest of the day when the 100,000 rows of the free plan were used up.
 */
const FOLDER = "pages/v1";
const REGISTER = `${FOLDER}/register.json`;
const PATIENCE_MS = 3000;
const TRIES = 8;

export interface Bucket {
  get(key: string): Promise<{ etag: string; arrayBuffer(): Promise<ArrayBuffer> } | null>;
  put(key: string, value: string | Uint8Array, options?: { onlyIf: { etagMatches?: string; etagDoesNotMatch?: string } }): Promise<unknown>;
}

interface Register {
  last: number;
  tags: Record<string, number>;
}

interface Head {
  /** The register's number before the content was read. */
  number: number;
  tags: string[];
  savedAt: number;
  revalidate: number | false;
  value: Record<string, unknown>;
  /** Long parts stand behind the head, so that they need no conversion. */
  parts: { name: string; text: boolean; length: number }[];
}

type Context = Record<string, unknown> | undefined;
type Entry = { head: Head; value: IncrementalCacheValue };

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const texts = (value: unknown) => (Array.isArray(value) ? value.filter((one): one is string => typeof one === "string") : []);

export function pack(head: Omit<Head, "parts" | "value">, value: IncrementalCacheValue): Uint8Array {
  const short: Record<string, unknown> = {};
  const parts: Head["parts"] = [];
  const bodies: Uint8Array[] = [];
  for (const [name, part] of Object.entries(value as object) as [string, unknown][]) {
    const text = name === "html" && typeof part === "string";
    const body = text ? encoder.encode(part) : part instanceof ArrayBuffer ? new Uint8Array(part) : part instanceof Uint8Array ? part : null;
    if (body) {
      parts.push({ name, text, length: body.byteLength });
      bodies.push(body);
    } else short[name] = part;
  }
  const first = encoder.encode(JSON.stringify({ ...head, value: short, parts } satisfies Head));
  const all = new Uint8Array(4 + first.byteLength + bodies.reduce((sum, body) => sum + body.byteLength, 0));
  new DataView(all.buffer).setUint32(0, first.byteLength);
  all.set(first, 4);
  let at = 4 + first.byteLength;
  for (const body of bodies) {
    all.set(body, at);
    at += body.byteLength;
  }
  return all;
}

export function unpack(all: ArrayBuffer): Entry {
  let at = 4 + new DataView(all).getUint32(0);
  const head = JSON.parse(decoder.decode(new Uint8Array(all, 4, at - 4))) as Head;
  const value = { ...head.value };
  for (const { name, text, length } of head.parts) {
    if (at + length > all.byteLength) throw new Error("The file is not complete");
    value[name] = text ? decoder.decode(new Uint8Array(all, at, length)) : all.slice(at, at + length);
    at += length;
  }
  return { head, value: value as unknown as IncrementalCacheValue };
}

const isOld = (tags: string[], number: number, register: Register) => number > register.last || tags.some((tag) => (register.tags[tag] ?? 0) > number);

async function name(key: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(key)));
  return `${FOLDER}/${[...hash].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

/** A storage that hangs counts as broken. A visitor should not wait for it. */
function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, fail) => {
    timer = setTimeout(() => fail(new Error("The storage did not answer in time")), PATIENCE_MS);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

export class PageStore implements CacheHandler {
  /** What the register said when a request first looked at it. It holds for the whole request. */
  private readonly seen = new WeakMap<object, Promise<Register | null>>();
  private readonly clearing = new WeakMap<object, { all: Set<string>; done: Promise<void> }>();

  constructor(
    private readonly bucket: Bucket,
    private readonly request: () => { waitUntil(work: Promise<unknown>): void } | null,
  ) {}

  private async readRegister(): Promise<{ register: Register; etag: string | null }> {
    const file = await this.bucket.get(REGISTER);
    if (!file) return { register: { last: 0, tags: {} }, etag: null };
    return { register: JSON.parse(decoder.decode(await file.arrayBuffer())) as Register, etag: file.etag };
  }

  private registerOf(request: object): Promise<Register | null> {
    let register = this.seen.get(request);
    if (!register) {
      register = inTime(this.readRegister()).then(
        (read) => read.register,
        (error) => {
          console.error("Page store: the register cannot be read, pages are drawn afresh.", error);
          return null;
        },
      );
      this.seen.set(request, register);
    }
    return register;
  }

  private async readEntry(key: string): Promise<Entry | null> {
    try {
      return await inTime(
        (async () => {
          const file = await this.bucket.get(await name(key));
          return file && unpack(await file.arrayBuffer());
        })(),
      );
    } catch (error) {
      console.error("Page store: a page cannot be read, it is drawn afresh.", error);
      return null;
    }
  }

  async get(key: string, context?: Context): Promise<CacheHandlerValue | null> {
    const request = this.request();
    if (!request) return null;
    const [register, entry] = await Promise.all([this.registerOf(request), this.readEntry(key)]);
    if (!register || !entry) return null;
    const { number, tags, savedAt, revalidate } = entry.head;
    if (isOld([...tags, ...texts(context?.softTags)], number, register)) return null;
    const allowed = [revalidate, context?.revalidate].filter((seconds): seconds is number => typeof seconds === "number" && seconds > 0);
    const stale = Date.now() > savedAt + Math.min(...allowed) * 1000;
    return { lastModified: savedAt, value: entry.value, cacheControl: { revalidate }, ...(stale ? { cacheState: "stale" as const } : {}) };
  }

  async set(key: string, value: IncrementalCacheValue | null, context?: Context): Promise<void> {
    const request = this.request();
    // Without the number from the start of the request nobody can tell how old the content is.
    const start = request && this.seen.get(request);
    if (!value || !start) return;
    const control = context?.cacheControl as { revalidate?: number | false } | undefined;
    const asked = "revalidate" in value && value.revalidate !== undefined ? value.revalidate : (control?.revalidate ?? context?.revalidate);
    const revalidate = typeof asked === "number" && Number.isFinite(asked) ? asked : false;
    if (revalidate === 0) return;
    const tags = [...new Set([...texts((value as { tags?: unknown }).tags), ...texts(context?.tags)])];
    const work = (async () => {
      const register = await start;
      if (!register) return;
      try {
        // Old already: it would only push out the newer page that somebody else has kept meanwhile.
        const now = (await inTime(this.readRegister())).register;
        if (isOld(tags, register.last, now)) return;
        await this.bucket.put(await name(key), pack({ number: register.last, tags, savedAt: Date.now(), revalidate }, value));
      } catch (error) {
        console.error("Page store: a page cannot be kept.", error);
      }
    })();
    request.waitUntil(work);
    await work;
  }

  /** Makes everything with these tags old. Throws when that is not certain, so that the API tries again. */
  revalidateTag(tags: string | string[]): Promise<void> {
    const request = this.request() ?? this;
    let batch = this.clearing.get(request);
    if (!batch) {
      // Tags that are named one after the other in one request go into the register together.
      const all = new Set<string>();
      const done = Promise.resolve().then(() => {
        this.clearing.delete(request);
        return this.raise([...all]);
      });
      batch = { all, done };
      this.clearing.set(request, batch);
    }
    for (const tag of [tags].flat()) batch.all.add(tag);
    return batch.done;
  }

  private async raise(tags: string[]): Promise<void> {
    let problem: unknown;
    for (let i = 0; i < TRIES; i++) {
      // A file that was changed meanwhile is read again soon. A storage in trouble gets more time.
      if (i) await new Promise((done) => setTimeout(done, (problem ? 100 * 2 ** Math.min(i, 4) : 20) * (0.5 + Math.random())));
      try {
        const { register, etag } = await inTime(this.readRegister());
        const last = register.last + 1;
        const next = JSON.stringify({ last, tags: { ...register.tags, ...Object.fromEntries(tags.map((tag) => [tag, last])) } });
        // Refused when somebody else wrote in between: then read again, so that no edit is lost.
        if (await inTime(this.bucket.put(REGISTER, next, { onlyIf: etag ? { etagMatches: etag } : { etagDoesNotMatch: "*" } }))) return;
        problem = undefined;
      } catch (error) {
        problem = error;
      }
    }
    throw new Error("Page store: the register cannot be written", { cause: problem });
  }

  /** Nothing to do: what a request has seen is forgotten together with the request. */
  resetRequestCache(): void {}
}
