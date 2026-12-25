import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { open, type Role } from "./backend";
import { isPhone, openMenu } from "./helpers";

const PAGES: Record<string, Role[]> = {
  "/admin/enquiries": ["SUPER_ADMIN", "SALES"],
  "/admin/newsletter": ["SUPER_ADMIN", "SALES"],
  "/admin/machines": ["SUPER_ADMIN", "CONTENT"],
  "/admin/categories": ["SUPER_ADMIN", "CONTENT"],
  "/admin/divisions": ["SUPER_ADMIN", "CONTENT"],
  "/admin/industries": ["SUPER_ADMIN", "CONTENT"],
  "/admin/media": ["SUPER_ADMIN", "CONTENT"],
  "/admin/pages": ["SUPER_ADMIN", "CONTENT"],
  "/admin/blog": ["SUPER_ADMIN", "CONTENT"],
  "/admin/blog-categories": ["SUPER_ADMIN", "CONTENT"],
  "/admin/blog-authors": ["SUPER_ADMIN", "CONTENT"],
  "/admin/faqs": ["SUPER_ADMIN", "CONTENT"],
  "/admin/testimonials": ["SUPER_ADMIN", "CONTENT"],
  "/admin/banners": ["SUPER_ADMIN", "CONTENT"],
  "/admin/redirects": ["SUPER_ADMIN", "CONTENT"],
  "/admin/settings": ["SUPER_ADMIN"],
  "/admin/users": ["SUPER_ADMIN"],
  "/admin/audit-log": ["SUPER_ADMIN"],
};

for (const role of ["SALES", "CONTENT"] as const) {
  test(`${role} sees and opens only its own pages`, async ({ page }) => {
    const refused: string[] = [];
    page.on("response", (r) => r.status() === 403 && refused.push(r.url()));
    await open(page, "/admin", role);
    const menu = await openMenu(page);
    for (const [path, roles] of Object.entries(PAGES)) {
      await expect(menu.locator(`a[href="${path}"]`)).toHaveCount(roles.includes(role) ? 1 : 0);
    }
    for (const [path, roles] of Object.entries(PAGES)) {
      await page.goto(path);
      await expect(page.locator("#admin-main h1")).toBeVisible();
      await expect(page.getByRole("heading", { name: "No access" })).toHaveCount(roles.includes(role) ? 0 : 1);
    }
    await page.waitForLoadState("networkidle");
    expect(refused).toEqual([]);
  });
}

/** Accessible, inside the screen and finished loading. */
async function inspect(page: Page) {
  await expect(page.getByText("Loading…")).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(wide, "wider than the screen").toBeLessThanOrEqual(0);
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).slice(0, 3).join(" | ")}`)).toEqual([]);
}

const DETAIL = [
  "/admin/profile",
  "/admin/enquiries/1",
  "/admin/machines/new",
  "/admin/machines/1",
  "/admin/machines/1?tab=specs",
  "/admin/machines/1?tab=points",
  "/admin/machines/1?tab=files",
  "/admin/machines/1?tab=hotspots",
  "/admin/pages/1",
  "/admin/blog/1",
];

for (const path of ["/admin", ...Object.keys(PAGES), ...DETAIL]) {
  test(`${path} is accessible, fits the screen and logs no errors`, async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
    page.on("pageerror", (e) => problems.push(e.message));
    await open(page, path);
    await inspect(page);
    expect(problems).toEqual([]);
  });
}

for (const path of ["/admin/login", "/admin/forgot-password", "/admin/reset-password"]) {
  test(`${path} is accessible and hidden from search engines`, async ({ page }) => {
    await page.goto(path);
    await inspect(page);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });
}

for (const name of ["categories", "industries", "faqs", "testimonials", "banners", "users"]) {
  test(`the form for new ${name} is accessible`, async ({ page }) => {
    await open(page, `/admin/${name}`);
    await page.getByRole("button", { name: /^New / }).click();
    await expect(page.getByRole("button", { name: "Save" })).toBeVisible();
    await inspect(page);
  });
}

test("the open phone menu is accessible and closes after a choice", async ({ page }) => {
  test.skip(!isPhone(), "Computers show the menu all the time");
  await open(page, "/admin");
  const menu = await openMenu(page);
  await inspect(page);
  await menu.getByRole("link", { name: "Machines" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Machines" })).toBeVisible();
  await expect(menu).toBeHidden();
});
