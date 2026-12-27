import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MachineGrid } from "@/components/machines/machine-card";
import { EnglishNote } from "@/components/ui/english-note";
import { FaqList } from "@/components/ui/faq-list";
import { PageIntro } from "@/components/ui/page-intro";
import { Prose } from "@/components/ui/prose";
import { QuoteSection } from "@/components/ui/quote-section";
import { readLocale } from "@/i18n/locale";
import { getMachineNames, getFaqs, getPage, getPages, getSettings, isHindiReady, type PageSummary } from "@/lib/api";
import { prepareHtml } from "@/lib/html";
import { redirectOrNotFound } from "@/lib/missing";
import { pageMetadata } from "@/lib/seo";

type Params = Promise<{ locale: string; slug: string }>;
type Kind = PageSummary["kind"];

const FOLDER = { CITY: "/locations", BUYER_INTENT: "/solutions" } as const;

/** Buyer-search pages and city pages share one layout. Their texts come from the admin panel. */
export const landingParams = async (kind: Kind) =>
  (await getPages("en")).filter((page) => page.kind === kind).map(({ slug }) => ({ slug }));

async function load(params: Params, kind: Kind) {
  const locale = await readLocale(params);
  const { slug } = await params;
  const path = `${FOLDER[kind]}/${slug}`;
  const found = await getPage(slug, locale);
  return { locale, path, detail: found?.page.kind === kind ? found : await redirectOrNotFound(path, locale) };
}

export async function landingMetadata(params: Params, kind: Kind): Promise<Metadata> {
  const { locale, path, detail } = await load(params, kind);
  return pageMetadata({
    locale,
    path,
    title: detail.seoTitle,
    description: detail.seoDescription,
    index: detail.indexable,
    hindiReady: await isHindiReady(path),
  });
}

export async function LandingPage({ params, kind }: { params: Params; kind: Kind }) {
  const { locale, path, detail } = await load(params, kind);
  const { page, locale: language } = detail;
  const [common, footer, home, text, locations, faqs, machines, settings] = await Promise.all([
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "footer" }),
    getTranslations({ locale, namespace: "home" }),
    getTranslations({ locale, namespace: "solutions" }),
    getTranslations({ locale, namespace: "locations" }),
    getFaqs({ page: page.slug }, language),
    getMachineNames(locale),
    getSettings(),
  ]);
  const trail = [
    { name: common("home"), path: "/" },
    ...(kind === "CITY" ? [{ name: footer("locations"), path: "/locations" }] : []),
    { name: page.h1, path },
  ];
  return (
    <>
      <PageIntro trail={trail} title={page.h1} intro={page.intro} lang={language}>
        <EnglishNote shown={language} />
      </PageIntro>
      <div className="page pb-20" data-revision={`page-${detail.id}-${detail.version}`}>
        <Prose lang={language} html={prepareHtml(detail.bodyHtml, locale).html} />
      </div>
      {detail.machines.length > 0 && (
        <section className="bg-surface">
          <div className="page section">
            <h2 className="mb-8 text-h2">{kind === "CITY" ? locations("machines") : text("machines")}</h2>
            <MachineGrid machines={detail.machines} />
          </div>
        </section>
      )}
      <FaqList faqs={faqs} lang={language} />
      <QuoteSection title={home("finalTitle")} text={home("quoteText")} machines={machines} settings={settings} />
    </>
  );
}
