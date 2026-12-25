import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { EnquiryForm } from "@/components/forms/enquiry-form";
import type { MachineCard, Settings } from "@/lib/api";
import { displayPhone } from "@/lib/phone";
import { ContactButtons } from "./contact-buttons";

interface Props {
  title: string;
  text?: string;
  machines: MachineCard[];
  settings: Settings;
  machine?: string;
  topic?: string;
  children?: ReactNode;
}

/** The form with call and WhatsApp beside it. Closes most pages. */
export function QuoteSection({ title, text, machines, settings, machine, topic, children }: Props) {
  const t = useTranslations("quote");
  const choices = machines.map(({ slug, name, category }) => ({ slug, name, category: { name: category.name } }));
  return (
    <section id="quote" className="bg-surface">
      <div className="page section grid gap-10 lg:grid-cols-[2fr_3fr]">
        <div>
          <h2 className="text-h2">{title}</h2>
          {text && <p className="mt-4 text-lg">{text}</p>}
          {children}
          <p className="mt-8 font-semibold text-ink">{t("talkTitle")}</p>
          <p className="text-lg text-ink tabular-nums">{displayPhone(settings.phone)}</p>
          <ContactButtons settings={settings} withQuote={false} className="mt-4" />
        </div>
        <EnquiryForm machines={choices} whatsapp={settings.whatsapp} machine={machine} topic={topic} />
      </div>
    </section>
  );
}
