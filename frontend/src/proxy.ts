import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Everything except the admin panel, internal paths and files such as /logo.png.
  matcher: "/((?!api|admin|_next|_vercel|.*\\..*).*)",
};
