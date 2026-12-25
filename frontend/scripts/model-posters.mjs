/**
 * Takes the still pictures of the drawn models from the running website, so that picture and 3D view
 * match. Run "npm run models", start the website, then run "npm run models:posters".
 */
import { chromium } from "@playwright/test";
import sharp from "sharp";

const SITE = process.env.SITE ?? "http://localhost:3010";
const PAGES = {
  "double-head-router": "/machines/stone-cnc/double-head-stone-engraving-cnc",
  "bridge-saw": "/machines/stone-cnc/5-axis-stone-bridge-saw",
  "fiber-laser": "/machines/fiber-laser/atl-3015-fiber-laser-cutting-machine",
};

const browser = await chromium.launch({ channel: "chrome" });
// With less motion the machine does not turn, so every run gives the same picture.
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
for (const [name, path] of Object.entries(PAGES)) {
  const page = await context.newPage();
  await page.goto(SITE + path);
  const stage = page.locator("#view-3d canvas");
  await page.locator("#view-3d").scrollIntoViewIfNeeded();
  await stage.waitFor({ timeout: 30_000 });
  // Hide the stage colour, label and buttons: only the machine goes into the picture.
  await page.addStyleTag({
    content: `#view-3d [role=group] { background: none !important } #view-3d [role=group] :is(button, p) { visibility: hidden }
      html, body, main, main *, #view-3d div { background: transparent !important; border-color: transparent !important } header, [data-action-bar] { display: none !important }`,
  });
  await page.waitForTimeout(1500);
  const picture = await stage.screenshot({ omitBackground: true });
  await sharp(picture).resize(1200, 750, { fit: "contain", background: "#0000" }).webp({ quality: 82 }).toFile(`public/models/${name}.webp`);
  console.log(`${name}.webp`);
  await page.close();
}
await browser.close();
