import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LegalPage } from "@/components/sections/legal-page";
import { readLocale } from "@/i18n/locale";
import { getSettings } from "@/lib/api";
import { pageMetadata } from "@/lib/seo";
import { LEGAL_NAME, LEGAL_READY } from "@/lib/site";

type Props = { params: Promise<{ locale: string }> };
const PATH = "/privacy-policy";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await readLocale(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({
    locale,
    path: PATH,
    title: t("privacyTitle"),
    description: t("privacyDescription"),
    hindiReady: false,
    index: LEGAL_READY,
  });
}

/** Describes what the software really does. Change it whenever the site collects or shares something new. */
export default async function PrivacyPage({ params }: Props) {
  const locale = await readLocale(params);
  const [t, settings] = await Promise.all([getTranslations({ locale, namespace: "footer" }), getSettings()]);
  return (
    <LegalPage locale={locale} title={t("privacy")} path={PATH} updated="2026-12-18">
      <p>
        This policy explains what {LEGAL_NAME} (“we”), {settings.address}, does with personal data collected through this website.
      </p>
      <h2>What we collect</h2>
      <ul>
        <li>Enquiries: your name and phone number and, if you add them, your email, city, machine, material and message.</li>
        <li>With an enquiry: the page you sent it from, your language, the website that led you here and any campaign tags in the link.</li>
        <li>Newsletter: your email address, and when you agreed and confirmed.</li>
        <li>Your IP address, for a short time, to limit repeated form submissions and keep the site safe.</li>
      </ul>
      <h2>Why we use it</h2>
      <ul>
        <li>To call, message or email you about your enquiry and prepare a quote</li>
        <li>To send the newsletter, if you asked for it</li>
        <li>To protect the website against spam and misuse</li>
      </ul>
      <p>We use your data only after you agree, or where the law allows it. We do not sell it.</p>
      <h2>Who can see it</h2>
      <p>
        Our sales team sees enquiries. Companies that run our hosting and email process data for us. If you contact us on WhatsApp, WhatsApp’s own terms apply as well.
      </p>
      <h2>Storage in your browser</h2>
      <p>
        The site remembers the source of your visit until you close the tab, and your choice about statistics. If we use Google Analytics, it starts only after you allow it. We never send your name, phone number or message to it.
      </p>
      <h2>How long we keep it</h2>
      <p>We keep enquiries as long as we need them to serve you and to meet legal duties. You can ask us to delete them earlier.</p>
      <h2>Your rights</h2>
      <p>
        You can ask to see, correct or delete your data, or withdraw your consent. Write to <a href={`mailto:${settings.email}`}>{settings.email}</a>. The newsletter has a stop link in every email. If you are not satisfied with our answer, you can complain to the Data Protection Board of India.
      </p>
      <h2>Changes</h2>
      <p>If this policy changes, the new version appears on this page with a new date.</p>
    </LegalPage>
  );
}
