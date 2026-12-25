"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { whatsappLink } from "@/lib/phone";
import { api, download, messageOf } from "./client";
import { useFeedback } from "./feedback";
import { ENQUIRY_STATUS, moment } from "./format";
import { useChoices } from "./record-form";
import type { EnquiryRow, EnquiryStatus, Page } from "./types";
import { Badge, Button, type Column, Heading, Input, Labelled, Loaded, Pager, Select, Table } from "./ui";
import { useData } from "./use-data";

export interface Assignee {
  id: number;
  fullName: string;
}

const FILTERS = ["q", "status", "machineId", "assignedToId", "unassigned", "city", "source", "from", "to", "spam", "deleted"] as const;
const DEFAULT_SORT = "createdAt,desc";

export const StatusOptions = () =>
  Object.entries(ENQUIRY_STATUS).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));

/** Filters, page and order live in the address, so going back and sharing a link keep them. */
export function Enquiries() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const feedback = useFeedback();
  const [chosen, setChosen] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);

  const filter = new URLSearchParams();
  for (const name of FILTERS) {
    const value = params.get(name);
    if (value) filter.set(name, value);
  }
  const sort = params.get("sort") ?? DEFAULT_SORT;
  const list = useData<Page<EnquiryRow>>(`/admin/enquiries?${filter}&size=25&page=${params.get("page") ?? 0}&sort=${sort}`);
  const { data: people } = useData<Assignee[]>("/admin/enquiries/assignees");
  const machines = useChoices("machines");
  const rows = list.data?.items ?? [];
  const deleted = params.get("deleted") === "true";

  const go = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    setChosen(new Set());
    router.replace(`${path}?${next}`, { scroll: false });
  };

  async function change(row: EnquiryRow, status: EnquiryStatus) {
    try {
      await api.patch(`/admin/enquiries/${row.id}`, { status, assignedToId: row.assignedToId, spam: row.spam, version: row.version });
      feedback.done(`${row.name}: ${ENQUIRY_STATUS[status]}`);
    } catch (error) {
      feedback.failed(error);
    }
    list.reload();
  }

  async function bulk(action: "STATUS" | "ASSIGN" | "DELETE" | "RESTORE", more: { status?: string; assignedToId?: number | null } = {}) {
    const count = chosen.size;
    if (
      action === "DELETE" &&
      !(await feedback.confirm({ title: `Delete ${count} enquiries?`, text: "They move to the bin. You can bring them back from there.", action: "Delete" }))
    ) {
      return;
    }
    setBusy(true);
    try {
      const { changed } = await api.post<{ changed: number }>("/admin/enquiries/bulk", { ids: [...chosen], action, ...more });
      feedback.done(`${changed} changed`);
      setChosen(new Set());
    } catch (error) {
      feedback.failed(error);
    }
    setBusy(false);
    list.reload();
  }

  async function save(format: "csv" | "xlsx") {
    setBusy(true);
    await download(`/admin/enquiries/export?${filter}&format=${format}`, `enquiries-${new Date().toISOString().slice(0, 10)}.${format}`).catch((error: unknown) =>
      feedback.failed(new Error(`The export failed. ${messageOf(error)}`)),
    );
    setBusy(false);
  }

  const toggle = (id: number) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };

  const columns: Column<EnquiryRow>[] = [
    {
      label: "Choose",
      show: (row) => (
        <label className="grid size-11 place-items-center">
          <input type="checkbox" aria-label={`Choose ${row.name}, ${row.reference}`} checked={chosen.has(row.id)} onChange={() => toggle(row.id)} className="size-5 accent-blue-700" />
        </label>
      ),
    },
    {
      label: "Name",
      sort: "name",
      show: (row) => (
        <>
          <Link href={`/admin/enquiries/${row.id}`} className="font-semibold text-blue-700 underline underline-offset-4">
            {row.name}
          </Link>
          <span className="block text-sm text-soft">{row.reference}</span>
        </>
      ),
    },
    { label: "Machine", sort: "machineLabel", show: (row) => row.machine ?? "" },
    { label: "City", sort: "city", show: (row) => row.city ?? "" },
    { label: "Received", sort: "createdAt", show: (row) => moment(row.createdAt) },
    {
      label: "Status",
      sort: "status",
      show: (row) =>
        deleted ? (
          <Badge value={row.status} />
        ) : (
          <Select aria-label={`Status of ${row.name}`} value={row.status} onChange={(e) => change(row, e.target.value as EnquiryStatus)} className="min-w-32">
            <StatusOptions />
          </Select>
        ),
    },
    { label: "Assigned to", show: (row) => row.assignedTo ?? "Nobody" },
    { label: "Contact", show: (row) => <ContactLinks row={row} /> },
  ];

  const [by, direction] = sort.split(",");
  const value = (name: (typeof FILTERS)[number]) => params.get(name) ?? "";
  const person = value("unassigned") === "true" ? "none" : value("assignedToId");
  const folder = deleted ? "deleted" : value("spam") === "true" ? "spam" : "";

  return (
    <>
      <Heading title="Enquiries">
        <Button disabled={busy} onClick={() => save("xlsx")}>
          Export Excel
        </Button>
        <Button disabled={busy} onClick={() => save("csv")}>
          Export CSV
        </Button>
      </Heading>

      <search className="mb-5 grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <SearchBox label="Search" hint="Name, phone, email or number" value={value("q")} onChange={(q) => go({ q })} />
        <Labelled label="Status">
          <Select value={value("status")} onChange={(e) => go({ status: e.target.value })}>
            <option value="">All</option>
            <StatusOptions />
          </Select>
        </Labelled>
        <Labelled label="Machine">
          <Select value={value("machineId")} onChange={(e) => go({ machineId: e.target.value })}>
            <option value="">All</option>
            {machines.map((machine) => (
              <option key={machine.value} value={machine.value}>
                {machine.label}
              </option>
            ))}
          </Select>
        </Labelled>
        <Labelled label="Assigned to">
          <Select
            value={person}
            onChange={(e) => go(e.target.value === "none" ? { unassigned: "true", assignedToId: "" } : { unassigned: "", assignedToId: e.target.value })}
          >
            <option value="">Everybody</option>
            <option value="none">Nobody</option>
            {people?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName}
              </option>
            ))}
          </Select>
        </Labelled>
        <SearchBox label="City" value={value("city")} onChange={(city) => go({ city })} />
        <Labelled label="From">
          <Input type="date" value={value("from")} onChange={(e) => go({ from: e.target.value })} />
        </Labelled>
        <Labelled label="To">
          <Input type="date" value={value("to")} onChange={(e) => go({ to: e.target.value })} />
        </Labelled>
        <Labelled label="Folder">
          <Select value={folder} onChange={(e) => go({ spam: e.target.value === "spam" ? "true" : "", deleted: e.target.value === "deleted" ? "true" : "" })}>
            <option value="">Inbox</option>
            <option value="spam">Spam</option>
            <option value="deleted">Bin</option>
          </Select>
        </Labelled>
        {filter.size > 0 && (
          <Button look="quiet" onClick={() => router.replace(path)} className="justify-self-start">
            Clear filters
          </Button>
        )}
      </search>

      {rows.length > 0 && (
        <div className="mb-3 flex min-h-11 flex-wrap items-center gap-2">
          <Button look="quiet" onClick={() => setChosen(chosen.size === rows.length ? new Set() : new Set(rows.map((row) => row.id)))}>
            {chosen.size === rows.length ? "Choose none" : "Choose all on this page"}
          </Button>
          {chosen.size > 0 && (
            <div role="group" aria-label="Change the chosen enquiries" className="flex flex-wrap items-center gap-2">
              <span role="status" className="font-semibold text-ink">
                {chosen.size} chosen
              </span>
              {deleted ? (
                <Button disabled={busy} onClick={() => bulk("RESTORE")}>
                  Bring back
                </Button>
              ) : (
                <>
                  <Select aria-label="Set status" value="" disabled={busy} onChange={(e) => bulk("STATUS", { status: e.target.value })} className="w-auto!">
                    <option value="">Set status…</option>
                    <StatusOptions />
                  </Select>
                  <Select
                    aria-label="Assign to"
                    value=""
                    disabled={busy}
                    onChange={(e) => bulk("ASSIGN", { assignedToId: e.target.value === "none" ? null : Number(e.target.value) })}
                    className="w-auto!"
                  >
                    <option value="">Assign to…</option>
                    <option value="none">Nobody</option>
                    {people?.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName}
                      </option>
                    ))}
                  </Select>
                  <Button disabled={busy} onClick={() => bulk("DELETE")} className="text-danger!">
                    Delete
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <Loaded data={list.data} error={list.error} reload={list.reload}>
        <div aria-busy={list.loading}>
          <Table
            label="Enquiries"
            rows={rows}
            columns={columns}
            empty={filter.size > 0 ? "No enquiry matches these filters." : "No enquiries yet. New ones from the website appear here."}
            sort={{ by: by ?? "", descending: direction === "desc" }}
            onSort={(name) => go({ sort: `${name},${by === name && direction !== "desc" ? "desc" : "asc"}` })}
          />
        </div>
        {list.data && <Pager {...list.data} onPage={(page) => go({ page: page ? String(page) : "" })} />}
      </Loaded>
    </>
  );
}

/** Searches shortly after the last key, not on every key. */
function SearchBox({ label, hint, value, onChange }: { label: string; hint?: string; value: string; onChange: (value: string) => void }) {
  const [typed, setTyped] = useState(value);
  const [known, setKnown] = useState(value);
  // The address can also change from outside, for example with "Clear filters".
  if (known !== value) {
    setKnown(value);
    setTyped(value);
  }
  useEffect(() => {
    if (typed.trim() === value) return;
    const timer = window.setTimeout(() => onChange(typed.trim()), 350);
    return () => window.clearTimeout(timer);
  });
  return (
    <Labelled label={label}>
      <Input type="search" placeholder={hint} value={typed} onChange={(e) => setTyped(e.target.value)} />
    </Labelled>
  );
}

export function ContactLinks({ row }: { row: EnquiryRow }) {
  const greeting = `Hello ${row.name}, this is AT CNC about your enquiry ${row.reference}.`;
  const style = "inline-flex min-h-11 items-center font-semibold underline underline-offset-4";
  return (
    <span className="flex gap-4 whitespace-nowrap">
      <a href={`tel:${row.phone}`} aria-label={`Call ${row.name}`} className={`${style} text-blue-700`}>
        Call
      </a>
      <a href={whatsappLink(row.phone, greeting)} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${row.name}`} className={`${style} text-whatsapp`}>
        WhatsApp
      </a>
    </span>
  );
}
