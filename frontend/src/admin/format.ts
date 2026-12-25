const DATE = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
const TIME = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

/** Always Indian time, wherever the computer is. */
export const day = (iso: unknown) => (typeof iso === "string" ? DATE.format(new Date(iso)) : "");
export const moment = (iso: unknown) => (typeof iso === "string" ? TIME.format(new Date(iso)) : "");

export const fileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** "Bridge Saw 5-Axis" becomes "bridge-saw-5-axis". */
export const slugOf = (text: string) =>
  text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);

export const ENQUIRY_STATUS = { NEW: "New", CONTACTED: "Contacted", QUOTED: "Quoted", WON: "Won", LOST: "Lost" } as const;
export const PAGE_STATUS = { DRAFT: "Draft", PUBLISHED: "Published", ARCHIVED: "Archived" } as const;
export const ROLE = { SUPER_ADMIN: "Super admin", SALES: "Sales", CONTENT: "Content" } as const;
