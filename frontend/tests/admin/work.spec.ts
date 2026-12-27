import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { API, enquiry, open, password, PEOPLE, signedIn, tokenFor } from "./backend";
import { isPhone, more, openMenu, openTab, save, saved, state, unique } from "./helpers";

const SITE = process.env.TEST_ORIGIN ?? "http://localhost:3010";

test.describe("signing in", () => {
  test("refuses a wrong password, opens the wanted page and signs out", async ({ page }) => {
    await page.goto("/admin/enquiries?status=NEW");
    await expect(page).toHaveURL(/\/admin\/login\?next=/);
    await page.getByLabel("Email").fill(PEOPLE.SALES.email);
    await page.getByLabel("Password").fill("not the password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(/wrong|password/i);
    await page.getByLabel("Password").fill(password());
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/admin\/enquiries\?status=NEW$/);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Enquiries" })).toBeVisible();
    await (await openMenu(page)).getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("never forwards to another website and stores no token", async ({ page }) => {
    await page.goto("/admin/login?next=//evil.example/admin");
    await page.getByLabel("Email").fill(PEOPLE.SALES.email);
    await page.getByLabel("Password").fill(password());
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(`${SITE}/admin`);
    const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
    expect(stored).not.toContain("eyJ");
  });

  test("a new user chooses a password from the email", async ({ page }) => {
    const email = `${unique("new").replaceAll(" ", "-")}@example.com`;
    await open(page, "/admin/users");
    await page.getByRole("button", { name: "New user" }).click();
    await page.getByLabel("Full name").fill("New Person");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Role").selectOption("CONTENT");
    await save(page);
    await saved(page);
    await page.goto(`/admin/reset-password?token=${await tokenFor(email)}`);
    const choose = async (repeat: string) => {
      await page.getByLabel(/^New password/).fill(password());
      await page.getByLabel("Repeat the password").fill(repeat);
      await page.getByRole("button", { name: "Save password" }).click();
    };
    await choose("something else");
    await expect(page.getByText("The two passwords are different.")).toBeVisible();
    await choose(password());
    await expect(page.getByText("Your password is saved.")).toBeVisible();
    // The link works only once.
    await page.reload();
    await choose(password());
    await expect(page.getByRole("main").getByRole("alert")).not.toBeEmpty();
  });

  test("an expired session is renewed without losing the click", async ({ page }) => {
    await open(page, "/admin/enquiries");
    let asked = 0;
    await page.route("**/api/v1/admin/newsletter?**", (route) => {
      if (route.request().method() === "OPTIONS" || asked++) return route.continue();
      const headers = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Credentials": "true" };
      return route.fulfill({ status: 401, headers, json: {} });
    });
    await (await openMenu(page)).getByRole("link", { name: "Newsletter" }).click();
    await expect(page.getByText("Nobody has signed up yet.")).toBeVisible();
    expect(asked).toBeGreaterThan(1);
  });
});

test("enquiry: find, change, assign, note, bin and bring back", async ({ page }) => {
  const name = unique("Kavita");
  await enquiry(name, { city: "Ajmer", message: "Two\nlines" });
  await open(page, "/admin/enquiries", "SALES");
  await page.getByLabel("Search").fill(name);
  const rows = page.getByRole("table").locator("tbody tr");
  await expect(rows).toHaveCount(1);
  await expect(rows.getByRole("link", { name: `Call ${name}` })).toHaveAttribute("href", "tel:+919876543210");
  await expect(rows.getByRole("link", { name: `WhatsApp ${name}` })).toHaveAttribute("href", /^https:\/\/wa\.me\/919876543210\?text=/);
  await rows.getByLabel(`Status of ${name}`).selectOption("CONTACTED");
  await saved(page, "Contacted");
  await rows.getByRole("link", { name, exact: true }).click();
  // The list has a filter with the same name, so wait for the enquiry itself.
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await page.getByLabel("Assigned to").selectOption({ label: PEOPLE.SALES.fullName });
  await saved(page);
  await page.getByLabel(/New note/).fill("Wants a video call");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Wants a video call" })).toContainText(PEOPLE.SALES.fullName);
  await page.getByRole("button", { name: "Move to bin" }).click();
  await expect(page.getByText("This enquiry is in the bin.")).toBeVisible();
  // Only a super admin may erase.
  await expect(page.getByRole("button", { name: "Erase for ever" })).toHaveCount(0);
  await page.getByRole("button", { name: "Bring back" }).click();
  await expect(page.getByLabel("Status")).toHaveValue("CONTACTED");
  // Going back keeps the search.
  await page.goBack();
  await expect(page.getByLabel("Search")).toHaveValue(name);
});

test("enquiries: change several at once, export and erase", async ({ page }) => {
  const name = unique("Group");
  for (const n of [1, 2, 3]) await enquiry(`${name} no ${n}`);
  await open(page, `/admin/enquiries?q=${encodeURIComponent(name)}`);
  const rows = page.getByRole("table").locator("tbody tr");
  await expect(rows).toHaveCount(3);
  await page.getByRole("button", { name: "Choose all on this page" }).click();
  await page.getByLabel("Set status").selectOption("QUOTED");
  await saved(page, "3 changed");
  await expect(page.getByLabel(`Status of ${name} no 1`)).toHaveValue("QUOTED");

  for (const ending of ["csv", "xlsx"]) {
    const button = page.getByRole("button", { name: ending === "csv" ? "Export CSV" : "Export Excel" });
    const [file] = await Promise.all([page.waitForEvent("download"), button.click()]);
    expect(file.suggestedFilename()).toMatch(new RegExp(`^enquiries-[\\d-]+\\.${ending}$`));
    const content = readFileSync(await file.path(), "utf8");
    if (ending === "csv") expect(content.match(new RegExp(name, "g"))).toHaveLength(3);
    else expect(content.startsWith("PK")).toBe(true);
  }

  await page.getByRole("button", { name: "Choose all on this page" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await expect(rows).toHaveCount(3);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No enquiry matches these filters.")).toBeVisible();
  await page.getByLabel("Folder").selectOption("deleted");
  await page.getByRole("link", { name: `${name} no 1`, exact: true }).click();
  await page.getByRole("button", { name: "Erase for ever" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Erase" }).click();
  await expect(page).toHaveURL(/deleted=true/);
});

test("machine: write, check, publish, specs, copy and archive", async ({ page }) => {
  const name = unique("Test Router");
  const slug = name.toLowerCase().replaceAll(" ", "-");
  await open(page, "/admin/machines", "CONTENT");
  await page.getByRole("link", { name: "New machine" }).click();
  await page.getByLabel("Category").selectOption({ index: 1 });
  const english = page.locator("section").filter({ has: page.getByRole("heading", { name: "English" }) });
  await english.getByLabel(/^Name/).fill(name);
  await expect(page.getByLabel("Web address")).toHaveValue(slug);
  await page.getByLabel("Web address").fill("Wrong Address");
  await save(page);
  await expect(page.getByLabel("Web address")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Use lowercase letters, numbers and single hyphens").first()).toBeVisible();
  await page.getByLabel("Web address").fill(slug);
  await save(page);
  await expect(page).toHaveURL(/\/admin\/machines\/\d+$/);
  await expect(page.getByText("Before publishing: Add an English summary")).toBeVisible();
  await expect(page.getByRole("button", { name: "Publish" })).toBeDisabled();

  await english.getByLabel("Summary").fill("A short summary.");
  await english.getByLabel("Description", { exact: true }).fill("A longer description.");
  await english.getByLabel(/^Title for Google/).fill("Test Router");
  await english.getByLabel(/^Description for Google/).fill("A machine for a test.");
  await save(page);
  await expect(page.getByRole("button", { name: "Publish" })).toBeEnabled();
  await page.getByRole("button", { name: "Publish" }).click();
  await saved(page, "Now on the website");
  expect((await fetch(`${API}/machines/${slug}`)).status).toBe(200);

  await openTab(page, "Specs");
  await page.getByRole("button", { name: "Add spec" }).click();
  const first = page.getByRole("listitem", { name: "spec 1" });
  const second = page.getByRole("listitem", { name: "spec 2" });
  await first.getByLabel("Name in English").fill("Spindle");
  await save(page);
  await expect(first.getByLabel("Value in English")).toHaveAttribute("aria-invalid", "true");
  await first.getByLabel("Value in English").fill("6 kW");
  await page.getByRole("button", { name: "Add spec" }).click();
  await second.getByLabel("Name in English").fill("Table");
  await second.getByLabel("Value in English").fill("3 m");
  await page.getByRole("button", { name: "Move up: spec 2" }).click();
  await save(page);
  await saved(page);
  await expect(state(page)).toHaveText(/^(All changes saved|Saved)/);
  await page.reload();
  await expect(first.getByLabel("Name in English")).toHaveValue("Table");

  // A second machine is made only after a clear yes, and never by saving.
  const original = new URL(page.url()).pathname;
  await more(page, "Duplicate machine");
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await expect(page).toHaveURL(new RegExp(`${original}\\b`));
  await more(page, "Duplicate machine");
  await page.getByRole("dialog").getByRole("button", { name: "Duplicate" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `${name} (copy)` })).toBeVisible();
  await expect(page.locator("#admin-main").getByText("Draft", { exact: true })).toBeVisible();
  await expect(page.getByText(`${slug}-copy`)).toBeVisible();
  expect((await fetch(`${API}/machines/${slug}-copy`)).status).toBe(404);
  await more(page, "Archive");
  await page.getByRole("dialog").getByRole("button", { name: "Archive" }).click();
  await expect(page.locator("#admin-main").getByText("Archived", { exact: true })).toBeVisible();
  // Only the main administrator may erase it.
  await page.getByRole("button", { name: "More actions" }).click();
  await expect(page.getByRole("menuitem", { name: "Back to draft" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Delete for ever" })).toHaveCount(0);
  const copy = new URL(page.url()).pathname;
  await open(page, copy, "SUPER_ADMIN");
  await more(page, "Delete for ever");
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/admin\/machines$/);
  await expect(page.getByRole("link", { name: "New machine" })).toBeVisible();
  await page.goto(copy);
  await expect(page.getByText(/not found|does not exist|no longer/i).first()).toBeVisible();
});

/** Tests run side by side, and two copies at the same moment want the same address. The refused one asks again. */
function duplicate(content: Awaited<ReturnType<typeof signedIn>>, source: number) {
  const copy = () => content<{ id: number }>(`/admin/machines/${source}/duplicate`, "POST");
  return copy().catch(copy).catch(copy);
}

test("machine: one .glb upload sets the 3D model, and hotspots are placed by a click", async ({ page }) => {
  const content = await signedIn("CONTENT");
  const machines = await content<{ items: { id: number; slug: string }[] }>("/admin/machines?size=100");
  const source = machines.items.find((machine) => machine.slug === "5-axis-stone-bridge-saw")!;
  const { id } = await duplicate(content, source.id);
  await open(page, `/admin/machines/${id}?tab=files`, "CONTENT");
  await page.getByRole("button", { name: "Add 3D model" }).click();
  const dialog = page.getByRole("dialog", { name: "Choose: 3D model" });
  await dialog.getByLabel("We own this file or may use it").check();
  await dialog.getByLabel("Upload: 3D model").setInputFiles("public/models/bridge-saw.glb");
  await saved(page);
  await expect(page.getByText("bridge-saw.glb")).toBeVisible();

  await openTab(page, "3D hotspots");
  await page.getByRole("button", { name: "Add hotspot" }).click();
  await page.getByLabel("Title in English").fill("Blade");
  // The mark for unsaved changes must not make the page wider than the phone.
  const { width } = page.viewportSize()!;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await page.getByRole("button", { name: "Place on the model" }).click();
  const canvas = page.locator("[data-placer] canvas");
  await expect(canvas).toBeVisible({ timeout: 30_000 });
  await expect(async () => {
    await canvas.click();
    await expect(page.getByLabel("Place Y (metres)")).not.toHaveValue("0", { timeout: 1000 });
  }).toPass();
  await save(page);
  await saved(page);
  type Stored = { hotspots: { titleEn: string; posY: number }[]; media: { role: string }[] };
  await expect.poll(async () => (await content<Stored>(`/admin/machines/${id}`)).hotspots[0]?.titleEn).toBe("Blade");
  const stored = await content<Stored>(`/admin/machines/${id}`);
  expect(stored.media.filter((file) => file.role === "MODEL_3D")).toHaveLength(1);
  expect(stored.hotspots[0]!.posY).toBeGreaterThan(0);
});

test.describe("editing a published machine", () => {
  type Stored = { id: number; version: number; slug: string; status: string; translations: { en: { name: string } }; specs: { valueEn: string }[] };

  /** A published machine of its own for each test. */
  async function published() {
    const content = await signedIn("CONTENT");
    const { items } = await content<{ items: (Stored & { path: string })[] }>("/admin/machines?size=100");
    const source = items.find((machine) => machine.slug === "5-axis-stone-bridge-saw")!;
    const { id } = await duplicate(content, source.id);
    return { content, stored: () => content<Stored>(`/admin/machines/${id}`), machine: await content<Stored>(`/admin/machines/${id}/publish`, "POST") };
  }

  test("one button saves the typed changes of every tab, and nothing is lost between tabs", async ({ page }) => {
    const { machine, stored } = await published();
    await open(page, `/admin/machines/${machine.id}`, "CONTENT");
    await expect(page.getByText(`Machine ID ${machine.id}`)).toBeVisible();
    await expect(page.getByRole("link", { name: "View live website" })).toHaveAttribute("target", "_blank");
    await expect(page.getByRole("button", { name: "Publish" })).toHaveCount(0);
    await expect(page.getByLabel("Web address")).toHaveCount(0);
    await expect(state(page)).toHaveText("All changes saved");
    const name = page.locator("section").filter({ has: page.getByRole("heading", { name: "English" }) }).getByLabel(/^Name/);
    const changed = `${machine.translations.en.name} new`;
    await name.fill(changed);
    await expect(state(page)).toHaveText("Unsaved changes");
    await openTab(page, "Specs");
    await page.getByLabel("Value in English").first().fill("Changed 99");
    await openTab(page, "Texts");
    await expect(name).toHaveValue(changed);
    await save(page);
    await saved(page);
    const now = await stored();
    expect(now).toMatchObject({ id: machine.id, slug: machine.slug, status: "PUBLISHED" });
    expect(now.translations.en.name).toBe(changed);
    expect(now.specs[0]!.valueEn).toBe("Changed 99");
    // Saving again must not fail because of an old version number.
    await name.fill(`${changed} twice`);
    await page.keyboard.press("Control+s");
    await expect.poll(async () => (await stored()).translations.en.name).toBe(`${changed} twice`);
  });

  test("a failed save says so, keeps the text and works again", async ({ page }) => {
    const { machine, stored } = await published();
    await open(page, `/admin/machines/${machine.id}?tab=specs`, "CONTENT");
    await page.getByLabel("Value in English").first().fill("Changed 77");
    await page.route("**/admin/machines/*/specs", (route) => route.abort());
    await save(page);
    await expect(state(page)).toHaveText("Save failed");
    await expect(page.getByLabel("Value in English").first()).toHaveValue("Changed 77");
    expect((await stored()).specs[0]!.valueEn).not.toBe("Changed 77");
    await page.unroute("**/admin/machines/*/specs");
    await page.getByRole("button", { name: "Retry" }).click();
    await saved(page);
    expect((await stored()).specs[0]!.valueEn).toBe("Changed 77");
  });

  test("a double click saves once, and an older version never overwrites a newer one", async ({ page }) => {
    const { machine, stored, content } = await published();
    await open(page, `/admin/machines/${machine.id}?tab=specs`, "CONTENT");
    let sent = 0;
    page.on("request", (request) => request.method() === "PUT" && sent++);
    const value = page.getByLabel("Value in English").first();
    await value.fill("Mine");
    await page.getByRole("button", { name: "Save changes" }).dblclick();
    await saved(page);
    await expect(state(page)).not.toHaveText("Saving changes…");
    expect(sent).toBe(1);

    const now = await stored();
    await content(`/admin/machines/${machine.id}/points`, "PUT", { version: now.version, items: [] });
    await value.fill("Mine again");
    await save(page);
    await expect(state(page)).toHaveText(/somebody else/);
    expect((await stored()).specs[0]!.valueEn).toBe("Mine");
    await page.getByRole("button", { name: "Load newest" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Load" }).click();
    await expect(value).toHaveValue("Mine");
    await expect(state(page)).toHaveText(/^(All changes saved|Saved)/);
  });

  test("the Back button asks before unsaved text is lost", async ({ page }) => {
    const { machine } = await published();
    await open(page, "/admin/machines", "CONTENT");
    await page.getByLabel("Search").fill(machine.slug);
    await page.getByRole("link", { name: /^Edit: / }).last().click();
    await openTab(page, "Specs");
    const value = page.getByLabel("Value in English").first();
    await value.fill("Not saved");
    await page.goBack();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
    await expect(value).toHaveValue("Not saved");
    await page.goBack();
    await page.getByRole("dialog").getByRole("button", { name: "Leave" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Machines" })).toBeVisible();
  });

  test("the address changes only through its own action", async ({ page }) => {
    const { machine, stored } = await published();
    await open(page, `/admin/machines/${machine.id}`, "CONTENT");
    await more(page, "Change web address");
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(/place in Google/)).toBeVisible();
    const input = dialog.getByRole("textbox");
    await input.fill("5-axis-stone-bridge-saw");
    await dialog.getByRole("button", { name: "Change address" }).click();
    await expect(dialog.getByRole("alert")).not.toBeEmpty();
    const slug = unique("moved").replaceAll(" ", "-");
    await input.fill(slug);
    await dialog.getByRole("button", { name: "Change address" }).click();
    await saved(page, "Address changed");
    expect((await stored()).slug).toBe(slug);
    const redirects = (await (await fetch(`${API}/redirects`)).json()) as { from: string; to: string }[];
    expect(redirects.find(({ from }) => from.endsWith(`/${machine.slug}`))?.to).toContain(slug);
    // The next ordinary save must work with the new address.
    await page.getByLabel("Model code").fill("M-1");
    await save(page);
    await expect.poll(async () => (await stored()) as object).toMatchObject({ slug, modelCode: "M-1" });
    // Nothing on the page may stick out sideways on a phone.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
});

test("article: the editor formats text, links safely and warns before leaving", async ({ page }) => {
  const title = unique("Test article");
  await open(page, "/admin/blog/new", "CONTENT");
  await page.getByLabel("Category").selectOption({ index: 1 });
  const titleField = page.getByLabel(/^Title \(needed\)/);
  await titleField.fill(title);
  const tools = page.getByRole("toolbar").first();
  await page.getByRole("textbox", { name: "Text", exact: true }).first().click();
  await tools.getByRole("button", { name: "Heading", exact: true }).click();
  await page.keyboard.type("First part");
  await page.keyboard.press("Enter");
  await tools.getByRole("button", { name: "Bold" }).click();
  await page.keyboard.type("strong");
  await page.keyboard.press("Shift+Home");
  await tools.getByRole("button", { name: "Link" }).click();
  await page.getByLabel("Link address").fill("javascript:alert(1)");
  await expect(page.getByRole("button", { name: "Set link" })).toBeDisabled();
  await page.getByLabel("Link address").fill("/machines");
  await page.keyboard.press("Enter");
  await save(page);
  await expect(page).toHaveURL(/\/admin\/blog\/\d+$/);
  await expect(page.locator(".prose h2")).toHaveText("First part");
  const id = page.url().split("/").at(-1);
  const content = await signedIn("CONTENT");
  const stored = await content<{ translations: { en: { bodyHtml: string } } }>(`/admin/blog/posts/${id}`);
  expect(stored.translations.en.bodyHtml).toContain("<h2>First part</h2>");
  expect(stored.translations.en.bodyHtml).toContain("<strong>strong</strong>");
  expect(stored.translations.en.bodyHtml).toContain('href="/machines"');

  await titleField.fill(`${title} changed`);
  const back = page.getByRole("link", { name: "← Blog posts" });
  await back.click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await expect(titleField).toHaveValue(`${title} changed`);
  await back.click();
  await page.getByRole("dialog").getByRole("button", { name: "Leave" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Blog posts" })).toBeVisible();
});

test("simple lists: add, check, edit and delete", async ({ page }) => {
  const from = `/${unique("old").replaceAll(" ", "-")}`;
  await open(page, "/admin/redirects", "CONTENT");
  await page.getByRole("button", { name: "New redirect" }).click();
  await page.getByLabel("Old address").fill(from);
  await page.getByLabel("New address").fill("javascript:alert(1)");
  await save(page);
  await expect(page.getByLabel("New address")).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("New address").fill("/machines");
  await save(page);
  await page.getByRole("button", { name: `Edit: ${from}` }).click();
  await page.getByLabel("New address").fill("/about");
  await save(page);
  const row = page.getByRole("table").locator("tbody tr").filter({ hasText: from });
  await expect(row).toContainText("/about");
  await page.getByRole("button", { name: `Delete: ${from}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(row).toHaveCount(0);
});

test("order: moving a division changes the website", async ({ page }) => {
  test.skip(isPhone(), "Changes a list that both projects share");
  await open(page, "/admin/divisions", "CONTENT");
  const first = page.getByRole("table").locator("tbody tr").first();
  await expect(first).toBeVisible();
  const before = await first.innerText();
  await first.getByRole("button", { name: /^Move down/ }).click();
  await saved(page, "Order saved");
  await expect.poll(() => first.innerText()).not.toBe(before);
  const listed = (await (await fetch(`${API}/divisions`)).json()) as { name: string }[];
  expect(await first.innerText()).toContain(listed[0]!.name);
});

test("contact details are checked and stored in one form", async ({ page }) => {
  test.skip(isPhone(), "Changes settings that both projects share");
  await open(page, "/admin/settings");
  await page.getByLabel("Phone").fill("12");
  await save(page);
  await expect(page.getByLabel("Phone")).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("Phone").fill("098765 43210");
  await save(page);
  await saved(page);
  await expect(page.getByLabel("Phone")).toHaveValue("+919876543210");
});

test("two people editing the same record do not overwrite each other", async ({ page }) => {
  const content = await signedIn("CONTENT");
  const slug = unique("author").replaceAll(" ", "-");
  const made = await content<{ id: number; version: number }>("/admin/blog/authors", "POST", { slug, name: slug });
  await open(page, "/admin/blog-authors", "CONTENT");
  await page.getByRole("button", { name: `Edit: ${slug}` }).click();
  await content(`/admin/blog/authors/${made.id}`, "PUT", { slug, name: `${slug} by someone else`, version: made.version });
  await page.getByLabel(/^Name/).fill("Mine");
  await save(page);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Someone else changed this record");
});
