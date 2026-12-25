"use client";

import Link from "next/link";
import { useState } from "react";
import { type Count, DayChart, Ranking } from "./charts";
import { ENQUIRY_STATUS, moment } from "./format";
import { can, useUser } from "./session";
import type { EnquiryStatus } from "./types";
import { Badge, Card, Heading, Labelled, Loaded, Select } from "./ui";
import { useData } from "./use-data";

interface Enquiries {
  totals: { today: number; week: number; month: number; unassigned: number; failedEmails: number };
  byStatus: Count[];
  byMachine: Count[];
  byCity: Count[];
  bySource: Count[];
  daily: { day: string; count: number }[];
  recent: { id: number; reference: string; name: string; city: string | null; machine: string | null; status: EnquiryStatus; createdAt: string }[];
}

type Content = Record<
  "machinesPublished" | "machinesDraft" | "machinesWithoutHindi" | "specsToReview" | "pagesDraft" | "postsDraft" | "testimonialsUnverified" | "mediaWithoutRights",
  number
>;

function Tile({ label, value, href, alert = false }: { label: string; value: number; href: string; alert?: boolean }) {
  return (
    <Link href={href} className="block rounded-2xl border border-line bg-white p-5 hover:border-blue-700">
      <span className="block font-display text-4xl leading-none font-bold text-ink">{value}</span>
      <span className={`mt-2 block ${alert && value > 0 ? "font-semibold text-danger" : ""}`}>{label}</span>
    </Link>
  );
}

/** Today's date in India, some days back, as 2026-12-31. */
const daysAgo = (days: number) => new Date(Date.now() + 5.5 * 3_600_000 - days * 86_400_000).toISOString().slice(0, 10);

export function Dashboard() {
  const { user } = useUser();
  return (
    <>
      <Heading title="Dashboard" />
      <div className="grid gap-10">
        {can(user, ["SUPER_ADMIN", "SALES"]) && <Sales />}
        {can(user, ["SUPER_ADMIN", "CONTENT"]) && <Website />}
      </div>
    </>
  );
}

function Sales() {
  const [days, setDays] = useState("30");
  const { data, error, reload } = useData<Enquiries>(`/admin/dashboard/enquiries?from=${daysAgo(Number(days) - 1)}&to=${daysAgo(0)}`);
  const period = `&from=${daysAgo(Number(days) - 1)}`;
  return (
    <Loaded data={data} error={error} reload={reload}>
      {data && (
        <div className="grid gap-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Tile label="Today" value={data.totals.today} href={`/admin/enquiries?from=${daysAgo(0)}`} />
            <Tile label="This week" value={data.totals.week} href="/admin/enquiries" />
            <Tile label="This month" value={data.totals.month} href="/admin/enquiries" />
            <Tile label="Assigned to nobody" value={data.totals.unassigned} href="/admin/enquiries?unassigned=true" alert />
          </div>
          {data.totals.failedEmails > 0 && (
            <p role="alert" className="rounded-2xl border border-danger bg-white p-4 font-semibold text-danger">
              {data.totals.failedEmails} emails could not be sent. The enquiries are safe here. Check the mail settings of the server.
            </p>
          )}
          <div className="max-w-60">
            <Labelled label="Time shown in the charts">
              <Select value={days} onChange={(e) => setDays(e.target.value)}>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
              </Select>
            </Labelled>
          </div>
          <Card title="Enquiries per day">
            <DayChart days={data.daily} />
          </Card>
          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="By status">
              <StatusRanking rows={data.byStatus} period={period} />
            </Card>
            <Card title="By machine">
              <Ranking rows={data.byMachine} />
            </Card>
            <Card title="By city">
              <Ranking rows={data.byCity} />
            </Card>
            <Card title="By source">
              <Ranking rows={data.bySource} />
            </Card>
          </div>
          <Card title="Newest enquiries">
            {data.recent.length === 0 && <p>No enquiries yet.</p>}
            <ul>
              {data.recent.map((row) => (
                <li key={row.id} className="border-t border-line first:border-0">
                  <Link href={`/admin/enquiries/${row.id}`} className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 hover:text-blue-700">
                    <span>
                      <strong className="text-ink">{row.name}</strong> {[row.city, row.machine].filter(Boolean).join(", ")}
                    </span>
                    <span className="flex items-center gap-3 text-sm">
                      {moment(row.createdAt)} <Badge value={row.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </Loaded>
  );
}

function StatusRanking({ rows, period }: { rows: Count[]; period: string }) {
  const names = ENQUIRY_STATUS as Record<string, string>;
  const codes = Object.fromEntries(Object.entries(names).map(([code, label]) => [label, code]));
  return <Ranking rows={rows.map((row) => ({ ...row, label: names[row.label] ?? row.label }))} href={(label) => `/admin/enquiries?status=${codes[label]}${period}`} />;
}

const TASKS: { key: keyof Content; label: string; href: string; alert?: boolean }[] = [
  { key: "machinesPublished", label: "Machines online", href: "/admin/machines" },
  { key: "machinesDraft", label: "Machines in draft", href: "/admin/machines" },
  { key: "machinesWithoutHindi", label: "Machines without Hindi", href: "/admin/machines" },
  { key: "specsToReview", label: "Specs to check", href: "/admin/machines", alert: true },
  { key: "pagesDraft", label: "Pages in draft", href: "/admin/pages" },
  { key: "postsDraft", label: "Posts in draft", href: "/admin/blog" },
  { key: "testimonialsUnverified", label: "Unverified testimonials", href: "/admin/testimonials" },
  { key: "mediaWithoutRights", label: "Files without confirmed rights", href: "/admin/media", alert: true },
];

function Website() {
  const { data, error, reload } = useData<Content>("/admin/dashboard/content");
  return (
    <section>
      <h2 className="mb-4 text-xl">Website content</h2>
      <Loaded data={data} error={error} reload={reload}>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {data && TASKS.map(({ key, ...tile }) => <Tile key={key} {...tile} value={data[key]} />)}
        </div>
      </Loaded>
    </section>
  );
}
