import { readPhone } from "./phone";
import { API_URL } from "./site";
import { recallVisit } from "./visit";

/** Long enough for a sleeping server on a free plan to wake up. */
const TIMEOUT_MS = 150_000;

/** Fields that can show an error. "fieldWrong" is the general message for the others. */
export type FieldName = "name" | "phone" | "email" | "city" | "machine" | "material" | "message" | "consent";
export type ErrorKey = "nameMissing" | "phoneMissing" | "phoneWrong" | "emailWrong" | "consentMissing" | "fieldWrong";
export type FieldErrors = Partial<Record<FieldName, ErrorKey>>;

export type Outcome =
  | { kind: "done"; reference: string }
  | { kind: "invalid"; errors: FieldErrors }
  | { kind: "tooMany" }
  | { kind: "failed" };

const text = (data: FormData, name: string) => String(data.get(name) ?? "").trim();

export function checkEnquiry(data: FormData): FieldErrors {
  const errors: FieldErrors = {};
  const phone = text(data, "phone");
  const email = text(data, "email");
  if (!text(data, "name")) errors.name = "nameMissing";
  if (!phone.replace(/\D/g, "").replace(/^91$/, "")) errors.phone = "phoneMissing";
  else if (!readPhone(phone)) errors.phone = "phoneWrong";
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "emailWrong";
  if (!data.get("consent")) errors.consent = "consentMissing";
  return errors;
}

const SERVER_ERRORS: Partial<Record<FieldName, ErrorKey>> = {
  name: "nameMissing",
  phone: "phoneWrong",
  email: "emailWrong",
  consent: "consentMissing",
};

/** Turns the API's list of wrong fields into our own texts, in the visitor's language. */
export function serverErrors(body: unknown): FieldErrors {
  const list = (body as { errors?: { field: string }[] } | null)?.errors ?? [];
  const known: FieldName[] = ["name", "phone", "email", "city", "machine", "material", "message", "consent"];
  const wrong = known.filter((name) => list.some((e) => e.field === name));
  return Object.fromEntries(wrong.map((name) => [name, SERVER_ERRORS[name] ?? "fieldWrong"]));
}

let woken = false;

/** On a free plan the server sleeps after quiet minutes. Wakes it while the visitor is still typing. */
export function wakeServer() {
  if (woken) return;
  woken = true;
  fetch(`${API_URL}/settings`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    .then((response) => response.text())
    .catch(() => {
      woken = false;
    });
}

/** {@code key} stays the same when the same form is sent again, so a retry is never stored twice. */
export async function sendEnquiry(data: FormData, locale: string, key: string): Promise<Outcome> {
  const body = {
    ...recallVisit(),
    name: text(data, "name"),
    phone: readPhone(text(data, "phone")),
    email: text(data, "email"),
    city: text(data, "city"),
    machine: text(data, "machine"),
    material: text(data, "material"),
    message: text(data, "message"),
    consent: data.get("consent") !== null,
    website: text(data, "website"),
    sourcePage: location.pathname.slice(0, 500),
    locale,
  };
  try {
    const response = await fetch(`${API_URL}/enquiries`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const answer: unknown = await response.json().catch(() => null);
    if (response.ok) return { kind: "done", reference: (answer as { reference: string }).reference };
    if (response.status === 429) return { kind: "tooMany" };
    const errors = serverErrors(answer);
    return Object.keys(errors).length > 0 ? { kind: "invalid", errors } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}
