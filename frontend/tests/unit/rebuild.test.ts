import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { rebuildPages } from "@/lib/rebuild";

const clear = vi.fn(() => Promise.resolve());
beforeEach(() => {
  vi.useFakeTimers();
  clear.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function website(onVisit: (path: string) => void = () => {}) {
  const visited: string[] = [];
  vi.stubGlobal("fetch", (url: string) => {
    const path = url.replace("http://site", "");
    visited.push(path);
    onVisit(path);
    if (path === "/broken") return Promise.reject(new Error("down"));
    const sitemap = ["/a", "/broken", "/b"].map((p) => `<loc>https://ansiomtech.com${p}</loc>`).join("");
    return Promise.resolve(new Response(path === "/sitemap.xml" ? sitemap : "ok"));
  });
  return visited;
}

it("clears the change again, then visits every page, also when one fails", async () => {
  const visited = website(() => expect(clear).toHaveBeenCalledWith("machine"));
  const done = rebuildPages("http://site", "machine", clear);
  await vi.advanceTimersByTimeAsync(20_000);
  await done;
  expect(clear).toHaveBeenCalledTimes(1);
  expect(visited.sort()).toEqual(["/a", "/b", "/broken", "/sitemap.xml"]);
});

it("runs one round at a time and starts over when something else changed", async () => {
  let edits = 1;
  const visited = website((path) => {
    if (path === "/a" && edits-- > 0) void rebuildPages("http://site", "settings", clear);
  });
  const done = rebuildPages("http://site", "machine", clear);
  await vi.advanceTimersByTimeAsync(20_000);
  await done;
  expect(clear.mock.calls).toEqual([["machine"], ["settings"]]);
  expect(visited.filter((path) => path === "/sitemap.xml")).toHaveLength(2);
  expect(visited).toContain("/b");
});
