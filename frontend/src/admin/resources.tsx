import type { ReactNode } from "react";
import type { Field, Source } from "./form-values";
import { day, ROLE } from "./format";
import { nameOf } from "./record-form";
import type { Row } from "./types";
import { Badge, type Column } from "./ui";

export interface Resource {
  /** Address below /admin in the API. */
  path: string;
  one: string;
  intro?: string;
  columns: Column<Row>[];
  fields: Field[];
  defaults?: Record<string, unknown>;
  /** Opens on a page of its own instead of inside the list. */
  ownPage?: boolean;
  /** The order on the website can be changed. */
  ordered?: boolean;
  /** Names shown instead of numbers in the list. */
  names?: { label: string; field: string; source: Source }[];
  /** What deleting really does, for the question before it. */
  removal?: { action: string; text: string };
  extra?: (row: Row) => ReactNode;
}

const text = (field: string) => (row: Row) => (row[field] ? String(row[field]) : "");
const yes = (field: string) => (row: Row) => (row[field] ? "Yes" : "No");
const name: Column<Row> = { label: "Name", show: (row) => <strong className="text-ink">{nameOf(row)}</strong> };
const address: Column<Row> = { label: "Address", show: text("slug") };
const status: Column<Row> = { label: "Status", show: (row) => <Badge value={String(row.status)} /> };
const hindi: Column<Row> = { label: "Hindi", show: (row) => ((row.translations as Record<string, unknown>)?.hi ? "Yes" : "No") };

const SLUG_HINT = "Part of the web address. Choose it with care: it should stay the same.";
export const slug = (from: string): Field => ({ name: "slug", label: "Web address", required: true, max: 120, slugFrom: from, hint: SLUG_HINT });
const published: Field = {
  name: "status",
  label: "Status",
  kind: "select",
  required: true,
  options: [
    { value: "DRAFT", label: "Draft" },
    { value: "PUBLISHED", label: "Published" },
    { value: "ARCHIVED", label: "Archived" },
  ],
};

const named = (bodyLabel: string): Field[] => [
  { name: "translations.en.name", label: "Name in English", required: true, max: 160, section: "English" },
  { name: "translations.en.body", label: bodyLabel, kind: "long" },
  { name: "translations.hi.name", label: "Name in Hindi", max: 160, lang: "hi", section: "Hindi" },
  { name: "translations.hi.body", label: bodyLabel, kind: "long", lang: "hi" },
];

/** The texts Google shows. The limits are those of the API. */
const seo = (lang: "en" | "hi"): Field[] => [
  { name: `translations.${lang}.seoTitle`, label: "Title for Google", max: 59, ...(lang === "hi" && { lang }) },
  { name: `translations.${lang}.seoDescription`, label: "Description for Google", max: 154, kind: "long", ...(lang === "hi" && { lang }) },
];
const ready: Field = { name: "translations.hi.complete", label: "Hindi is ready", kind: "check", hint: "Until then the Hindi page shows the English text" };
const archive = { action: "Archive", text: "It disappears from the website. It stays in this list and can be brought back." };

const machineTexts = (lang: "en" | "hi"): Field[] => {
  const own = lang === "hi" && { lang };
  return [
    { name: `translations.${lang}.name`, label: "Name", max: 200, required: lang === "en", section: lang === "en" ? "English" : "Hindi", ...own },
    { name: `translations.${lang}.tagline`, label: "Short line", hint: "Helps the search on the website. Not shown on the page", max: 200, ...own },
    { name: `translations.${lang}.summary`, label: "Summary", kind: "long", max: 500, hint: "Helps the search on the website. The page shows the description", ...own },
    { name: `translations.${lang}.description`, label: "Description", kind: "long", max: 10000, hint: "An empty line starts a new paragraph", ...own },
    ...seo(lang),
  ];
};

const pageTexts = (lang: "en" | "hi"): Field[] => {
  const own = lang === "hi" && { lang };
  return [
    { name: `translations.${lang}.h1`, label: "Headline", max: 200, required: lang === "en", section: lang === "en" ? "English" : "Hindi", ...own },
    { name: `translations.${lang}.intro`, label: "Introduction", kind: "long", max: 2000, ...own },
    { name: `translations.${lang}.bodyHtml`, label: "Text", kind: "html", ...own },
    ...seo(lang),
  ];
};

const postTexts = (lang: "en" | "hi"): Field[] => {
  const own = lang === "hi" && { lang };
  return [
    { name: `translations.${lang}.title`, label: "Title", max: 200, required: lang === "en", section: lang === "en" ? "English" : "Hindi", ...own },
    { name: `translations.${lang}.excerpt`, label: "Short version for the list", kind: "long", max: 500, ...own },
    { name: `translations.${lang}.bodyHtml`, label: "Text", kind: "html", ...own },
    ...seo(lang),
  ];
};

/** Everything that is a list with a form. Enquiries, files and settings have pages of their own. */
export const RESOURCES: Record<string, Resource> = {
  machines: {
    path: "machines",
    one: "machine",
    ownPage: true,
    ordered: true,
    removal: archive,
    names: [{ label: "Category", field: "categoryId", source: "categories" }],
    columns: [
      name,
      { label: "Model", show: text("modelCode") },
      { label: "On the home page", show: yes("featured") },
      { label: "Specs to check", show: (row) => (row.specs as { needsReview: boolean }[]).filter((spec) => spec.needsReview).length || "" },
      hindi,
      status,
    ],
    defaults: { availability: "AVAILABLE" },
    fields: [
      { name: "categoryId", label: "Category", kind: "lookup", source: "categories", required: true, section: "Basics" },
      slug("translations.en.name"),
      { name: "modelCode", label: "Model code", max: 60 },
      {
        name: "availability",
        label: "Availability",
        kind: "select",
        required: true,
        options: [
          { value: "AVAILABLE", label: "Available" },
          { value: "COMING_SOON", label: "Coming soon" },
        ],
      },
      { name: "priceFrom", label: "Price from (₹)", kind: "number" },
      { name: "pricePublic", label: "Show the price to visitors", kind: "check" },
      { name: "featured", label: "Show on the home page", kind: "check", hint: "The first 12 in the order of the list are shown" },
      { name: "industryIds", label: "Industries", kind: "many", source: "industries" },
      ...machineTexts("en"),
      ...machineTexts("hi"),
      ready,
    ],
  },
  pages: {
    path: "pages",
    one: "page",
    ownPage: true,
    removal: archive,
    intro: "Guides answer what buyers search for. City pages need facts that are true only for that city.",
    columns: [name, { label: "Type", show: (row) => (row.kind === "CITY" ? "City" : "Guide") }, address, { label: "In Google", show: yes("indexable") }, hindi, status],
    defaults: { kind: "BUYER_INTENT", indexable: true },
    fields: [
      {
        name: "kind",
        label: "Type",
        kind: "select",
        required: true,
        section: "Basics",
        options: [
          { value: "BUYER_INTENT", label: "Guide" },
          { value: "CITY", label: "City page" },
        ],
      },
      slug("translations.en.h1"),
      { name: "city", label: "City", max: 120, hint: "Only for city pages" },
      { name: "indexable", label: "Google may show it", kind: "check" },
      { name: "machineIds", label: "Machines shown on the page", kind: "many", source: "machines" },
      ...pageTexts("en"),
      ...pageTexts("hi"),
      ready,
    ],
  },
  blog: {
    path: "blog/posts",
    one: "post",
    ownPage: true,
    removal: archive,
    names: [
      { label: "Category", field: "categoryId", source: "blog/categories" },
      { label: "Author", field: "authorId", source: "blog/authors" },
    ],
    columns: [name, { label: "Published", show: (row) => day(row.publishedAt) }, hindi, status],
    defaults: {},
    fields: [
      { name: "categoryId", label: "Category", kind: "lookup", source: "blog/categories", required: true, section: "Basics" },
      slug("translations.en.title"),
      { name: "authorId", label: "Author", kind: "lookup", source: "blog/authors", hint: "Needed before publishing" },
      { name: "coverMediaId", label: "Picture", kind: "image" },
      { name: "machineIds", label: "Machines named in the text", kind: "many", source: "machines" },
      ...postTexts("en"),
      ...postTexts("hi"),
      ready,
    ],
  },
  divisions: {
    path: "divisions",
    one: "division",
    ordered: true,
    columns: [name, { label: "Code", show: text("code") }, address, hindi, status],
    defaults: { status: "DRAFT" },
    fields: [{ name: "code", label: "Code", required: true, max: 10, section: "Basics" }, slug("translations.en.name"), published, ...named("Introduction")],
  },
  categories: {
    path: "categories",
    one: "category",
    ordered: true,
    names: [{ label: "Division", field: "divisionId", source: "divisions" }],
    columns: [name, address, hindi, { label: "Own page", show: yes("hasPage") }],
    defaults: { hasPage: true },
    fields: [
      { name: "divisionId", label: "Division", kind: "lookup", source: "divisions", required: true, section: "Basics" },
      slug("translations.en.name"),
      { name: "hasPage", label: "Has its own page", kind: "check", hint: "Switch off for a type with only one machine" },
      ...named("Introduction"),
    ],
  },
  industries: {
    path: "industries",
    one: "industry",
    ordered: true,
    columns: [name, address, hindi, status],
    defaults: { status: "DRAFT" },
    fields: [{ ...slug("translations.en.name"), section: "Basics" }, published, ...named("Text")],
  },
  "blog-categories": {
    path: "blog/categories",
    one: "blog category",
    columns: [name, address, { label: "Hindi", show: text("nameHi") }],
    fields: [
      { name: "nameEn", label: "Name in English", required: true, max: 120 },
      { name: "nameHi", label: "Name in Hindi", max: 120, lang: "hi" },
      slug("nameEn"),
    ],
  },
  "blog-authors": {
    path: "blog/authors",
    one: "author",
    intro: "Name real people only. Google uses the author to judge an article.",
    columns: [name, address, { label: "About", show: text("bioEn") }],
    fields: [
      { name: "name", label: "Name", required: true, max: 120 },
      slug("name"),
      { name: "bioEn", label: "About the author in English", kind: "long" },
      { name: "bioHi", label: "About the author in Hindi", kind: "long", lang: "hi" },
    ],
  },
  faqs: {
    path: "faqs",
    one: "question",
    ordered: true,
    intro: "A question appears on the machine or page it belongs to.",
    names: [
      { label: "Machine", field: "machineId", source: "machines" },
      { label: "Page", field: "landingPageId", source: "pages" },
    ],
    columns: [{ label: "Question", show: (row) => <strong className="text-ink">{String(row.questionEn)}</strong> }, status],
    defaults: { status: "DRAFT" },
    fields: [
      { name: "machineId", label: "On this machine page", kind: "lookup", source: "machines", section: "Where it appears" },
      { name: "landingPageId", label: "On this guide or city page", kind: "lookup", source: "pages" },
      published,
      { name: "questionEn", label: "Question in English", required: true, max: 300, section: "English" },
      { name: "answerEn", label: "Answer in English", kind: "long", required: true },
      { name: "questionHi", label: "Question in Hindi", max: 300, lang: "hi", section: "Hindi" },
      { name: "answerHi", label: "Answer in Hindi", kind: "long", lang: "hi" },
    ],
  },
  testimonials: {
    path: "testimonials",
    one: "testimonial",
    ordered: true,
    intro: "Only real words from real customers, with their permission. Unverified ones stay hidden from visitors.",
    columns: [
      { label: "Customer", show: (row) => <strong className="text-ink">{String(row.customerName)}</strong> },
      { label: "City", show: text("city") },
      { label: "Verified", show: yes("verified") },
      status,
    ],
    defaults: { status: "DRAFT" },
    fields: [
      { name: "customerName", label: "Customer name", required: true, max: 160, section: "Customer" },
      { name: "business", label: "Business", max: 160 },
      { name: "city", label: "City", max: 120 },
      { name: "machineId", label: "Machine", kind: "lookup", source: "machines" },
      { name: "quoteEn", label: "Words in English", kind: "long", required: true, section: "Words" },
      { name: "quoteHi", label: "Words in Hindi", kind: "long", lang: "hi" },
      published,
      { name: "verified", label: "Checked with the customer", kind: "check", section: "Proof" },
      { name: "permissionNote", label: "How and when they agreed", kind: "long" },
    ],
  },
  banners: {
    path: "banners",
    one: "banner",
    ordered: true,
    intro: "The first banner that is published and within its dates appears at the top of the home page.",
    columns: [
      { label: "Text", show: (row) => <strong className="text-ink">{String(row.titleEn)}</strong> },
      { label: "From", show: (row) => day(row.startsAt) },
      { label: "Until", show: (row) => day(row.endsAt) },
      status,
    ],
    defaults: { status: "DRAFT" },
    fields: [
      { name: "titleEn", label: "Text in English", required: true, max: 200 },
      { name: "titleHi", label: "Text in Hindi", max: 200, lang: "hi" },
      { name: "linkUrl", label: "Link", max: 500, hint: "For example /machines" },
      published,
      { name: "startsAt", label: "Show from", kind: "time", hint: "Indian time. It can take up to an hour. Empty means at once" },
      { name: "endsAt", label: "Show until", kind: "time" },
      { name: "mediaId", label: "Picture", kind: "image" },
    ],
  },
  redirects: {
    path: "redirects",
    one: "redirect",
    intro: "Sends visitors from an old address to a new one. When you change a web address, this happens by itself.",
    columns: [
      { label: "From", show: (row) => <strong className="text-ink">{String(row.fromPath)}</strong> },
      { label: "To", show: text("toPath") },
      { label: "Temporary", show: yes("temporary") },
    ],
    fields: [
      { name: "fromPath", label: "Old address", required: true, max: 500, hint: "Starts with /" },
      { name: "toPath", label: "New address", required: true, max: 500, hint: "Starts with / or https://" },
      { name: "temporary", label: "Only for a while", kind: "check" },
    ],
  },
  users: {
    path: "users",
    one: "user",
    intro: "A new user gets an email with a link to choose a password.",
    removal: { action: "Switch off", text: "This person can no longer sign in. Their past work stays. You can switch the account on again." },
    columns: [
      name,
      { label: "Email", show: text("email") },
      { label: "Role", show: (row) => ROLE[row.role as keyof typeof ROLE] },
      { label: "State", show: (row) => (!row.active ? "Switched off" : row.passwordSet ? "Active" : "Waiting for password") },
    ],
    defaults: { active: true, role: "SALES" },
    fields: [
      { name: "fullName", label: "Full name", required: true, max: 120 },
      { name: "email", label: "Email", required: true, max: 254 },
      {
        name: "role",
        label: "Role",
        kind: "select",
        required: true,
        options: [
          { value: "SALES", label: "Sales: enquiries and newsletter" },
          { value: "CONTENT", label: "Content: machines, pages and blog" },
          { value: "SUPER_ADMIN", label: "Super admin: everything" },
        ],
      },
      { name: "active", label: "May sign in", kind: "check" },
    ],
  },
};
