import { expect, test } from "@playwright/test";
import { signedIn } from "../admin/backend";
import { slugFor, visit } from "./helpers";

type Made = { id: number; version: number };

/**
 * Pages are rebuilt in the background. A page that is being drawn while the next edit lands must not
 * be kept with the old text. The home page is the first one of every rebuild, so it shows this best.
 */
test("quick edits one after the other: the website always ends with the last state", async () => {
  test.setTimeout(400_000);
  const content = await signedIn("CONTENT");
  const old: string[] = [];
  for (let round = 0; round < 30; round++) {
    const word = slugFor("quick");
    const banner = { titleEn: `Banner ${word}`, linkUrl: "/quote" };
    let made = await content<Made>("/admin/banners", "POST", { ...banner, status: "DRAFT" });
    await new Promise((done) => setTimeout(done, round * 12));
    made = await content<Made>(`/admin/banners/${made.id}`, "PUT", { ...banner, status: "PUBLISHED", version: made.version });
    const start = Date.now();
    let seen = false;
    while (!seen && Date.now() - start < 8000) {
      seen = (await visit("/")).html.includes(word);
      if (!seen) await new Promise((done) => setTimeout(done, 250));
    }
    if (!seen) old.push(`round ${round}`);
    await content(`/admin/banners/${made.id}`, "DELETE");
  }
  expect(old, "rounds in which visitors kept seeing the old page").toEqual([]);
});
