import type { MetadataRoute } from "next";
import type { Locale } from "@/i18n/routing";
import { getPosts, getSitemapItems } from "@/lib/api";
import { STATIC_PAGES } from "@/lib/nav";
import { absoluteUrl, languageLinks } from "@/lib/seo";
import { LEGAL_READY } from "@/lib/site";

type Item = { path: string; locales: readonly Locale[]; updatedAt?: string };

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [fromApi, posts] = await Promise.all([getSitemapItems(), getPosts("en")]);
  const topics = [...new Set(posts.map((post) => `/blog/category/${post.category.slug}`))];
  const items: Item[] = [
    ...[...STATIC_PAGES, ...topics].map((path) => ({ path, locales: ["en", "hi"] as const })),
    ...(LEGAL_READY ? ["/privacy-policy", "/terms"].map((path) => ({ path, locales: ["en"] as const })) : []),
    ...fromApi,
  ];
  return items.flatMap(({ path, locales, updatedAt }) =>
    locales.map((locale) => ({
      url: absoluteUrl(path, locale),
      lastModified: updatedAt,
      alternates: { languages: languageLinks(path, locales.length > 1) },
    })),
  );
}
