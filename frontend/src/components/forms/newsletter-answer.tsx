"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { postJson } from "@/lib/post";

/**
 * Finishes a link from a newsletter email. It asks for one click, because mail programs open links
 * by themselves to check them.
 */
export function NewsletterAnswer({ action }: { action: "confirm" | "unsubscribe" }) {
  const t = useTranslations("newsletter");
  const [result, setResult] = useState<"done" | "badLink" | "failed" | null>(null);

  async function send() {
    const token = new URLSearchParams(location.search).get("token");
    const status = token ? await postJson(`/newsletter/${action}`, { token }) : 400;
    setResult(status >= 200 && status < 300 ? "done" : status >= 400 && status < 500 ? "badLink" : "failed");
  }

  return (
    <>
      {result !== "done" && (
        <button type="button" onClick={send} className={buttonClass("primary")}>
          {t(action)}
        </button>
      )}
      <p role="status" className="mt-5 text-lg font-semibold text-ink">
        {result === "done" && t(action === "confirm" ? "confirmed" : "unsubscribed")}
        {(result === "badLink" || result === "failed") && t(result)}
      </p>
    </>
  );
}
