import { useLocale } from "next-intl";
import type { ReactNode } from "react";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbs } from "@/lib/json-ld";
import { Breadcrumbs } from "./breadcrumbs";
import { Toolpath } from "./toolpath";

interface Props {
  trail: { name: string; path: string }[];
  title: string;
  intro?: string | null;
  /** Language of title and intro, when it differs from the page. */
  lang?: string;
  children?: ReactNode;
}

/** The top of every inner page: path, heading, short text. */
export function PageIntro({ trail, title, intro, lang, children }: Props) {
  const locale = useLocale();
  return (
    <div className="page pt-8 pb-12">
      <JsonLd nodes={[breadcrumbs(trail, locale)]} />
      <Breadcrumbs items={trail} />
      <h1 lang={lang} className="headline mt-8 max-w-4xl text-h1">
        {title}
      </h1>
      <Toolpath className="mt-5 w-48" />
      {intro && (
        <p lang={lang} className="mt-5 max-w-2xl text-lg">
          {intro}
        </p>
      )}
      {children}
    </div>
  );
}
