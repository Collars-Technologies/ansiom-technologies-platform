"use client";

import dynamic from "next/dynamic";
import { type Ref, useState } from "react";
import type { Values } from "./form-values";
import { fileName, KIND_NAME, MediaDialog, Preview } from "./media-picker";
import type { PartHandle } from "./record-form";
import { RowsEditor } from "./rows-editor";
import type { AdminMachine, MediaKind, MediaRole } from "./types";
import { Button, Card } from "./ui";

const HotspotPlacer = dynamic(() => import("./hotspot-placer"), { ssr: false, loading: () => <p>Loading the model…</p> });

interface TabProps {
  machine: AdminMachine;
  onSave: (items: Values[]) => Promise<void>;
  onDirty: (dirty: boolean) => void;
  ref: Ref<PartHandle>;
}

export const SpecsTab = ({ machine, onSave, onDirty, ref }: TabProps) => (
  <RowsEditor
    one="spec"
    items={machine.specs}
    blank={{ specGroup: null, labelEn: "", labelHi: null, valueEn: "", valueHi: null, highlight: false, needsReview: false }}
    fields={[
      { name: "labelEn", label: "Name in English", max: 120 },
      { name: "valueEn", label: "Value in English", max: 1000 },
      { name: "labelHi", label: "Name in Hindi", max: 120, lang: "hi" },
      { name: "valueHi", label: "Value in Hindi", max: 1000, lang: "hi" },
      { name: "specGroup", label: "Group", max: 80 },
      { name: "highlight", label: "Show on the card", kind: "check" },
      { name: "needsReview", label: "Still to check (hidden)", kind: "check" },
    ]}
    onSave={onSave}
    onDirty={onDirty}
    ref={ref}
  />
);

export const PointsTab = ({ machine, onSave, onDirty, ref }: TabProps) => (
  <RowsEditor
    one="line"
    items={machine.points}
    blank={{ kind: "FEATURE", textEn: "", textHi: null }}
    fields={[
      {
        name: "kind",
        label: "Type",
        kind: "select",
        options: [
          { value: "FEATURE", label: "Feature" },
          { value: "APPLICATION", label: "Use" },
        ],
      },
      { name: "textEn", label: "Text in English", kind: "long", max: 500 },
      { name: "textHi", label: "Text in Hindi", kind: "long", max: 500, lang: "hi" },
    ]}
    onSave={onSave}
    onDirty={onDirty}
    ref={ref}
  />
);

export function HotspotsTab({ machine, onSave, onDirty, ref }: TabProps) {
  const model = machine.media.find((file) => file.role === "MODEL_3D");
  const [placing, setPlacing] = useState<number | null>(null);
  return (
    <div className="grid grid-cols-1 gap-5">
      <p className="max-w-3xl">
        {model
          ? "Choose “Place on the model” on a line, then click the spot on the machine."
          : "Hotspots work on your own 3D model. Add one under “Photos and files” first. The drawn models have their own hotspots."}
      </p>
      <RowsEditor
        one="hotspot"
        max={20}
        items={machine.hotspots}
        blank={{ part: "SPINDLE", posX: 0, posY: 0, posZ: 0, titleEn: "", titleHi: null, bodyEn: null, bodyHi: null }}
        fields={[
          {
            name: "part",
            label: "Part",
            kind: "select",
            options: [
              { value: "SPINDLE", label: "Spindle" },
              { value: "BED", label: "Bed" },
              { value: "GANTRY", label: "Gantry" },
              { value: "CONTROLLER", label: "Controller" },
            ],
          },
          { name: "titleEn", label: "Title in English", max: 120 },
          { name: "bodyEn", label: "Text in English", kind: "long", max: 2000 },
          { name: "titleHi", label: "Title in Hindi", max: 120, lang: "hi" },
          { name: "bodyHi", label: "Text in Hindi", kind: "long", max: 2000, lang: "hi" },
          { name: "posX", label: "Place X (metres)", kind: "number" },
          { name: "posY", label: "Place Y (metres)", kind: "number" },
          { name: "posZ", label: "Place Z (metres)", kind: "number" },
        ]}
        onSave={onSave}
        onDirty={onDirty}
        ref={ref}
        extra={(row, change, index) =>
          model && (
            <>
              <Button aria-expanded={placing === index} onClick={() => setPlacing(placing === index ? null : index)}>
                {placing === index ? "Done" : "Place on the model"}
              </Button>
              {placing === index && (
                <HotspotPlacer
                  url={model.url}
                  at={[Number(row.posX), Number(row.posY), Number(row.posZ)]}
                  onPlace={([posX, posY, posZ]) => change({ posX, posY, posZ })}
                />
              )}
            </>
          )
        }
      />
    </div>
  );
}

const SLOTS: { role: MediaRole; kind: MediaKind; title: string; text: string; many?: boolean }[] = [
  { role: "HERO", kind: "IMAGE", title: "Main photo", text: "Shown on cards, at the top of the page and when the page is shared." },
  { role: "GALLERY", kind: "IMAGE", title: "More photos", text: "Shown in this order.", many: true },
  { role: "VIDEO", kind: "VIDEO", title: "Videos", text: "MP4 or WebM, up to 100 MB.", many: true },
  { role: "MODEL_3D", kind: "MODEL_3D", title: "3D model", text: "A .glb file up to 5 MB, in metres. It replaces the drawn model at once." },
  { role: "BROCHURE", kind: "PDF", title: "Brochure", text: "A PDF up to 20 MB, offered as a download." },
];

type Files = AdminMachine["media"];
type Link = { mediaId: number; role: MediaRole };

/** Files are linked at once, without the save button: one upload is all it takes. */
export function MediaTab({ files, busy, onSave }: { files: Files; busy: boolean; onSave: (items: Link[]) => void }) {
  const [open, setOpen] = useState<(typeof SLOTS)[number] | null>(null);
  const save = (next: Link[]) => onSave(next.map(({ mediaId, role }) => ({ mediaId, role })));

  const add = (slot: (typeof SLOTS)[number], mediaId: number) => {
    setOpen(null);
    const kept = files.filter((file) => file.role !== slot.role || (slot.many && file.mediaId !== mediaId));
    save([...kept, { mediaId, role: slot.role }]);
  };

  const move = (index: number, to: number) => {
    const next = [...files];
    [next[index], next[to]] = [next[to]!, next[index]!];
    save(next);
  };

  /** The chosen photo and the present main photo change places. */
  const makeMain = (chosen: (typeof files)[number]) =>
    save(files.map((file) => ({ mediaId: file.mediaId, role: file === chosen ? "HERO" : file.role === "HERO" ? "GALLERY" : file.role })));

  return (
    <div className="grid grid-cols-1 gap-5">
      {SLOTS.map((slot) => {
        const own = files.filter((file) => file.role === slot.role);
        return (
          <Card key={slot.role} title={slot.title}>
            <p className="-mt-2 mb-4">{slot.text}</p>
            {slot.role === "HERO" && own.length === 0 && files.some((file) => file.role === "GALLERY") && (
              <p className="mb-4 font-semibold text-ink">No main photo is chosen. The website shows the first of “More photos” instead.</p>
            )}
            <ul className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-4 empty:hidden">
              {own.map((file, i) => (
                <li key={file.mediaId}>
                  <Preview kind={file.kind} url={file.url} alt={file.altEn} />
                  <p className="mt-1 truncate text-sm">{file.altEn || fileName(file.url)}</p>
                  <div className="flex flex-wrap">
                    {slot.many && own.length > 1 && (
                      <>
                        <Button look="quiet" aria-label={`Earlier: ${slot.title} ${i + 1}`} disabled={busy || i === 0} onClick={() => move(files.indexOf(file), files.indexOf(own[i - 1]!))}>
                          ←
                        </Button>
                        <Button
                          look="quiet"
                          aria-label={`Later: ${slot.title} ${i + 1}`}
                          disabled={busy || i === own.length - 1}
                          onClick={() => move(files.indexOf(file), files.indexOf(own[i + 1]!))}
                        >
                          →
                        </Button>
                      </>
                    )}
                    {slot.role === "GALLERY" && (
                      <Button look="quiet" aria-label={`Make main photo: ${i + 1}`} disabled={busy} onClick={() => makeMain(file)}>
                        Make main
                      </Button>
                    )}
                    <Button look="quiet" aria-label={`Remove: ${slot.title} ${i + 1}`} disabled={busy} onClick={() => save(files.filter((other) => other !== file))} className="text-danger!">
                      Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <Button disabled={busy} onClick={() => setOpen(slot)}>
              {own.length > 0 && !slot.many ? "Replace" : `Add ${KIND_NAME[slot.kind]}`}
            </Button>
          </Card>
        );
      })}
      {open && <MediaDialog kind={open.kind} onClose={() => setOpen(null)} onPick={(file) => add(open, file.id)} />}
    </div>
  );
}
