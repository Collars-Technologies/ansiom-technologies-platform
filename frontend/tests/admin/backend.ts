import { execFileSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";

export const API = `http://localhost:${process.env.TEST_API_PORT ?? 8081}/api/v1`;
const MAIL = `http://localhost:${process.env.TEST_MAIL_PORT ?? 8026}/api/v1`;

export const PEOPLE = {
  SUPER_ADMIN: { email: "super@example.com", fullName: "Administrator" },
  SALES: { email: "sales@example.com", fullName: "Sales Person" },
  CONTENT: { email: "content@example.com", fullName: "Content Person" },
} as const;
export type Role = keyof typeof PEOPLE;
export const password = () => process.env.TEST_SECRET!;

export function compose(...args: string[]): string {
  return execFileSync("docker", ["compose", "-f", "tests/admin/docker-compose.yml", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

export const sql = (statement: string) =>
  compose("exec", "-T", "db", "psql", "-qAt", "-U", "ansiom", "-d", "ansiom", "-c", statement).trim();

export async function send<T>(path: string, method: string, body?: unknown, token?: string): Promise<T> {
  const response = await fetch(API + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path} answered ${response.status}: ${text}`);
  return (text ? JSON.parse(text) : undefined) as T;
}

/** A client that is signed in with the given role. */
export async function signedIn(role: Role) {
  const { accessToken } = await send<{ accessToken: string }>("/auth/login", "POST", { email: PEOPLE[role].email, password: password() });
  return <T = unknown>(path: string, method = "GET", body?: unknown) => send<T>(path, method, body, accessToken);
}

/** The secret in the link of the newest email to this address. */
export async function tokenFor(email: string): Promise<string> {
  let token = "";
  const look = async () => {
    const answer = await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const { messages } = (await answer.json()) as { messages: { ID: string }[] };
    if (!messages[0]) return "";
    const mail = (await (await fetch(`${MAIL}/message/${messages[0].ID}`)).json()) as { Text: string; HTML: string };
    token = /reset-password\?token=([\w-]+)/.exec(mail.Text + mail.HTML)?.[1] ?? "";
    return token;
  };
  await expect.poll(look, { timeout: 20_000 }).not.toBe("");
  return token;
}

/** Signs the browser in without the form and opens a page of the panel. */
export async function open(page: Page, path: string, role: Role = "SUPER_ADMIN") {
  const response = await page.request.post(`${API}/auth/login`, { data: { email: PEOPLE[role].email, password: password() } });
  expect(response.ok()).toBe(true);
  await page.goto(path);
  await expect(page.locator("#admin-main h1")).toBeVisible();
}

export const enquiry = (name: string, more: object = {}) =>
  send<{ reference: string }>("/enquiries", "POST", { name, phone: "+919876543210", consent: true, locale: "en", ...more });
