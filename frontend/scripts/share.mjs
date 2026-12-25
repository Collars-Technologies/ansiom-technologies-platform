// Gives a temporary public link to the website that runs on this computer.
//   node scripts/share.mjs           public pages and forms only
//   node scripts/share.mjs --admin   also the admin panel, for people who have a sign-in
//   add --local to try the gateway on this computer only, without a public link
// The website and the backend must already be running. Both links can be open at the same time.
//
// Visitor -> Cloudflare -> this small gateway -> website (3010) or API (8080).
// Without --admin, the admin panel, sign-in and every other API address answer "404" through the
// link. Stop with Ctrl+C: the link then stops working.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import http from "node:http";

const ADMIN = process.argv.includes("--admin");
const LOCAL = process.argv.includes("--local");
const PORT = ADMIN ? 3181 : 3180;
/** Not "localhost": another program may answer there over IPv6. */
const HOST = "127.0.0.1";
const SITE = 3010;
const API = 8080;
const API_ADDRESS = `http://localhost:${API}/api/v1`;
const FILES = `http://localhost:${API}/media`;
/** As long as FILES, because Next.js pages contain texts with their length written in front. */
const FILES_ALIAS = "/photos-and-catalogues-link";
const FORMS = /^\/api\/v1\/(enquiries|newsletter(\/[a-z-]+)?)$/;
const PROGRAM = "C:\\Program Files (x86)\\cloudflared\\cloudflared.exe";

/** Port that may answer this request, or 0 when the address is not public. */
function target(method, url) {
  let path;
  try {
    path = decodeURIComponent(new URL(url, "http://x").pathname).toLowerCase().replace(/[\\/]+/g, "/");
  } catch {
    return 0;
  }
  if (ADMIN && path.startsWith("/api/v1/")) return API;
  if (FORMS.test(path)) return method === "POST" ? API : 0;
  // Photos and catalogues, which every page needs.
  if (path.startsWith(`${FILES_ALIAS}/`)) return method === "GET" || method === "HEAD" ? API : 0;
  if (/^\/api(\/|$)/.test(path) || (!ADMIN && /^\/admin(\/|$)/.test(path))) return 0;
  return method === "GET" || method === "HEAD" ? SITE : 0;
}

const server = http.createServer((req, res) => {
  const port = target(req.method, req.url);
  if (!port) return res.writeHead(404, { "content-type": "text/plain" }).end("Not found");

  const headers = { ...req.headers };
  // The real visitor's address, so that the limit on form messages counts per visitor.
  headers["x-forwarded-for"] = req.headers["cf-connecting-ip"] ?? "127.0.0.1";
  headers["x-forwarded-proto"] = "https";
  headers["x-forwarded-host"] = req.headers.host;
  delete headers.forwarded;
  if (port !== API || !ADMIN) delete headers.cookie;
  // Our own page is calling. Other websites keep their own origin and the API refuses them.
  if (headers.origin === `${LOCAL ? "http" : "https"}://${req.headers.host}`) headers.origin = `http://localhost:${SITE}`;

  // Pages and scripts contain addresses of this computer. Visitors need addresses of the link.
  const mayRewrite = port === SITE || (ADMIN && req.url.startsWith("/api/v1/"));
  if (mayRewrite) {
    delete headers["accept-encoding"];
    delete headers.range;
  }

  const onward = http.request({ host: HOST, port, method: req.method, path: req.url.replace(FILES_ALIAS, "/media"), headers }, (answer) => {
    const cookies = answer.headers["set-cookie"];
    if (cookies && !LOCAL) answer.headers["set-cookie"] = cookies.map((c) => (/;\s*secure/i.test(c) ? c : `${c}; Secure`));
    const text = /html|javascript|json|x-component/.test(answer.headers["content-type"] ?? "");
    if (!mayRewrite || !text) {
      res.writeHead(answer.statusCode, answer.headers);
      answer.pipe(res);
      return;
    }
    const parts = [];
    answer.on("data", (part) => parts.push(part));
    answer.on("end", () => {
      const body = Buffer.from(Buffer.concat(parts).toString("utf8").replaceAll(API_ADDRESS, "/api/v1").replaceAll(FILES, FILES_ALIAS));
      const out = { ...answer.headers, "content-length": body.length };
      delete out["transfer-encoding"];
      delete out.etag;
      res.writeHead(answer.statusCode, out).end(body);
    });
  });
  onward.on("error", () => {
    if (res.headersSent) res.destroy();
    else res.writeHead(502, { "content-type": "text/plain" }).end("The website is not running at the moment.");
  });
  res.on("close", () => onward.destroy());
  req.pipe(onward);
});

server.on("error", (problem) => {
  console.error(`The gateway could not start: ${problem.message}`);
  process.exit(1);
});
server.listen(PORT, HOST, () => {
  if (LOCAL) return console.log(`Open http://${HOST}:${PORT}${ADMIN ? "/admin" : ""} on this computer. Press Ctrl+C to stop.`);
  const program = existsSync(PROGRAM) ? PROGRAM : "cloudflared";
  const tunnel = spawn(program, ["tunnel", "--no-autoupdate", "--url", `http://127.0.0.1:${PORT}`], { windowsHide: true });
  let shown = false;
  tunnel.stderr.on("data", (text) => {
    const link = /https:\/\/[a-z0-9]+(-[a-z0-9]+)+\.trycloudflare\.com/.exec(String(text))?.[0];
    if (link && !shown) {
      shown = true;
      console.log(`\nShare this link: ${link}${ADMIN ? `\nAdmin panel:     ${link}/admin` : ""}\nIt can take up to 4 minutes before it opens.\nKeep this window open. Press Ctrl+C to stop sharing.\n`);
    } else if (/ ERR /.test(String(text))) console.error(String(text).trim());
  });
  tunnel.on("error", (problem) => {
    console.error(`cloudflared could not start: ${problem.message}`);
    process.exit(1);
  });
  tunnel.on("exit", (code) => process.exit(code ?? 1));
  process.on("SIGINT", () => tunnel.kill());
  process.on("SIGTERM", () => tunnel.kill());
});
