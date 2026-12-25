import { expect, type Page, test } from "@playwright/test";

export const isPhone = () => test.info().project.use.viewport!.width < 1024;

/** Both projects use the same server at the same time, so every record needs its own name. */
export const unique = (name: string) => `${name} ${test.info().project.name} ${Date.now().toString(36)}`;

export const saved = (page: Page, text = "Saved") =>
  expect(page.getByRole("status").filter({ hasText: text }).last()).toBeVisible();

export const save = (page: Page) => page.getByRole("button", { name: "Save", exact: true }).click();

export async function openMenu(page: Page) {
  if (isPhone()) await page.getByRole("button", { name: "Menu", exact: true }).click();
  return page.getByRole("navigation", { name: "Admin" });
}
