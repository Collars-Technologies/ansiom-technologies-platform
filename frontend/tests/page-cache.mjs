/**
 * node tests/page-cache.mjs   (in frontend, with the local API on port 8080)
 *
 * Can visitors see an old page after an edit? A go-between in front of the local API raises the
 * version of one machine, holds answers back, and only reads from the API. Builds the Cloudflare
 * version of the website into .cloudflare and starts it on port 3170, with its own local storage.
 */
import { execFileSync, spawn } from "node:child_process";
import { rmSync } from "node:fs";
import http from "node:http";

const SITE = "http://localhost:3170";
const VITE = "node_modules/vite/bin/vite.js";
const SLUG = "double-head-stone-engraving-cnc";
const PAGE = `/machines/stone-cnc/${SLUG}`;
const secret = "local-check-only".repeat(3);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
let version = 1;
let hold = 0;
let asked = 0;

const between = http.createServer(async (request, response) => {
  asked++;
  const mine = version;
  const answer = await fetch(`http://localhost:8080${request.url}`);
  let body = Buffer.from(await answer.arrayBuffer());
  if (request.url.includes("/machines")) {
    // The detail page carries its version. Cards carry it in the name, as an edit of the card would.
    body = body.toString().replace(/"id":\d+,"version":\d+/, (all) => all.replace(/\d+$/, mine)).replaceAll('"name":"Double Head Stone Engraving CNC"', `"name":"Double Head V${mine}."`);
    if (hold) await wait(hold);
  }
  response.writeHead(answer.status, { "content-type": "application/json" });
  response.end(body);
});
await new Promise((done) => between.listen(8199, "127.0.0.1", done));

const env = { ...process.env, NEXT_PUBLIC_API_URL: "http://127.0.0.1:8199/api/v1", NEXT_PUBLIC_SITE_URL: SITE, REVALIDATE_SECRET: secret };
rmSync(".cloudflare/state", { recursive: true, force: true });
if (!process.argv.includes("--built")) execFileSync(process.execPath, [VITE, "build"], { env, stdio: ["ignore", "ignore", "inherit"] });
const website = spawn(process.execPath, [VITE, "preview", "--port", "3170", "--strictPort"], { env, stdio: ["ignore", "ignore", "inherit"] });

const see = async (path) => {
  const answer = await fetch(SITE + path);
  const text = await answer.text();
  const shown = /data-revision="machine-\d+-(\d+)"/.exec(text) ?? /Double Head V(\d+)\./.exec(text);
  return { version: Number(shown?.[1]), kept: answer.headers.get("x-vinext-cache") };
};
const PAGES = [PAGE, `/hi${PAGE}`, "/", "/hi", "/machines", "/hi/machines", "/machines/stone-cnc/category/engraving"];
const seeAll = async () => (await Promise.all(PAGES.map(see))).map((one) => one.version);
const clear = async () => {
  const headers = { "content-type": "application/json", "x-revalidate-secret": secret };
  const { status } = await fetch(`${SITE}/api/revalidate`, { method: "POST", headers, body: '{"tags":["category-engraving"]}' });
  if (status !== 200) throw new Error(`Clearing answered ${status}`);
};
const problems = [];
const check = (name, right, seen) => {
  console.log(`${right ? "ok   " : "WRONG"} ${name}${right ? "" : `: ${JSON.stringify(seen)}`}`);
  if (!right) problems.push(name);
};
const all = (seen) => seen.every((one) => one === version);

try {
  for (let i = 0; i < 60 && !(await fetch(`${SITE}/robots.txt`).then((r) => r.ok, () => false)); i++) await wait(500);
  let seen = await seeAll();
  await see("/about");
  check("every page shows the machine", all(seen), seen);
  seen = await Promise.all([...PAGES, "/about"].map(see));
  check("a second visit is answered from the store", seen.every((one) => one.kept === "HIT"), seen);

  const times = [];
  const wrong = [];
  for (let i = 0; i < 25; i++) {
    version++;
    const start = Date.now();
    await clear();
    seen = [await see(PAGE), await see(`/hi${PAGE}`)].map((one) => one.version);
    times.push(Date.now() - start);
    seen.push(...(await seeAll()));
    if (!all(seen)) wrong.push([version, seen]);
  }
  times.sort((a, b) => a - b);
  check(`25 edits in a row: both languages, cards and home page right at once (half of them within ${times[12]} ms, all within ${times[24]} ms)`, !wrong.length, wrong);

  const before = asked;
  await clear();
  const about = await see("/about");
  check("an edit leaves other pages alone", about.kept === "HIT" && asked === before, { about, asked: asked - before });

  const late = [];
  for (let i = 0; i < 4; i++) {
    await clear();
    hold = 5000;
    const slow = [see(PAGE), see(`/hi${PAGE}`)];
    await wait(700);
    hold = 0;
    version++;
    await clear();
    await seeAll();
    await Promise.all(slow);
    await wait(300);
    seen = await seeAll();
    if (!all(seen)) late.push([version, seen]);
  }
  check("a page that was begun before an edit and finished after it is not kept", !late.length, late);

  const mixed = [];
  for (let i = 0; i < 10; i++) {
    const crowd = Array.from({ length: 20 }, async (_, n) => (await wait(n * 15), see(PAGES[n % PAGES.length])));
    await wait(100);
    version++;
    await clear();
    await Promise.all(crowd);
    seen = await seeAll();
    if (!all(seen)) mixed.push([version, seen]);
  }
  check("10 edits while 20 visitors read", !mixed.length, mixed);
} catch (error) {
  check("the test ran to its end", false, String(error));
} finally {
  website.kill();
  between.close();
}
process.exit(problems.length ? 1 : 0);
