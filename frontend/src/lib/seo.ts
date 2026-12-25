import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { INDEXABLE, SITE_URL } from "./site";

export const MAX_TITLE = 59;
export const MAX_DESCRIPTION = 154;

const LANGUAGE_TAG = { en: "en-IN", hi: "hi-IN" } as const;

/** "/about" in Hindi is "/hi/about"; English has no prefix. */
export function localPath(path: string, locale: Locale): string {
  if (locale === "en") return path;
  return path === "/" ? "/hi" : `/hi${path}`;
}

export const absoluteUrl = (path: string, locale: Locale = "en") => {
  const local = localPath(path, locale);
  return SITE_URL + (local === "/" ? "" : local);
};

/** Shortens a text for search results without cutting a word. */
export function clip(text: string, limit = MAX_DESCRIPTION): string {
  if (text.length <= limit) return text;
  return `${text.slice(0, limit - 1).replace(/\s+\S*$/, "").replace(/[,;:.–—-]+$/, "")}…`;
}

/** The hreflang set. Empty when there is no finished Hindi version to point to. */
export function languageLinks(path: string, hindiReady: boolean): Record<string, string> {
  if (!hindiReady) return {};
  return {
    [LANGUAGE_TAG.en]: absoluteUrl(path, "en"),
    [LANGUAGE_TAG.hi]: absoluteUrl(path, "hi"),
    "x-default": absoluteUrl(path, "en"),
  };
}

interface PageSeo {
  locale: Locale;
  /** Address without /hi. */
  path: string;
  title: string;
  description: string;
  /** False while the Hindi page still shows English text. It then points Google to the English one. */
  hindiReady?: boolean;
  /** False keeps the page out of Google. */
  index?: boolean;
  image?: { url: string; width?: number; height?: number; alt?: string };
  type?: "website" | "article";
}

/** Every page builds its metadata here, so none can forget the canonical address or hreflang. */
export function pageMetadata(page: PageSeo): Metadata {
  const { locale, path, title, description, hindiReady = true, index = true, type = "website" } = page;
  const own = absoluteUrl(path, hindiReady ? locale : "en");
  const image = page.image ?? { url: "/og.png", width: 1200, height: 630, alt: "AT CNC" };
  return {
    metadataBase: new URL(SITE_URL),
    title: { absolute: title },
    description,
    alternates: { canonical: own, languages: languageLinks(path, hindiReady) },
    robots: { index: index && INDEXABLE, follow: true },
    openGraph: {
      title,
      description,
      url: own,
      siteName: "AT CNC",
      locale: LANGUAGE_TAG[locale].replace("-", "_"),
      type,
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}
