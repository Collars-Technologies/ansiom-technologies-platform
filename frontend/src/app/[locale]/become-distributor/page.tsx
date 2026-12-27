import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageIntro } from "@/components/ui/page-intro";
import { QuoteSection } from "@/components/ui/quote-section";
import { readLocale } from "@/i18n/locale";
import { getSettings } from "@/lib/api";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await readLocale(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({
    locale,
    path: "/become-distributor",
    title: t("distributorTitle"),
    description: t("distributorDescription"),
  });
}

export default async function DistributorPage({ params }: Props) {
  const locale = await readLocale(params);
  const [t, common, footer, settings] = await Promise.all([
    getTranslations({ locale, namespace: "distributor" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "footer" }),
    getSettings(),
  ]);
  const trail = [
    { name: common("home"), path: "/" },
    { name: footer("distributor"), path: "/become-distributor" },
  ];
  return (
    <>
      <PageIntro trail={trail} title={t("title")} intro={t("intro")} />
      <section className="page pb-20">
        <h2 className="text-h2">{t("fitTitle")}</h2>
        <ul className="mt-6 grid gap-3 text-lg">
          {(["fit1", "fit2", "fit3"] as const).map((key) => (
            <li key={key} className="tick">
              {t(key)}
            </li>
          ))}
        </ul>
      </section>
      <QuoteSection title={t("formTitle")} machines={[]} settings={settings} topic={t("topic")} />
    </>
  );
}
