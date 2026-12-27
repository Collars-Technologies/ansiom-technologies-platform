import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ArticleList } from "@/components/sections/article-list";
import { readLocale } from "@/i18n/locale";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await readLocale(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/blog", title: t("blogTitle"), description: t("blogDescription") });
}

export default async function BlogPage({ params }: Props) {
  return <ArticleList locale={await readLocale(params)} />;
}
