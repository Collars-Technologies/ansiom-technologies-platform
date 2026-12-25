"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "./client";
import { useFeedback } from "./feedback";
import type { Values } from "./form-values";
import { HotspotsTab, MediaTab, PointsTab, SpecsTab } from "./machine-tabs";
import { nameOf, RecordForm } from "./record-form";
import { RESOURCES } from "./resources";
import { useUser } from "./session";
import { TITLES } from "./titles";
import type { AdminMachine, Row, Status } from "./types";
import { Badge, Button, Heading, LinkButton, Loaded } from "./ui";
import { useData } from "./use-data";

const TABS = [
  { key: "", label: "Texts" },
  { key: "specs", label: "Specs" },
  { key: "points", label: "Features and uses" },
  { key: "files", label: "Photos and files" },
  { key: "hotspots", label: "3D hotspots" },
];

interface Publishable extends Row {
  path: string;
  status: Status;
  publishBlocker: string | null;
}

/** One machine, guide, city page or blog post. "new" starts an empty one. */
export function EditorPage({ name, id }: { name: string; id: string }) {
  const resource = RESOURCES[name]!;
  const router = useRouter();
  const feedback = useFeedback();
  const { user } = useUser();
  const tab = useSearchParams().get("tab") ?? "";
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const isNew = id === "new";
  const address = `/admin/${resource.path}/${id}`;
  const { data, error, reload, set } = useData<Publishable>(isNew ? null : address);
  const back = { href: `/admin/${name}`, label: TITLES[name]! };

  if (isNew) {
    return (
      <>
        <Heading title={`New ${resource.one}`} back={back} />
        {name === "machines" && <p className="mb-5">Fill in the texts and save. Then you can add photos, a PDF, specs and a 3D model.</p>}
        <RecordForm
          fields={resource.fields}
          initial={resource.defaults ?? {}}
          isNew
          onSave={async (request) => {
            const made = await api.post<Row>(`/admin/${resource.path}`, request);
            router.replace(`/admin/${name}/${made.id}`);
          }}
        />
      </>
    );
  }

  const act = async (work: () => Promise<Publishable | void>, message: string) => {
    setBusy(true);
    try {
      const changed = await work();
      feedback.done(message);
      if (changed) set(changed);
      else reload();
    } catch (problem) {
      feedback.failed(problem);
    }
    setBusy(false);
  };

  async function archive(row: Publishable) {
    const yes = await feedback.confirm({
      title: `Archive ${nameOf(row)}?`,
      text: "It disappears from the website. It stays in this list and can be brought back.",
      action: "Archive",
    });
    if (yes) await act(() => api.remove(address), "Archived");
  }

  async function erase(row: Publishable) {
    const yes = await feedback.confirm({
      title: `Delete ${nameOf(row)} for ever?`,
      text: "The machine with its texts, specs and questions is removed and cannot be brought back. Its photos stay under Files.",
      action: "Delete",
    });
    if (!yes) return;
    setBusy(true);
    try {
      await api.remove(`${address}/permanent`);
      feedback.done("Deleted");
      router.replace(`/admin/${name}`);
    } catch (problem) {
      feedback.failed(problem);
      setBusy(false);
    }
  }

  async function duplicate() {
    setBusy(true);
    try {
      const copy = await api.post<Row>(`${address}/duplicate`);
      feedback.done("Copied. This is the new draft.");
      router.push(`/admin/${name}/${copy.id}`);
    } catch (problem) {
      feedback.failed(problem);
    }
    setBusy(false);
  }

  const online = data?.status === "PUBLISHED";
  const machine = name === "machines" ? (data as unknown as AdminMachine | undefined) : undefined;
  const save = async (part: string, items: unknown) => {
    set(await api.put<Publishable>(`${address}/${part}`, { version: data?.version, items }));
  };

  return (
    <>
      <Heading title={data ? nameOf(data) : TITLES[name]!} back={back}>
        {data && (
          <>
            {online ? (
              <LinkButton href={data.path} target="_blank">
                View on website
              </LinkButton>
            ) : (
              <Button look="main" disabled={busy || dirty || data.publishBlocker !== null} onClick={() => act(() => api.post(`${address}/publish`), "Now on the website")}>
                Publish
              </Button>
            )}
            {data.status !== "DRAFT" && (
              <Button disabled={busy || dirty} onClick={() => act(() => api.post(`${address}/unpublish`), "Now a draft")}>
                Back to draft
              </Button>
            )}
            {machine && (
              <Button disabled={busy || dirty} onClick={duplicate}>
                Copy
              </Button>
            )}
            {data.status !== "ARCHIVED" && (
              <Button disabled={busy || dirty} onClick={() => archive(data)} className="text-danger!">
                Archive
              </Button>
            )}
            {machine && data.status === "ARCHIVED" && user.role === "SUPER_ADMIN" && (
              <Button look="danger" disabled={busy || dirty} onClick={() => erase(data)}>
                Delete for ever
              </Button>
            )}
          </>
        )}
      </Heading>
      <Loaded data={data} error={error} reload={reload}>
        {data && (
          <>
            <p className="mb-5 flex flex-wrap items-center gap-3">
              <Badge value={data.status} />
              {dirty ? "Save your changes first, then publish." : !online && data.publishBlocker && `Before publishing: ${data.publishBlocker}`}
            </p>
            {machine && tab === "" && !machine.media.some((file) => file.role === "HERO") && (
              <p className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-4">
                This machine has no photo yet.
                <LinkButton href={`/admin/${name}/${id}?tab=files`}>Add photos</LinkButton>
              </p>
            )}
            {machine && (
              <nav aria-label="Parts of this machine" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
                {TABS.map(({ key, label }) => (
                  <LinkButton
                    key={key}
                    look="quiet"
                    href={`/admin/${name}/${id}${key && `?tab=${key}`}`}
                    aria-current={tab === key ? "page" : undefined}
                    className="shrink-0 rounded-b-none! aria-[current=page]:bg-blue-700 aria-[current=page]:text-white"
                  >
                    {label}
                  </LinkButton>
                ))}
              </nav>
            )}
            {/* The version in the key starts the form afresh after every save. */}
            {machine && tab === "specs" ? (
              <SpecsTab key={data.version} machine={machine} onSave={(items) => save("specs", items)} onDirty={setDirty} />
            ) : machine && tab === "points" ? (
              <PointsTab key={data.version} machine={machine} onSave={(items) => save("points", items)} onDirty={setDirty} />
            ) : machine && tab === "hotspots" ? (
              <HotspotsTab key={data.version} machine={machine} onSave={(items) => save("hotspots", items)} onDirty={setDirty} />
            ) : machine && tab === "files" ? (
              <MediaTab machine={machine} onSave={(items) => save("media", items)} />
            ) : (
              <RecordForm
                key={data.version}
                fields={resource.fields}
                initial={data as Values}
                isNew={false}
                version={data.version}
                onDirty={setDirty}
                onSave={async (request) => set(await api.put<Publishable>(address, request))}
              />
            )}
          </>
        )}
      </Loaded>
    </>
  );
}
