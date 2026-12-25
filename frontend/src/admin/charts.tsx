"use client";

import Link from "next/link";
import { useState } from "react";

export interface Count {
  label: string;
  count: number;
}

const SHORT = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const shortDay = (iso: string) => SHORT.format(new Date(iso));

/** One column per day. The numbers are also in a table, for keyboards and screen readers. */
export function DayChart({ days }: { days: { day: string; count: number }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const top = Math.max(1, ...days.map((d) => d.count));
  const shown = active === null ? null : days[active];
  if (days.length === 0) return <p>No days to show.</p>;
  return (
    <figure>
      <div aria-hidden="true" className="relative pt-9" onPointerLeave={() => setActive(null)}>
        {shown && active !== null && (
          <p
            className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg bg-ink px-2.5 py-1 text-sm whitespace-nowrap text-white"
            style={{ left: `clamp(4.5rem, ${((active + 0.5) / days.length) * 100}%, calc(100% - 4.5rem))` }}
          >
            {shortDay(shown.day)}: <strong>{shown.count}</strong>
          </p>
        )}
        <div className="relative border-t border-line">
          <span className="absolute -top-3 right-0 bg-white pl-2 text-sm text-soft tabular-nums">{top}</span>
          <div className="flex h-44 items-stretch border-b border-control">
            {days.map((d, i) => (
              // The whole height reacts, because short columns are hard to hit.
              <div key={d.day} onPointerEnter={() => setActive(i)} className="flex min-w-0 flex-1 items-end justify-center px-px">
                <div
                  className={`w-full max-w-6 rounded-t ${active === i ? "bg-blue-500" : "bg-blue-700"}`}
                  style={{ height: `${(d.count / top) * 100}%` }}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-1 flex justify-between text-sm text-soft">
          <span>{shortDay(days[0]!.day)}</span>
          <span>{shortDay(days.at(-1)!.day)}</span>
        </div>
      </div>
      <details className="mt-3">
        <summary className="inline-flex min-h-11 items-center font-semibold text-blue-700">Show as table</summary>
        <div className="max-h-64 overflow-y-auto" tabIndex={0} role="region" aria-label="Enquiries per day">
          <table className="w-full max-w-xs text-left tabular-nums">
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Enquiries</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.day}>
                  <td>{shortDay(d.day)}</td>
                  <td>{d.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/** Ranked bars with their numbers written out. */
export function Ranking({ rows, href }: { rows: Count[]; href?: (label: string) => string | null }) {
  const top = Math.max(1, ...rows.map((row) => row.count));
  if (rows.length === 0) return <p>No enquiries in this time.</p>;
  return (
    <ul className="grid gap-3">
      {rows.map((row) => {
        const link = href?.(row.label);
        return (
          <li key={row.label}>
            <div className="flex justify-between gap-4">
              {link ? (
                <Link href={link} className="font-semibold text-ink underline decoration-control underline-offset-4 hover:text-blue-700">
                  {row.label}
                </Link>
              ) : (
                <span>{row.label}</span>
              )}
              <span className="font-semibold text-ink tabular-nums">{row.count}</span>
            </div>
            <div aria-hidden="true" className="mt-1.5 h-2 rounded-r bg-blue-700" style={{ width: `${Math.max(1, (row.count / top) * 100)}%` }} />
          </li>
        );
      })}
    </ul>
  );
}
