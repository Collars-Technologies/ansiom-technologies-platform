/** Fixed facts about this website. Contact details come from the admin panel, through the API. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3010").replace(/\/$/, "");
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1";
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "";

/** Registered name of the business, for the legal pages. They stay out of Google until it is set. */
export const LEGAL_NAME = process.env.LEGAL_NAME || "[LEGAL NAME]";
export const LEGAL_READY = Boolean(process.env.LEGAL_NAME);

/** Off unless switched on, so a test copy of the site never reaches Google. */
export const INDEXABLE = process.env.SITE_INDEXABLE === "true";
