import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Settings } from "@/lib/api";
import { whatsappLink } from "@/lib/phone";
import { buttonClass } from "./button";
import { ChatIcon, PhoneIcon } from "./icons";

interface Props {
  settings: Pick<Settings, "phone" | "whatsapp">;
  withQuote?: boolean;
  className?: string;
}

export function ContactButtons({ settings, withQuote = true, className = "" }: Props) {
  const t = useTranslations("common");
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      {withQuote && (
        <Link href="/quote" data-magnetic="" className={buttonClass("primary")}>
          {t("quote")}
        </Link>
      )}
      <a href={whatsappLink(settings.whatsapp, t("whatsappGreeting"))} data-magnetic="" className={buttonClass("whatsapp")}>
        <ChatIcon />
        {t("chatWhatsapp")}
      </a>
      <a href={`tel:${settings.phone}`} data-magnetic="" className={buttonClass("outline")}>
        <PhoneIcon />
        {t("callNow")}
      </a>
    </div>
  );
}
