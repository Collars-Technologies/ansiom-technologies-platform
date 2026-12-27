import { expect, type Page, test } from "@playwright/test";

export const isPhone = () => test.info().project.use.viewport!.width < 1024;

/** Both projects use the same server at the same time, so every record needs its own name. */
export const unique = (name: string) => `${name} ${test.info().project.name} ${Date.now().toString(36)}`;

export const saved = (page: Page, text: string | RegExp = "Saved") =>
  expect(page.getByRole("status").filter({ hasText: text }).last()).toBeVisible();

/** "Save" in a form of a list, "Save changes" in the editor of a machine or article. */
export const save = (page: Page) => page.getByRole("button", { name: /^Save( changes)?$/ }).click();

export const openTab = (page: Page, name: string) => page.getByRole("tab", { name }).click();

/** An action behind the "More actions" button of the editor. */
export async function more(page: Page, name: string) {
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name }).click();
}

/** The line that says whether everything is saved and on the website. */
export const state = (page: Page) => page.getByRole("region", { name: "Save and publish" }).getByRole("status");

export async function openMenu(page: Page) {
  if (isPhone()) await page.getByRole("button", { name: "Menu", exact: true }).click();
  return page.getByRole("navigation", { name: "Admin" });
}
