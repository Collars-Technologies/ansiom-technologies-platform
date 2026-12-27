import { bindings, defineConfig, defineWorker } from "cf/config";
import { createWorkersResponseStoreSelfContainedConfig } from "@vinext/cloudflare/cache/config";

const cache = await createWorkersResponseStoreSelfContainedConfig({
  worker: "ansiom-website",
  bucket: "ansiom-website-response-store-cache-bodies",
});

export default defineConfig({
  worker: defineWorker({
    ...cache,
    name: "ansiom-website",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-26",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ...cache.env,
      ASSETS: bindings.assets(),
      // Only the name. The value is stored at Cloudflare, and is the same as at the API.
      REVALIDATE_SECRET: bindings.secret(),
    },
  }),
});
