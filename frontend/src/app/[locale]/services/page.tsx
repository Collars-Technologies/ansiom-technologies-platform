import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageIntro } from "@/components/ui/page-intro";
import { QuoteSection } from "@/components/ui/quote-section";
import { readLocale } from "@/i18n/locale";
import { getMachineNames, getSettings } from "@/lib/api";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

const STEPS = ["config", "delivery", "install", "commission", "training", "parts", "support"] as const;
const SITE = ["site1", "site2", "site3", "site4", "site5"] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await readLocale(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/services", title: t("servicesTitle"), description: t("servicesDescription") });
}

export default async function ServicesPage({ params }: Props) {
  const locale = await readLocale(params);
  const [t, common, nav, home, machines, settings] = await Promise.all([
    getTranslations({ locale, namespace: "services" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "home" }),
    getMachineNames(locale),
    getSettings(),
  ]);
  const trail = [
    { name: common("home"), path: "/" },
    { name: nav("services"), path: "/services" },
  ];
  return (
    <>
      <PageIntro trail={trail} title={t("title")} intro={t("intro")} />
      <div className="page grid items-start gap-12 pb-24 lg:grid-cols-[3fr_2fr]">
        <ol className="border-l-3 border-gold-500 pl-6 sm:pl-10">
          {STEPS.map((step) => (
            <li key={step} className="reveal pb-10 last:pb-0">
              <h2 className="text-h3">{t(`${step}Title`)}</h2>
              <p className="mt-2 max-w-xl text-lg">{t(`${step}Text`)}</p>
            </li>
          ))}
        </ol>
        <section className="rounded-card bg-surface p-7 lg:sticky lg:top-28">
          <h2 className="text-h3">{t("siteTitle")}</h2>
          <ul className="mt-5 grid gap-3">
            {SITE.map((item) => (
              <li key={item} className="tick">
                {t(item)}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <QuoteSection title={home("finalTitle")} text={home("quoteText")} machines={machines} settings={settings} />
    </>
  );
}
