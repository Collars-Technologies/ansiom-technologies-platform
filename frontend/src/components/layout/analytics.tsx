"use client";

import { useTranslations } from "next-intl";
import Script from "next/script";
import { useEffect, useSyncExternalStore } from "react";
import { buttonClass } from "@/components/ui/button";
import { type Choice, onChoice, readChoice, saveChoice, track } from "@/lib/analytics";

/** Asks once, then loads Google Analytics only for visitors who said yes. */
export function Analytics({ id }: { id: string }) {
  const t = useTranslations("analytics");
  const choice = useSyncExternalStore<Choice | "unknown">(onChoice, readChoice, () => "unknown");

  useEffect(() => {
    if (choice !== "yes") return;
    const onClick = (e: MouseEvent) => {
      const href = (e.target as Element).closest("a")?.href ?? "";
      if (href.startsWith("tel:")) track("call_click");
      if (href.startsWith("https://wa.me/")) track("whatsapp_click");
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [choice]);

  if (choice === "yes") {
    return (
      <>
        <Script id="ga-start" strategy="lazyOnload">
          {`window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag("js",new Date());gtag("config",${JSON.stringify(id)});`}
        </Script>
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`} strategy="lazyOnload" />
      </>
    );
  }
  if (choice !== null) return null;
  return (
    <section
      aria-label={t("label")}
      className="rise fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 rounded-2xl border border-line bg-white p-5 shadow-raised sm:right-auto sm:max-w-md lg:bottom-5"
    >
      <p>{t("text")}</p>
      <div className="mt-4 flex gap-3">
        <button type="button" onClick={() => saveChoice("yes")} className={buttonClass("primary")}>
          {t("accept")}
        </button>
        <button type="button" onClick={() => saveChoice("no")} className={buttonClass("outline")}>
          {t("decline")}
        </button>
      </div>
    </section>
  );
}
