import { useLocale, useTranslations } from "next-intl";

/** Tells Hindi readers why a text is in English. */
export function EnglishNote({ shown }: { shown: string }) {
  const t = useTranslations("common");
  if (useLocale() === shown) return null;
  return <p className="mt-5 max-w-2xl rounded-2xl border border-line bg-surface px-5 py-3 text-sm">{t("englishOnly")}</p>;
}
