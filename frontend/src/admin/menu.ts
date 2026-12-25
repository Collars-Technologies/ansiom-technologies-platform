import type { Role } from "./types";

const EVERYONE: readonly Role[] = ["SUPER_ADMIN", "SALES", "CONTENT"];
const SALES: readonly Role[] = ["SUPER_ADMIN", "SALES"];
const CONTENT: readonly Role[] = ["SUPER_ADMIN", "CONTENT"];
const SUPER: readonly Role[] = ["SUPER_ADMIN"];

export interface MenuItem {
  href: string;
  label: string;
  roles: readonly Role[];
}

/** The menu and the access rules of the pages. The same rules are enforced by the API. */
export const MENU: { title: string; items: MenuItem[] }[] = [
  {
    title: "Sales",
    items: [
      { href: "/admin", label: "Dashboard", roles: EVERYONE },
      { href: "/admin/enquiries", label: "Enquiries", roles: SALES },
      { href: "/admin/newsletter", label: "Newsletter", roles: SALES },
    ],
  },
  {
    title: "Catalogue",
    items: [
      { href: "/admin/machines", label: "Machines", roles: CONTENT },
      { href: "/admin/categories", label: "Categories", roles: CONTENT },
      { href: "/admin/divisions", label: "Divisions", roles: CONTENT },
      { href: "/admin/industries", label: "Industries", roles: CONTENT },
      { href: "/admin/media", label: "Files", roles: CONTENT },
    ],
  },
  {
    title: "Website",
    items: [
      { href: "/admin/pages", label: "Guides and cities", roles: CONTENT },
      { href: "/admin/blog", label: "Blog posts", roles: CONTENT },
      { href: "/admin/blog-categories", label: "Blog categories", roles: CONTENT },
      { href: "/admin/blog-authors", label: "Blog authors", roles: CONTENT },
      { href: "/admin/faqs", label: "FAQs", roles: CONTENT },
      { href: "/admin/testimonials", label: "Testimonials", roles: CONTENT },
      { href: "/admin/banners", label: "Banners", roles: CONTENT },
      { href: "/admin/redirects", label: "Redirects", roles: CONTENT },
    ],
  },
  {
    title: "System",
    items: [
      { href: "/admin/settings", label: "Contact details", roles: SUPER },
      { href: "/admin/users", label: "Users", roles: SUPER },
      { href: "/admin/audit-log", label: "Activity log", roles: SUPER },
    ],
  },
];

/** The menu entry an address belongs to. Pages without an entry, such as the profile, are open to all. */
export function entryFor(path: string): MenuItem | undefined {
  return MENU.flatMap((group) => group.items).find(({ href }) => path === href || (href !== "/admin" && path.startsWith(`${href}/`)));
}
