import { type Browser, expect, type Page, test } from "@playwright/test";
import { API, compose, open, password, PEOPLE, signedIn, sql } from "../admin/backend";
import { save, saved } from "../admin/helpers";
import { COLOURS, type Colour, colourOf, pdf, photo } from "../files";
import { answers, apiIsUp, restartApi, shows, SITE, slugFor, visit } from "./helpers";
import { restartWebsite } from "./website";

test.describe.configure({ timeout: 300_000 });

const section = (page: Page, title: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
const hero = (slug: string) =>
  sql(`select a.id || ' ' || a.storage_key from machines m join machine_media l on l.machine_id = m.id join media_assets a on a.id = l.media_id where m.slug = '${slug}' and l.role = 'HERO'`).split(" ") as [string, string];
const inStorage = (key: string) => compose("exec", "-T", "api", "sh", "-c", `test -s "/data/media/${key}" && echo yes || echo no`).trim() === "yes";
const card = (page: Page, name: string) => page.getByRole("article").filter({ has: page.getByRole("link", { name, exact: true }) }).locator("img");

async function choose(page: Page, slot: string, button: string, kind: string, file: { name: string; mimeType: string; buffer: Buffer }) {
  await section(page, slot).getByRole("button", { name: button, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("We own this file or may use it").check();
  await dialog.getByLabel(`Upload: ${kind}`).setInputFiles(file);
  await expect(dialog).toHaveCount(0);
  await saved(page);
}

interface Subject {
  name: string;
  path: string;
  category: string;
  /** Another machine whose page lists this one as similar. */
  neighbour: string;
}

/**
 * Looks at the real pixels in every place that shows this machine. After several quick edits, a page
 * may lag behind for some seconds (see src/lib/rebuild.ts), so each place gets 20 seconds.
 */
async function seenEverywhere(page: Page, { name, path, category, neighbour }: Subject, colour: Colour, places = ["/", "/machines", category, neighbour, "/hi/machines"]) {
  for (const place of [...places, path]) {
    await expect(async () => {
      await page.goto(place);
      const image = place === path ? page.locator("main img") : place.startsWith("/hi") ? page.locator(`article:has(a[href$="${path}"]) img`) : card(page, name);
      await expect(image.first()).toBeAttached({ timeout: 2000 });
      expect(await colourOf(image.first()), `photo on ${place}`).toBe(colour);
    }).toPass({ timeout: 20_000 });
  }
}

async function freshVisitor(browser: Browser, look: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ baseURL: SITE });
  await look(await context.newPage());
  await context.close();
}

test("an existing photo is replaced and stays replaced after refreshes, restarts and new containers", async ({ page, browser }) => {
  const slug = "double-head-stone-engraving-cnc";
  const subject: Subject = {
    name: "Double Head Stone Engraving CNC",
    path: `/machines/stone-cnc/${slug}`,
    category: "/machines/stone-cnc/category/engraving",
    neighbour: "/machines/stone-cnc/single-head-stone-engraving-cnc",
  };
  // Sign in with the form, as the owner does.
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(PEOPLE.CONTENT.email);
  await page.getByLabel("Password").fill(password());
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(`${SITE}/admin`);
  const id = sql(`select id from machines where slug = '${slug}'`);
  const [oldId, oldKey] = hero(slug);
  await page.goto(subject.path);
  const oldAddress = await page.locator("main img").first().evaluate((i: HTMLImageElement) => i.currentSrc);
  expect(Object.keys(COLOURS)).not.toContain(await colourOf(page.locator("main img").first()));

  await page.goto(`/admin/machines/${id}?tab=files`);
  const answered = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/admin/media?"));
  await choose(page, "Main photo", "Replace", "Photo", photo("purple"));
  const answer = await answered;
  expect(answer.status()).toBe(201);
  const made = (await answer.json()) as { id: number; url: string };

  const [newId, newKey] = hero(slug);
  expect(newId).toBe(String(made.id));
  expect(newId).not.toBe(oldId);
  expect(newKey).not.toBe(oldKey);
  expect(made.url).toContain(newKey);
  for (const size of ["", "-480", "-960"]) expect(inStorage(newKey.replace(".webp", `${size}.webp`)), size).toBe(true);
  expect(await colourOf(section(page, "Main photo").locator("img")), "admin preview").toBe("purple");
  await shows(subject.path, newKey.replace(".webp", ""));

  await seenEverywhere(page, subject, "purple");
  // A normal refresh, a refresh without the browser's store, and somebody who was never here.
  await page.reload();
  expect(await colourOf(page.locator("main img").first())).toBe("purple");
  const network = await page.context().newCDPSession(page);
  await network.send("Network.setCacheDisabled", { cacheDisabled: true });
  await page.reload();
  expect(await colourOf(page.locator("main img").first())).toBe("purple");
  await network.send("Network.setCacheDisabled", { cacheDisabled: false });
  await freshVisitor(browser, (visitor) => seenEverywhere(visitor, subject, "purple"));
  expect((await visit(subject.path)).html).not.toContain(oldAddress);

  await page.goto("/admin");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/login/);
  await open(page, `/admin/machines/${id}?tab=files`, "CONTENT");
  expect(await colourOf(section(page, "Main photo").locator("img")), "after signing in again").toBe("purple");

  await restartWebsite();
  await seenEverywhere(page, subject, "purple", ["/", "/machines"]);
  await restartApi();
  await seenEverywhere(page, subject, "purple", ["/", "/machines"]);
  // Completely new containers. Only the two volumes are kept.
  compose("down", "--timeout", "5");
  compose("up", "-d");
  await apiIsUp();
  await freshVisitor(browser, (visitor) => seenEverywhere(visitor, subject, "purple"));
  await open(page, `/admin/machines/${id}?tab=files`, "CONTENT");
  expect(await colourOf(section(page, "Main photo").locator("img")), "after new containers").toBe("purple");

  // Back to the photo from before. The old file was never lost.
  const content = await signedIn("CONTENT");
  type Linked = { version: number; media: { mediaId: number; role: string }[] };
  const now = await content<Linked>(`/admin/machines/${id}`);
  const items = now.media.map(({ mediaId, role }) => ({ mediaId: role === "HERO" ? Number(oldId) : mediaId, role }));
  await content(`/admin/machines/${id}/media`, "PUT", { version: now.version, items });
  await content(`/admin/media/${newId}`, "DELETE");
  await expect.poll(() => inStorage(newKey)).toBe(false);
  await shows(subject.path, oldKey.replace(".webp", ""));
});

test("a new machine with photos, specs and a PDF is made in the panel, changed, hidden, shown again and removed", async ({ page, browser }) => {
  const slug = slugFor("panel-machine");
  let name = `Panel Machine ${slug}`;
  const path = `/machines/stone-cnc/${slug}`;
  await open(page, "/admin/machines/new", "CONTENT");
  await page.getByRole("combobox", { name: /^Category/ }).selectOption({ label: "Stone Engraving CNC" });
  const english = section(page, "English");
  await english.getByLabel(/^Name/).fill(name);
  await page.getByLabel("Web address").fill(slug);
  await english.getByLabel("Summary").fill("Made by a test.");
  await english.getByLabel("Description", { exact: true }).fill("First words.\n\nSecond words.");
  await english.getByLabel(/^Title for Google/).fill("Panel machine");
  await english.getByLabel(/^Description for Google/).fill("Only for a test.");
  await page.getByLabel("Show on the home page").check();
  await save(page);
  await expect(page).toHaveURL(/\/admin\/machines\/\d+$/);
  const id = page.url().split("/").at(-1)!;

  await page.getByRole("link", { name: "Add photos" }).click();
  await choose(page, "Main photo", "Add Photo", "Photo", photo("red"));
  await choose(page, "More photos", "Add Photo", "Photo", photo("green"));
  await choose(page, "More photos", "Add Photo", "Photo", photo("blue"));
  await choose(page, "Brochure", "Add PDF", "PDF", pdf(slug));
  // The second extra photo becomes the main one.
  const [firstHero] = hero(slug);
  await page.getByRole("button", { name: "Make main photo: 2" }).click();
  await expect.poll(() => hero(slug)[0]).not.toBe(firstHero);
  await page.reload();
  await expect.poll(() => colourOf(section(page, "Main photo").locator("img"))).toBe("blue");

  await page.getByRole("link", { name: "Specs", exact: true }).click();
  await page.getByRole("button", { name: "Add spec" }).click();
  await page.getByLabel("Name in English").fill("Table size");
  await page.getByLabel("Value in English").fill("Test value 77");
  await page.getByLabel("Show on the card").check();
  await save(page);
  await saved(page);
  await page.getByRole("button", { name: "Publish" }).click();
  await saved(page, "Now on the website");
  await answers(path, 200);

  await page.goto("/admin/machines");
  await page.getByLabel("Search").fill(slug);
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(1);
  const subject = (): Subject => ({ name, path, category: "/machines/stone-cnc/category/engraving", neighbour: "/machines" });
  await freshVisitor(browser, async (visitor) => {
    await seenEverywhere(visitor, subject(), "blue");
    await expect(visitor.getByText("Test value 77").first()).toBeVisible();
    await expect(visitor.getByText("Second words.")).toBeVisible();
    await visitor.getByRole("button", { name: "Show photo 3" }).click();
    await expect.poll(() => colourOf(visitor.locator("main img").first())).toMatch(/red|green/);
    const href = await visitor.locator('a[href$=".pdf"]').first().getAttribute("href");
    const download = await visitor.request.get(href!);
    expect(download.headers()["content-type"]).toContain("application/pdf");
    expect((await download.body()).equals(pdf(slug).buffer)).toBe(true);
    await visitor.goto("/machines");
    await visitor.getByLabel(/search machines/i).fill(slug);
    await expect(visitor.locator("main article")).toHaveCount(1);
  });

  // Every kind of change reaches the website with the next page load.
  await page.goto(`/admin/machines/${id}`);
  name = `Renamed ${slug}`;
  await english.getByLabel(/^Name/).fill(name);
  await page.getByLabel("Show on the home page").uncheck();
  await save(page);
  await saved(page);
  await shows(path, name);
  // The enquiry form still offers it. The cards must not.
  await shows("/", `href="${path}"`, false);
  await page.getByRole("link", { name: "Photos and files" }).click();
  await choose(page, "Main photo", "Replace", "Photo", photo("orange"));
  await choose(page, "More photos", "Add Photo", "Photo", photo("purple"));
  await expect(section(page, "More photos").getByRole("listitem")).toHaveCount(3);
  await page.getByRole("button", { name: "Remove: More photos 1" }).click();
  await expect(section(page, "More photos").getByRole("listitem")).toHaveCount(2);
  await page.getByRole("link", { name: "Specs", exact: true }).click();
  await page.getByLabel("Value in English").fill("Changed value 88");
  await save(page);
  await shows(path, "Changed value 88");
  await freshVisitor(browser, async (visitor) => {
    await seenEverywhere(visitor, subject(), "orange", ["/machines", subject().category]);
    await expect(visitor.getByRole("button", { name: /^Show photo/ })).toHaveCount(3);
  });

  await page.getByRole("button", { name: "Back to draft" }).click();
  await saved(page, "Now a draft");
  await answers(path, 404);
  await shows("/machines", slug, false);
  await page.getByRole("button", { name: "Publish" }).click();
  await answers(path, 200);
  await shows("/machines", slug);

  // Remove what this test made, and only that.
  const content = await signedIn("CONTENT");
  await content(`/admin/machines/${id}`, "DELETE");
  await answers(path, 404);
  const files = sql(`select string_agg(a.id || ' ' || a.storage_key, ',') from media_assets a where a.id > 62`).split(",").map((line) => line.split(" ") as [string, string]);
  sql(`delete from machines where id = ${id}`);
  for (const [file, key] of files) {
    if (sql(`select count(*) from machine_media where media_id = ${file}`) !== "0") continue;
    await content(`/admin/media/${file}`, "DELETE");
    await expect.poll(() => inStorage(key), key).toBe(false);
  }
});

test("a file replaced in the library, an article picture and a banner picture change everywhere", async ({ page, browser }) => {
  const content = await signedIn("CONTENT");
  const word = slugFor("picture");
  await open(page, "/admin/blog", "CONTENT");
  // Any published article: give it a picture in the form.
  const [post, postSlug] = sql("select id || ' ' || slug from blog_posts where status = 'PUBLISHED' order by id limit 1").split(" ");
  await page.goto(`/admin/blog/${post}`);
  await page.getByRole("button", { name: "Choose: Picture" }).click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("We own this file or may use it").check();
  await dialog.getByLabel("Upload: Photo").setInputFiles(photo("green"));
  await expect(dialog).toHaveCount(0);
  await save(page);
  await saved(page);
  const file = sql(`select cover_media_id from blog_posts where id = ${post}`);
  await freshVisitor(browser, async (visitor) => {
    await visitor.goto(`/blog/${postSlug}`);
    expect(await colourOf(visitor.locator("main img").first())).toBe("green");
  });

  await page.goto("/admin/banners");
  await page.getByRole("button", { name: "New banner" }).click();
  await page.getByLabel(/^Text in English/).fill(`Banner ${word}`);
  await page.getByLabel("Status").selectOption("PUBLISHED");
  await page.getByRole("button", { name: /^Choose: / }).click();
  dialog = page.getByRole("dialog");
  // The same file again, found in the library.
  await dialog.getByRole("listitem").first().getByRole("button").click();
  await save(page);
  await shows("/", `Banner ${word}`);
  await freshVisitor(browser, async (visitor) => {
    await visitor.goto("/");
    expect(await colourOf(visitor.getByText(`Banner ${word}`).locator("..").locator("img"))).toBe("green");
  });

  // "Replace file" in the library changes both places at once.
  await page.goto("/admin/media");
  const box = page.getByRole("listitem").filter({ hasText: `Number ${file},` });
  await expect(box.getByText(/^Used in: /)).toBeVisible();
  await box.getByRole("button", { name: "Replace file" }).click();
  await box.getByLabel("We own this file or may use it").check();
  await box.getByLabel("New file: Photo").setInputFiles(photo("orange"));
  await saved(page, "Replaced");
  await freshVisitor(browser, async (visitor) => {
    await expect.poll(async () => {
      await visitor.goto(`/blog/${postSlug}`);
      return colourOf(visitor.locator("main img").first());
    }).toBe("orange");
    await visitor.goto("/");
    expect(await colourOf(visitor.getByText(`Banner ${word}`).locator("..").locator("img"))).toBe("orange");
  });

  sql(`update blog_posts set cover_media_id = null where id = ${post}`);
  await content(`/admin/banners/${sql(`select id from banners where title_en = 'Banner ${word}'`)}`, "DELETE");
  await content(`/admin/media/${file}`, "DELETE");
});

test("lists longer than 100 records stay complete and searchable", async ({ page }) => {
  // 130 categories and machines, straight into the throwaway database.
  sql(`insert into machines (category_id, slug, status, availability, sort_order) select category_id, 'bulk-' || n, 'DRAFT', 'AVAILABLE', 1000 + n from (select category_id from machines limit 1) c, generate_series(1, 130) n`);
  sql(`insert into machine_translations (machine_id, locale, name) select id, 'en', 'Bulk machine ' || substr(slug, 6) from machines where slug like 'bulk-%'`);
  try {
    await open(page, "/admin/machines", "CONTENT");
    await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(Number(sql("select count(*) from machines")));
    await page.getByLabel("Search").fill("Bulk machine 130");
    await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(1);
    const guide = sql("select id from landing_pages order by id limit 1");
    await page.goto(`/admin/pages/${guide}`);
    await page.getByLabel("Search: Machines shown on the page").fill("Bulk machine 130");
    await page.getByLabel("Bulk machine 130", { exact: true }).check();
    await save(page);
    await saved(page);
    expect(sql(`select count(*) from machines m join landing_page_machines l on l.machine_id = m.id where m.slug = 'bulk-130'`)).toBe("1");
    expect((await fetch(`${API}/machines/bulk-130`)).status).toBe(404);
  } finally {
    sql("delete from landing_page_machines where machine_id in (select id from machines where slug like 'bulk-%')");
    sql("delete from machines where slug like 'bulk-%'");
  }
});
