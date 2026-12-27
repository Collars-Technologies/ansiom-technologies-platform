"use client";

import { type FormEvent, useState } from "react";
import { api } from "./client";
import { useFeedback } from "./feedback";
import { day, fileSize } from "./format";
import { fileName, KIND_NAME, mediaList, MediaSearch, Preview, UploadBox } from "./media-picker";
import type { MediaFile, MediaKind, Page } from "./types";
import { Button, Card, Check, Heading, Input, Labelled, Loaded, Pager, Select } from "./ui";
import { useData } from "./use-data";

const KINDS = Object.keys(KIND_NAME) as MediaKind[];

export function MediaPage() {
  const [kind, setKind] = useState<MediaKind>("IMAGE");
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState("");
  const { data, error, reload } = useData<Page<MediaFile>>(mediaList(kind, query, page));
  const feedback = useFeedback();
  return (
    <>
      <Heading title="Files" />
      <div className="grid grid-cols-1 gap-5">
        <Card>
          <div className="grid grid-cols-1 items-end gap-5 lg:grid-cols-[14rem_minmax(0,1fr)]">
            <Labelled label="Kind of file">
              <Select
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value as MediaKind);
                  setPage(0);
                }}
              >
                {KINDS.map((value) => (
                  <option key={value} value={value}>
                    {KIND_NAME[value]}
                  </option>
                ))}
              </Select>
            </Labelled>
            <UploadBox
              key={kind}
              kind={kind}
              onDone={(file) => {
                feedback.done(file.duplicateOf ? `Uploaded. The same file was already here as number ${file.duplicateOf}.` : "Uploaded");
                reload();
              }}
            />
          </div>
        </Card>
        <MediaSearch
          value={query}
          onChange={(text) => {
            setQuery(text);
            setPage(0);
          }}
        />
        <Loaded data={data} error={error} reload={reload}>
          {data?.items.length === 0 && <p className="rounded-2xl border border-line bg-white p-6">{query ? "Nothing matches your search." : "No files of this kind yet."}</p>}
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data?.items.map((file) => (
              <li key={`${file.id}-${file.version}`}>
                <FileCard file={file} onChange={reload} />
              </li>
            ))}
          </ul>
          {data && <Pager {...data} onPage={setPage} />}
        </Loaded>
      </div>
    </>
  );
}

function FileCard({ file, onChange }: { file: MediaFile; onChange: () => void }) {
  const feedback = useFeedback();
  const [busy, setBusy] = useState(false);
  const [replacing, setReplacing] = useState(false);

  const act = async (work: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await work();
      feedback.done(message);
      onChange();
    } catch (error) {
      feedback.failed(error);
    }
    setBusy(false);
  };

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim() || null;
    void act(
      () => api.put(`/admin/media/${file.id}`, { altEn: text("altEn"), altHi: text("altHi"), rightsConfirmed: data.has("rights"), illustrative: data.has("illustrative"), version: file.version }),
      "Saved",
    );
  }

  async function remove() {
    const yes = await feedback.confirm({
      title: "Delete this file?",
      text: "It is removed from the storage and cannot be brought back. A file that is still in use is not deleted.",
      action: "Delete",
    });
    if (yes) await act(() => api.remove(`/admin/media/${file.id}`), "Deleted");
  }

  return (
    <Card>
      <Preview kind={file.kind} url={file.url} alt={file.altEn} />
      <a href={file.url} target="_blank" rel="noreferrer" className="mt-2 block truncate font-semibold text-blue-700 underline">
        {fileName(file.url)}
      </a>
      <p className="mb-3 text-sm text-soft">
        Number {file.id}, {file.width && file.height ? `${file.width} × ${file.height}, ` : ""}
        {fileSize(file.bytes)}, {day(file.createdAt)}
      </p>
      <p className="mb-3 text-sm">{file.usedIn.length > 0 ? `Used in: ${file.usedIn.join(", ")}` : "Not used anywhere"}</p>
      <form method="post" onSubmit={save} className="grid grid-cols-1 gap-3">
        <Labelled label="Description in English">
          <Input name="altEn" defaultValue={file.altEn ?? ""} maxLength={300} />
        </Labelled>
        <Labelled label="Description in Hindi">
          <Input name="altHi" lang="hi" defaultValue={file.altHi ?? ""} maxLength={300} />
        </Labelled>
        <Check name="rights" label="We may use this file" defaultChecked={file.rightsConfirmed} />
        {file.kind === "IMAGE" && <Check name="illustrative" label="Not a real photo" hint="Visitors see the note “Illustrative image”" defaultChecked={file.illustrative} />}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>
            Save
          </Button>
          <Button disabled={busy} aria-expanded={replacing} onClick={() => setReplacing(!replacing)}>
            Replace file
          </Button>
          <Button look="quiet" disabled={busy} onClick={remove} className="text-danger!">
            Delete
          </Button>
        </div>
      </form>
      {replacing && (
        <div className="mt-3">
          <p className="mb-2 text-sm">The new file appears everywhere this one is used. The old one is deleted.</p>
          <UploadBox
            kind={file.kind}
            replaces={file.id}
            onDone={() => {
              feedback.done("Replaced");
              onChange();
            }}
          />
        </div>
      )}
    </Card>
  );
}
