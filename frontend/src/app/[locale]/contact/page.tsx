import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { EnquiryForm } from "@/components/forms/enquiry-form";
import { ContactButtons } from "@/components/ui/contact-buttons";
import { PageIntro } from "@/components/ui/page-intro";
import { readLocale } from "@/i18n/locale";
import { getMachineNames, getSettings } from "@/lib/api";
import { displayPhone } from "@/lib/phone";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await readLocale(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/contact", title: t("contactTitle"), description: t("contactDescription") });
}

export default async function ContactPage({ params }: Props) {
  const locale = await readLocale(params);
  const [t, common, nav, footer, machines, settings] = await Promise.all([
    getTranslations({ locale, namespace: "contact" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "footer" }),
    getMachineNames(locale),
    getSettings(),
  ]);
  const trail = [
    { name: common("home"), path: "/" },
    { name: nav("contact"), path: "/contact" },
  ];
  const map = `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: settings.address })}`;
  return (
    <>
      <PageIntro trail={trail} title={t("title")} intro={t("intro")}>
        <ContactButtons settings={settings} withQuote={false} className="mt-7" />
      </PageIntro>
      <div className="page grid items-start gap-12 pb-24 lg:grid-cols-[2fr_3fr]">
        <dl className="grid gap-7">
          <Detail label={t("address")}>
            <p>{settings.address}</p>
            <a href={map} className="inline-flex min-h-11 items-center font-semibold text-blue-700 underline">
              {t("map")}
            </a>
          </Detail>
          <Detail label={t("phone")}>
            <a href={`tel:${settings.phone}`} className="inline-flex min-h-11 items-center font-semibold text-ink tabular-nums hover:text-blue-700">
              {displayPhone(settings.phone)}
            </a>
          </Detail>
          <Detail label={t("email")}>
            <a href={`mailto:${settings.email}`} className="inline-flex min-h-11 items-center font-semibold text-blue-700 underline">
              {settings.email}
            </a>
          </Detail>
          <Detail label={t("hours")}>
            <p>{footer("hours")}</p>
            <p>{t("sunday")}</p>
          </Detail>
        </dl>
        <section>
          <h2 className="mb-6 text-h2">{t("formTitle")}</h2>
          <EnquiryForm machines={machines} whatsapp={settings.whatsapp} />
        </section>
      </div>
    </>
  );
}

const Detail = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="border-l-3 border-gold-500 pl-5">
    <dt className="text-sm text-soft">{label}</dt>
    <dd className="text-lg">{children}</dd>
  </div>
);
