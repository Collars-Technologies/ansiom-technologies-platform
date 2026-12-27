import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { EnquiryForm } from "@/components/forms/enquiry-form";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { ContactButtons } from "@/components/ui/contact-buttons";
import { readLocale } from "@/i18n/locale";
import { getMachineNames, getSettings } from "@/lib/api";
import { breadcrumbs } from "@/lib/json-ld";
import { displayPhone } from "@/lib/phone";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await readLocale(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/quote", title: t("quoteTitle"), description: t("quoteDescription") });
}

export default async function QuotePage({ params }: Props) {
  const locale = await readLocale(params);
  const [t, common, machines, settings] = await Promise.all([
    getTranslations({ locale, namespace: "quote" }),
    getTranslations({ locale, namespace: "common" }),
    getMachineNames(locale),
    getSettings(),
  ]);
  const trail = [
    { name: common("home"), path: "/" },
    { name: common("quote"), path: "/quote" },
  ];
  return (
    <div className="page pt-8 pb-24">
      <JsonLd nodes={[breadcrumbs(trail, locale)]} />
      <Breadcrumbs items={trail} />
      <div className="mt-8 grid gap-10 lg:grid-cols-[2fr_3fr]">
        <div>
          <h1 className="headline text-h1">{t("title")}</h1>
          <p className="mt-5 text-lg">{t("intro")}</p>
          <div className="mt-10 rounded-card bg-surface p-7 max-lg:hidden">
            <h2 className="text-h3">{t("talkTitle")}</h2>
            <p className="mt-2 text-lg font-semibold text-ink tabular-nums">{displayPhone(settings.phone)}</p>
            <ContactButtons settings={settings} withQuote={false} className="mt-5" />
          </div>
        </div>
        <EnquiryForm machines={machines} whatsapp={settings.whatsapp} />
      </div>
    </div>
  );
}
