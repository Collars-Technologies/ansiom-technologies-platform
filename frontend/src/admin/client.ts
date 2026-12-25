import { API_URL } from "@/lib/site";
import type { Profile } from "./types";

/**
 * Talks to the admin API. The access token lives only in this variable, never in browser storage,
 * so a script injected elsewhere cannot read it. After a reload the HttpOnly cookie brings a new one.
 */
let token: string | null = null;
let whenSignedOut: () => void = () => {};
/** Long enough for a sleeping server on a free plan to wake up. */
const TIMEOUT_MS = 150_000;

export interface Session {
  accessToken: string;
  user: Profile;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Messages by field name, such as "translations.en.name". */
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export const onSignedOut = (action: () => void) => {
  whenSignedOut = action;
};

/** For uploads, which cannot use the functions below. */
export const authorization = () => `Bearer ${token}`;

export const keepSession = (session: Session | null) => {
  token = session?.accessToken ?? null;
};

interface Problem {
  title?: string;
  detail?: string;
  errors?: { field: string | null; message: string }[];
}

/** Turns an error answer of the API into a message for people. */
export function errorOf(status: number, body: Problem | null): ApiError {
  const fields: Record<string, string> = {};
  for (const { field, message } of body?.errors ?? []) {
    if (field) fields[field.replace(/\[([^\]]+)\]/g, ".$1")] = message;
  }
  const first = body?.errors?.[0]?.message;
  const title = body?.detail ?? body?.title ?? `The server answered ${status}`;
  return new ApiError(status, status === 400 && first ? `Please check the form: ${first}` : title, fields);
}

const toError = async (response: Response) => errorOf(response.status, (await response.json().catch(() => null)) as Problem | null);

const send = (path: string, init: RequestInit) =>
  fetch(API_URL + path, { credentials: "include", signal: AbortSignal.timeout(TIMEOUT_MS), ...init }).catch(() => {
    throw new ApiError(0, "No connection to the server. Please try again.");
  });

let refreshing: Promise<Session | null> | null = null;

/**
 * Gets a new access token. A refresh cookie works only once and using an old one signs everybody out,
 * so the browser lock makes all open tabs take turns.
 */
export function refresh(): Promise<Session | null> {
  const ask = async () => {
    const response = await send("/auth/refresh", { method: "POST" });
    if (response.status >= 500 || response.status === 429) throw await toError(response);
    // Always read the answer. An unread one keeps the connection busy until the time limit.
    const text = await response.text();
    const session = response.ok ? (JSON.parse(text) as Session) : null;
    keepSession(session);
    return session;
  };
  refreshing ??= (navigator.locks ? navigator.locks.request("admin-refresh", ask) : ask()).finally(() => {
    refreshing = null;
  }) as Promise<Session | null>;
  return refreshing;
}

async function call(path: string, method: string, body?: unknown): Promise<Response> {
  const attempt = () =>
    send(path, {
      method,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  let response = await attempt();
  if (response.status === 401 && !path.startsWith("/auth/login")) {
    if (await refresh()) {
      await response.text();
      response = await attempt();
    }
    if (response.status === 401) whenSignedOut();
  }
  if (!response.ok) throw await toError(response);
  return response;
}

async function json<T>(path: string, method: string, body?: unknown): Promise<T> {
  const text = await (await call(path, method, body)).text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  get: <T>(path: string) => json<T>(path, "GET"),
  post: <T>(path: string, body?: unknown) => json<T>(path, "POST", body),
  put: <T>(path: string, body: unknown) => json<T>(path, "PUT", body),
  patch: <T>(path: string, body: unknown) => json<T>(path, "PATCH", body),
  remove: (path: string) => json<void>(path, "DELETE"),
};

/** Saves an export. It needs the access token, so a plain link would not work. */
export async function download(path: string, name: string) {
  const blob = await (await call(path, "GET")).blob();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong");
