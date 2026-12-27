import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LinkCard } from "@/components/ui/link-card";
import { PageIntro } from "@/components/ui/page-intro";
import { QuoteSection } from "@/components/ui/quote-section";
import { readLocale } from "@/i18n/locale";
import { getMachineNames, getPages, getSettings } from "@/lib/api";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await readLocale(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/locations", title: t("locationsTitle"), description: t("locationsDescription") });
}

export default async function LocationsPage({ params }: Props) {
  const locale = await readLocale(params);
  const [t, common, footer, home, pages, machines, settings] = await Promise.all([
    getTranslations({ locale, namespace: "locations" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "footer" }),
    getTranslations({ locale, namespace: "home" }),
    getPages(locale),
    getMachineNames(locale),
    getSettings(),
  ]);
  const trail = [
    { name: common("home"), path: "/" },
    { name: footer("locations"), path: "/locations" },
  ];
  return (
    <>
      <PageIntro trail={trail} title={t("title")} intro={t("intro")} />
      <section className="page pb-24">
        <h2 className="sr-only">{footer("locations")}</h2>
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {pages
            .filter((page) => page.kind === "CITY")
            .map((page) => (
              <li key={page.slug} className="reveal">
                <LinkCard href={page.path} lang="en" title={page.city ?? page.h1} text={page.intro} />
              </li>
            ))}
        </ul>
        <p className="mt-8 text-lg">{t("elsewhere")}</p>
      </section>
      <QuoteSection title={home("finalTitle")} text={home("quoteText")} machines={machines} settings={settings} />
    </>
  );
}
