import { readLocale } from "@/i18n/locale";
import { redirectOrNotFound } from "@/lib/missing";

// Built on the first visit and then kept, like every other page.
export const generateStaticParams = () => [];

/** Catches every address without a page: old addresses move on, unknown ones get a real 404. */
export default async function UnknownPage({ params }: { params: Promise<{ locale: string; path: string[] }> }) {
  const locale = await readLocale(params);
  const { path } = await params;
  return redirectOrNotFound("/" + path.map(decodeURIComponent).join("/"), locale);
}
