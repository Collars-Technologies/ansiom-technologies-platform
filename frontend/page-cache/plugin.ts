import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const file = (name: string) => fileURLToPath(new URL(name, import.meta.url));

/** For the `cache` option of vinext. */
export const pageCache = {
  data: { adapter: file("./data.ts") },
  cdn: { adapter: file("./pages.ts"), capabilities: { buildIdentity: "response-header" as const } },
};

/** Keeps the class of the earlier page store in the website. See old-store.ts. */
export function keepOldStore(): Plugin {
  return {
    name: "keep-old-store",
    transform(code, id) {
      if (id.replace("\0", "") !== "virtual:cloudflare/worker-entry") return null;
      return { code: `${code}\nexport { CacheMetadata } from ${JSON.stringify(file("./old-store.ts"))};\n`, map: null };
    },
  };
}
