import type { Locale } from "@/i18n/routing";

export interface TocItem {
  id: string;
  title: string;
}

const strip = (html: string) => html.replace(/<[^>]+>/g, "");

/**
 * Prepares text from the admin panel for a page. The API has already removed scripts and unsafe
 * markup. Headings get ids for the table of contents, and Hindi readers stay on Hindi pages.
 */
export function prepareHtml(html: string, locale: Locale): { html: string; toc: TocItem[] } {
  const toc: TocItem[] = [];
  let result = html.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, inner: string) => {
    const id = `part-${toc.length + 1}`;
    toc.push({ id, title: decode(strip(inner)) });
    return `<h2 id="${id}">${inner}</h2>`;
  });
  if (locale === "hi") result = result.replace(/href="\/(?!hi[/"]|\/)/g, 'href="/hi/');
  return { html: result, toc };
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&nbsp;": " " };
const decode = (text: string) => text.replace(/&(amp|lt|gt|quot|nbsp);/g, (entity) => ENTITIES[entity]!);
