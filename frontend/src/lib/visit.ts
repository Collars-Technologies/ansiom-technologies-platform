/** Where the visitor came from. Read on their first page and sent along with an enquiry. */
const KEY = "at-visit";
const UTM = {
  utm_source: "utmSource",
  utm_medium: "utmMedium",
  utm_campaign: "utmCampaign",
  utm_term: "utmTerm",
  utm_content: "utmContent",
} as const;

export type Visit = Partial<Record<(typeof UTM)[keyof typeof UTM] | "referrer", string>>;

export function readVisit(search: string, referrer: string, ownHost: string): Visit {
  const visit: Visit = {};
  const params = new URLSearchParams(search);
  for (const [param, field] of Object.entries(UTM) as [keyof typeof UTM, (typeof UTM)[keyof typeof UTM]][]) {
    const value = params.get(param)?.trim().slice(0, 120);
    if (value) visit[field] = value;
  }
  // Only the site name: full addresses can contain private data.
  if (URL.canParse(referrer) && new URL(referrer).host !== ownHost) {
    visit.referrer = new URL(referrer).origin.slice(0, 500);
  }
  return visit;
}

export function rememberVisit(): void {
  try {
    if (sessionStorage.getItem(KEY)) return;
    const visit = readVisit(location.search, document.referrer, location.host);
    sessionStorage.setItem(KEY, JSON.stringify(visit));
  } catch {
    // Private browsing may block storage. The enquiry works without it.
  }
}

export function recallVisit(): Visit {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Visit;
  } catch {
    return {};
  }
}
