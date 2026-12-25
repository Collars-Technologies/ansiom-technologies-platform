const AT_ONCE = 2;
const TIMEOUT_MS = 60_000;
/** Longer than drawing a page takes. */
const SETTLE_MS = 3000;

type Clear = (tag: string) => Promise<unknown>;

const changed = new Set<string>();
let running: Promise<void> | null = null;

/**
 * Visits every page of the sitemap once, so that visitors never meet a cleared page.
 *
 * A page that was just being drawn during the edit still has the old text, but is stored as new.
 * So the change is cleared a second time, once such pages are finished.
 */
export function rebuildPages(origin: string, tag: string, clear: Clear): Promise<void> {
  // One edit often clears several things. Changes made during a round are covered by one more round.
  changed.add(tag);
  running ??= rounds(origin, clear).finally(() => {
    running = null;
  });
  return running;
}

async function rounds(origin: string, clear: Clear) {
  while (changed.size > 0) {
    await new Promise((done) => setTimeout(done, SETTLE_MS));
    const tags = [...changed];
    changed.clear();
    await Promise.all(tags.map((tag) => clear(tag).catch(() => null)));

    const sitemap = await open(`${origin}/sitemap.xml`);
    const paths = [...(sitemap ?? "").matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]!).pathname);
    const next = paths.values();
    await Promise.all(
      Array.from({ length: AT_ONCE }, async () => {
        for (const path of next) {
          if (changed.size > 0) return;
          await open(origin + path);
        }
      }),
    );
  }
}

/** A page that fails here is simply built on its next visit. */
async function open(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS) });
    return await response.text();
  } catch {
    return null;
  }
}
