import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Catalogue } from "@/components/machines/catalogue";
import { PageIntro } from "@/components/ui/page-intro";
import { QuoteSection } from "@/components/ui/quote-section";
import { readLocale } from "@/i18n/locale";
import { getMachines, getDivisions, getSettings } from "@/lib/api";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await readLocale(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/machines", title: t("machinesTitle"), description: t("machinesDescription") });
}

export default async function MachinesPage({ params }: Props) {
  const locale = await readLocale(params);
  const [t, common, nav, home, machines, divisions, settings] = await Promise.all([
    getTranslations({ locale, namespace: "catalogue" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "home" }),
    getMachines(locale),
    getDivisions(locale),
    getSettings(),
  ]);
  const categories = divisions
    .flatMap((division) => division.categories)
    .filter((category) => category.machineCount > 0)
    .map(({ slug, name, machineCount }) => ({ slug, name, count: machineCount }));
  const trail = [
    { name: common("home"), path: "/" },
    { name: nav("machines"), path: "/machines" },
  ];
  return (
    <>
      <PageIntro trail={trail} title={t("title")} intro={t("intro")} />
      <div className="page pb-24">
        <Catalogue machines={machines} categories={categories} />
      </div>
      <QuoteSection title={nav("helpTitle")} text={nav("helpText")} machines={machines} settings={settings}>
        <p className="mt-2">{home("quoteText")}</p>
      </QuoteSection>
    </>
  );
}
