import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LegalPage } from "@/components/sections/legal-page";
import { readLocale } from "@/i18n/locale";
import { getSettings } from "@/lib/api";
import { pageMetadata } from "@/lib/seo";
import { LEGAL_NAME, LEGAL_READY } from "@/lib/site";

type Props = { params: Promise<{ locale: string }> };
const PATH = "/terms";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await readLocale(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({
    locale,
    path: PATH,
    title: t("termsTitle"),
    description: t("termsDescription"),
    hindiReady: false,
    index: LEGAL_READY,
  });
}

export default async function TermsPage({ params }: Props) {
  const locale = await readLocale(params);
  const [t, settings] = await Promise.all([getTranslations({ locale, namespace: "footer" }), getSettings()]);
  return (
    <LegalPage locale={locale} title={t("terms")} path={PATH} updated="2026-12-18">
      <p>
        This website is run by {LEGAL_NAME}, {settings.address}. By using it you accept these terms.
      </p>
      <h2>Machine information</h2>
      <p>
        Photos, drawings and specifications describe typical machines. Details can change, and many machines are configured for each buyer. Only the written quote and order confirmation for your machine are binding.
      </p>
      <h2>Enquiries and quotes</h2>
      <p>Sending an enquiry does not create a contract. Prices, delivery, warranty and payment are agreed in your written order.</p>
      <h2>Articles</h2>
      <p>Our articles give general information. Always follow the manual and the safety rules for your own machine.</p>
      <h2>Content</h2>
      <p>Texts, photos and drawings on this site belong to us or to the owners who allow us to use them. Please ask before you copy them.</p>
      <h2>Links</h2>
      <p>We are not responsible for other websites that we link to.</p>
      <h2>Law</h2>
      <p>Indian law applies. The courts in Jodhpur, Rajasthan have jurisdiction, as far as the law allows this choice.</p>
      <h2>Contact</h2>
      <p>
        Questions? Write to <a href={`mailto:${settings.email}`}>{settings.email}</a>.
      </p>
    </LegalPage>
  );
}
