import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LinkCard } from "@/components/ui/link-card";
import { PageIntro } from "@/components/ui/page-intro";
import { QuoteSection } from "@/components/ui/quote-section";
import { readLocale } from "@/i18n/locale";
import { getMachineNames, getDivisions, getSettings } from "@/lib/api";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await readLocale(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/about", title: t("aboutTitle"), description: t("aboutDescription") });
}

export default async function AboutPage({ params }: Props) {
  const locale = await readLocale(params);
  const [t, common, nav, home, divisions, machines, settings] = await Promise.all([
    getTranslations({ locale, namespace: "about" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "home" }),
    getDivisions(locale),
    getMachineNames(locale),
    getSettings(),
  ]);
  const trail = [
    { name: common("home"), path: "/" },
    { name: nav("about"), path: "/about" },
  ];
  return (
    <>
      <PageIntro trail={trail} title={t("title")} intro={t("intro")} />
      <section className="bg-surface">
        <div className="page section grid gap-6 lg:grid-cols-2">
          <h2 className="text-h2">{t("whyTitle")}</h2>
          <p className="text-lg">{t("whyText")}</p>
        </div>
      </section>
      <section className="page section">
        <h2 className="text-h2">{t("divisionsTitle")}</h2>
        <ul className="mt-8 grid gap-5 md:grid-cols-3">
          {divisions.map((division) => (
            <li key={division.slug} className="reveal">
              <LinkCard
                href={`/machines/${division.slug}`}
                title={division.name}
                text={division.intro}
                note={nav("count", { count: division.machineCount })}
              />
            </li>
          ))}
        </ul>
      </section>
      <section className="border-t border-line">
        <div className="page section">
          <h2 className="text-h2">{t("workTitle")}</h2>
          <ul className="mt-8 grid gap-10 md:grid-cols-3">
            {(["work1", "work2", "work3"] as const).map((key) => (
              <li key={key} className="reveal border-t-3 border-gold-500 pt-5">
                <h3 className="text-h3">{t(`${key}Title`)}</h3>
                <p className="mt-2">{t(`${key}Text`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <QuoteSection title={home("finalTitle")} text={home("quoteText")} machines={machines} settings={settings} />
    </>
  );
}
