"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { buttonClass } from "@/components/ui/button";

/** The toolpath runs in and becomes a tick. */
export function EnquiryDone({ reference, onAgain }: { reference: string; onAgain: () => void }) {
  const t = useTranslations("form");
  const title = useRef<HTMLHeadingElement>(null);
  // Moves screen readers and the view to the result.
  useEffect(() => title.current?.focus(), []);
  return (
    <div className="rounded-card border border-line bg-white p-8 text-center shadow-raised sm:p-12">
      <svg viewBox="0 0 240 120" aria-hidden="true" className="mx-auto w-60">
        <circle cx="120" cy="60" r="50" className="rise fill-surface" />
        <path className="toolpath" pathLength={1} strokeWidth={8} d="M4 60H80l28 28 48-56h80" />
      </svg>
      <h2 ref={title} tabIndex={-1} className="mt-6 text-h2 outline-none">
        {t("doneTitle")}
      </h2>
      <p className="mx-auto mt-3 max-w-md">{t("doneText")}</p>
      <p className="mt-3 font-display text-h3 font-bold text-ink tabular-nums">{reference}</p>
      <button type="button" onClick={onAgain} className={buttonClass("outline", "mt-8")}>
        {t("again")}
      </button>
    </div>
  );
}
