import type { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

const addresses = createMiddleware(routing);

/**
 * Turns /about into /en/about and /en/about back into /about.
 *
 * next-intl also adds a request header with the language. On Cloudflare a page whose request was
 * changed counts as personal and is never kept, so every visit would be drawn afresh. The pages take
 * the language from their address instead, so the header is taken off again.
 */
export default function proxy(request: NextRequest) {
  const response = addresses(request);
  for (const name of [...response.headers.keys()]) {
    if (name === "x-middleware-override-headers" || name.startsWith("x-middleware-request-")) response.headers.delete(name);
  }
  return response;
}

export const config = {
  // Everything except the admin panel, internal paths and files such as /logo.png.
  matcher: "/((?!api|admin|_next|_vercel|.*\\..*).*)",
};
