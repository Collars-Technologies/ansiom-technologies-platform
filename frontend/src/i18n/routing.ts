import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "hi"],
  defaultLocale: "en",
  // English has no prefix: /about and /hi/about.
  localePrefix: "as-needed",
  // Visitors and search engines always get the page they asked for. They switch language themselves.
  localeDetection: false,
  localeCookie: false,
  // Pages set these links themselves, because not every page exists in Hindi.
  alternateLinks: false,
});

export type Locale = (typeof routing.locales)[number];
