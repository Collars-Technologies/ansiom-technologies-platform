"use client";

import { useTranslations } from "next-intl";
import { buttonClass } from "@/components/ui/button";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("error");
  return (
    <section className="page section">
      <h1 className="text-h1">{t("title")}</h1>
      <p className="mt-5 text-lg">{t("text")}</p>
      <button type="button" onClick={retry} className={buttonClass("primary", "mt-8")}>
        {t("retry")}
      </button>
    </section>
  );
}
