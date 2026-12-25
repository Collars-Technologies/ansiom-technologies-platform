import type { Locale } from "@/i18n/routing";
import type { Settings } from "./api";
import { absoluteUrl } from "./seo";
import { SITE_URL } from "./site";

/** Structured data for Google. Only confirmed facts belong here: unknown values are left out. */
type Node = Record<string, unknown>;

const COMPANY_ID = `${SITE_URL}/#company`;

/** Drops empty values, so Google never sees half-filled entries. */
function tidy(node: Node): Node {
  return Object.fromEntries(
    Object.entries(node).filter(([, v]) => v != null && v !== "" && !(Array.isArray(v) && v.length === 0)),
  );
}

/** Splits "street, city, state 342005". Anything else stays as one line. */
export function postalAddress(address: string): Node | string {
  const match = /^(.+), ([^,]+), ([^,]+?) (\d{6})$/.exec(address.trim());
  if (!match) return address;
  const [, streetAddress, addressLocality, addressRegion, postalCode] = match;
  return { "@type": "PostalAddress", streetAddress, addressLocality, addressRegion, postalCode, addressCountry: "IN" };
}

export function company(s: Settings): Node {
  return tidy({
    "@type": ["Organization", "LocalBusiness"],
    "@id": COMPANY_ID,
    name: s.company_name,
    alternateName: "AT CNC",
    url: SITE_URL,
    logo: `${SITE_URL}/icon-512.png`,
    image: `${SITE_URL}/og.png`,
    telephone: s.phone,
    email: s.email,
    address: postalAddress(s.address),
    openingHours: s.business_hours,
    foundingDate: s.founding_year,
    areaServed: { "@type": "Country", name: "India" },
    sameAs: [s.facebook_url, s.instagram_url, s.youtube_url, s.linkedin_url].filter(Boolean),
  });
}

export const website = (locale: Locale): Node => ({
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  url: SITE_URL,
  name: "AT CNC",
  inLanguage: locale === "hi" ? "hi-IN" : "en-IN",
  publisher: { "@id": COMPANY_ID },
});

export const breadcrumbs = (items: { name: string; path: string }[], locale: Locale): Node => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: item.name,
    item: absoluteUrl(item.path, locale),
  })),
});

/** An offer appears only when the price is public. */
export function product(p: {
  name: string;
  description: string;
  path: string;
  locale: Locale;
  images: string[];
  model?: string | null;
  category?: string;
  priceFrom?: number | null;
  specs?: { label: string; value: string }[];
}): Node {
  const url = absoluteUrl(p.path, p.locale);
  return tidy({
    "@type": "Product",
    "@id": `${url}#product`,
    name: p.name,
    description: p.description,
    url,
    image: p.images,
    model: p.model,
    category: p.category,
    brand: { "@type": "Brand", name: "AT CNC" },
    manufacturer: { "@id": COMPANY_ID },
    additionalProperty: p.specs?.map((s) => ({ "@type": "PropertyValue", name: s.label, value: s.value })),
    offers: p.priceFrom
      ? { "@type": "AggregateOffer", lowPrice: p.priceFrom, priceCurrency: "INR", seller: { "@id": COMPANY_ID } }
      : null,
  });
}

export const faqPage = (faqs: { question: string; answer: string }[]): Node => ({
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.question,
    acceptedAnswer: { "@type": "Answer", text: f.answer },
  })),
});

export const article = (a: {
  title: string;
  description: string;
  path: string;
  locale: Locale;
  image?: string | null;
  author?: string | null;
  publishedAt: string;
  updatedAt: string;
}): Node =>
  tidy({
    "@type": "Article",
    headline: a.title,
    description: a.description,
    mainEntityOfPage: absoluteUrl(a.path, a.locale),
    image: a.image,
    author: a.author ? { "@type": "Person", name: a.author } : { "@id": COMPANY_ID },
    publisher: { "@id": COMPANY_ID },
    datePublished: a.publishedAt,
    dateModified: a.updatedAt,
    inLanguage: a.locale === "hi" ? "hi-IN" : "en-IN",
  });

export const video = (v: {
  name: string;
  description: string;
  thumbnail: string;
  url: string;
  uploadedAt: string;
}): Node => ({
  "@type": "VideoObject",
  name: v.name,
  description: v.description,
  thumbnailUrl: v.thumbnail,
  contentUrl: v.url,
  uploadDate: v.uploadedAt,
});

/** Text for the script tag. "<" is escaped so that no text can close the tag early. */
export const serialise = (nodes: Node[]): string =>
  JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replace(/</g, "\\u003c");
