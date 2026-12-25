import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { EnglishNote } from "@/components/ui/english-note";
import { PageIntro } from "@/components/ui/page-intro";

interface Props {
  title: string;
  path: string;
  updated: string;
  children: ReactNode;
}

/** The legal texts exist in English only, until a lawyer has approved them. */
export async function LegalPage({ title, path, updated, children }: Props) {
  const [t, common, format] = await Promise.all([getTranslations("legal"), getTranslations("common"), getFormatter()]);
  const date = format.dateTime(new Date(updated), { dateStyle: "long" });
  return (
    <>
      <PageIntro trail={[{ name: common("home"), path: "/" }, { name: title, path }]} title={title} intro={t("updated", { date })}>
        <EnglishNote shown="en" />
      </PageIntro>
      <div lang="en" className="page prose pb-24">
        {children}
      </div>
    </>
  );
}
