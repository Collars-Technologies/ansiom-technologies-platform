import { createWorkersResponseStore } from "@cloudflare/workers-response-store";

/**
 * The index of the store that the website used until December 2026. Nothing calls it any more, but
 * Cloudflare keeps its data only while the website still has this class, and an earlier version of
 * the website needs both.
 */
export const { CacheMetadata } = createWorkersResponseStore({ version: "unused" } as never).entrypoints;
