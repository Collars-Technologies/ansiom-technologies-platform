"use client";

import { useMemo, useState } from "react";
import { api } from "./client";
import { useFeedback } from "./feedback";
import type { Values } from "./form-values";
import { PAGE_STATUS } from "./format";
import { nameOf, RecordForm, useChoices } from "./record-form";
import { RESOURCES } from "./resources";
import { TITLES } from "./titles";
import type { Row } from "./types";
import { Button, type Column, Heading, Input, Labelled, LinkButton, Loaded, Select, Table } from "./ui";
import { useAll } from "./use-data";
import { useUser } from "./session";

/** List, form, order and delete for every simple kind of record. */
export function ResourcePage({ name }: { name: string }) {
  const resource = RESOURCES[name]!;
  const { path, one, fields, ownPage } = resource;
  const title = TITLES[name]!;
  const feedback = useFeedback();
  const { user } = useUser();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const { data, error, reload } = useAll<Row>(`/admin/${path}`);
  const [first, second] = resource.names ?? [];
  const firstNames = useChoices(first?.source ?? null);
  const secondNames = useChoices(second?.source ?? null);
  const rows = useMemo(() => data ?? [], [data]);

  const act = async (work: () => Promise<unknown>, message: string) => {
    try {
      await work();
      feedback.done(message);
    } catch (problem) {
      feedback.failed(problem);
    }
    reload();
  };

  async function remove(row: Row) {
    const { action, text } = resource.removal ?? { action: "Delete", text: "This cannot be undone." };
    const label = nameOfRow(row);
    if (!(await feedback.confirm({ title: `${action}: ${label}?`, text, action }))) return;
    await act(() => api.remove(`/admin/${path}/${row.id}`), resource.removal ? "Done" : "Deleted");
  }

  function move(index: number, by: -1 | 1) {
    const ids = rows.map((row) => row.id);
    [ids[index], ids[index + by]] = [ids[index + by]!, ids[index]!];
    void act(() => api.put(`/admin/${path}/order`, { ids }), "Order saved");
  }

  if (editing) {
    const isNew = editing === "new";
    return (
      <>
        <Heading title={isNew ? `New ${one}` : nameOfRow(editing)} />
        <RecordForm
          key={isNew ? "new" : editing.id}
          fields={fields}
          initial={isNew ? (resource.defaults ?? {}) : (editing as Values)}
          isNew={isNew}
          version={isNew ? undefined : editing.version}
          onCancel={() => setEditing(null)}
          onSave={async (request) => {
            if (isNew) await api.post(`/admin/${path}`, request);
            else await api.put(`/admin/${path}/${editing.id}`, request);
            setEditing(null);
            reload();
          }}
        />
      </>
    );
  }

  // Moving works only while the complete list is on the screen in its real order.
  const movable = resource.ordered && !query && !status;
  const shown = rows.filter((row) => (!status || row.status === status) && JSON.stringify(row).toLowerCase().includes(query.toLowerCase()));
  const withStatus = rows.some((row) => row.status);
  const columns: Column<Row>[] = [
    ...resource.columns,
    ...(resource.names ?? []).map(({ label, field, source }) => ({
      label,
      show: (row: Row) => (source === first?.source ? firstNames : secondNames).find((choice) => choice.value === row[field])?.label ?? "",
    })),
    {
      label: "",
      show: (row) => {
        const label = nameOfRow(row);
        const index = rows.indexOf(row);
        return (
          <div className="flex justify-end gap-1 max-md:flex-wrap max-md:justify-start">
            {movable && (
              <>
                <Button look="quiet" aria-label={`Move up: ${label}`} disabled={index === 0} onClick={() => move(index, -1)}>
                  ↑
                </Button>
                <Button look="quiet" aria-label={`Move down: ${label}`} disabled={index === rows.length - 1} onClick={() => move(index, 1)}>
                  ↓
                </Button>
              </>
            )}
            {name === "users" && Boolean(row.active) && (
              <Button look="quiet" onClick={() => act(() => api.post(`/admin/users/${row.id}/reset-password`), `Email sent to ${String(row.email)}`)}>
                Send password link
              </Button>
            )}
            {ownPage ? (
              <LinkButton look="quiet" href={`/admin/${name}/${row.id}`} aria-label={`Edit: ${label}`}>
                Edit
              </LinkButton>
            ) : (
              <Button look="quiet" aria-label={`Edit: ${label}`} onClick={() => setEditing(row)}>
                Edit
              </Button>
            )}
            {!(name === "users" && (row.id === user.id || !row.active)) && !(ownPage && row.status === "ARCHIVED") && (
              <Button look="quiet" aria-label={`${resource.removal?.action ?? "Delete"}: ${label}`} onClick={() => remove(row)} className="text-danger!">
                {resource.removal?.action ?? "Delete"}
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <>
      <Heading title={title}>
        {ownPage ? (
          <LinkButton look="main" href={`/admin/${name}/new`}>
            New {one}
          </LinkButton>
        ) : (
          <Button look="main" onClick={() => setEditing("new")}>
            New {one}
          </Button>
        )}
      </Heading>
      {resource.intro && <p className="mb-5 max-w-3xl">{resource.intro}</p>}
      <Loaded data={data} error={error} reload={reload}>
        {rows.length > 8 && (
          <div className="mb-4 grid max-w-xl gap-3 sm:grid-cols-2">
            <Labelled label="Search">
              <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
            </Labelled>
            {withStatus && (
              <Labelled label="Status">
                <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">All</option>
                  {Object.entries(PAGE_STATUS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Labelled>
            )}
          </div>
        )}
        <Table label={title} rows={shown} columns={columns} empty={query || status ? "Nothing matches your search." : "Nothing here yet."} />
      </Loaded>
    </>
  );
}

const nameOfRow = (row: Row) => String(row.questionEn ?? row.customerName ?? row.titleEn ?? row.fromPath ?? nameOf(row));
