import "../globals.css";
import type { Metadata } from "next";
import { fontVariables } from "../fonts";

export const metadata: Metadata = {
  title: { default: "Admin | AT CNC", template: "%s | AT CNC Admin" },
  robots: { index: false, follow: false },
  referrer: "same-origin",
};

/** The admin panel is separate from the website: English only, no visitor scripts. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body>{children}</body>
    </html>
  );
}
