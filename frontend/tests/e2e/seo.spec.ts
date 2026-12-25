import { expect, test } from "@playwright/test";

const SITE = process.env.TEST_ORIGIN ?? "http://localhost:3010";
const first = (html: string, pattern: RegExp) => pattern.exec(html)?.[1] ?? "";
const plain = (text: string) => text.replaceAll("&amp;", "&").replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">");

/** Every page that Google is told about, read the way Google first sees it: without scripts. */
test("all pages of the sitemap are complete for search engines, and no link on them is broken", async ({ request }) => {
  test.setTimeout(240_000);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  const paths = [...new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname))];
  expect(paths.length).toBeGreaterThan(40);
  const wrong: string[] = [];
  const titles = new Map<string, string>();
  const texts = new Map<string, string>();
  const links = new Map<string, string>();

  for (let i = 0; i < paths.length; i += 8) {
    await Promise.all(
      paths.slice(i, i + 8).map(async (path) => {
        const response = await request.get(path);
        const html = await response.text();
        const note = (problem: string) => wrong.push(`${path}: ${problem}`);
        if (response.status() !== 200) note(`status ${response.status()}`);
        const title = plain(first(html, /<title>([^<]*)<\/title>/));
        const text = plain(first(html, /<meta name="description" content="([^"]*)"/));
        if (!title || title.length >= 60) note(`title of ${title.length}: ${title}`);
        if (!text || text.length >= 155) note(`description of ${text.length}`);
        if (titles.has(title)) note(`same title as ${titles.get(title)}`);
        if (texts.has(text)) note(`same description as ${texts.get(text)}`);
        titles.set(title, path);
        texts.set(text, path);
        if ((html.match(/<h1[\s>]/g) ?? []).length !== 1) note("not exactly one h1");
        const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
        const jump = levels.findIndex((level, n) => n > 0 && level > levels[n - 1]! + 1);
        if (jump > 0) note(`heading jumps from h${levels[jump - 1]} to h${levels[jump]}`);
        if (first(html, /<link rel="canonical" href="([^"]*)"/).replace(/\/$/, "") !== (SITE + path).replace(/\/$/, "")) note("canonical");
        for (const name of ["og:title", "og:description", "og:image", "og:url"]) if (!html.includes(`property="${name}"`)) note(`no ${name}`);
        if (!html.includes('name="twitter:card"')) note("no twitter card");
        if (/<img(?![^>]*\balt=)[^>]*>/.test(html)) note("image without alt");
        if (html.includes("[PLACEHOLDER]")) note("placeholder");
        for (const [, json] of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
          try {
            if (!JSON.parse(json!)["@context"]) note("structured data without context");
          } catch {
            note("broken structured data");
          }
        }
        for (const [, link] of html.matchAll(/<a[^>]*\shref="([^"]+)"/g)) links.set(plain(link!), path);
      }),
    );
  }

  // Pages of this website, and catalogues in our own file storage.
  const file = /^http:\/\/localhost:\d+\/media\/documents\//;
  const inside = [...links].filter(([link]) => link.startsWith("/") || file.test(link));
  expect(inside.length).toBeGreaterThan(40);
  for (let i = 0; i < inside.length; i += 8) {
    await Promise.all(
      inside.slice(i, i + 8).map(async ([link, from]) => {
        const status = (await request.get(link)).status();
        if (status !== 200) wrong.push(`${from}: link ${link} answers ${status}`);
      }),
    );
  }
  for (const [link, from] of links) {
    if (!/^(\/|https:\/\/|tel:\+\d{10,15}$|mailto:[^@\s]+@[^@\s]+$|#)/.test(link) && !file.test(link)) wrong.push(`${from}: strange link ${link}`);
  }
  console.log(`checked ${paths.length} pages and ${inside.length} different internal links`);
  expect(wrong).toEqual([]);
});

test("security headers are on every kind of page, and the scripts hold no secret", async ({ request }) => {
  for (const path of ["/", "/machines", "/admin/login", "/no-such-page"]) {
    const headers = (await request.get(path)).headers();
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["content-security-policy"], path).toContain("frame-ancestors 'none'");
    expect(headers["strict-transport-security"], path).toContain("max-age");
    expect(headers["x-powered-by"], path).toBeUndefined();
  }
  const html = (await (await request.get("/")).text()) + (await (await request.get("/admin/login")).text());
  const scripts = [...new Set([...html.matchAll(/\/_next\/static\/[^"\\ ]+\.js/g)].map((m) => m[0]))];
  expect(scripts.length).toBeGreaterThan(5);
  for (const script of scripts) {
    const code = await (await request.get(script)).text();
    expect(code, script).not.toMatch(/REVALIDATE_SECRET|CLOUDINARY|JWT_SECRET|DB_PASSWORD/);
    if (process.env.TEST_SECRET) expect(code.includes(process.env.TEST_SECRET), script).toBe(false);
  }
});

test("refresh, back, forward and direct visits keep working", async ({ page }) => {
  await page.goto("/");
  await page.locator('main a[href^="/machines"]').first().click();
  await expect(page).toHaveURL(/\/machines/);
  const second = page.url();
  await page.reload();
  await expect(page.locator("h1")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(`${SITE}/`);
  await page.goForward();
  await expect(page).toHaveURL(second);
  await expect(page.locator("h1")).toBeVisible();
  await page.goto("/no-such-page");
  await page.locator("main a").first().click();
  await expect(page.locator("h1")).toBeVisible();
});

test("no page loads anything from the old website or another server", async ({ request }) => {
  test.setTimeout(120_000);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  const paths = [...sitemap.matchAll(/<loc>[^<]*?\/\/[^/<]+([^<]*)<\/loc>/g)].map((match) => match[1] || "/");
  expect(paths.length).toBeGreaterThan(40);
  const files = new Set<string>();
  for (const path of paths) {
    const html = await (await request.get(path)).text();
    for (const [, address] of html.matchAll(/(?:src|srcset|srcSet|poster|href)="([^"]+)"/g)) {
      for (const one of address!.split(/,\s+/)) {
        const url = one.split(" ")[0]!;
        if (/\.(webp|png|jpe?g|avif|svg|gif|mp4|webm|pdf|glb|css|js|woff2?)(\?|$)/i.test(url)) files.add(url);
      }
    }
  }
  expect(files.size).toBeGreaterThan(60);
  const elsewhere = [...files].filter((url) => /^(https?:)?\/\//.test(url) && !/^http:\/\/localhost:\d+\//.test(url));
  expect(elsewhere).toEqual([]);
  for (const url of files) {
    const answer = await request.fetch(url, { method: "HEAD" });
    expect(answer.status(), url).toBe(200);
  }
});
