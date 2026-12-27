import "../globals.css";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import type { Viewport } from "next";
import { ViewTransition } from "react";
import { fontVariables } from "../fonts";
import { DoEarlyTap, RememberEarlyTaps } from "@/components/ui/early-taps";
import { Analytics } from "@/components/layout/analytics";
import { ActionBar } from "@/components/layout/action-bar";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { VisitMemory } from "@/components/layout/visit-memory";
import { PointerEffects } from "@/components/motion/pointer-effects";
import { JsonLd } from "@/components/seo/json-ld";
import { readLocale } from "@/i18n/locale";
import { routing } from "@/i18n/routing";
import { getDivisions, getPages, getSettings } from "@/lib/api";
import { company, website } from "@/lib/json-ld";
import { GA_ID } from "@/lib/site";

export const viewport: Viewport = { themeColor: "#ffffff" };

export const generateStaticParams = () => routing.locales.map((locale) => ({ locale }));

export default async function SiteLayout({ children, params }: LayoutProps<"/[locale]">) {
  const locale = await readLocale(params);

  const [settings, divisions, pages, messages, t] = await Promise.all([
    getSettings(),
    getDivisions(locale),
    getPages(locale),
    getMessages({ locale }),
    getTranslations({ locale, namespace: "common" }),
  ]);
  // Only texts used by interactive parts are sent to the browser.
  const { common, form, nav, error, analytics, catalogue, machine, newsletter, viewer } = messages;
  const guides = pages.filter((page) => page.kind === "BUYER_INTENT");

  return (
    <html lang={locale} className={fontVariables}>
      <body>
        <RememberEarlyTaps />
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-ink px-5 py-3 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          {t("skip")}
        </a>
        <NextIntlClientProvider locale={locale} messages={{ common, form, nav, error, analytics, catalogue, machine, newsletter, viewer }}>
          <Header divisions={divisions} settings={settings} />
          <main id="main" tabIndex={-1} className="outline-none">
            <ViewTransition>{children}</ViewTransition>
          </main>
          <Footer divisions={divisions} guides={guides} settings={settings} locale={locale} />
          <ActionBar settings={settings} />
          <VisitMemory />
          <PointerEffects />
          <DoEarlyTap />
          {GA_ID && <Analytics id={GA_ID} />}
        </NextIntlClientProvider>
        <JsonLd nodes={[company(settings), website(locale)]} />
      </body>
    </html>
  );
}
