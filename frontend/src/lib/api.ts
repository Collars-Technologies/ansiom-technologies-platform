import "server-only";
import type { Locale } from "@/i18n/routing";
import { API_URL } from "./site";

/** Pages refresh at least this often, and at once when the admin panel saves a change. */
const REFRESH_SECONDS = 3600;
/** Visitors wait 10 seconds at most. A build waits until a server on a free plan has woken up. */
const TIMEOUT_MS = process.env.NEXT_PHASE === "phase-production-build" ? 100_000 : 10_000;

/**
 * The names the API sends when something changes. The plain ones mean that lists, menus or addresses
 * are different. The narrow ones mean a change that only a few pages show:
 * - `category-…`: a machine of this category, on its own page, on similar ones and on cards
 * - `page-…` and `post-…`: the text of one guide, city page or article
 */
export type Tag =
  | "division"
  | "category"
  | "machine"
  | "industry"
  | "page"
  | "blog-post"
  | "blog-category"
  | "blog-author"
  | "faq"
  | "testimonial"
  | "banner"
  | "media"
  | "settings"
  | "redirect"
  | `category-${string}`
  | `page-${string}`
  | `post-${string}`;

export interface CategoryView {
  slug: string;
  name: string;
  intro: string | null;
  hasPage: boolean;
  path: string;
  machineCount: number;
}

export interface DivisionView {
  code: string;
  slug: string;
  name: string;
  intro: string | null;
  machineCount: number;
  categories: CategoryView[];
}

export interface Spec {
  group: string | null;
  label: string;
  value: string;
  highlight: boolean;
}

export interface Photo {
  url: string;
  width: number | null;
  height: number | null;
  alt: string | null;
  /** A drawn or computer-made picture, not a photo of the real machine. */
  illustrative: boolean;
}

export interface MachineCard {
  slug: string;
  path: string;
  name: string;
  tagline: string | null;
  summary: string | null;
  modelCode: string | null;
  availability: "AVAILABLE" | "COMING_SOON";
  featured: boolean;
  division: { slug: string; name: string };
  category: { slug: string; name: string };
  highlights: Spec[];
  /** The main photo, or the first of the others. */
  image: Photo | null;
  /** Name of our own 3D drawing that resembles this machine. */
  drawnModel: string | null;
}

/** Enough for the list in the enquiry form. */
export interface MachineName {
  slug: string;
  name: string;
  category: { slug: string; name: string };
}

export interface MachineMedia extends Photo {
  kind: "IMAGE" | "VIDEO" | "MODEL_3D" | "PDF";
  role: "HERO" | "GALLERY" | "VIDEO" | "MODEL_3D" | "BROCHURE";
}

export interface MachineDetail {
  id: number;
  /** Goes up with every save. The admin panel looks for it on the page. */
  version: number;
  card: MachineCard;
  locale: Locale;
  description: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  priceFrom: number | null;
  specs: Spec[];
  features: string[];
  applications: string[];
  /** Places on an uploaded 3D model, in metres. */
  hotspots: { part: "SPINDLE" | "BED" | "GANTRY" | "CONTROLLER"; x: number; y: number; z: number; title: string; body: string | null }[];
  media: MachineMedia[];
  industries: { slug: string; name: string }[];
  related: MachineCard[];
}

export interface IndustryView {
  slug: string;
  name: string;
  body: string | null;
}

export interface PageSummary {
  kind: "BUYER_INTENT" | "CITY";
  slug: string;
  path: string;
  city: string | null;
  h1: string;
  intro: string | null;
}

export interface PageDetail {
  id: number;
  /** Goes up with every save. The admin panel looks for it on the page. */
  version: number;
  page: PageSummary;
  locale: Locale;
  bodyHtml: string;
  seoTitle: string;
  seoDescription: string;
  indexable: boolean;
  machines: MachineCard[];
}

export interface PostSummary {
  slug: string;
  path: string;
  title: string;
  excerpt: string;
  readingMinutes: number;
  category: { slug: string; name: string };
  author: { slug: string; name: string; bio: string | null } | null;
  cover: Photo | null;
  publishedAt: string;
  updatedAt: string;
}

export interface PostDetail {
  id: number;
  /** Goes up with every save. The admin panel looks for it on the page. */
  version: number;
  post: PostSummary;
  locale: Locale;
  bodyHtml: string;
  seoTitle: string;
  seoDescription: string;
  machines: MachineCard[];
  related: PostSummary[];
}

export interface Faq {
  question: string;
  answer: string;
}

export interface Testimonial {
  customerName: string;
  business: string | null;
  city: string | null;
  quote: string;
}

export interface Settings {
  company_name: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  business_hours: string;
  facebook_url: string;
  instagram_url: string;
  youtube_url: string;
  linkedin_url: string;
  founding_year: string;
}

export interface SitemapItem {
  path: string;
  locales: Locale[];
  updatedAt: string;
}

export interface RedirectItem {
  from: string;
  to: string;
  status: number;
}

/**
 * Throws when the API is down. A page that was already built then stays as it is, instead of being
 * replaced by an empty one. Only a 404 counts as "does not exist".
 */
async function find<T>(path: string, tags: Tag[]): Promise<T | null> {
  const response = await fetch(API_URL + path, {
    // Photos and files appear in almost every answer.
    next: { revalidate: REFRESH_SECONDS, tags: [...tags, "media"] },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The API answered ${response.status} for ${path}`);
  return response.json() as Promise<T>;
}

async function read<T>(path: string, tags: Tag[]): Promise<T> {
  const found = await find<T>(path, tags);
  if (found === null) throw new Error(`The API has no ${path}`);
  return found;
}

/** Reads every page of a long list. The API sends at most 100 records at a time. */
async function readAll<T>(path: string, tags: Tag[]): Promise<T[]> {
  type Part = { items: T[]; totalPages: number };
  const first = await read<Part>(`${path}&size=100`, tags);
  const rest = Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) => read<Part>(`${path}&size=100&page=${i + 1}`, tags));
  return [first, ...(await Promise.all(rest))].flatMap((one) => one.items);
}

const CATALOGUE: Tag[] = ["machine", "category", "division"];
const ARTICLES: Tag[] = ["blog-post", "blog-category", "blog-author"];
const part = encodeURIComponent;

export const getSettings = () => read<Settings>("/settings", ["settings"]);

export const getDivisions = (locale: Locale) => read<DivisionView[]>(`/divisions?locale=${locale}`, CATALOGUE);

export const getMachineNames = (locale: Locale) => read<MachineName[]>(`/machine-names?locale=${locale}`, CATALOGUE);

/** For lists of machines. A guide or an article is named by the API itself when it shows a changed machine. */
async function cardTags(): Promise<Tag[]> {
  const slugs = (await getMachineNames("en")).map((machine) => machine.category.slug);
  return [...CATALOGUE, ...[...new Set(slugs)].map((slug): Tag => `category-${slug}`)];
}

export const getMachines = async (locale: Locale) => readAll<MachineCard>(`/machines?locale=${locale}`, await cardTags());

export const getIndustryMachines = async (industry: string, locale: Locale) =>
  readAll<MachineCard>(`/machines?industry=${part(industry)}&locale=${locale}`, [...(await cardTags()), "industry"]);

export async function getMachine(slug: string, locale: Locale): Promise<MachineDetail | null> {
  const category = (await getMachineNames("en")).find((machine) => machine.slug === slug)?.category.slug;
  const narrow: Tag[] = category ? [`category-${category}`] : [];
  return find<MachineDetail>(`/machines/${part(slug)}?locale=${locale}`, [...CATALOGUE, "industry", ...narrow]);
}

export const getIndustries = (locale: Locale) => read<IndustryView[]>(`/industries?locale=${locale}`, ["industry"]);

export const getPages = (locale: Locale) => read<PageSummary[]>(`/pages?locale=${locale}`, ["page"]);

export const getPage = async (slug: string, locale: Locale) =>
  find<PageDetail>(`/pages/${part(slug)}?locale=${locale}`, ["page", `page-${slug}`, ...CATALOGUE]);

export const getPosts = (locale: Locale) => readAll<PostSummary>(`/blog/posts?locale=${locale}`, ARTICLES);

export const getPost = async (slug: string, locale: Locale) =>
  find<PostDetail>(`/blog/posts/${part(slug)}?locale=${locale}`, [...ARTICLES, `post-${slug}`, ...CATALOGUE]);

export const getBlogCategories = (locale: Locale) =>
  read<{ slug: string; name: string }[]>(`/blog/categories?locale=${locale}`, ["blog-category"]);

export const getFaqs = (about: { machine: string } | { page: string }, locale: Locale) =>
  read<Faq[]>(`/faqs?${new URLSearchParams({ ...about, locale })}`, ["faq"]);

export const getTestimonials = (locale: Locale) => read<Testimonial[]>(`/testimonials?locale=${locale}`, ["testimonial"]);

export interface BannerView {
  title: string;
  linkUrl: string | null;
  image: Photo | null;
}

export const getBanners = (locale: Locale) => read<BannerView[]>(`/banners?locale=${locale}`, ["banner"]);

export const getSitemapItems = () =>
  read<SitemapItem[]>("/sitemap", ["division", "category", "machine", "industry", "page", "blog-post"]);

export const getRedirects = () => read<RedirectItem[]>("/redirects", ["redirect"]);

/** True when the page exists in finished Hindi, so that Google may be told about it. */
export const isHindiReady = async (path: string) =>
  (await getSitemapItems()).some((item) => item.path === path && item.locales.includes("hi"));
