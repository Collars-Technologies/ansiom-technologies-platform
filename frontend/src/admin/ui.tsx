"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ENQUIRY_STATUS, PAGE_STATUS } from "./format";
import { useReady } from "@/lib/use-ready";

const BASE = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 font-semibold leading-tight disabled:cursor-not-allowed disabled:opacity-60";
const LOOKS = {
  main: "bg-blue-700 text-white hover:bg-blue-800",
  plain: "border border-control bg-white text-ink hover:border-blue-700 hover:text-blue-700",
  danger: "bg-danger text-white hover:bg-[#8f1b12]",
  quiet: "text-blue-700 hover:bg-surface",
} as const;
type Look = keyof typeof LOOKS;

export function Button({ look = "plain", className = "", disabled, ...props }: ComponentProps<"button"> & { look?: Look }) {
  const ready = useReady();
  return <button type="button" {...props} disabled={disabled || (props.type === "submit" && !ready)} className={`${BASE} ${LOOKS[look]} ${className}`} />;
}

export function LinkButton({ look = "plain", className = "", ...props }: ComponentProps<typeof Link> & { look?: Look }) {
  return <Link {...props} className={`${BASE} ${LOOKS[look]} ${className}`} />;
}

export function Heading({ title, back, children }: { title: string; back?: { href: string; label: string }; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div>
        {back && (
          <Link href={back.href} className="inline-flex min-h-8 items-center text-sm font-semibold text-blue-700 hover:underline">
            ← {back.label}
          </Link>
        )}
        <h1 className="text-3xl">{title}</h1>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export const Card = ({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) => (
  <section className={`rounded-2xl border border-line bg-white p-5 ${className}`}>
    {title && <h2 className="mb-4 text-lg">{title}</h2>}
    {children}
  </section>
);

/** Shows loading and errors in one way everywhere. */
export function Loaded({ data, error, reload, children }: { data: unknown; error?: string; reload: () => void; children: ReactNode }) {
  if (error) {
    return (
      <div role="alert" className="rounded-2xl border border-line bg-white p-6">
        <p className="mb-4 text-ink">{error}</p>
        <Button onClick={reload}>Try again</Button>
      </div>
    );
  }
  if (data === undefined) return <p role="status" className="p-6">Loading…</p>;
  return children;
}

const TONES: Record<string, string> = {
  NEW: "bg-blue-700 text-white",
  CONTACTED: "bg-[#dcebfb] text-blue-800",
  QUOTED: "bg-[#fff0c7] text-[#6b4600]",
  WON: "bg-[#d9f2e4] text-whatsapp-dark",
  LOST: "bg-line text-ink",
  DRAFT: "bg-[#fff0c7] text-[#6b4600]",
  PUBLISHED: "bg-[#d9f2e4] text-whatsapp-dark",
  ARCHIVED: "bg-line text-ink",
};

export function Badge({ value }: { value: string }) {
  const label = { ...ENQUIRY_STATUS, ...PAGE_STATUS }[value as keyof typeof ENQUIRY_STATUS] ?? value;
  return <span className={`inline-block rounded-full px-3 py-0.5 text-sm font-semibold whitespace-nowrap ${TONES[value] ?? "bg-line text-ink"}`}>{label}</span>;
}

export interface Column<T> {
  label: string;
  show: (row: T) => ReactNode;
  /** Name for sorting on the server. */
  sort?: string;
}

interface TableProps<T> {
  label: string;
  rows: T[];
  columns: Column<T>[];
  empty: string;
  sort?: { by: string; descending: boolean };
  onSort?: (by: string) => void;
}

/** A table on computers and a list of cards on phones. The change is made in globals.css. */
export function Table<T extends { id: number }>({ label, rows, columns, empty, sort, onSort }: TableProps<T>) {
  if (rows.length === 0) return <p className="rounded-2xl border border-line bg-white p-6">{empty}</p>;
  return (
    <div className="relative overflow-x-auto rounded-2xl border border-line bg-white">
      <table aria-label={label} className="admin-table">
        <thead>
          <tr>
            {columns.map(({ label: name, sort: by }, i) => {
              const active = by !== undefined && sort?.by === by;
              return (
                <th key={i} scope="col" aria-sort={active ? (sort.descending ? "descending" : "ascending") : undefined}>
                  {by && onSort ? (
                    <button type="button" onClick={() => onSort(by)} className="min-h-11 font-semibold hover:text-blue-700">
                      {name} {active && <span aria-hidden="true">{sort.descending ? "↓" : "↑"}</span>}
                    </button>
                  ) : (
                    name || <span className="sr-only">Actions</span>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map((column, i) => (
                <td key={i} data-label={column.label}>
                  {column.show(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ page, totalPages, totalItems, onPage }: { page: number; totalPages: number; totalItems: number; onPage: (page: number) => void }) {
  if (totalPages < 2) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <Button disabled={page === 0} onClick={() => onPage(page - 1)}>
        Previous
      </Button>
      <span className="tabular-nums">
        Page {page + 1} of {totalPages} ({totalItems})
      </span>
      <Button disabled={page + 1 >= totalPages} onClick={() => onPage(page + 1)}>
        Next
      </Button>
    </nav>
  );
}

const CONTROL =
  "w-full min-h-11 rounded-input border border-control bg-white px-3 py-2 text-base text-ink aria-invalid:border-danger aria-invalid:bg-danger/5";

export const Input = (props: ComponentProps<"input">) => <input {...props} className={`${CONTROL} ${props.className ?? ""}`} />;
export const Textarea = (props: ComponentProps<"textarea">) => <textarea rows={3} {...props} className={CONTROL} />;
export const Select = (props: ComponentProps<"select">) => <select {...props} className={`${CONTROL} ${props.className ?? ""}`} />;

export function Check({ label, hint, ...props }: ComponentProps<"input"> & { label: string; hint?: string }) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input {...props} type="checkbox" className="size-5 shrink-0 accent-blue-700" />
      <span>
        <span className="font-semibold text-ink">{label}</span>
        {hint && <span className="block text-sm text-soft">{hint}</span>}
      </span>
    </label>
  );
}

/** A label above one control, for filters and other small forms. */
export function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-ink">{label}</span>
      {children}
    </label>
  );
}
