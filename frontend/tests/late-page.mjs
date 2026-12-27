/**
 * node tests/late-page.mjs   (in frontend, with the local API on port 8080)
 *
 * A page that began before an edit and finishes long after it must not stay online. A go-between in
 * front of the local API answers with a made-up banner and holds it back. It only reads from the API.
 * Builds the Cloudflare version of the website into .cloudflare and starts it on port 3170.
 */
import { execFileSync, spawn } from "node:child_process";
import { rmSync } from "node:fs";
import http from "node:http";

const SITE = "http://localhost:3170";
const VITE = "node_modules/vite/bin/vite.js";
const secret = "local-check-only".repeat(3);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
let title = "OLDONE";
let hold = 0;

const between = http.createServer(async (request, response) => {
  response.setHeader("content-type", "application/json");
  if (!request.url.includes("/banners")) {
    const answer = await fetch(`http://localhost:8080${request.url}`);
    response.statusCode = answer.status;
    return response.end(Buffer.from(await answer.arrayBuffer()));
  }
  const mine = title;
  await wait(hold);
  response.end(JSON.stringify([{ title: mine, text: null, linkUrl: "/quote", linkLabel: null, image: null }]));
});
await new Promise((done) => between.listen(8199, "127.0.0.1", done));

const env = { ...process.env, NEXT_PUBLIC_API_URL: "http://127.0.0.1:8199/api/v1", NEXT_PUBLIC_SITE_URL: SITE, REVALIDATE_SECRET: secret };
rmSync(".cloudflare/state", { recursive: true, force: true });
execFileSync(process.execPath, [VITE, "build"], { env, stdio: ["ignore", "ignore", "inherit"] });
const website = spawn(process.execPath, [VITE, "preview", "--port", "3170", "--strictPort"], { env, stdio: "ignore" });

const see = async () => /OLDONE|NEWONE/.exec(await (await fetch(SITE)).text())?.[0];
const clear = async () => {
  const headers = { "content-type": "application/json", "x-revalidate-secret": secret };
  const { status } = await fetch(`${SITE}/api/revalidate`, { method: "POST", headers, body: '{"tags":["banner"]}' });
  if (status !== 200) throw new Error(`Clearing answered ${status}`);
};
let wrong = 0;
try {
  for (let i = 0; i < 60 && !(await fetch(`${SITE}/robots.txt`).then((r) => r.ok, () => false)); i++) await wait(500);
  await see();
  for (const round of [1, 2, 3]) {
    title = "OLDONE";
    await clear();
    await wait(300);
    hold = 6000;
    const late = see();
    await wait(1000);
    hold = 0;
    title = "NEWONE";
    await clear();
    await wait(3000);
    await clear();
    await late;
    await wait(1500);
    const seen = [await see(), await see()];
    if (seen.some((text) => text !== "NEWONE")) wrong++;
    console.log(`round ${round}: visitors see ${seen}`);
  }
} finally {
  website.kill();
  between.close();
}
console.log(wrong ? "WRONG: the late page stayed online" : "Right: the late page was not kept");
process.exit(wrong ? 1 : 0);
