import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MachineGrid } from "@/components/machines/machine-card";
import { LinkCard } from "@/components/ui/link-card";
import { PageIntro } from "@/components/ui/page-intro";
import { QuoteSection } from "@/components/ui/quote-section";
import { readLocale } from "@/i18n/locale";
import { getMachines, getDivisions, getSettings } from "@/lib/api";
import { redirectOrNotFound } from "@/lib/missing";
import { clip, pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; division: string }> };

export const generateStaticParams = async () => (await getDivisions("en")).map(({ slug }) => ({ division: slug }));

async function load(params: Props["params"]) {
  const locale = await readLocale(params);
  const { division: slug } = await params;
  const path = `/machines/${slug}`;
  const division = (await getDivisions(locale)).find((d) => d.slug === slug) ?? (await redirectOrNotFound(path, locale));
  return { locale, path, division };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, path, division } = await load(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({
    locale,
    path,
    title: t("inIndia", { name: division.name }),
    description: clip(division.intro ?? division.name),
    // A division without machines has little to say to someone coming from Google.
    index: division.machineCount > 0,
  });
}

export default async function DivisionPage({ params }: Props) {
  const { locale, path, division } = await load(params);
  const [t, common, nav, home, machines, settings] = await Promise.all([
    getTranslations({ locale, namespace: "catalogue" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "home" }),
    getMachines(locale),
    getSettings(),
  ]);
  const own = machines.filter((machine) => machine.division.slug === division.slug);
  const types = division.categories.filter((category) => category.hasPage && category.machineCount > 0);
  const trail = [
    { name: common("home"), path: "/" },
    { name: nav("machines"), path: "/machines" },
    { name: division.name, path },
  ];
  return (
    <>
      <PageIntro trail={trail} title={division.name} intro={division.intro} />
      {types.length > 0 && (
        <section className="page pb-16">
          <h2 className="text-h2">{t("types")}</h2>
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {types.map((type) => (
              <li key={type.slug}>
                <LinkCard href={type.path} title={type.name} text={type.intro} note={nav("count", { count: type.machineCount })} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {own.length > 0 && (
        <section className="page pb-24">
          <h2 className="mb-6 text-h2">{nav("machines")}</h2>
          <MachineGrid machines={own} />
        </section>
      )}
      <QuoteSection
        title={own.length > 0 ? nav("helpTitle") : t("emptyTitle")}
        text={own.length > 0 ? home("quoteText") : t("emptyText")}
        machines={machines}
        settings={settings}
      />
    </>
  );
}
