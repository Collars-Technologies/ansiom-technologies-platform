"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { doEarlyTap } from "@/components/ui/early-taps";

/** A running line of words. It has a pause button, because it never stops by itself. */
export function Marquee({ label, items }: { label: string; items: string[] }) {
  const t = useTranslations("common");
  const [paused, setPaused] = useState(false);
  const line = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="marquee-line flex shrink-0 items-center">
      {items.map((item) => (
        <li key={item} className="flex items-center font-display text-h3 font-bold whitespace-nowrap text-ink">
          <span className="px-6">{item}</span>
          <span aria-hidden="true" className="size-2 rounded-full bg-gold-500" />
        </li>
      ))}
    </ul>
  );
  return (
    <section ref={doEarlyTap} aria-label={label} className="flex items-center border-y border-line bg-white">
      <div className="flex flex-1 overflow-hidden py-5" data-paused={paused || undefined}>
        {line(false)}
        {line(true)}
        {line(true)}
      </div>
      <button
        type="button"
        onClick={() => setPaused(!paused)}
        aria-label={paused ? t("play") : t("pause")}
        className="marquee-button mr-3 ml-2 grid size-12 shrink-0 place-items-center rounded-full border border-control text-ink hover:border-blue-700 hover:text-blue-700"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-current">
          {paused ? <path d="M8 5v14l11-7z" /> : <path d="M7 5h4v14H7zM13 5h4v14h-4z" />}
        </svg>
      </button>
    </section>
  );
}
