import { useTranslations } from "next-intl";
import { ContactButtons } from "@/components/ui/contact-buttons";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { DivisionView, PageSummary, Settings } from "@/lib/api";
import { categoryHref, FOOTER_LINKS, MAIN_LINKS } from "@/lib/nav";
import { displayPhone } from "@/lib/phone";

const SOCIAL = [
  ["facebook_url", "Facebook"],
  ["instagram_url", "Instagram"],
  ["youtube_url", "YouTube"],
  ["linkedin_url", "LinkedIn"],
] as const;

const LINK = "inline-flex min-h-11 items-center hover:text-blue-700 hover:underline";
const HEADING = "text-h3";

interface Props {
  divisions: DivisionView[];
  guides: PageSummary[];
  settings: Settings;
  locale: Locale;
}

export function Footer({ divisions, guides, settings, locale }: Props) {
  const t = useTranslations("footer");
  const nav = useTranslations("nav");
  const social = SOCIAL.filter(([key]) => settings[key]);
  const categories = divisions.filter((d) => d.machineCount > 0).flatMap((d) => d.categories);
  return (
    <footer className="border-t border-line bg-surface">
      <div className="page grid gap-10 pt-16 pb-10 sm:grid-cols-2 lg:grid-cols-[4fr_3fr_3fr_3fr_4fr]">
        <div>
          <p className="font-display text-h3 font-bold text-ink">{settings.company_name}</p>
          <p className="mt-3 max-w-xs">{t("about")}</p>
          {social.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-x-4">
              {social.map(([key, name]) => (
                <li key={key}>
                  <a href={settings[key]} rel="me" className={LINK}>
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <nav aria-labelledby="footer-machines">
          <h2 id="footer-machines" className={HEADING}>
            {t("machines")}
          </h2>
          <ul className="mt-2">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link prefetch={false} href={categoryHref(c)} className={LINK}>
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-labelledby="footer-guides">
          <h2 id="footer-guides" className={HEADING}>
            {t("guides")}
          </h2>
          <ul className="mt-2">
            {guides.map((guide) => (
              <li key={guide.slug}>
                <Link prefetch={false} href={guide.path} lang="en" className={`${LINK} py-1.5 leading-snug`}>
                  {guide.h1}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-labelledby="footer-company">
          <h2 id="footer-company" className={HEADING}>
            {t("company")}
          </h2>
          <ul className="mt-2">
            {MAIN_LINKS.map(({ key, href }) => (
              <li key={key}>
                <Link prefetch={false} href={href} className={LINK}>
                  {nav(key)}
                </Link>
              </li>
            ))}
            {FOOTER_LINKS.map(({ key, href }) => (
              <li key={key}>
                <Link prefetch={false} href={href} className={LINK}>
                  {t(key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h2 className={HEADING}>{t("contact")}</h2>
          <address className="mt-3 grid gap-1 not-italic">
            <span>{settings.address}</span>
            <a href={`tel:${settings.phone}`} className={`${LINK} font-semibold text-ink tabular-nums`}>
              {displayPhone(settings.phone)}
            </a>
            <a href={`mailto:${settings.email}`} className={LINK}>
              {settings.email}
            </a>
            <span>{t("hours")}</span>
          </address>
          <ContactButtons settings={settings} withQuote={false} className="mt-5" />
        </div>
      </div>
      {/* The extra space keeps the last line above the phone bar. */}
      <p className="page border-t border-line pt-6 pb-28 text-sm lg:pb-6">
        {t("rights", { year: copyrightYear(locale), company: settings.company_name })}
      </p>
    </footer>
  );
}

const copyrightYear = (locale: Locale) =>
  new Intl.DateTimeFormat(locale === "hi" ? "hi-IN-u-nu-latn" : "en-IN", { year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date());
