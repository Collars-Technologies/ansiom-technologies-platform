"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Action, ActionsMenu } from "./actions-menu";
import { AddressDialog } from "./address-dialog";
import { api, ApiError } from "./client";
import { useFeedback } from "./feedback";
import type { Values } from "./form-values";
import { HotspotsTab, MediaTab, PointsTab, SpecsTab } from "./machine-tabs";
import { nameOf, type PartHandle, RecordForm } from "./record-form";
import { RESOURCES } from "./resources";
import { useUser } from "./session";
import { TITLES } from "./titles";
import type { AdminMachine, Row, Status } from "./types";
import { Badge, Button, Heading, LinkButton, Loaded } from "./ui";
import { useData } from "./use-data";
import { useUnsaved } from "./use-unsaved";
import { useWebsite } from "./use-website";

const TABS = [
  { key: "", label: "Texts" },
  { key: "specs", label: "Specs" },
  { key: "points", label: "Features and uses" },
  { key: "files", label: "Photos and files" },
  { key: "hotspots", label: "3D hotspots" },
];
/** Names the API and the public pages use for each kind of page. */
const TYPES: Record<string, string> = { machines: "machine", pages: "page", blog: "blog-post" };

interface Publishable extends Row {
  version: number;
  slug: string;
  path: string;
  status: Status;
  publishBlocker: string | null;
}

/** One machine, guide, city page or blog post. "new" starts an empty one. */
export function EditorPage({ name, id }: { name: string; id: string }) {
  return id === "new" ? <NewRecord name={name} /> : <Editor name={name} id={id} />;
}

function NewRecord({ name }: { name: string }) {
  const resource = RESOURCES[name]!;
  const router = useRouter();
  return (
    <>
      <Heading title={`New ${resource.one}`} back={{ href: `/admin/${name}`, label: TITLES[name]! }} />
      {name === "machines" && <p className="mb-5">Fill in the texts and save. Then you can add photos, a PDF, specs and a 3D model.</p>}
      <RecordForm
        fields={resource.fields}
        initial={resource.defaults ?? {}}
        isNew
        onSave={async (request, release) => {
          const made = await api.post<Row>(`/admin/${resource.path}`, request);
          await release();
          router.replace(`/admin/${name}/${made.id}`);
        }}
      />
    </>
  );
}

function Editor({ name, id }: { name: string; id: string }) {
  const resource = RESOURCES[name]!;
  const type = TYPES[name]!;
  const router = useRouter();
  const feedback = useFeedback();
  const { user } = useUser();
  const asked = useSearchParams().get("tab") ?? "";
  const [tab, setTab] = useState(TABS.some(({ key }) => key === asked) ? asked : "");
  const address = `/admin/${resource.path}/${id}`;
  const { data, error, reload, set } = useData<Publishable>(address);
  const website = useWebsite(type);

  /** The newest state the server confirmed. Every save builds on its version number. */
  const latest = useRef<Publishable>(undefined);
  useEffect(() => {
    latest.current = data;
  }, [data]);
  const keep = useCallback(
    (changed: Publishable) => {
      latest.current = changed;
      set(changed);
    },
    [set],
  );

  const parts = useRef<Record<string, PartHandle | null>>({});
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const onDirty = useMemo(
    () => Object.fromEntries(TABS.map(({ key }) => [key, (is: boolean) => setDirty((old) => (Boolean(old[key]) === is ? old : { ...old, [key]: is }))])),
    [],
  );
  const unsaved = Object.values(dirty).some(Boolean);
  useUnsaved(unsaved);
  const register = useMemo(
    () =>
      Object.fromEntries(
        TABS.map(({ key }) => [
          key,
          (part: PartHandle | null) => {
            parts.current[key] = part;
          },
        ]),
      ),
    [],
  );

  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  /** Does the last failed step again. */
  const [failed, setFailed] = useState<{ again: () => void; conflict: boolean } | null>(null);
  /** A new number starts all forms afresh. */
  const [round, setRound] = useState(0);
  const [moving, setMoving] = useState(false);

  /** One step at a time: a second click waits for nothing and does nothing. */
  async function step(work: () => Promise<void>, again: () => void, quiet = false): Promise<boolean> {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setFailed(null);
    const before = latest.current!;
    try {
      await work();
      return true;
    } catch (problem) {
      setFailed({ again, conflict: problem instanceof ApiError && problem.status === 409 });
      if (!quiet) feedback.failed(problem);
      return false;
    } finally {
      running.current = false;
      setBusy(false);
      const now = latest.current!;
      // Also after a failure: the parts before it are saved.
      if (now.version !== before.version && (now.status === "PUBLISHED" || before.status === "PUBLISHED")) website.watch(now);
    }
  }

  const put = useCallback(
    async (path: string, body: Values) => keep(await api.put<Publishable>(path, { ...body, version: latest.current!.version })),
    [keep],
  );
  const saveRows = useMemo(
    () => Object.fromEntries(["specs", "points", "hotspots"].map((key) => [key, (items: Values[]) => put(`${address}/${key}`, { items })])),
    [address, put],
  );

  const saveAll = () =>
    step(
      async () => {
        for (const { key } of TABS) {
          if (!dirty[key]) continue;
          try {
            await parts.current[key]!.save();
          } catch (problem) {
            openTab(key);
            requestAnimationFrame(() => parts.current[key]?.show());
            throw problem;
          }
        }
        feedback.done("Saved");
      },
      () => void onSave(),
      true,
    );

  async function onSave() {
    if (unsaved) return void (await saveAll());
    if (running.current) return;
    feedback.done("Everything is saved already");
    if (latest.current?.status === "PUBLISHED") website.watch(latest.current);
  }

  const saveMedia = (items: { mediaId: number; role: string }[]) =>
    void step(async () => {
      await put(`${address}/media`, { items });
      feedback.done("Saved");
    }, () => saveMedia(items));

  const act = (work: () => Promise<Publishable>, message: string) =>
    step(async () => {
      keep(await work());
      feedback.done(message);
    }, () => void act(work, message));

  async function publish() {
    if (unsaved && !(await saveAll())) return;
    await act(() => api.post(`${address}/publish`), "Now on the website");
  }

  async function archive() {
    const yes = await feedback.confirm({
      title: `Archive ${nameOf(data!)}?`,
      text: "It disappears from the website. It stays in this list and can be brought back.",
      action: "Archive",
    });
    if (!yes) return;
    await act(async () => {
      await api.remove(address);
      return api.get<Publishable>(address);
    }, "Archived");
  }

  async function erase() {
    const yes = await feedback.confirm({
      title: `Delete ${nameOf(data!)} for ever?`,
      text: "The machine with its texts, specs and questions is removed and cannot be brought back. Its photos stay under Files.",
      action: "Delete",
    });
    if (!yes) return;
    await step(async () => {
      await api.remove(`${address}/permanent`);
      feedback.done("Deleted");
      router.replace(`/admin/${name}`);
    }, () => void erase());
  }

  async function duplicate() {
    const yes = await feedback.confirm({
      title: `Make a second machine from ${nameOf(data!)}?`,
      text: "This adds one more machine to your list, as a draft with a web address of its own. To change this machine, close this window and use “Save changes”.",
      action: "Duplicate",
    });
    if (!yes) return;
    await step(async () => {
      const copy = await api.post<Row>(`${address}/duplicate`);
      feedback.done("Duplicated. This is the new draft.");
      router.push(`/admin/${name}/${copy.id}`);
    }, () => void duplicate());
  }

  async function loadNewest() {
    const yes =
      !unsaved ||
      (await feedback.confirm({ title: "Load the newest version?", text: "What you typed and did not save will be lost.", action: "Load" }));
    if (!yes) return;
    keep(await api.get<Publishable>(address));
    setFailed(null);
    setRound((n) => n + 1);
  }

  async function retryWebsite() {
    // Watching starts again in any case: the page may have arrived by itself.
    website.watch(latest.current!);
    await api.post(`/admin/website/refresh?type=${type}`).catch(feedback.failed);
  }

  function openTab(key: string) {
    setTab(key);
    history.replaceState(history.state, "", `/admin/${name}/${id}${key && `?tab=${key}`}`);
  }

  const back = { href: `/admin/${name}`, label: TITLES[name]! };
  if (!data) {
    return (
      <>
        <Heading title={TITLES[name]!} back={back} />
        <Loaded data={data} error={error} reload={reload}>
          {null}
        </Loaded>
      </>
    );
  }

  const machine = name === "machines" ? (data as unknown as AdminMachine) : undefined;
  const { status } = data;
  // The address is no ordinary field here: it has an action of its own.
  const fields = resource.fields.filter((field) => field.name !== "slug");
  const actions: Action[] = [
    ...(machine ? [{ label: "Duplicate machine", run: duplicate }] : []),
    { label: "Change web address", run: () => setMoving(true) },
    ...(status !== "DRAFT" ? [{ label: "Back to draft", run: () => void act(() => api.post(`${address}/unpublish`), "Now a draft") }] : []),
    ...(status !== "ARCHIVED" ? [{ label: "Archive", run: archive, danger: true }] : []),
    ...(machine && status === "ARCHIVED" && user.role === "SUPER_ADMIN" ? [{ label: "Delete for ever", run: erase, danger: true }] : []),
  ];

  const state: { text: string; tone?: string; button?: ReactNode } = busy
    ? { text: "Saving changes…" }
    : failed
      ? {
          text: failed.conflict ? "Save failed — somebody else changed this" : "Save failed",
          tone: "text-danger",
          button: failed.conflict ? <Button onClick={loadNewest}>Load newest</Button> : <Button onClick={failed.again}>Retry</Button>,
        }
      : unsaved
        ? { text: "Unsaved changes", tone: "text-gold-700" }
        : website.sync === "updating"
          ? { text: "Saved successfully — updating website…" }
          : website.sync === "synced"
            ? { text: status === "PUBLISHED" ? "All changes saved and synced to website" : "Saved. No longer on the website", tone: "text-whatsapp-dark" }
            : website.sync === "late"
              ? { text: "Saved. Website sync delayed", tone: "text-gold-700", button: <Button onClick={retryWebsite}>Retry</Button> }
              : { text: "All changes saved", tone: "text-whatsapp-dark" };

  const panel = (key: string, content: ReactNode) =>
    machine ? (
      <div key={key} role="tabpanel" id={`panel-${key}`} aria-labelledby={`tab-${key}`} hidden={tab !== key}>
        {content}
      </div>
    ) : (
      content
    );
  const rows = (key: string) => ({
    machine: machine!,
    onSave: saveRows[key]!,
    onDirty: onDirty[key]!,
    ref: register[key]!,
  });

  return (
    <>
      <Heading title={nameOf(data)} back={back} />
      <p className="-mt-4 mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <Badge value={status} />
        <span>
          {resource.one[0]!.toUpperCase() + resource.one.slice(1)} ID {data.id}
        </span>
        <span className="break-all">{data.path}</span>
      </p>

      <section
        aria-label="Save and publish"
        className="sticky top-15.25 z-20 -mx-4 mb-5 flex flex-wrap items-center gap-2 border-y border-line bg-white px-4 py-2 sm:mx-0 sm:rounded-2xl sm:border-x lg:top-2"
      >
        <div className="flex min-h-11 grow items-center gap-3 max-sm:w-full">
          <p role="status" className={`font-semibold ${state.tone ?? "text-ink"}`}>
            {state.text}
          </p>
          {state.button}
        </div>
        <Button look="main" aria-keyshortcuts="Control+S" disabled={busy} onClick={onSave} className="max-sm:px-3">
          {busy ? "Saving…" : "Save changes"}
        </Button>
        {status === "PUBLISHED" && (
          <LinkButton href={data.path} target="_blank" aria-label="View live website" className="max-sm:px-3">
            View live<span className="max-sm:hidden">website</span>
          </LinkButton>
        )}
        {status === "DRAFT" && (
          <Button disabled={busy || (!unsaved && data.publishBlocker !== null)} onClick={publish}>
            Publish
          </Button>
        )}
        <ActionsMenu actions={actions} disabled={busy || unsaved} />
      </section>
      <SaveKey onSave={onSave} />

      {status === "DRAFT" && data.publishBlocker && <p className="mb-5">Before publishing: {data.publishBlocker}</p>}
      {status === "ARCHIVED" && <p className="mb-5">Archived: not on the website. “More actions” brings it back as a draft.</p>}
      {machine && tab === "" && !machine.media.some((file) => file.kind === "IMAGE") && (
        <p className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-4">
          This machine has no photo yet.
          <Button onClick={() => openTab("files")}>Add photos</Button>
        </p>
      )}

      {machine && <Tabs tab={tab} dirty={dirty} onOpen={openTab} />}

      {/* All parts stay on the page, so nothing typed is lost when another tab is opened. */}
      <div key={round}>
        {panel(
          "",
          <RecordForm
            fields={fields}
            initial={data as Values}
            isNew={false}
            onDirty={onDirty[""]}
            onSubmit={onSave}
            ref={register[""]}
            onSave={(request) => put(address, { ...request, slug: latest.current!.slug })}
          />,
        )}
        {machine && (
          <>
            {panel("specs", <SpecsTab {...rows("specs")} />)}
            {panel("points", <PointsTab {...rows("points")} />)}
            {panel("files", <MediaTab files={machine.media} busy={busy} onSave={saveMedia} />)}
            {panel("hotspots", <HotspotsTab {...rows("hotspots")} />)}
          </>
        )}
      </div>

      {moving && (
        <AddressDialog
          slug={data.slug}
          path={data.path}
          known={status !== "DRAFT" || Boolean(data.publishedAt)}
          onClose={() => setMoving(false)}
          onChange={async (slug) => {
            const before = latest.current!;
            await put(`${address}/address`, { slug });
            feedback.done("Address changed");
            if (before.status === "PUBLISHED") website.watch(latest.current!);
          }}
        />
      )}
    </>
  );
}

function Tabs({ tab, dirty, onOpen }: { tab: string; dirty: Record<string, boolean>; onOpen: (key: string) => void }) {
  function onKey(e: React.KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = TABS[(TABS.findIndex(({ key }) => key === tab) + step + TABS.length) % TABS.length]!;
    onOpen(next.key);
    document.getElementById(`tab-${next.key}`)?.focus();
  }
  return (
    <div role="tablist" aria-label="Parts of this machine" onKeyDown={onKey} className="relative mb-5 flex gap-1 overflow-x-auto border-b border-line">
      {TABS.map(({ key, label }) => (
        <Button
          key={key}
          id={`tab-${key}`}
          role="tab"
          look="quiet"
          aria-selected={tab === key}
          aria-controls={`panel-${key}`}
          tabIndex={tab === key ? 0 : -1}
          onClick={() => onOpen(key)}
          className="shrink-0 rounded-b-none! aria-selected:bg-blue-700 aria-selected:text-white"
        >
          {label}
          {dirty[key] && (
            <>
              <span aria-hidden="true" className="size-2 rounded-full bg-gold-500" />
              <span className="sr-only">(unsaved)</span>
            </>
          )}
        </Button>
      ))}
    </div>
  );
}

/** Ctrl+S or Cmd+S, as in every other editor. */
function SaveKey({ onSave }: { onSave: () => void }) {
  const save = useRef(onSave);
  useEffect(() => {
    save.current = onSave;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "s" || !(e.ctrlKey || e.metaKey) || e.altKey || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      save.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return null;
}
