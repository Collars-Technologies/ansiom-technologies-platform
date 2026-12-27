import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { permanentRedirect } from "next/navigation";
import { ViewTransition } from "react";
import { Gallery } from "@/components/machines/gallery";
import { MachineGrid } from "@/components/machines/machine-card";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { buttonClass } from "@/components/ui/button";
import { EnglishNote } from "@/components/ui/english-note";
import { FaqList } from "@/components/ui/faq-list";
import { ChatIcon } from "@/components/ui/icons";
import { ViewerSection } from "@/components/viewer/viewer-section";
import { QuoteSection } from "@/components/ui/quote-section";
import { readLocale } from "@/i18n/locale";
import { Link } from "@/i18n/navigation";
import { getFaqs, getMachine, getMachineNames, getMachines, getSettings, isHindiReady, type Spec } from "@/lib/api";
import { breadcrumbs, product } from "@/lib/json-ld";
import { redirectOrNotFound } from "@/lib/missing";
import { whatsappLink } from "@/lib/phone";
import { clip, localPath, pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; division: string; machine: string }> };

export const generateStaticParams = async () =>
  (await getMachines("en")).map((m) => ({ division: m.division.slug, machine: m.slug }));

async function load(params: Props["params"]) {
  const locale = await readLocale(params);
  const { division, machine: slug } = await params;
  const path = `/machines/${division}/${slug}`;
  const machine = (await getMachine(slug, locale)) ?? (await redirectOrNotFound(path, locale));
  // The machine exists, but in another division.
  if (machine.card.path !== path) permanentRedirect(localPath(machine.card.path, locale));
  return { locale, path, machine };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, path, machine } = await load(params);
  const { card } = machine;
  const image = card.image;
  return pageMetadata({
    locale,
    path,
    title: machine.seoTitle ?? clip(`${card.name} | AT CNC`, 59),
    description: machine.seoDescription ?? clip(card.summary ?? card.name),
    hindiReady: await isHindiReady(path),
    image: image
      ? { url: image.url, width: image.width ?? undefined, height: image.height ?? undefined, alt: card.name }
      : undefined,
  });
}

export default async function MachinePage({ params }: Props) {
  const { locale, path, machine } = await load(params);
  const { card, locale: language } = machine;
  const [t, common, nav, catalogue, format, settings, machines, faqs] = await Promise.all([
    getTranslations({ locale, namespace: "machine" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "catalogue" }),
    getFormatter({ locale }),
    getSettings(),
    getMachineNames(locale),
    getFaqs({ machine: card.slug }, locale),
  ]);
  const photos = machine.media.filter((item) => item.kind === "IMAGE");
  const videos = machine.media.filter((item) => item.kind === "VIDEO");
  const brochure = machine.media.find((item) => item.kind === "PDF");
  const trail = [
    { name: common("home"), path: "/" },
    { name: nav("machines"), path: "/machines" },
    { name: card.division.name, path: `/machines/${card.division.slug}` },
    { name: card.name, path },
  ];
  const description = machine.description ?? card.summary ?? "";

  return (
    <>
      <JsonLd
        nodes={[
          breadcrumbs(trail, locale),
          product({
            name: card.name,
            description,
            path,
            locale,
            images: photos.map((photo) => photo.url),
            model: card.modelCode,
            category: card.category.name,
            priceFrom: machine.priceFrom,
            specs: machine.specs,
          }),
        ]}
      />
      <div className="page pt-8 pb-16" data-revision={`machine-${machine.id}-${machine.version}`}>
        <Breadcrumbs items={trail} />
        <div className="mt-8 grid items-start gap-10 lg:grid-cols-2">
          <ViewTransition name={`machine-${card.slug}`}>
            {photos.length > 0 ? (
              <Gallery photos={photos} name={card.name} />
            ) : (
              <p className="grid aspect-4/3 place-items-center rounded-card bg-surface font-semibold text-soft">
                {catalogue("noPhoto")}
              </p>
            )}
          </ViewTransition>
          <div>
            <p className="font-semibold text-gold-700">
              {card.category.name}
              {card.availability === "COMING_SOON" && ` · ${catalogue("comingSoon")}`}
            </p>
            <h1 lang={language} className="headline mt-2 text-h1">
              {card.name}
            </h1>
            <p lang={language} className="mt-5 text-lg">
              {description}
            </p>
            <EnglishNote shown={language} />
            <Highlights specs={machine.specs} lang={language} />
            <p className="mt-6 font-display text-h3 font-bold text-ink">
              {machine.priceFrom
                ? t("priceFrom", {
                    price: format.number(machine.priceFrom, { style: "currency", currency: "INR", maximumFractionDigits: 0 }),
                  })
                : t("askPrice")}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a href="#quote" data-magnetic="" className={buttonClass("primary")}>
                {t("quote")}
              </a>
              <a
                href={whatsappLink(settings.whatsapp, t("whatsapp", { name: card.name }))}
                data-magnetic=""
                className={buttonClass("whatsapp")}
              >
                <ChatIcon />
                {common("chatWhatsapp")}
              </a>
            </div>
            {brochure && (
              <a href={brochure.url} className="mt-5 inline-flex min-h-12 items-center font-semibold text-blue-700 underline">
                {t("brochure")}
              </a>
            )}
          </div>
        </div>
      </div>

      <ViewerSection machine={machine} locale={locale} />

      <section className="bg-surface">
        <div className="page section">
          <h2 className="text-h2">{t("specs")}</h2>
          <dl lang={language} className="mt-8 grid gap-x-12 border-t border-line lg:grid-cols-2">
            {machine.specs.map((spec) => (
              <div key={spec.label} className="grid gap-x-4 border-b border-line py-4 sm:grid-cols-[2fr_3fr]">
                <dt className="text-soft">{spec.label}</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  <SpecValue value={spec.value} />
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-sm text-soft">{t("specsNote")}</p>
        </div>
      </section>

      <section className="page section grid gap-12 lg:grid-cols-2">
        <Points title={t("features")} items={machine.features} lang={language} />
        <Points title={t("applications")} items={machine.applications} lang={language} />
        {machine.industries.length > 0 && (
          <div className="lg:col-span-2">
            <h2 className="text-h3">{t("industries")}</h2>
            <ul className="mt-4 flex flex-wrap gap-3">
              {machine.industries.map((industry) => (
                <li key={industry.slug}>
                  <Link href={`/industries/${industry.slug}`} className={buttonClass("outline")}>
                    {industry.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {videos.length > 0 && (
        <section className="page pb-24">
          <h2 className="text-h2">{t("video")}</h2>
          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            {videos.map((item) => (
              // Clips show the machine at work and have no speech to caption.
              <video key={item.url} src={item.url} controls preload="none" poster={card.image?.url} className="w-full rounded-card" />
            ))}
          </div>
        </section>
      )}

      <FaqList faqs={faqs} />
      <QuoteSection title={t("formTitle")} text={card.name} machines={machines} settings={settings} machine={card.slug} />

      {machine.related.length > 0 && (
        <section className="page section">
          <h2 className="mb-8 text-h2">{t("related")}</h2>
          <MachineGrid machines={machine.related.slice(0, 3)} />
        </section>
      )}
    </>
  );
}

/** Values such as "2000×3000 | 2000×3600" are lists of options. */
function SpecValue({ value }: { value: string }) {
  const options = value.split(" | ");
  if (options.length === 1) return value;
  return (
    <ul>
      {options.map((option) => (
        <li key={option}>{option}</li>
      ))}
    </ul>
  );
}

function Highlights({ specs, lang }: { specs: Spec[]; lang: string }) {
  const main = specs.filter((spec) => spec.highlight && !spec.value.includes(" | ")).slice(0, 3);
  if (main.length === 0) return null;
  return (
    <dl lang={lang} className="mt-6 grid gap-4 border-l-3 border-gold-500 pl-5">
      {main.map((spec) => (
        <div key={spec.label}>
          <dt className="text-sm text-soft">{spec.label}</dt>
          <dd className="font-semibold text-ink tabular-nums">{spec.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Points({ title, items, lang }: { title: string; items: string[]; lang: string }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h2 className="text-h3">{title}</h2>
      <ul lang={lang} className="mt-4 grid gap-3">
        {items.map((item) => (
          <li key={item} className="tick">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
