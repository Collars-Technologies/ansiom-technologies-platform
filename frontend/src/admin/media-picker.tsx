"use client";

import { Picture } from "@/components/ui/picture";
import { useEffect, useRef, useState } from "react";
import { messageOf } from "./client";
import { fileSize } from "./format";
import type { MediaFile, MediaKind, Page } from "./types";
import { ACCEPT, upload } from "./upload";
import { Button, Check, Input, Loaded, Pager } from "./ui";
import { useData } from "./use-data";

export const KIND_NAME: Record<MediaKind, string> = { IMAGE: "Photo", VIDEO: "Video", MODEL_3D: "3D model", PDF: "PDF" };

export const fileName = (url: string) => decodeURIComponent(url.split("/").at(-1) ?? url);

export function Preview({ kind, url, alt = "" }: { kind: MediaKind; url: string; alt?: string | null }) {
  const [broken, setBroken] = useState("");
  return (
    <div className="relative grid aspect-4/3 place-items-center overflow-hidden rounded-xl bg-surface p-2 text-center text-sm font-semibold text-soft">
      {kind !== "IMAGE" ? (
        KIND_NAME[kind]
      ) : broken === url ? (
        "This picture does not load"
      ) : (
        <Picture src={url} alt={alt ?? ""} fill sizes="220px" onError={() => setBroken(url)} className="object-contain" />
      )}
    </div>
  );
}

export const mediaList = (kind: MediaKind, query: string, page: number) =>
  `/admin/media?${new URLSearchParams({ kind, q: query, size: "24", page: String(page) })}`;

export const MediaSearch = ({ value, onChange }: { value: string; onChange: (text: string) => void }) => (
  <Input type="search" aria-label="Search files" placeholder="Search by description or machine" value={value} onChange={(e) => onChange(e.target.value)} className="mb-4 max-w-md" />
);

/** Choose a file, confirm the rights, see the progress. */
export function UploadBox({ kind, replaces, onDone }: { kind: MediaKind; replaces?: number; onDone: (file: MediaFile) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [rights, setRights] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function send(file: File) {
    setError("");
    setProgress(0);
    try {
      onDone(await upload({ file, kind, rightsConfirmed: rights, replaces, onProgress: setProgress }));
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="rounded-xl border border-dashed border-control p-4">
      <Check label="We own this file or may use it" checked={rights} onChange={(e) => setRights(e.target.checked)} />
      <input
        ref={input}
        type="file"
        accept={ACCEPT[kind]}
        aria-label={`${replaces ? "New file" : "Upload"}: ${KIND_NAME[kind]}`}
        disabled={progress !== null}
        onChange={(e) => e.target.files?.[0] && void send(e.target.files[0])}
        className="mt-2 block w-full text-sm file:mr-4 file:min-h-11 file:cursor-pointer file:rounded-xl file:border-0 file:bg-blue-700 file:px-4 file:font-semibold file:text-white"
      />
      {progress !== null && <progress aria-label="Upload" value={progress} className="mt-3 h-2 w-full accent-blue-700" />}
      {error && (
        <p role="alert" className="mt-3 font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Pick an uploaded file, or add a new one. */
export function MediaDialog({ kind, onPick, onClose }: { kind: MediaKind; onPick: (file: MediaFile) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState("");
  const { data, error, reload } = useData<Page<MediaFile>>(mediaList(kind, query, page));

  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog
      ref={dialog}
      aria-label={`Choose: ${KIND_NAME[kind]}`}
      // Close events of other dialogs must not reach this one.
      onClose={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto max-h-[90dvh] w-full max-w-4xl overflow-y-auto rounded-2xl p-5 text-text shadow-raised backdrop:bg-ink/50"
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-xl">Choose: {KIND_NAME[kind]}</h2>
        <Button onClick={() => dialog.current?.close()}>Close</Button>
      </div>
      <UploadBox kind={kind} onDone={onPick} />
      <div className="mt-5">
        <MediaSearch
          value={query}
          onChange={(text) => {
            setQuery(text);
            setPage(0);
          }}
        />
        <Loaded data={data} error={error} reload={reload}>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {data?.items.map((file) => (
              <li key={file.id}>
                <button type="button" onClick={() => onPick(file)} className="block w-full rounded-xl border border-line p-2 text-left hover:border-blue-700">
                  <Preview kind={file.kind} url={file.url} alt={file.altEn} />
                  <span className="mt-2 block truncate text-sm font-semibold text-ink">{file.altEn || fileName(file.url)}</span>
                  <span className="text-sm text-soft">{fileSize(file.bytes)}</span>
                </button>
              </li>
            ))}
          </ul>
          {data && <Pager {...data} onPage={setPage} />}
        </Loaded>
      </div>
    </dialog>
  );
}

/** A form field that holds the number of one file. */
export function MediaField({ label, kind, value, onChange }: { label: string; kind: MediaKind; value: number | null; onChange: (id: number | null) => void }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<MediaFile | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      {picked && picked.id === value && (
        <div className="w-40">
          <Preview kind={kind} url={picked.url} alt={picked.altEn} />
        </div>
      )}
      {value !== null && value !== undefined && picked?.id !== value && <span>File {value}</span>}
      <Button aria-label={`Choose: ${label}`} onClick={() => setOpen(true)}>
        {value ? "Change" : "Choose"}
      </Button>
      {value ? <Button onClick={() => onChange(null)}>Remove</Button> : null}
      {open && (
        <MediaDialog
          kind={kind}
          onClose={() => setOpen(false)}
          onPick={(file) => {
            setPicked(file);
            onChange(file.id);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
