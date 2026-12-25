import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import en from "../../messages/en.json" with { type: "json" };

const t = en.viewer;
const ROUTER = "/machines/stone-cnc/double-head-stone-engraving-cnc";
const isPhone = () => test.info().project.use.viewport!.width < 1024;

// Drawing 3D without a graphics card, four browsers at a time, is slow.
test.describe.configure({ timeout: 90_000 });

/** Phones ask first. Computers load the model when it comes into view. */
async function open3d(page: Page, path = ROUTER) {
  await page.goto(path);
  await page.locator("#view-3d").scrollIntoViewIfNeeded();
  if (isPhone()) await page.getByRole("button", { name: t.start }).click();
  await expect(page.locator("#view-3d canvas")).toBeVisible({ timeout: 20_000 });
}

test("turns, opens hotspots, pulls the parts apart and changes the light", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await open3d(page);
  const spindle = page.getByRole("button", { name: t["double-head-router"].SPINDLE.title, exact: true });
  // The machine stops turning while the mouse is on it. Phones are asked to stop with the button.
  if (isPhone()) await page.getByRole("button", { name: t.pause }).click();
  else await page.locator("#view-3d canvas").hover({ position: { x: 20, y: 200 } });
  await spindle.click();
  await expect(page.getByText(t["double-head-router"].SPINDLE.text)).toBeVisible();
  await expect(page.locator("#view-3d").getByText(/7\.5 kW/)).toBeVisible();
  // Choosing a part stops the turning, so any movement now comes from the controls.
  await page.waitForTimeout(400);
  const place = () => spindle.evaluate((e) => (e as HTMLElement).style.transform);
  const before = await place();
  await page.getByRole("slider", { name: t.explode }).fill("100");
  await expect.poll(place).not.toBe(before);
  await page.waitForTimeout(1500);
  const apart = await place();
  await page.getByRole("button", { name: t.left }).click();
  await expect.poll(place).not.toBe(apart);
  await page.getByRole("button", { name: t.stage, exact: true }).click();
  await expect(page.getByRole("button", { name: t.stage, exact: true })).toHaveAttribute("aria-pressed", "true");
  // The numbers on the machine may come close to each other, because the list of parts does the same.
  await page.getByRole("group", { name: t.parts }).getByRole("button", { name: t["double-head-router"].BED.title }).click();
  await expect(page.getByText(t["double-head-router"].BED.text)).toBeVisible();
  const axe = await new AxeBuilder({ page }).include("#view-3d").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).disableRules("target-size").analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
  await page.keyboard.press("Escape");
  expect(problems).toEqual([]);
});

test("every drawn model loads, is labelled and leads to the quote form", async ({ page }) => {
  for (const path of ["/machines/stone-cnc/5-axis-stone-bridge-saw", "/machines/fiber-laser/atl-3015-fiber-laser-cutting-machine"]) {
    await open3d(page, path);
    await expect(page.getByText(t.illustrative, { exact: true })).toBeVisible();
  }
  await page.locator("#view-3d").getByRole("link", { name: t.quote }).click();
  await expect(page).toHaveURL(/#quote$/);
});

test("the picture stays when the model or 3D is missing", async ({ page }) => {
  await page.route("**/*.glb", (route) => route.abort());
  await page.goto(ROUTER);
  await page.locator("#view-3d").scrollIntoViewIfNeeded();
  if (isPhone()) await page.getByRole("button", { name: t.start }).click();
  await expect(page.getByText(t.failed)).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("#view-3d img")).toBeVisible();
});

test("phones load no 3D before a tap, and other machines have no misleading model", async ({ page, browserName }) => {
  const models: string[] = [];
  page.on("request", (r) => r.url().endsWith(".glb") && models.push(r.url()));
  await page.goto("/machines/stone-cnc/dual-pillar-basic-cnc-lathe");
  await expect(page.locator("#view-3d")).toHaveCount(0);
  if (isPhone()) {
    await page.goto(ROUTER);
    await page.locator("#view-3d").scrollIntoViewIfNeeded();
    await page.waitForTimeout(2000);
    // Only a real iPhone has Quick Look. The imitation has not, and must then show no button.
    await expect(page.getByRole("button", { name: t.ar })).toHaveCount(browserName === "webkit" ? 0 : 1);
  }
  expect(models).toEqual([]);
});

test("the numbers are in their places before the model scrolls into view", async ({ page }) => {
  test.skip(isPhone(), "Phones load the model on request, when it is already in view");
  const stage = page.locator("#view-3d [role=group][aria-label]").first();
  await page.setViewportSize({ width: 1366, height: 300 });
  await page.goto(ROUTER);
  // Just below the screen: near enough to load, but not visible.
  const top = await stage.evaluate((e) => Math.round(e.getBoundingClientRect().top));
  await page.setViewportSize({ width: 1366, height: top - 60 });
  const numbers = stage.locator("button[aria-pressed]").filter({ hasText: /^\d$/ });
  await expect(numbers).toHaveCount(4, { timeout: 40_000 });
  await expect(stage).not.toBeInViewport();
  await expect(numbers.first()).toBeVisible({ timeout: 15_000 });
  const places = () => numbers.evaluateAll((all) => new Set(all.map((e) => (e as HTMLElement).style.transform)).size);
  await expect.poll(places).toBe(4);
});

test("the home page shows the working machine in 3D on computers only", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const hero = page.locator("[data-hero-3d] canvas");
  if (isPhone()) {
    await page.waitForTimeout(7000);
    await expect(hero).toHaveCount(0);
  } else {
    await expect(hero).toBeVisible({ timeout: 20_000 });
  }
});
