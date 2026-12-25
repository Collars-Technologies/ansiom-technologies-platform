import { API_URL } from "./site";

/** Sends JSON to the API and returns the status code, or 0 when there was no answer. */
export async function postJson(path: string, body: unknown): Promise<number> {
  try {
    const response = await fetch(API_URL + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    return response.status;
  } catch {
    return 0;
  }
}
