import { expect, type Page, test } from "@playwright/test";
import { compose, open, signedIn, sql } from "../admin/backend";
import { saved } from "../admin/helpers";
import { pdf, photo } from "../files";
import { restartApi, slugFor, visit } from "./helpers";

type File = ReturnType<typeof photo>;
const file = (name: string, mimeType: string, buffer: Buffer): File => ({ name, mimeType, buffer: Buffer.from(buffer) });

async function newMachine() {
  const content = await signedIn("CONTENT");
  const source = sql("select id from machines where slug = '5-axis-stone-bridge-saw'");
  const { id } = await content<{ id: number }>(`/admin/machines/${source}/duplicate`, "POST");
  const made = await content<{ version: number }>(`/admin/machines/${id}`);
  await content(`/admin/machines/${id}/media`, "PUT", { version: made.version, items: [] });
  return { id, content };
}
const roles = (id: number) => sql(`select string_agg(role, ',' order by sort_order) from machine_media where machine_id = ${id}`);
const stored = (key: string) => compose("exec", "-T", "api", "sh", "-c", `test -s "/data/media/${key}" && echo yes || echo no`).trim() === "yes";

async function add(page: Page, button: string, kind: string, chosen: File) {
  await page.getByRole("button", { name: button, exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("We own this file or may use it").check();
  await dialog.getByLabel(`Upload: ${kind}`).setInputFiles(chosen);
  return dialog;
}

test("photos and a brochure are uploaded, ordered, replaced, shown publicly and kept after a restart", async ({ page }) => {
  const { id, content } = await newMachine();
  await open(page, `/admin/machines/${id}?tab=files`, "CONTENT");
  const main = page.locator("section").filter({ has: page.getByRole("heading", { name: "Main photo" }) });
  const more = page.locator("section").filter({ has: page.getByRole("heading", { name: "More photos" }) });

  await add(page, "Add Photo", "Photo", { ...photo("red"), name: "same name.png" });
  await expect(main.getByRole("listitem")).toHaveCount(1);
  for (const [n, chosen] of [{ ...photo("green"), name: "same name.png" }, photo("blue"), photo("purple")].entries()) {
    await more.getByRole("button", { name: "Add Photo" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("We own this file or may use it").check();
    await dialog.getByLabel("Upload: Photo").setInputFiles(chosen);
    await expect(more.getByRole("listitem")).toHaveCount(n + 1);
  }
  await add(page, "Add PDF", "PDF", pdf("brochure"));
  await expect.poll(() => roles(id)).toBe("HERO,GALLERY,GALLERY,GALLERY,BROCHURE");

  const order = () => sql(`select string_agg(media_id::text, ',' order by sort_order) from machine_media where machine_id = ${id} and role = 'GALLERY'`);
  const before = order().split(",");
  await more.getByRole("button", { name: "Earlier: More photos 3" }).click();
  await expect.poll(order).toBe([before[0], before[2], before[1]].join(","));

  const oldHero = sql(`select media_id from machine_media where machine_id = ${id} and role = 'HERO'`);
  await main.getByRole("button", { name: "Replace" }).click();
  await page.getByRole("dialog").getByLabel("We own this file or may use it").check();
  await page.getByRole("dialog").getByLabel("Upload: Photo").setInputFiles(photo("orange"));
  await expect.poll(() => sql(`select media_id from machine_media where machine_id = ${id} and role = 'HERO'`)).not.toBe(oldHero);

  await restartApi();
  await page.reload();
  await expect(main.getByRole("listitem")).toHaveCount(1);
  await expect(more.getByRole("listitem")).toHaveCount(3);
  const machine = await content<{ slug: string }>(`/admin/machines/${id}`);
  await content(`/admin/machines/${id}/publish`, "POST");
  const path = `/machines/stone-cnc/${machine.slug}`;
  await expect.poll(async () => (await visit(path)).status).toBe(200);
  await page.goto(path);
  await expect(page.getByRole("button", { name: "Show photo 4" })).toBeVisible();
  await expect(page.locator('a[href$=".pdf"]').first()).toBeVisible();
  await content(`/admin/machines/${id}`, "DELETE");

  // A file in use stays. Once it is free, both the record and the stored files go.
  await expect(content(`/admin/media/${before[0]}`, "DELETE")).rejects.toThrow(/409/);
  const key = sql(`select storage_key from media_assets where id = ${oldHero}`);
  const small = key.replace(".webp", "-480.webp");
  expect([stored(key), stored(small)]).toEqual([true, true]);
  await content(`/admin/media/${oldHero}`, "DELETE");
  await expect.poll(() => [stored(key), stored(small)]).toEqual([false, false]);
});

test("wrong, empty, oversized and disguised files are refused with a reason", async ({ page }) => {
  await open(page, "/admin/media", "CONTENT");
  const count = () => Number(sql("select count(*) from media_assets"));
  const before = count();
  const input = page.getByLabel("Upload: Photo");
  const alert = page.getByRole("main").getByRole("alert");
  await page.getByLabel("We own this file or may use it").check();
  const real = photo("red").buffer;
  for (const [chosen, reason] of [
    [file("page.html", "text/html", Buffer.from("<script>alert(1)</script>")), /not a complete/],
    [file("fake.jpg", "image/jpeg", Buffer.from("MZ this is really a program file")), /not a complete/],
    [file("vector.svg", "image/svg+xml", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>')), /not a complete/],
    [file("empty.png", "image/png", Buffer.alloc(0)), /not a complete/],
    [file("half.png", "image/png", real.subarray(0, real.length / 2)), /damaged/],
    [photo("red", 20, 20), /too small/],
    [file("big.png", "image/png", Buffer.concat([real, Buffer.alloc(10 * 1024 * 1024 + 1)])), /too large.*10 MB/],
  ] as const) {
    await input.setInputFiles(chosen);
    await expect(alert, chosen.name).toContainText(reason);
    await expect(page.getByRole("status").filter({ hasText: "Uploaded" })).toHaveCount(0);
  }
  expect(count()).toBe(before);
});

test("a storage outage or a cut connection says so, stores nothing, and a new try works", async ({ page }) => {
  const { id } = await newMachine();
  await open(page, `/admin/machines/${id}?tab=files`, "CONTENT");
  const chosen = { ...photo("green"), name: `${slugFor("retry")}.png` };
  const lock = (mode: string) => compose("exec", "-T", "-u", "root", "api", "chmod", mode, "/data/media/images");
  let dialog;
  try {
    lock("555");
    dialog = await add(page, "Add Photo", "Photo", chosen);
    await expect(dialog.getByRole("alert")).toContainText("could not be saved. Nothing was changed");
  } finally {
    lock("755");
  }
  await page.route("**/admin/media?name=*", (route) => (route.request().method() === "POST" ? route.abort() : route.fallback()), { times: 1 });
  await dialog.getByLabel("Upload: Photo").setInputFiles(chosen);
  await expect(dialog.getByRole("alert")).toContainText("interrupted");
  expect(roles(id)).toBe("");
  await dialog.getByLabel("Upload: Photo").setInputFiles(chosen);
  await saved(page);
  await expect.poll(() => roles(id)).toBe("HERO");
});
