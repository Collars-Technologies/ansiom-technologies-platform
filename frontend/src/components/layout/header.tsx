import { useTranslations } from "next-intl";
import { buttonClass } from "@/components/ui/button";
import { ArrowIcon, PhoneIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import type { DivisionView, Settings } from "@/lib/api";
import { categoryHref, MAIN_LINKS } from "@/lib/nav";
import { displayPhone } from "@/lib/phone";
import { LanguageSwitch } from "./language-switch";
import { Logo } from "./logo";
import { MegaMenu } from "./mega-menu";
import { MobileMenu } from "./mobile-menu";
import { NavLink } from "./nav-link";

export function Header({ divisions, settings }: { divisions: DivisionView[]; settings: Settings }) {
  const t = useTranslations("nav");
  const common = useTranslations("common");
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white">
      <div className="page relative flex min-h-18 items-center justify-between gap-4">
        <Logo />
        <nav aria-label={t("label")} className="hidden lg:block">
          <ul className="flex items-center">
            <li>
              <MegaMenu label={t("machines")}>
                <MachineLinks divisions={divisions} />
              </MegaMenu>
            </li>
            {MAIN_LINKS.map(({ key, href }) => (
              <li key={key}>
                <NavLink href={href}>{t(key)}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSwitch />
          <a
            href={`tel:${settings.phone}`}
            className="hidden min-h-12 items-center gap-2 px-2 font-semibold whitespace-nowrap text-ink tabular-nums hover:text-blue-700 xl:flex"
          >
            <PhoneIcon />
            {displayPhone(settings.phone)}
          </a>
          <Link href="/quote" className={buttonClass("primary", "whitespace-nowrap max-lg:hidden")}>
            {common("quote")}
          </Link>
          <MobileMenu>
            <MobileLinks divisions={divisions} />
          </MobileMenu>
        </div>
      </div>
    </header>
  );
}

/**
 * Content of the wide machine menu. It is in the page from the start, so Google can follow it.
 * Links in menus are not loaded ahead: opening one would fetch forty pages at once and block a phone.
 */
function MachineLinks({ divisions }: { divisions: DivisionView[] }) {
  const t = useTranslations("nav");
  const common = useTranslations("common");
  return (
    <div className="grid grid-cols-[repeat(3,1fr)_17rem] gap-8">
      {divisions.map((d) => (
        <div key={d.slug}>
          <Link prefetch={false} href={`/machines/${d.slug}`} className="block rounded-lg font-display text-lg font-bold text-ink hover:text-blue-700">
            {d.name}
          </Link>
          <p className="text-sm text-soft">{t("count", { count: d.machineCount })}</p>
          <ul className="mt-3 border-l-2 border-gold-500 pl-3">
            {d.categories.map((c) => (
              <li key={c.slug}>
                <Link prefetch={false} href={categoryHref(c)} className="flex min-h-10 items-center rounded-lg px-2 hover:bg-surface hover:text-blue-700">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div className="flex flex-col items-start rounded-2xl bg-surface p-6">
        <p className="font-display text-lg leading-snug font-bold text-ink">{t("helpTitle")}</p>
        <p className="mt-2 mb-5">{t("helpText")}</p>
        <Link prefetch={false} href="/quote" className={buttonClass("primary", "mt-auto")}>
          {common("quote")}
        </Link>
        <Link prefetch={false} href="/machines" className="mt-3 flex min-h-10 items-center gap-2 font-semibold text-blue-700 hover:underline">
          {t("allMachines")}
          <ArrowIcon />
        </Link>
      </div>
    </div>
  );
}

function MobileLinks({ divisions }: { divisions: DivisionView[] }) {
  const t = useTranslations("nav");
  return (
    <>
      <ul className="border-b border-line pb-3">
        {divisions.map((d) => (
          <li key={d.slug} className="py-1">
            <Link prefetch={false} href={`/machines/${d.slug}`} className="flex min-h-12 items-center justify-between gap-3 font-display text-xl font-bold text-ink">
              {d.name}
              <span className="font-sans text-sm font-normal text-soft">{t("count", { count: d.machineCount })}</span>
            </Link>
            {d.machineCount > 0 && (
              <ul className="ml-1 border-l-2 border-gold-500 pl-4">
                {d.categories.map((c) => (
                  <li key={c.slug}>
                    <Link prefetch={false} href={categoryHref(c)} className="flex min-h-12 items-center">
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      <ul className="py-3">
        {MAIN_LINKS.map(({ key, href }) => (
          <li key={key}>
            <Link prefetch={false} href={href} className="flex min-h-12 items-center text-lg font-semibold text-ink">
              {t(key)}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
