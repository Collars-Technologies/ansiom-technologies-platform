import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ArticleList } from "@/components/sections/article-list";
import { readLocale } from "@/i18n/locale";
import { getBlogCategories } from "@/lib/api";
import { redirectOrNotFound } from "@/lib/missing";
import { clip, pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; category: string }> };

export const generateStaticParams = async () => (await getBlogCategories("en")).map(({ slug }) => ({ category: slug }));

async function load(params: Props["params"]) {
  const locale = await readLocale(params);
  const { category: slug } = await params;
  const path = `/blog/category/${slug}`;
  const topic = (await getBlogCategories(locale)).find((c) => c.slug === slug) ?? (await redirectOrNotFound(path, locale));
  return { locale, path, topic };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, path, topic } = await load(params);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({
    locale,
    path,
    title: t("topic", { name: topic.name }),
    description: clip(`${topic.name}: ${t("blogDescription")}`),
  });
}

export default async function TopicPage({ params }: Props) {
  const { locale, topic } = await load(params);
  return <ArticleList locale={locale} topic={topic} />;
}
