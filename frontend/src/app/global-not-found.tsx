import "./globals.css";
import type { Metadata } from "next";
import { fontVariables } from "./fonts";

export const metadata: Metadata = { title: "Page not found | AT CNC", robots: { index: false } };

/** For addresses outside the site's structure, such as a missing file. It must work on its own. */
export default function GlobalNotFound() {
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <main className="page section">
          <h1 className="headline text-h1">This page does not exist</h1>
          <p className="mt-5 text-lg">
            {/* A full page load, because this page is outside the site's layout. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="font-semibold text-blue-700 underline">
              Go to the AT CNC home page
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
