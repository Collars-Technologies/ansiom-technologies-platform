import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import en from "../../messages/en.json" with { type: "json" };
import hi from "../../messages/hi.json" with { type: "json" };

const MACHINE = "/machines/stone-cnc/double-head-stone-engraving-cnc";
const PAGES = [
  "/",
  "/hi",
  "/quote",
  "/machines",
  "/hi/machines",
  "/machines/stone-cnc",
  "/machines/wood-cnc",
  "/hi/machines/stone-cnc/category/lathes",
  MACHINE,
  `/hi${MACHINE}`,
  "/machines/fiber-laser/atl-3015-fiber-laser-cutting-machine",
  "/industries",
  "/industries/stone-marble",
  "/services",
  "/about",
  "/contact",
  "/become-distributor",
  "/locations",
  "/locations/cnc-machine-in-jodhpur",
  "/solutions/stone-cnc-machine-price-in-india",
  "/blog",
  "/blog/category/maintenance",
  "/blog/fiber-laser-maintenance-tips",
  "/privacy-policy",
  "/newsletter/confirm",
  "/style-guide",
  "/no-such-page",
];

const isPhone = () => test.info().project.use.viewport!.width < 1024;
const SITE = process.env.TEST_ORIGIN ?? "http://localhost:3010";
const API = `http://localhost:${process.env.TEST_API_PORT ?? 8080}/api/v1`;

/** Answers the form without storing a real enquiry. Returns what the browser sent. */
async function fakeApi(page: Page, status: number, body: object) {
  const sent: { body: Record<string, unknown>; key: string | undefined }[] = [];
  await page.route("**/api/v1/enquiries", async (route) => {
    const request = route.request();
    const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    sent.push({ body: request.postDataJSON(), key: request.headers()["idempotency-key"] });
    return route.fulfill({ status, headers, json: body });
  });
  return sent;
}

async function fill(page: Page) {
  await page.getByLabel(en.form.name).fill("Test Person");
  await page.getByLabel(en.form.phone).fill("98765 43210");
  await page.getByLabel(en.form.consent).check();
}

test("a photo that cannot be loaded is replaced by a note", async ({ page }) => {
  await page.route("**/media/images/**", (route) => route.abort());
  await page.goto(MACHINE);
  await expect(page.getByText(en.catalogue.noPhoto).first()).toBeVisible();
});

test.describe("every page", () => {
  for (const path of PAGES) {
    test(`${path} is accessible, fits the screen and logs no errors`, async ({ page }) => {
      const problems: string[] = [];
      page.on("pageerror", (e) => problems.push(e.message));
      page.on("console", (m) => {
        // The browser itself reports the expected 404.
        if (m.type() === "error" && !m.text().includes("404")) problems.push(m.text());
      });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("html")).toHaveAttribute("lang", path.startsWith("/hi") ? "hi" : "en");
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      // Not innerWidth: phones zoom out to fit a page that is too wide, which would hide the mistake.
      expect(width).toBeLessThanOrEqual(page.viewportSize()!.width);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
      expect(problems).toEqual([]);
    });
  }
});

test("search engines get canonical, language links and structured data", async ({ page }) => {
  await page.goto("/hi/quote");
  await expect(page).toHaveTitle(hi.meta.quoteTitle);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/hi\/quote$/);
  await expect(page.locator('link[hreflang="en-IN"]')).toHaveAttribute("href", `${SITE}/quote`);
  await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute("href", `${SITE}/quote`);
  const types = (await page.locator('script[type="application/ld+json"]').allTextContents()).flatMap((s) =>
    (JSON.parse(s)["@graph"] as { "@type": unknown }[]).map((n) => String(n["@type"])),
  );
  expect(types.sort()).toEqual(["BreadcrumbList", "Organization,LocalBusiness", "WebSite"]);
});

test("addresses: 404, old address, test site closed to Google, sitemap", async ({ request }) => {
  expect((await request.get("/no-such-page")).status()).toBe(404);
  expect((await request.get("/hi/no-such-page")).status()).toBe(404);
  expect((await request.get("/no-such-file.png")).status()).toBe(404);
  const { 0: old } = (await (await request.get(`${API}/redirects`)).json()) as {
    from: string;
    to: string;
  }[];
  const moved = await request.get(old!.from, { maxRedirects: 0 });
  expect(moved.status()).toBe(308);
  expect(moved.headers()["location"]).toContain(old!.to);
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain(`${SITE}/hi/quote</loc>`);
  expect((await request.post("/api/revalidate", { data: { tag: "machine" } })).status()).toBe(401);
});

test("every menu link leads to a page", async ({ page, request }) => {
  await page.goto("/");
  const links = await page
    .locator('a[href^="/"]')
    .evaluateAll((all) => [...new Set(all.map((a) => a.getAttribute("href")!))]);
  expect(links.length).toBeGreaterThan(15);
  const bad: string[] = [];
  await Promise.all(
    links.map(async (link) => {
      if ((await request.get(link)).status() !== 200) bad.push(link);
    }),
  );
  expect(bad).toEqual([]);
});

test("the menu works with keyboard or finger", async ({ page, browserName }) => {
  await page.goto("/");
  const machines = page.locator('header a[href="/machines/stone-cnc"]').first();
  if (isPhone()) {
    await page.getByRole("button", { name: en.nav.open }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("link", { name: en.nav.about }).click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(dialog).toBeHidden();
    return;
  }
  const button = page.getByRole("button", { name: en.nav.machines, exact: true });
  await expect(machines).toBeHidden();
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(machines).toBeVisible();
  // Safari's Tab key jumps over links unless its user changes a setting. Focus would leave the menu.
  if (browserName !== "webkit") await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(button).toBeFocused();
  await button.hover();
  await expect(machines).toBeVisible();
  await button.click();
  await expect(machines).toBeVisible();
  await page.mouse.move(600, 790);
  await expect(machines).toBeHidden();
});

test.describe("a tap before the page has started is not lost", () => {
  // A slow phone: the page is visible, its code arrives later.
  async function openWithoutCode(page: Page, path: string) {
    let arrive = () => {};
    const code = new Promise<void>((done) => (arrive = done));
    await page.route("**/_next/static/**/*.js", async (route) => {
      await code;
      await route.continue();
    });
    await page.goto(path, { waitUntil: "commit" });
    return arrive;
  }

  test("the menu", async ({ page }) => {
    test.skip(!isPhone(), "The menu button is on phones");
    const arrive = await openWithoutCode(page, "/");
    await page.getByRole("button", { name: en.nav.open }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    arrive();
    await expect(page.getByRole("dialog")).toBeVisible();
    // Once only: closing it keeps it closed.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("a filter", async ({ page }) => {
    const arrive = await openWithoutCode(page, "/machines");
    await page.getByRole("button", { name: /^Stone CNC Lathes/ }).click();
    arrive();
    await expect(page.locator("main article")).toHaveCount(4);
    await expect(page).toHaveURL(/category=lathes/);
  });

  test("a photo", async ({ page }) => {
    const arrive = await openWithoutCode(page, MACHINE);
    const second = page.getByRole("button", { name: "Show photo 2" });
    await second.click();
    arrive();
    await expect(second).toHaveAttribute("aria-pressed", "true");
  });
});

test("the language switch keeps the page", async ({ page }) => {
  await page.goto("/quote");
  await page.getByRole("link", { name: en.nav.languageLabel }).click();
  await expect(page).toHaveURL(/\/hi\/quote$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
});

test.describe("enquiry form", () => {
  test("names the missing fields and goes to the first", async ({ page }) => {
    const sent = await fakeApi(page, 201, {});
    await page.goto("/quote");
    await page.getByRole("button", { name: en.form.submit }).click();
    await expect(page.getByText(en.form.nameMissing)).toBeVisible();
    await expect(page.getByText(en.form.phoneMissing)).toBeVisible();
    await expect(page.getByText(en.form.consentMissing)).toBeVisible();
    await expect(page.getByLabel(en.form.name)).toBeFocused();
    expect(sent).toHaveLength(0);
  });

  test("sends machine, phone and campaign, then shows the number", async ({ page }) => {
    const sent = await fakeApi(page, 201, { reference: "ENQ-TEST-1" });
    await page.goto("/quote?machine=double-head-stone-engraving-cnc&utm_source=google");
    await fill(page);
    await page.getByRole("button", { name: en.form.submit }).click();
    await expect(page.getByText("ENQ-TEST-1")).toBeVisible();
    await expect(page.getByRole("heading", { name: en.form.doneTitle })).toBeFocused();
    expect(sent[0]!.body).toMatchObject({
      phone: "+919876543210",
      machine: "double-head-stone-engraving-cnc",
      utmSource: "google",
      sourcePage: "/quote",
      consent: true,
      website: "",
    });
  });

  test("keeps the text when sending fails and repeats with the same key", async ({ page }) => {
    const sent = await fakeApi(page, 500, {});
    await page.goto("/quote");
    await fill(page);
    const submit = page.getByRole("button", { name: en.form.submit });
    await submit.click();
    await expect(page.getByRole("button", { name: en.form.sendWhatsapp })).toBeVisible();
    await expect(page.getByLabel(en.form.name)).toHaveValue("Test Person");
    await submit.click();
    await expect.poll(() => sent.length).toBe(2);
    expect(sent[0]!.key).toBeTruthy();
    expect(sent[1]!.key).toBe(sent[0]!.key);
  });

  test("shows errors found by the API", async ({ page }) => {
    await fakeApi(page, 400, { errors: [{ field: "phone", message: "x" }] });
    await page.goto("/quote");
    await fill(page);
    await page.getByRole("button", { name: en.form.submit }).click();
    await expect(page.getByText(en.form.phoneWrong)).toBeVisible();
  });
});

test.describe("catalogue", () => {
  const cards = (page: Page) => page.locator("main article");

  test("filters by type and keeps the choice in the address", async ({ page }) => {
    await page.goto("/machines");
    const all = await cards(page).count();
    expect(all).toBeGreaterThan(20);
    await page.getByRole("button", { name: /^Stone CNC Lathes/ }).click();
    await expect(cards(page)).toHaveCount(4);
    await expect(page).toHaveURL(/category=lathes/);
    await page.reload();
    await expect(cards(page)).toHaveCount(4);
    await page.getByRole("button", { name: /^All/ }).click();
    await expect(cards(page)).toHaveCount(all);
  });

  test("text typed before the scripts arrive still filters", async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((done) => (release = done));
    await page.route("**/_next/static/**/*.js", async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("/machines", { waitUntil: "commit" });
    await page.getByLabel(en.catalogue.search).fill("atl 3015");
    const all = await cards(page).count();
    release();
    await expect.poll(() => cards(page).count()).toBeLessThan(all);
    await expect(page.getByLabel(en.catalogue.search)).toHaveValue("atl 3015");
  });

  test("finds a machine and helps when there is none", async ({ page }) => {
    await page.goto("/machines");
    await page.getByLabel(en.catalogue.search).fill("atl 3015");
    await expect(cards(page).filter({ hasText: "ATL 3015" })).toHaveCount(1);
    await expect.poll(() => cards(page).count()).toBeLessThan(5);
    await page.getByLabel(en.catalogue.search).fill("zzz");
    await expect(page.getByRole("status").filter({ hasText: "No machines found" })).toBeVisible();
    await page.getByRole("button", { name: en.catalogue.clear }).click();
    await expect(cards(page)).not.toHaveCount(0);
  });
});

test("a machine page has its own form, data for Google and a working gallery", async ({ page }) => {
  await page.goto("/machines/fiber-laser/atl-3015-fiber-laser-cutting-machine");
  await expect(page.getByLabel(en.form.machine, { exact: true })).toHaveValue("atl-3015-fiber-laser-cutting-machine");
  const graphs = await page.locator('script[type="application/ld+json"]').allTextContents();
  const nodes = graphs.flatMap((g) => JSON.parse(g)["@graph"] as Record<string, unknown>[]);
  const item = nodes.find((n) => n["@type"] === "Product");
  expect(item).toBeTruthy();
  expect(item).not.toHaveProperty("offers");
  const second = page.getByRole("button", { name: "Show photo 2" });
  await second.click();
  await expect(second).toHaveAttribute("aria-pressed", "true");
});

test("a Hindi page with English text points Google to the English one", async ({ page }) => {
  await page.goto(`/hi${MACHINE}`);
  await expect(page.getByText(hi.common.englishOnly)).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${SITE}${MACHINE}`);
  await expect(page.locator("link[hreflang]")).toHaveCount(0);
});

test("the story and counters work with motion switched on", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const control = page.locator('[data-step="control"]');
  await control.scrollIntoViewIfNeeded();
  if (!isPhone()) {
    // The parts of later steps are faint until their step scrolls past.
    await page.locator('[data-step="frame"]').evaluate((e) => e.scrollIntoView({ block: "center" }));
    const spindles = page.locator('figure:not(:has(.machine-working)) [data-part="spindles"]');
    await expect.poll(() => spindles.evaluate((e) => Number(getComputedStyle(e).opacity))).toBeLessThan(0.3);
    await control.evaluate((e) => e.scrollIntoView({ block: "start" }));
    await expect.poll(() => spindles.evaluate((e) => Number(getComputedStyle(e).opacity))).toBeGreaterThan(0.9);
  }
  const numbers = page.getByRole("region", { name: en.home.numbers });
  await numbers.scrollIntoViewIfNeeded();
  await expect(numbers.getByText("24,000").last()).toBeVisible();
  await page.getByRole("button", { name: en.common.pause }).click();
  await expect(page.getByRole("button", { name: en.common.play })).toBeVisible();
});

test("the phone bar is there and steps aside while typing", async ({ page }) => {
  await page.goto("/quote");
  const bar = page.getByRole("navigation", { name: en.bar.label });
  if (!isPhone()) return expect(bar).toBeHidden();
  await expect(bar).toBeInViewport();
  await page.getByLabel(en.form.name).focus();
  await expect(bar).not.toBeInViewport();
});
