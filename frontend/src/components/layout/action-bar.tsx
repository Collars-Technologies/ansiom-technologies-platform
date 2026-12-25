import { useTranslations } from "next-intl";
import { ChatIcon, PhoneIcon, QuoteIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import type { Settings } from "@/lib/api";
import { whatsappLink } from "@/lib/phone";

const ITEM = "flex min-h-14 flex-col items-center justify-center gap-0.5 text-sm leading-tight font-semibold";

/** Call, WhatsApp and Quote, always in reach of the thumb. */
export function ActionBar({ settings }: { settings: Settings }) {
  const t = useTranslations("common");
  const label = useTranslations("bar")("label");
  return (
    <nav
      aria-label={label}
      className="action-bar fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] transition duration-250 lg:hidden"
    >
      <a href={`tel:${settings.phone}`} className={`${ITEM} text-ink`}>
        <PhoneIcon />
        {t("call")}
      </a>
      <a href={whatsappLink(settings.whatsapp, t("whatsappGreeting"))} className={`${ITEM} bg-whatsapp text-white`}>
        <ChatIcon />
        {t("whatsapp")}
      </a>
      <Link href="/quote" className={`${ITEM} bg-blue-700 text-white`}>
        <QuoteIcon />
        {t("quote")}
      </Link>
    </nav>
  );
}
