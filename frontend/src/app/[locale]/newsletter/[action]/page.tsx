import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { NewsletterAnswer } from "@/components/forms/newsletter-answer";
import { readLocale } from "@/i18n/locale";
import { redirectOrNotFound } from "@/lib/missing";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; action: string }> };

const TITLES = { confirm: "confirmTitle", unsubscribe: "unsubscribeTitle" } as const;

export const generateStaticParams = () => Object.keys(TITLES).map((action) => ({ action }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await readLocale(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  const title = t("newsletterTitle");
  return pageMetadata({ locale, path: `/newsletter/${(await params).action}`, title, description: title, index: false });
}

/** Opened from links in newsletter emails. */
export default async function NewsletterPage({ params }: Props) {
  const locale = await readLocale(params);
  const { action } = await params;
  if (action !== "confirm" && action !== "unsubscribe") return redirectOrNotFound(`/newsletter/${action}`, locale);
  const t = await getTranslations({ locale, namespace: "newsletter" });
  return (
    <section className="page section">
      <h1 className="headline mb-8 text-h1">{t(TITLES[action])}</h1>
      <NewsletterAnswer action={action} />
    </section>
  );
}
