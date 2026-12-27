import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MachineGrid } from "@/components/machines/machine-card";
import { buttonClass } from "@/components/ui/button";
import { PageIntro } from "@/components/ui/page-intro";
import { QuoteSection } from "@/components/ui/quote-section";
import { readLocale } from "@/i18n/locale";
import { Link } from "@/i18n/navigation";
import { getMachineNames, getIndustries, getIndustryMachines, getSettings, isHindiReady } from "@/lib/api";
import { redirectOrNotFound } from "@/lib/missing";
import { clip, pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; industry: string }> };

const SHOWN = 9;

export const generateStaticParams = async () => (await getIndustries("en")).map(({ slug }) => ({ industry: slug }));

async function load(params: Props["params"]) {
  const locale = await readLocale(params);
  const { industry: slug } = await params;
  const path = `/industries/${slug}`;
  const industry = (await getIndustries(locale)).find((i) => i.slug === slug) ?? (await redirectOrNotFound(path, locale));
  return { locale, path, industry };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, path, industry } = await load(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({
    locale,
    path,
    title: t("industry", { name: industry.name }),
    description: clip(industry.body ?? industry.name),
    hindiReady: await isHindiReady(path),
  });
}

export default async function IndustryPage({ params }: Props) {
  const { locale, path, industry } = await load(params);
  const [t, common, nav, home, own, machines, settings] = await Promise.all([
    getTranslations({ locale, namespace: "industries" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "home" }),
    getIndustryMachines(industry.slug, locale),
    getMachineNames(locale),
    getSettings(),
  ]);
  const trail = [
    { name: common("home"), path: "/" },
    { name: nav("industries"), path: "/industries" },
    { name: industry.name, path },
  ];
  return (
    <>
      <PageIntro trail={trail} title={industry.name} intro={industry.body} />
      {own.length > 0 && (
        <section className="page pb-24">
          <h2 className="mb-8 text-h2">{t("machines")}</h2>
          <MachineGrid machines={spread(own).slice(0, SHOWN)} />
          {own.length > SHOWN && (
            <Link href="/machines" className={buttonClass("outline", "mt-8")}>
              {t("seeAll", { count: machines.length })}
            </Link>
          )}
        </section>
      )}
      <QuoteSection title={home("finalTitle")} text={home("quoteText")} machines={machines} settings={settings} />
    </>
  );
}

/** One machine of each type first, so a long list does not open with nine engraving machines. */
function spread<T extends { category: { slug: string } }>(machines: T[]): T[] {
  const seen = new Map<string, number>();
  return machines
    .map((machine) => {
      const round = seen.get(machine.category.slug) ?? 0;
      seen.set(machine.category.slug, round + 1);
      return { machine, round };
    })
    .sort((a, b) => a.round - b.round)
    .map(({ machine }) => machine);
}
