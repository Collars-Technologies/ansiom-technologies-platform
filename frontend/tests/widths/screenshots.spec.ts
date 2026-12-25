import { expect, test } from "@playwright/test";
import { open } from "../admin/backend";

// Pictures for docs/qa. Run with SCREENSHOTS=<folder>. They check nothing.
test.skip(!process.env.SCREENSHOTS, "Only when pictures are wanted");
const SIZES = { phone: [390, 844], tablet: [820, 1180], desktop: [1440, 900] } as const;
const PAGES: [string, string][] = [
  ["home", "/"], ["home-hindi", "/hi"], ["machines", "/machines"], ["machine", "/machines/stone-cnc/double-head-stone-engraving-cnc"], ["quote", "/quote"], ["contact", "/contact"], ["blog", "/blog"],
  ["admin-dashboard", "/admin"], ["admin-enquiries", "/admin/enquiries"], ["admin-machines", "/admin/machines"], ["admin-machine", "/admin/machines/1"], ["admin-files", "/admin/media"], ["admin-login", "/admin/login"],
];

for (const [name, path] of PAGES) {
  test(`picture of ${name}`, async ({ page }) => {
    if (path.startsWith("/admin") && path !== "/admin/login") await open(page, path);
    else await page.goto(path);
    for (const [size, [width, height]] of Object.entries(SIZES)) {
      await page.setViewportSize({ width, height });
      await expect(page.getByText("Loading…")).toHaveCount(0);
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${process.env.SCREENSHOTS}/${name}-${size}.jpg`, quality: 70, type: "jpeg" });
    }
  });
}
