"use client";

import dynamic from "next/dynamic";
import { type FormEvent, type ReactNode, type Ref, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from "react";
import { ApiError, messageOf } from "./client";
import { useFeedback } from "./feedback";
import { type Field, read, type Source, toIso, toLocal, toRequest, type Values, write } from "./form-values";
import { slugOf } from "./format";
import { MediaField } from "./media-picker";
import type { Row } from "./types";
import { Button, Card, Check, Input, Select, Textarea } from "./ui";
import { useAll } from "./use-data";
import { useUnsaved } from "./use-unsaved";

const RichText = dynamic(() => import("./rich-text"), { ssr: false, loading: () => <p>Loading the editor…</p> });

/** The best name a record has, whatever its type. */
export function nameOf(row: Row): string {
  const english = (row.translations as Record<string, Values> | undefined)?.en;
  const name = english?.name ?? english?.title ?? english?.h1 ?? row.nameEn ?? row.name ?? row.fullName ?? row.slug;
  return String(name ?? `#${row.id}`);
}

export const useChoices = (source: Source | null) => {
  const { data } = useAll<Row>(source && `/admin/${source}`);
  return useMemo(() => (data ?? []).map((row) => ({ value: row.id, label: nameOf(row) })), [data]);
};

/** One part of a page that is saved with the button of the page. */
export interface PartHandle {
  /** Rejects when the part could not be saved. The part shows the reason itself. */
  save: () => Promise<void>;
  /** Puts the cursor on the first thing to correct. */
  show: () => void;
}

interface FormProps {
  fields: Field[];
  initial: Values;
  isNew: boolean;
  version?: number;
  /** `release` must be awaited before moving to another page. */
  onSave: (request: Values, release: () => Promise<void>) => Promise<unknown>;
  onCancel?: () => void;
  onDirty?: (dirty: boolean) => void;
  /** Given by a page with its own save button. The form then has none. */
  ref?: Ref<PartHandle>;
  /** Enter in a field, while the page has the save button. */
  onSubmit?: () => void;
  /** Extra content above the save button. */
  children?: ReactNode;
}

/** One form for every kind of record. It is drawn from the list of fields. */
export function RecordForm({ fields, initial, isNew, version, onSave, onCancel, onDirty, ref, onSubmit, children }: FormProps) {
  const feedback = useFeedback();
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const [saved, setSaved] = useState(initial);
  const dirty = values !== saved;
  const { ask, release } = useUnsaved(!onDirty && dirty);
  useEffect(() => onDirty?.(dirty), [dirty, onDirty]);

  const change = (field: Field, value: unknown) => {
    setValues((old) => {
      let next = write(old, field.name, value);
      for (const slug of fields) {
        if (isNew && slug.slugFrom === field.name && !touched.has(slug.name)) next = write(next, slug.name, slugOf(String(value)));
      }
      return next;
    });
    setTouched((old) => new Set(old).add(field.name));
  };

  async function store() {
    if (!form.current!.checkValidity()) throw new Error("Please fill in the marked field");
    setProblem("");
    setErrors({});
    try {
      await onSave(toRequest(fields, values, version), release);
      // Something typed during the save makes new values, which are still to be saved.
      setSaved(values);
    } catch (error) {
      setProblem(messageOf(error));
      if (error instanceof ApiError) setErrors(error.fields);
      throw error;
    }
  }

  const show = () => {
    if (!form.current?.reportValidity()) return;
    (form.current.querySelector<HTMLElement>("[aria-invalid=true]") ?? form.current.querySelector<HTMLElement>("[role=alert]"))?.focus();
  };
  useImperativeHandle(ref, () => ({ save: store, show }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (onSubmit) return onSubmit();
    // The server is asked once per click, even after a double click.
    if (busy) return;
    setBusy(true);
    try {
      await store();
      feedback.done("Saved");
    } catch {
      requestAnimationFrame(show);
    } finally {
      setBusy(false);
    }
  }

  const sections: { title?: string; fields: Field[] }[] = [];
  for (const field of fields) {
    if (field.section || sections.length === 0) sections.push({ title: field.section, fields: [] });
    sections.at(-1)!.fields.push(field);
  }

  return (
    <form method="post" ref={form} onSubmit={submit} className="grid gap-5">
      {sections.map((section, i) => (
        <Card key={i} title={section.title}>
          <div className="grid gap-5 md:grid-cols-2">
            {section.fields.map((field) => (
              <FieldControl key={field.name} field={field} value={read(values, field.name)} error={errors[field.name]} onChange={(value) => change(field, value)} />
            ))}
          </div>
        </Card>
      ))}
      {children}
      {problem && (
        <p role="alert" tabIndex={-1} className="rounded-2xl border border-danger bg-white p-4 font-semibold text-danger">
          {problem}
        </p>
      )}
      {!onSubmit && (
        <div className="sticky bottom-0 -mx-4 flex gap-3 border-t border-line bg-surface px-4 py-3 sm:mx-0 sm:px-0">
          <Button type="submit" look="main" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
          {onCancel && <Button onClick={async () => (await ask()) && onCancel()}>Cancel</Button>}
        </div>
      )}
    </form>
  );
}

const WIDE = new Set(["long", "html", "many", "image"]);

function FieldControl({ field, value, error, onChange }: { field: Field; value: unknown; error?: string; onChange: (value: unknown) => void }) {
  const id = useId();
  const { kind = "text", label, hint, required, max } = field;
  const shared = {
    id,
    lang: field.lang,
    required,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error || hint ? `${id}-note` : undefined,
  } as const;
  const text = value === null || value === undefined ? "" : String(value);

  if (kind === "check") {
    return (
      <div className="self-end">
        <Check label={label} hint={hint} checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
      </div>
    );
  }
  const grouped = kind === "many" || kind === "image" || kind === "html";
  const control = {
    text: () => <Input {...shared} value={text} maxLength={max} onChange={(e) => onChange(e.target.value)} />,
    long: () => <Textarea {...shared} value={text} maxLength={max} onChange={(e) => onChange(e.target.value)} />,
    number: () => (
      <Input {...shared} type="number" step="any" min={0} value={text} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />
    ),
    time: () => <Input {...shared} type="datetime-local" value={toLocal(value)} onChange={(e) => onChange(toIso(e.target.value))} />,
    select: () => (
      <Select {...shared} value={text} onChange={(e) => onChange(e.target.value)}>
        {!required && <option value="">None</option>}
        {field.options?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    ),
    lookup: () => <Lookup {...shared} label={label} source={field.source!} value={text} onChange={onChange} />,
    many: () => <Many label={label} source={field.source!} value={(value as number[] | undefined) ?? []} onChange={onChange} />,
    image: () => <MediaField label={label} kind="IMAGE" value={value as number | null} onChange={onChange} />,
    html: () => <RichText label={label} lang={field.lang} value={text} onChange={onChange} />,
  }[kind]();

  return (
    <div role={grouped ? "group" : undefined} aria-label={grouped ? label : undefined} className={WIDE.has(kind) ? "md:col-span-2" : undefined}>
      {grouped ? (
        <p className="mb-1 font-semibold text-ink">{label}</p>
      ) : (
        <label htmlFor={id} className="mb-1 flex justify-between gap-3 font-semibold text-ink">
          <span>
            {label} {required && <span className="font-normal text-soft">(needed)</span>}
          </span>
          {max && max <= 160 && text && (
            <span className="font-normal text-soft tabular-nums">
              {text.length}/{max}
            </span>
          )}
        </label>
      )}
      {control}
      {(error || hint) && (
        <p id={`${id}-note`} className={`mt-1 text-sm ${error ? "font-semibold text-danger" : "text-soft"}`}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

const MANY = 20;

function Lookup({ label, source, value, onChange, ...rest }: { label: string; source: Source; value: string; onChange: (id: number | null) => void; required?: boolean }) {
  const choices = useChoices(source);
  const [query, setQuery] = useState("");
  const shown = choices.filter((choice) => String(choice.value) === value || choice.label.toLowerCase().includes(query.toLowerCase()));
  const select = (
    <Select {...rest} value={value} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      <option value="">{rest.required ? "Choose…" : "None"}</option>
      {shown.map((choice) => (
        <option key={choice.value} value={choice.value}>
          {choice.label}
        </option>
      ))}
    </Select>
  );
  if (choices.length <= MANY) return select;
  return (
    <div className="grid gap-2">
      <Input type="search" aria-label={`Search: ${label}`} placeholder="Type to shorten the list" value={query} onChange={(e) => setQuery(e.target.value)} />
      {select}
    </div>
  );
}

function Many({ label, source, value, onChange }: { label: string; source: Source; value: number[]; onChange: (ids: number[]) => void }) {
  const choices = useChoices(source);
  const [query, setQuery] = useState("");
  const shown = choices.filter((choice) => choice.label.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="rounded-input border border-control">
      {choices.length > 8 && (
        <Input type="search" aria-label={`Search: ${label}`} placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} className="rounded-b-none! border-0! border-b! border-line!" />
      )}
      <div className="grid max-h-64 gap-x-4 overflow-y-auto p-3 sm:grid-cols-2">
        {shown.map((choice) => (
          <Check
            key={choice.value}
            label={choice.label}
            checked={value.includes(choice.value)}
            onChange={(e) => onChange(e.target.checked ? [...value, choice.value] : value.filter((id) => id !== choice.value))}
          />
        ))}
      </div>
    </div>
  );
}
