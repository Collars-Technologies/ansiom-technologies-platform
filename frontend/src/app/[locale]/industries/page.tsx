import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LinkCard } from "@/components/ui/link-card";
import { PageIntro } from "@/components/ui/page-intro";
import { QuoteSection } from "@/components/ui/quote-section";
import { readLocale } from "@/i18n/locale";
import { getMachineNames, getIndustries, getSettings } from "@/lib/api";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await readLocale(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/industries", title: t("industriesTitle"), description: t("industriesDescription") });
}

export default async function IndustriesPage({ params }: Props) {
  const locale = await readLocale(params);
  const [t, common, nav, home, industries, machines, settings] = await Promise.all([
    getTranslations({ locale, namespace: "industries" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "home" }),
    getIndustries(locale),
    getMachineNames(locale),
    getSettings(),
  ]);
  const trail = [
    { name: common("home"), path: "/" },
    { name: nav("industries"), path: "/industries" },
  ];
  return (
    <>
      <PageIntro trail={trail} title={t("title")} intro={t("intro")} />
      <section className="page pb-24">
        <h2 className="sr-only">{nav("industries")}</h2>
        <ul className="grid gap-5 md:grid-cols-2">
          {industries.map((industry) => (
            <li key={industry.slug} className="reveal">
              <LinkCard href={`/industries/${industry.slug}`} title={industry.name} text={industry.body} note={common("learnMore")} />
            </li>
          ))}
        </ul>
      </section>
      <QuoteSection title={home("finalTitle")} text={home("quoteText")} machines={machines} settings={settings} />
    </>
  );
}
