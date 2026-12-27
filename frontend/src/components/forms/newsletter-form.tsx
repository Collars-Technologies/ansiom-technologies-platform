"use client";

import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { postJson } from "@/lib/post";
import { useReady } from "@/lib/use-ready";

export function NewsletterForm() {
  const ready = useReady();
  const t = useTranslations("newsletter");
  const form = useTranslations("form");
  const locale = useLocale();
  const [state, setState] = useState<"ready" | "sending" | "done" | "failed" | "wrong">("ready");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email")).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setState("wrong");
    setState("sending");
    const status = await postJson("/newsletter/subscribe", { email, locale, website: data.get("website") });
    setState(status === 400 ? "wrong" : status >= 200 && status < 300 ? "done" : "failed");
  }

  return (
    <form method="post" noValidate onSubmit={onSubmit}>
      <Field id="newsletter-email" label={t("email")} error={state === "wrong" ? form("emailWrong") : undefined}>
        <Input
          id="newsletter-email"
          name="email"
          type="email"
          autoComplete="email"
          maxLength={254}
          required
          aria-invalid={state === "wrong" || undefined}
          aria-describedby={state === "wrong" ? "newsletter-email-error" : undefined}
        />
      </Field>
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label>
          Website <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <button type="submit" disabled={!ready} aria-disabled={state === "sending"} className={buttonClass("primary", "mt-4")}>
        {t("submit")}
      </button>
      <p role="status" className="mt-3 font-semibold text-ink">
        {state === "done" && t("done")}
        {state === "failed" && t("failed")}
      </p>
    </form>
  );
}
