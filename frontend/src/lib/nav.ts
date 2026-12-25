import type { CategoryView } from "./api";

/** Main menu after "Machines". Labels are the keys of "nav" in messages/. */
export const MAIN_LINKS = [
  { key: "industries", href: "/industries" },
  { key: "services", href: "/services" },
  { key: "about", href: "/about" },
  { key: "blog", href: "/blog" },
  { key: "contact", href: "/contact" },
] as const;

export const FOOTER_LINKS = [
  { key: "locations", href: "/locations" },
  { key: "distributor", href: "/become-distributor" },
  { key: "privacy", href: "/privacy-policy" },
  { key: "terms", href: "/terms" },
] as const;

/** Pages that do not come from the database and may appear in Google. */
export const STATIC_PAGES = [
  "/",
  "/quote",
  "/machines",
  "/industries",
  "/services",
  "/about",
  "/blog",
  "/contact",
  "/locations",
  "/become-distributor",
] as const;

/** Small categories have no page of their own, only a filter in the catalogue. */
export const categoryHref = (c: Pick<CategoryView, "hasPage" | "path" | "slug">) =>
  c.hasPage ? c.path : `/machines?category=${c.slug}`;
