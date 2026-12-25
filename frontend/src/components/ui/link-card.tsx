import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { ArrowIcon } from "./icons";

interface Props {
  href: string;
  title: string;
  text?: string | null;
  /** Small line at the bottom, next to the arrow. */
  note?: ReactNode;
  lang?: string;
}

export function LinkCard({ href, title, text, note, lang }: Props) {
  return (
    <Link
      href={href}
      lang={lang}
      data-tilt="5"
      className="group flex h-full flex-col rounded-card border border-line bg-white p-7 transition duration-250 ease-out-soft hover:shadow-raised"
    >
      <h3 className="text-h3 group-hover:text-blue-700">{title}</h3>
      {text && <p className="mt-3">{text}</p>}
      <span className="mt-auto flex items-center justify-between gap-3 pt-6 font-semibold text-blue-700">
        <span>{note}</span>
        <ArrowIcon className="transition duration-250 group-hover:translate-x-1" />
      </span>
    </Link>
  );
}
