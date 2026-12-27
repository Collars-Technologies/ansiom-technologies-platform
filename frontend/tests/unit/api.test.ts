import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllGlobals());

it("reads all pages of a list, not only the first hundred", async () => {
  const asked: string[] = [];
  vi.stubGlobal("fetch", (url: string) => {
    if (url.includes("/machine-names")) return Promise.resolve(Response.json([{ category: { slug: "engraving" } }]));
    asked.push(url);
    const page = Number(new URL(url).searchParams.get("page") ?? 0);
    const items = Array.from({ length: page === 2 ? 5 : 100 }, (_, i) => ({ slug: `m${page * 100 + i}` }));
    return Promise.resolve(Response.json({ items, page, totalPages: 3 }));
  });
  const { getMachines } = await import("@/lib/api");
  const machines = await getMachines("en");
  expect(asked).toHaveLength(3);
  expect(machines).toHaveLength(205);
  expect(machines.at(-1)!.slug).toBe("m204");
});
