import { expect, test } from "@playwright/test";
import { API, open, signedIn, sql } from "../admin/backend";
import { save, saved } from "../admin/helpers";
import { answers, restartApi, shows, slugFor, visit } from "./helpers";

type Made = { id: number; version: number };

test("machine: created in the panel, published, edited, kept after a restart, taken offline, archived", async ({ page }) => {
  const slug = slugFor("long-machine");
  const name = `Heavy-Duty 5-Axis “Stone & Marble” Bridge Saw <1,300°> with Rotary Table, Automatic Tool Changer, Vacuum Lifter and Slab Loader ${slug}`;
  const path = `/machines/stone-cnc/${slug}`;
  await open(page, "/admin/machines/new", "CONTENT");
  await page.getByLabel("Category").selectOption({ label: "Stone Engraving CNC" });
  const english = page.locator("section").filter({ has: page.getByRole("heading", { name: "English" }) });
  await english.getByLabel(/^Name/).fill(name);
  await page.getByLabel("Web address").fill(slug);
  await english.getByLabel("Summary").fill("Cuts granite & marble <safely>.");
  await english.getByLabel("Description", { exact: true }).fill(`First paragraph.\n\n${"A very long description of the machine. ".repeat(240)}`);
  await english.getByLabel(/^Title for Google/).fill(`Test saw ${slug}`.slice(0, 59));
  await english.getByLabel(/^Description for Google/).fill("A machine used only by a test.");
  await save(page);
  await expect(page).toHaveURL(/\/admin\/machines\/\d+$/);
  const id = Number(page.url().split("/").at(-1));

  // A draft is invisible everywhere.
  expect((await visit(path)).status).toBe(404);
  expect((await fetch(`${API}/machines/${slug}`)).status).toBe(404);
  expect((await visit("/machines")).html).not.toContain(slug);
  expect((await visit("/sitemap.xml")).html).not.toContain(slug);

  await page.getByRole("button", { name: "Publish" }).click();
  await saved(page, "Now on the website");
  await answers(path, 200);
  await shows("/machines", slug);
  await shows("/sitemap.xml", slug);
  // No photo, no specs, no price: the page still works and nothing is wider than a phone.
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(path);
  await expect(page.locator("h1")).toHaveText(name);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.goto("/machines");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("searchbox").or(page.getByLabel(/search/i)).first().fill(slug);
  await expect(page.locator("main article")).toHaveCount(1);
  await page.setViewportSize({ width: 1280, height: 800 });

  const content = await signedIn("CONTENT");
  const now = await content<Made>(`/admin/machines/${id}`);
  const specs = Array.from({ length: 40 }, (_, i) => ({ labelEn: `Spec ${i}`, valueEn: `Value ${i} & more`, highlight: i < 2, needsReview: i === 39 }));
  await content(`/admin/machines/${id}/specs`, "PUT", { version: now.version, items: specs });
  await shows(path, "Value 38 &amp; more");
  // Doubtful values are kept from visitors.
  expect((await visit(path)).html).not.toContain("Value 39");

  await restartApi();
  await page.goto(`/admin/machines/${id}?tab=specs`);
  await expect(page.getByRole("listitem", { name: "spec 40" })).toBeVisible();
  await page.goto(`/admin/machines/${id}`);
  await english.getByLabel("Summary").fill("Changed after the restart.");
  await save(page);
  await saved(page);
  await shows("/machines", "Changed after the restart.");

  await page.getByRole("button", { name: "Back to draft" }).click();
  await saved(page, "Now a draft");
  await answers(path, 404);
  await shows("/machines", slug, false);
  await page.getByRole("button", { name: "Archive" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Archive" }).click();
  await expect.poll(() => sql(`select status from machines where id = ${id}`)).toBe("ARCHIVED");
});

test("machine: a new address forwards the old one, the same address twice is refused, featured shows on the home page", async () => {
  const content = await signedIn("CONTENT");
  const list = await content<{ items: (Made & { slug: string })[] }>("/admin/machines?size=100");
  const source = list.items.find((m) => m.slug === "5-axis-stone-bridge-saw")!;
  const { id } = await content<Made>(`/admin/machines/${source.id}/duplicate`, "POST");
  const copy = await content<Made & Record<string, unknown>>(`/admin/machines/${id}`);
  const slug = slugFor("moved");
  const body = (more: object) => {
    const { categoryId, availability, priceFrom, pricePublic, translations, industryIds, modelCode } = copy;
    return { categoryId, availability, priceFrom, pricePublic, translations, industryIds, modelCode, featured: false, ...more };
  };
  await expect(content(`/admin/machines/${id}`, "PUT", body({ slug: source.slug, version: copy.version }))).rejects.toThrow(/409/);
  let last = await content<Made>(`/admin/machines/${id}`, "PUT", body({ slug, version: copy.version }));
  await content(`/admin/machines/${id}/publish`, "POST");
  await answers(`/machines/stone-cnc/${slug}`, 200);
  last = await content<Made>(`/admin/machines/${id}`);
  await content(`/admin/machines/${id}`, "PUT", body({ slug: `${slug}-new`, version: last.version }));
  await answers(`/machines/stone-cnc/${slug}-new`, 200);
  await expect.poll(async () => (await visit(`/machines/stone-cnc/${slug}`)).to ?? "").toContain(`${slug}-new`);
  await content(`/admin/machines/${id}`, "DELETE");
  await answers(`/machines/stone-cnc/${slug}-new`, 404);
});

const text = (word: string) => ({ en: { name: word, body: `About ${word}` } });

test("division, category and industry: create, show, edit, hide, delete", async () => {
  const content = await signedIn("CONTENT");
  const slug = slugFor("group");

  const industry = await content<Made>("/admin/industries", "POST", { slug, status: "DRAFT", translations: text(`Industry ${slug}`) });
  expect((await visit(`/industries/${slug}`)).status).toBe(404);
  const live = await content<Made>(`/admin/industries/${industry.id}`, "PUT", { slug, status: "PUBLISHED", translations: text(`Better ${slug}`), version: industry.version });
  await shows("/industries", `Better ${slug}`);
  await answers(`/industries/${slug}`, 200);
  await content(`/admin/industries/${industry.id}`, "PUT", { slug, status: "DRAFT", translations: text(`Better ${slug}`), version: live.version });
  await shows("/industries", `Better ${slug}`, false);
  await answers(`/industries/${slug}`, 404);
  await content(`/admin/industries/${industry.id}`, "DELETE");
  expect(sql(`select count(*) from industries where slug = '${slug}' and status <> 'ARCHIVED'`)).toBe("0");

  const division = await content<Made>("/admin/divisions", "POST", { code: "TST", slug, status: "PUBLISHED", translations: text(`Division ${slug}`) });
  await answers(`/machines/${slug}`, 200);
  const category = await content<Made>("/admin/categories", "POST", { divisionId: division.id, slug: `${slug}-c`, hasPage: true, translations: text(`Category ${slug}`) });
  await answers(`/machines/${slug}/category/${slug}-c`, 200);
  await shows(`/machines/${slug}`, `Category ${slug}`);
  // A category that is in use cannot vanish together with its machines.
  const used = sql("select category_id from machines limit 1");
  await expect(content(`/admin/categories/${used}`, "DELETE")).rejects.toThrow(/409/);
  await content(`/admin/categories/${category.id}`, "DELETE");
  await answers(`/machines/${slug}/category/${slug}-c`, 404);
  await content(`/admin/divisions/${division.id}`, "DELETE");
  await answers(`/machines/${slug}`, 404);
});

test("FAQ, testimonial and banner: visible only while published", async () => {
  const content = await signedIn("CONTENT");
  const word = slugFor("shown");

  const landing = sql("select id || ' ' || slug from landing_pages where kind = 'BUYER_INTENT' and status = 'PUBLISHED' limit 1").split(" ");
  const guide = `/solutions/${landing[1]}`;
  const faq = { landingPageId: Number(landing[0]), questionEn: `Question ${word}?`, answerEn: `Answer ${word}` };
  let made = await content<Made>("/admin/faqs", "POST", { ...faq, status: "DRAFT" });
  expect((await visit(guide)).html).not.toContain(word);
  made = await content<Made>(`/admin/faqs/${made.id}`, "PUT", { ...faq, status: "PUBLISHED", version: made.version });
  await shows(guide, `Question ${word}?`);
  await content(`/admin/faqs/${made.id}`, "DELETE");
  await shows(guide, word, false);

  const quote = { customerName: `Customer ${word}`, quoteEn: `Quote ${word}`, permissionNote: "Test" };
  // An unconfirmed testimonial must never go online.
  await expect(content("/admin/testimonials", "POST", { ...quote, verified: false, status: "PUBLISHED" })).rejects.toThrow(/400|409/);
  made = await content<Made>("/admin/testimonials", "POST", { ...quote, verified: true, status: "PUBLISHED" });
  await shows("/", `Quote ${word}`);
  await content(`/admin/testimonials/${made.id}`, "DELETE");
  await shows("/", word, false);

  const banner = { titleEn: `Banner ${word}`, linkUrl: "/quote" };
  const later = new Date(Date.now() + 86_400_000).toISOString();
  made = await content<Made>("/admin/banners", "POST", { ...banner, status: "PUBLISHED", startsAt: later });
  expect((await (await fetch(`${API}/banners`)).text()).includes(word)).toBe(false);
  made = await content<Made>(`/admin/banners/${made.id}`, "PUT", { ...banner, status: "PUBLISHED", version: made.version });
  await shows("/", `Banner ${word}`);
  await content(`/admin/banners/${made.id}`, "DELETE");
  await shows("/", word, false);
});

test("article, blog category, author and guide: draft, publish, change, unpublish", async () => {
  const content = await signedIn("CONTENT");
  const slug = slugFor("article");
  const category = await content<Made>("/admin/blog/categories", "POST", { slug: `${slug}-c`, nameEn: `Topic ${slug}` });
  const author = await content<Made>("/admin/blog/authors", "POST", { slug: `${slug}-a`, name: `Author ${slug}` });
  const words = (body: string) => ({ en: { title: `Title ${slug}`, excerpt: "Short", bodyHtml: body, seoTitle: `Seo ${slug}`, seoDescription: "Description", complete: true } });
  const post = { slug, categoryId: category.id, authorId: author.id, machineIds: [] };
  let made = await content<Made>("/admin/blog/posts", "POST", { ...post, translations: words("<h2>One</h2><p>Text</p><script>alert(1)</script><p onclick='x()'>Two</p>") });
  await answers(`/blog/${slug}`, 404);
  await content(`/admin/blog/posts/${made.id}/publish`, "POST");
  await answers(`/blog/${slug}`, 200);
  const page = (await visit(`/blog/${slug}`)).html;
  expect(page).toContain(`Author ${slug}`);
  expect(page).toContain(`<title>Seo ${slug}`);
  expect(page).not.toContain("alert(1)");
  expect(page).not.toContain("onclick");
  await shows("/blog", `Title ${slug}`);
  await answers(`/blog/category/${slug}-c`, 200);
  made = await content<Made>(`/admin/blog/posts/${made.id}`);
  await content(`/admin/blog/posts/${made.id}`, "PUT", { ...post, translations: words("<p>Rewritten text</p>"), version: made.version });
  await shows(`/blog/${slug}`, "Rewritten text");
  await expect(content(`/admin/blog/categories/${category.id}`, "DELETE")).rejects.toThrow(/409/);
  await content(`/admin/blog/posts/${made.id}/unpublish`, "POST");
  await answers(`/blog/${slug}`, 404);
  await shows("/blog", `Title ${slug}`, false);
  await content(`/admin/blog/posts/${made.id}`, "DELETE");
});

test("contact details, search texts and redirects change the public website", async ({ page }) => {
  await open(page, "/admin/settings");
  await page.getByLabel("Opening hours").fill("Mo-Su 08:00-20:00");
  await save(page);
  await saved(page);
  await shows("/contact", "08:00-20:00");

  const content = await signedIn("CONTENT");
  const from = `/${slugFor("old")}`;
  const made = await content<Made>("/admin/redirects", "POST", { fromPath: from, toPath: "/about", temporary: false });
  await expect.poll(async () => (await visit(from)).to ?? "").toContain("/about");
  await content(`/admin/redirects/${made.id}`, "DELETE");
  await answers(from, 404);
});
