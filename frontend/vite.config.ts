import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { keepOldStore, pageCache } from "./page-cache/plugin";

export default defineConfig({
  plugins: [
    keepOldStore(),
    vinext({ cache: pageCache }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
