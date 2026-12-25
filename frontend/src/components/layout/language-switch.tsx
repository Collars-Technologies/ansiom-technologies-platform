"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

export function LanguageSwitch() {
  const t = useTranslations("nav");
  const other = useLocale() === "en" ? "hi" : "en";
  return (
    <Link
      href={usePathname()}
      locale={other}
      hrefLang={other}
      lang={other}
      aria-label={t("languageLabel")}
      // A font already on the device, so English pages do not load the Hindi font for one word.
      className="flex min-h-12 items-center rounded-full px-3 [font-family:system-ui,sans-serif] font-semibold text-ink hover:text-blue-700"
    >
      {t("language")}
    </Link>
  );
}
