import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MachineGrid } from "@/components/machines/machine-card";
import { PageIntro } from "@/components/ui/page-intro";
import { QuoteSection } from "@/components/ui/quote-section";
import { readLocale } from "@/i18n/locale";
import { getMachines, getDivisions, getSettings } from "@/lib/api";
import { redirectOrNotFound } from "@/lib/missing";
import { clip, pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; division: string; category: string }> };

export const generateStaticParams = async () =>
  (await getDivisions("en")).flatMap((division) =>
    division.categories.filter((c) => c.hasPage).map((c) => ({ division: division.slug, category: c.slug })),
  );

async function load(params: Props["params"]) {
  const locale = await readLocale(params);
  const { division: divisionSlug, category: slug } = await params;
  const path = `/machines/${divisionSlug}/category/${slug}`;
  const division = (await getDivisions(locale)).find((d) => d.slug === divisionSlug);
  // Types with a single machine have no page of their own: it would repeat the machine page.
  const category = division?.categories.find((c) => c.slug === slug && c.hasPage);
  if (!division || !category) return redirectOrNotFound(path, locale);
  return { locale, path, division, category };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, path, category } = await load(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({
    locale,
    path,
    title: t("inIndia", { name: category.name }),
    description: clip(category.intro ?? category.name),
    index: category.machineCount > 0,
  });
}

export default async function CategoryPage({ params }: Props) {
  const { locale, path, division, category } = await load(params);
  const [common, nav, home, machines, settings] = await Promise.all([
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "home" }),
    getMachines(locale),
    getSettings(),
  ]);
  const trail = [
    { name: common("home"), path: "/" },
    { name: nav("machines"), path: "/machines" },
    { name: division.name, path: `/machines/${division.slug}` },
    { name: category.name, path },
  ];
  return (
    <>
      <PageIntro trail={trail} title={category.name} intro={category.intro} />
      <section className="page pb-24">
        <h2 className="sr-only">{nav("machines")}</h2>
        <MachineGrid machines={machines.filter((machine) => machine.category.slug === category.slug)} />
      </section>
      <QuoteSection title={nav("helpTitle")} text={home("quoteText")} machines={machines} settings={settings} />
    </>
  );
}
