import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Banner } from "@/components/sections/banner";
import { MachineGrid } from "@/components/machines/machine-card";
import { MachineIllustration } from "@/components/machines/illustration";
import { Counter } from "@/components/motion/counter";
import { Marquee } from "@/components/motion/marquee";
import { StoryMotion } from "@/components/motion/story-motion";
import { HeroModel } from "@/components/viewer/hero-model";
import { ArticleCard } from "@/components/ui/article-card";
import { buttonClass } from "@/components/ui/button";
import { ContactButtons } from "@/components/ui/contact-buttons";
import { LinkCard } from "@/components/ui/link-card";
import { QuoteSection } from "@/components/ui/quote-section";
import { Toolpath } from "@/components/ui/toolpath";
import { readLocale } from "@/i18n/locale";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import {
  getMachines,
  getBanners,
  getDivisions,
  getIndustries,
  getMachine,
  getPages,
  getPosts,
  getSettings,
  getTestimonials,
  type MachineDetail,
} from "@/lib/api";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

/** The story explains the drawn router, so it belongs to the first machine that this drawing resembles. */
const STORY_MODEL = "double-head-router";
/** Which catalogue specs prove each step of the story. A spec that is renamed or removed is left out. */
const STORY = [
  { part: "frame", labels: ["Structure", "Table"] },
  { part: "motion", labels: ["Linear Guides", "Drive Motors", "Transmission"] },
  { part: "spindles", labels: ["Spindles"] },
  { part: "control", labels: ["Control System", "Software / Formats"] },
] as const;

const MATERIALS = ["granite", "marble", "sandstone", "wood", "steel", "aluminium", "copper"] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await readLocale(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/", title: t("homeTitle"), description: t("homeDescription") });
}

export default async function HomePage({ params }: Props) {
  const locale = await readLocale(params);
  const [t, nav, common, divisions, machines, settings, industries, posts, pages, testimonials, [banner]] =
    await Promise.all([
      getTranslations({ locale, namespace: "home" }),
      getTranslations({ locale, namespace: "nav" }),
      getTranslations({ locale, namespace: "common" }),
      getDivisions(locale),
      getMachines(locale),
      getSettings(),
      getIndustries(locale),
      getPosts(locale),
      getPages(locale),
      getTestimonials(locale),
      getBanners(locale),
    ]);
  const story = machines.find((machine) => machine.drawnModel === STORY_MODEL);
  const storyMachine = story && (await getMachine(story.slug, locale));
  const featured = machines.filter((machine) => machine.featured).slice(0, 12);
  const guides = pages.filter((page) => page.kind === "BUYER_INTENT");
  // From the catalogue: engraving spindles, diamond wire saw and the largest ATL 3015 laser source.
  const numbers = [
    { value: machines.length, label: t("numberMachines") },
    { value: 24000, label: t("numberSpindle") },
    { value: 20, label: t("numberBlock") },
    { value: 12, label: t("numberLaser") },
  ];

  return (
    <>
      {banner && <Banner banner={banner} />}
      <section className="page grid items-center gap-x-8 gap-y-10 py-12 lg:grid-cols-[6fr_5fr] lg:py-16">
        <div>
          <p className="font-semibold text-gold-700">{t("heroLabel")}</p>
          <h1 className="headline mt-3 text-hero">{t("title")}</h1>
          <Toolpath className="mt-6 w-56 sm:w-72" />
          <p className="mt-6 max-w-xl text-lg">{t("intro")}</p>
          <ContactButtons settings={settings} className="mt-8" />
        </div>
        <figure className="relative">
          <div data-tilt="10" className="corner-marks rounded-card bg-surface p-4 transition duration-250 ease-out sm:p-8">
            <HeroModel url="/models/double-head-router.glb">
              <MachineIllustration working />
            </HeroModel>
          </div>
          <figcaption className="mt-3 text-center text-sm text-soft">{common("illustration")}</figcaption>
        </figure>
      </section>

      <Marquee label={t("materials")} items={MATERIALS.map((material) => t(material))} />

      <section className="page section">
        <h2 className="text-h2">{t("divisions")}</h2>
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

      {storyMachine && <Story machine={storyMachine} locale={locale} />}

      {featured.length > 0 && (
        <section className="page section">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-h2">{t("featured")}</h2>
            <Link href="/machines" className={buttonClass("outline")}>
              {nav("allMachines")}
            </Link>
          </div>
          <MachineGrid machines={featured} />
        </section>
      )}

      <section aria-labelledby="numbers" className="border-y border-line">
        <div className="page py-14">
          <h2 id="numbers" className="text-h3">
            {t("numbers")}
          </h2>
          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
            {numbers.map(({ value, label }) => (
              <div key={label} className="flex flex-col-reverse justify-end">
                <dt className="mt-1">{label}</dt>
                <dd className="font-display text-h1 leading-tight font-bold text-ink">
                  <Counter value={value} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="page section">
        <h2 className="text-h2">{t("industries")}</h2>
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {industries.map((industry) => (
            <li key={industry.slug} className="reveal">
              <LinkCard href={`/industries/${industry.slug}`} title={industry.name} text={industry.body} />
            </li>
          ))}
        </ul>
      </section>

      {testimonials.length > 0 && (
        <section className="page section">
          <h2 className="text-h2">{t("testimonials")}</h2>
          <ul className="mt-8 grid gap-5 md:grid-cols-3">
            {testimonials.slice(0, 3).map((item) => (
              <li key={item.customerName} className="reveal rounded-card border border-line bg-white p-7">
                <blockquote className="text-lg text-ink">{item.quote}</blockquote>
                <p className="mt-5 font-semibold text-ink">{item.customerName}</p>
                <p className="text-sm text-soft">{[item.business, item.city].filter(Boolean).join(", ")}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {guides.length > 0 && (
        <section className="bg-surface">
          <div className="page section">
            <h2 className="text-h2">{t("solutions")}</h2>
            <ul className="mt-8 border-t border-line">
              {guides.map((guide) => (
                <li key={guide.slug} className="border-b border-line">
                  <Link
                    href={guide.path}
                    lang="en"
                    className="flex min-h-16 items-center justify-between gap-4 py-3 font-display text-h3 font-bold text-ink hover:text-blue-700"
                  >
                    {guide.h1}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {posts.length > 0 && (
        <section className="page section">
          <h2 className="text-h2">{t("blog")}</h2>
          <ul className="mt-8 grid gap-5 md:grid-cols-3">
            {posts.slice(0, 3).map((post) => (
              <li key={post.slug} className="reveal">
                <ArticleCard post={post} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <QuoteSection title={t("finalTitle")} text={t("quoteText")} machines={machines} settings={settings} />
    </>
  );
}

/** On wide screens the drawing stays in place while the steps scroll past it. */
async function Story({ machine, locale }: { machine: MachineDetail; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "home" });
  const common = await getTranslations({ locale, namespace: "common" });
  const value = new Map(machine.specs.map((spec) => [spec.label, spec.value]));
  return (
    <section className="bg-surface">
      <div className="page section">
        <h2 className="text-h2">{t("storyTitle")}</h2>
        <p className="mt-4 max-w-2xl text-lg">{t("storyIntro")}</p>
        <StoryMotion className="mt-10 grid gap-10 lg:mt-0 lg:grid-cols-2">
          <ol data-steps="" className="relative order-2 grid gap-10 border-l-3 border-line pl-6 lg:order-1 lg:gap-0 lg:pl-10">
            <div data-progress="" aria-hidden="true" className="absolute inset-y-0 -left-0.75 w-0.75 origin-top bg-gold-500" />
            {STORY.map(({ part, labels }) => (
              <li key={part} data-step={part} className="lg:flex lg:min-h-[62vh] lg:flex-col lg:justify-center">
                <h3 className="text-h3">{t(`${part}Title`)}</h3>
                <p className="mt-2 max-w-md text-lg">{t(`${part}Text`)}</p>
                <ul className="mt-4 grid gap-1 font-semibold text-ink tabular-nums">
                  {labels.flatMap((label) => value.get(label) ?? []).map((spec) => (
                    <li key={spec}>{spec}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <div className="order-1 lg:order-2">
            <figure className="lg:sticky lg:top-28 lg:flex lg:h-[calc(100vh-9rem)] lg:flex-col lg:justify-center">
              <MachineIllustration />
              <figcaption className="text-center text-sm text-soft">{common("illustration")}</figcaption>
            </figure>
          </div>
        </StoryMotion>
        <Link href={machine.card.path} className={buttonClass("primary", "mt-10")}>
          {t("storyLink")}
        </Link>
      </div>
    </section>
  );
}
