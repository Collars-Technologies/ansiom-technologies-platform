import { expect, test } from "@playwright/test";
import { API, compose, open } from "../admin/backend";
import { apiIsUp, restartApi, shows, slugFor, visit } from "./helpers";
import { signedIn } from "../admin/backend";


test("visitors keep the website while the server is away, and a wrong address is still a 404", async ({ page }) => {
  // An edit clears many pages. The website must rebuild them itself, before the server falls asleep.
  const admin = await signedIn("SUPER_ADMIN");
  const settings = await admin<Record<string, string>>("/admin/settings");
  await admin("/admin/settings", "PUT", settings);
  await new Promise((done) => setTimeout(done, 45_000));
  compose("stop", "-t", "2", "api");
  try {
    for (const path of ["/", "/hi", "/machines", "/machines/stone-cnc/double-head-stone-engraving-cnc", "/contact", "/blog"]) {
      expect((await visit(path)).status, path).toBe(200);
    }
    await page.goto("/machines/stone-cnc/never-heard-of-it");
    await expect(page.locator("h1")).toBeVisible();
  } finally {
    await restartApi();
  }
  expect((await visit("/machines/stone-cnc/also-unknown")).status).toBe(404);
});

test("the panel explains an outage, keeps what was typed and works again afterwards", async ({ page }) => {
  await open(page, "/admin/blog-authors", "CONTENT");
  await page.getByRole("button", { name: /^New / }).click();
  const slug = slugFor("author");
  await page.getByLabel(/^Name/).fill(slug);
  compose("stop", "-t", "2", "api");
  try {
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("No connection to the server");
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toHaveCount(0);
    await expect(page.getByLabel(/^Name/)).toHaveValue(slug);
    // Reloading during the outage shows a message, not an empty page or the sign-in form.
    await page.context().newPage().then(async (other) => {
      await other.goto("/admin/machines");
      await expect(other.getByText(/No connection|try again/i).first()).toBeVisible({ timeout: 40_000 });
      await other.close();
    });
  } finally {
    await restartApi();
  }
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
});

test("the API reports a lost database and recovers by itself", async () => {
  compose("pause", "db");
  try {
    const answer = await fetch(`${API}/settings`, { signal: AbortSignal.timeout(60_000) }).then((r) => r.status, () => 0);
    expect(answer).not.toBe(200);
  } finally {
    compose("unpause", "db");
  }
  await apiIsUp();
  await expect.poll(() => fetch(`${API}/settings`).then((r) => r.status, () => 0), { timeout: 60_000 }).toBe(200);
});

test("connections cut by the database, as after a pause on Neon, are replaced without an error", async () => {
  compose("exec", "-T", "db", "psql", "-qAt", "-U", "ansiom", "-d", "ansiom", "-c", "select pg_terminate_backend(pid) from pg_stat_activity where pid <> pg_backend_pid() and usename = 'ansiom'");
  // Neon only cuts connections that nobody used for minutes. The pool trusts one used in the last half second.
  await new Promise((done) => setTimeout(done, 1000));
  const answers = await Promise.all(Array.from({ length: 20 }, () => fetch(`${API}/machines?size=100`).then((r) => r.status)));
  expect(answers).toEqual(Array(20).fill(200));
});

test("an empty catalogue shows a helpful page instead of an error", async () => {
  const content = await signedIn("CONTENT");
  const { items } = await content<{ items: { id: number; status: string }[] }>("/admin/machines?size=100");
  const live = items.filter((m) => m.status === "PUBLISHED");
  for (const { id } of live) await content(`/admin/machines/${id}/unpublish`, "POST");
  try {
    await shows("/machines", "double-head-stone-engraving-cnc", false);
    for (const path of ["/", "/machines", "/machines/stone-cnc", "/industries", "/quote"]) expect((await visit(path)).status, path).toBe(200);
  } finally {
    for (const { id } of live) await content(`/admin/machines/${id}/publish`, "POST");
  }
  await shows("/machines", "double-head-stone-engraving-cnc");
});
