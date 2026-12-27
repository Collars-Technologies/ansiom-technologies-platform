import type { Plugin } from "vite";

const STORE = /workers-response-store[\\/]dist[\\/]metadata-do\.js$/;
const PAGES = /response-store-adapter\.worker\.js$/;
const DATA = /response-store-data\.runtime\.js$/;

/**
 * Two faults in the page store (@cloudflare/workers-response-store 1.2.1 and @vinext/cloudflare
 * 1.5.1) could keep an old page online for up to an hour after an edit. They are corrected while the
 * website is built. If an update changes these places, the build stops: then run
 * `node tests/late-page.mjs` without this file, and delete the part that is no longer needed.
 */
const FIXES: { file: RegExp; from: string; to: string }[] = [
  {
    // A cleared page is marked by an empty file. All empty files have the same fingerprint, so a page
    // that was still being written took a new mark for the old one and wrote over it.
    file: STORE,
    from: "restale && object ? object.body : /* @__PURE__ */ new Uint8Array()",
    to: "restale && object ? object.body : new TextEncoder().encode(`cleared ${entry.revision}`)",
  },
  {
    // The store refuses a page that was begun before the last clearing, but only if it is told when.
    file: PAGES,
    from: "const serializedInvocation = JSON.stringify(invocation);",
    to: `const serializedInvocation = JSON.stringify(invocation);
		const startedAt = String(Date.now());
		const withStart = (page) => {
			const dated = new Response(page.body, page);
			dated.headers.set("X-Workers-Response-Store-Generated-At", startedAt);
			return dated;
		};`,
  },
  {
    file: PAGES,
    from: "const stored = withoutRequestScopedHeaders(admitted, props);",
    to: "const stored = withStart(withoutRequestScopedHeaders(admitted, props));",
  },
  {
    file: PAGES,
    from: "const cacheResponse = withoutRequestScopedHeaders(new Response(cacheBody, rendered), props);",
    to: "const cacheResponse = withStart(withoutRequestScopedHeaders(new Response(cacheBody, rendered), props));",
  },
  {
    // The same for the answers of the API, which are kept separately: a late one must not come back.
    file: DATA,
    from: 'const GENERATED_AT_HEADER = "X-Workers-Response-Store-Generated-At";',
    to: `const GENERATED_AT_HEADER = "X-Workers-Response-Store-Generated-At";
const readStarts = new WeakMap();
const startOf = (key, context) => {
	const { staleEntry, cacheRead } = context ?? {};
	return (staleEntry && typeof staleEntry === "object" ? readStarts.get(staleEntry) : void 0) ?? (cacheRead && typeof cacheRead === "object" ? readStarts.get(cacheRead)?.get(key) : void 0);
};`,
  },
  {
    file: DATA,
    from: "const request = await cacheRequest(key);",
    to: "const readStart = Date.now();\n\t\tconst request = await cacheRequest(key);",
  },
  {
    file: DATA,
    from: "misses.set(key, revision);",
    to: "misses.set(key, revision);\n\t\t\t\t\t\treadStarts.set(cacheRead, (readStarts.get(cacheRead) ?? new Map()).set(key, readStart));",
  },
  {
    file: DATA,
    from: "const value = {\n\t\t\t\tlastModified: entry.lastModified,\n\t\t\t\tvalue: entry.value,\n\t\t\t\t...cacheState ? { cacheState } : {},\n\t\t\t\t...entry.cacheControl ? { cacheControl: entry.cacheControl } : {}\n\t\t\t};",
    to: "const value = {\n\t\t\t\tlastModified: entry.lastModified,\n\t\t\t\tvalue: entry.value,\n\t\t\t\t...cacheState ? { cacheState } : {},\n\t\t\t\t...entry.cacheControl ? { cacheControl: entry.cacheControl } : {}\n\t\t\t};\n\t\t\tif (cacheState) readStarts.set(value, readStart);",
  },
  {
    file: DATA,
    from: "...lastModified === context?.timestamp ? { [GENERATED_AT_HEADER]: String(lastModified) } : {},",
    to: "...lastModified === context?.timestamp ? { [GENERATED_AT_HEADER]: String(lastModified) } : startOf(key, context) ? { [GENERATED_AT_HEADER]: String(startOf(key, context)) } : {},",
  },
];

export function pageStoreFixes(): Plugin {
  const done = new Set<string>();
  return {
    name: "page-store-fixes",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      const fixes = FIXES.filter(({ file }) => file.test(id.split("?")[0]!));
      if (!fixes.length) return null;
      let fixed = code;
      for (const { from, to } of fixes) {
        const parts = fixed.split(from);
        if (parts.length !== 2) this.error(`page-store-fixes.ts no longer fits ${id}: "${from}"`);
        fixed = parts.join(to);
        done.add(from);
      }
      return { code: fixed, map: null };
    },
    closeBundle() {
      // Runs after every part of the website. The last one has seen all files.
      if (this.environment.name === "rsc" && done.size !== FIXES.length) this.error("page-store-fixes.ts did not find the page store");
    },
  };
}
