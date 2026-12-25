import { useTranslations } from "next-intl";
import { JsonLd } from "@/components/seo/json-ld";
import type { Faq } from "@/lib/api";
import { faqPage } from "@/lib/json-ld";
import { ChevronIcon } from "./icons";

export function FaqList({ faqs, lang }: { faqs: Faq[]; lang?: string }) {
  const t = useTranslations("machine");
  if (faqs.length === 0) return null;
  return (
    <section className="page section">
      <JsonLd nodes={[faqPage(faqs)]} />
      <h2 className="text-h2">{t("faqs")}</h2>
      <div lang={lang} className="mt-8 max-w-3xl border-t border-line">
        {faqs.map((faq) => (
          <details key={faq.question} className="group border-b border-line">
            <summary className="flex min-h-16 items-center justify-between gap-4 py-3 text-lg font-semibold text-ink hover:text-blue-700">
              {faq.question}
              <ChevronIcon className="transition duration-150 group-open:rotate-180" />
            </summary>
            <p className="pb-6">{faq.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
