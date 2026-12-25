/** Google Analytics runs only after the visitor allows it. Never pass names, phones or messages. */
const KEY = "at-analytics";
const CHANGED = "at-analytics-changed";

export type Choice = "yes" | "no" | null;

type Gtag = (command: "js" | "config" | "event", target: string | Date, values?: Record<string, string>) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

export function readChoice(): Choice {
  try {
    const stored = localStorage.getItem(KEY);
    return stored === "yes" || stored === "no" ? stored : null;
  } catch {
    return "no"; // Without storage we could not remember a refusal, so do not ask or count.
  }
}

export function saveChoice(choice: "yes" | "no"): void {
  localStorage.setItem(KEY, choice);
  window.dispatchEvent(new Event(CHANGED));
}

export function onChoice(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  return () => window.removeEventListener(CHANGED, listener);
}

export function track(event: "generate_lead" | "call_click" | "whatsapp_click", values?: Record<string, string>): void {
  window.gtag?.("event", event, values);
}
