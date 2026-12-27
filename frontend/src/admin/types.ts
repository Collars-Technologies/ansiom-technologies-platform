export type Role = "SUPER_ADMIN" | "SALES" | "CONTENT";
export type Status = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type EnquiryStatus = "NEW" | "CONTACTED" | "QUOTED" | "WON" | "LOST";
export type MediaKind = "IMAGE" | "VIDEO" | "MODEL_3D" | "PDF";
export type MediaRole = "HERO" | "GALLERY" | "VIDEO" | "MODEL_3D" | "BROCHURE";

export interface Profile {
  id: number;
  email: string;
  fullName: string;
  role: Role;
}

export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

/** Any record of the admin API. Which fields it has is written down in resources.tsx. */
export interface Row {
  id: number;
  version?: number;
  [field: string]: unknown;
}

export interface EnquiryRow {
  id: number;
  reference: string;
  name: string;
  phone: string;
  phoneDisplay: string;
  email: string | null;
  city: string | null;
  machine: string | null;
  material: string | null;
  status: EnquiryStatus;
  assignedToId: number | null;
  assignedTo: string | null;
  source: string | null;
  spam: boolean;
  deletedAt: string | null;
  createdAt: string;
  version: number;
}

export interface EnquiryDetail {
  enquiry: EnquiryRow;
  message: string | null;
  locale: "en" | "hi";
  machineSlug: string | null;
  sourcePage: string | null;
  referrer: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmTerm: string | null;
  utmContent: string | null;
  consentAt: string;
  notes: { id: number; author: string | null; body: string; createdAt: string }[];
  history: { fromStatus: EnquiryStatus | null; toStatus: EnquiryStatus; changedBy: string | null; createdAt: string }[];
  emails: EmailState[];
}

export interface EmailState {
  id: number;
  toSales: boolean;
  recipient: string;
  status: "PENDING" | "SENT" | "FAILED";
  attempts: number;
  lastError: string | null;
  sentAt: string | null;
  nextAttemptAt: string | null;
}

export interface MediaFile {
  id: number;
  kind: MediaKind;
  url: string;
  width: number | null;
  height: number | null;
  bytes: number;
  altEn: string | null;
  altHi: string | null;
  rightsConfirmed: boolean;
  illustrative: boolean;
  /** Names of the machines, articles and banners that show it. */
  usedIn: string[];
  duplicateOf: number | null;
  createdAt: string;
  version: number;
}

export interface LinkedMedia {
  mediaId: number;
  role: MediaRole;
  kind: MediaKind;
  url: string;
  altEn: string | null;
}

export interface AdminMachine extends Row {
  version: number;
  slug: string;
  path: string;
  status: Status;
  drawnModel: string | null;
  featured: boolean;
  categoryId: number;
  translations: Record<string, { name: string }>;
  specs: Row[];
  points: Row[];
  hotspots: Row[];
  media: LinkedMedia[];
  publishBlocker: string | null;
}
