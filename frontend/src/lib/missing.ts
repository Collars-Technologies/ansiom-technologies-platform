import "server-only";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getRedirects } from "./api";
import { localPath } from "./seo";

/** For an address without a page: sends visitors on if it moved, otherwise shows the 404 page. */
export async function redirectOrNotFound(path: string, locale: Locale): Promise<never> {
  const moved = (await getRedirects()).find((r) => r.from === path);
  if (!moved) notFound();
  const target = localPath(moved.to, locale);
  if (moved.status === 302) redirect(target);
  permanentRedirect(target);
}
