import { expect, type Page, test } from "@playwright/test";
import { open } from "../admin/backend";

const WIDTHS = [320, 360, 375, 390, 412, 480, 768, 820, 1024, 1152, 1280, 1366, 1440, 1536, 1920, 2560];
const MACHINE = "/machines/stone-cnc/double-head-stone-engraving-cnc";
const PUBLIC = [
  "/", "/hi", "/quote", "/machines", "/hi/machines", "/machines/stone-cnc", "/machines/stone-cnc/category/lathes", MACHINE, `/hi${MACHINE}`,
  "/machines/fiber-laser/atl-3015-fiber-laser-cutting-machine", "/industries", "/industries/stone-marble", "/services", "/about", "/contact",
  "/become-distributor", "/locations", "/locations/cnc-machine-in-jodhpur", "/solutions/stone-cnc-machine-price-in-india", "/blog",
  "/blog/category/maintenance", "/blog/fiber-laser-maintenance-tips", "/privacy-policy", "/terms", "/newsletter/confirm", "/no-such-page",
];
const ADMIN = [
  "/admin", "/admin/enquiries", "/admin/enquiries/1", "/admin/newsletter", "/admin/machines", "/admin/machines/1", "/admin/machines/1?tab=specs",
  "/admin/machines/1?tab=files", "/admin/categories", "/admin/media", "/admin/pages/1", "/admin/blog", "/admin/blog/1", "/admin/faqs", "/admin/banners",
  "/admin/redirects", "/admin/settings", "/admin/users", "/admin/audit-log", "/admin/profile",
];

/** What a person would notice: sideways scrolling, controls outside the screen, cut or covered text. */
async function faults(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const wide = document.documentElement.clientWidth;
    const found: string[] = [];
    if (document.documentElement.scrollWidth > wide) found.push(`scrolls sideways: ${document.documentElement.scrollWidth}`);
    const name = (e: Element) => `${e.tagName.toLowerCase()} "${(e.textContent ?? "").trim().slice(0, 40)}"`;
    const scroller = (e: Element | null): boolean => {
      for (let at = e?.parentElement; at && at !== document.body; at = at.parentElement) {
        if (getComputedStyle(at).overflowX !== "visible") return true;
      }
      return false;
    };
    for (const e of document.querySelectorAll("a, button, input:not([tabindex='-1']), select, textarea, h1, h2, h3, p, label")) {
      if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest("[aria-hidden=true], .sr-only, [data-marquee]")) continue;
      const box = e.getBoundingClientRect();
      if (box.width < 2 || box.height < 2 || e.className.toString().includes("sr-only")) continue;
      if ((box.right > wide + 1 || box.left < -1) && !scroller(e)) found.push(`outside: ${name(e)} ${Math.round(box.left)}-${Math.round(box.right)}`);
      const style = getComputedStyle(e);
      if (/BUTTON|^A$|H\d/.test(e.tagName) && style.overflowX === "hidden" && style.textOverflow !== "ellipsis" && e.scrollWidth > e.clientWidth + 1) found.push(`cut: ${name(e)}`);
    }
    // Two controls on top of each other cannot both be used.
    // Text that is scrolled out of the editor has a place on the page but cannot be seen there.
    const seen = (e: Element) => {
      const box = e.closest("[class*='max-h']")?.getBoundingClientRect();
      const own = e.getBoundingClientRect();
      return !box || (own.top < box.bottom && own.bottom > box.top);
    };
    const controls = [...document.querySelectorAll("main a, main button, main input:not([tabindex='-1']), main select")].filter(
      (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest("[aria-hidden=true], canvas") && seen(e),
    );
    // Save bars and the text tools stay on top while the page scrolls underneath. That is their job.
    const stuck = (e: Element | null) => {
      for (let at = e; at; at = at.parentElement) if (getComputedStyle(at).position === "sticky") return true;
      return false;
    };
    const boxes = controls.map((e) => ({ e, b: e.getBoundingClientRect() })).filter(({ b }) => b.width > 2 && b.height > 2);
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < Math.min(boxes.length, i + 12); j++) {
        const [p, q] = [boxes[i]!, boxes[j]!];
        if (p.e.contains(q.e) || q.e.contains(p.e) || p.e.closest("article") === (q.e.closest("article") ?? 0)) continue;
        const x = Math.min(p.b.right, q.b.right) - Math.max(p.b.left, q.b.left);
        const y = Math.min(p.b.bottom, q.b.bottom) - Math.max(p.b.top, q.b.top);
        // Numbers on the 3D model may touch where parts are close: the list of parts below does the same.
        // Lying exactly on each other is still a fault.
        if (p.e.matches("[data-hotspot]") && q.e.matches("[data-hotspot]") && Math.hypot(p.b.x - q.b.x, p.b.y - q.b.y) > 8) continue;
        if (x > 4 && y > 4 && !stuck(p.e) && !stuck(q.e)) found.push(`overlap: ${name(p.e)} and ${name(q.e)}`);
      }
    }
    return found.slice(0, 6);
  });
}

async function everyWidth(page: Page) {
  const all: Record<number, string[]> = {};
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: width < 700 ? 800 : 900 });
    await page.waitForTimeout(250);
    const found = await faults(page);
    if (found.length) all[width] = found;
  }
  return all;
}

for (const path of PUBLIC) {
  test(`${path} fits ${WIDTHS.length} widths`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    expect(await everyWidth(page)).toEqual({});
  });
}

for (const path of ADMIN) {
  test(`${path} fits ${WIDTHS.length} widths`, async ({ page }) => {
    await open(page, path);
    await expect(page.getByText("Loading…")).toHaveCount(0);
    expect(await everyWidth(page)).toEqual({});
  });
}
