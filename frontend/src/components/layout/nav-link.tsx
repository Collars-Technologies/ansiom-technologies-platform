"use client";

import type { ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";

/** A main menu link that marks the section the visitor is in. */
export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const path = usePathname();
  const current = path === href ? "page" : path.startsWith(`${href}/`) ? "true" : undefined;
  return (
    <Link
      href={href}
      aria-current={current}
      className="flex min-h-12 items-center px-3 font-semibold whitespace-nowrap text-ink decoration-gold-500 decoration-3 underline-offset-8 hover:text-blue-700 aria-[current]:underline"
    >
      {children}
    </Link>
  );
}
