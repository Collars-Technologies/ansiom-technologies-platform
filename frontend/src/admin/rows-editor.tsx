"use client";

import { type ReactNode, type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ApiError, messageOf } from "./client";
import type { Values } from "./form-values";
import type { PartHandle } from "./record-form";
import { Button, Check, Input, Labelled, Select, Textarea } from "./ui";

export interface RowField {
  name: string;
  label: string;
  kind?: "long" | "check" | "number" | "select";
  options?: { value: string; label: string }[];
  max?: number;
  required?: boolean;
  lang?: "hi";
}

interface Props {
  fields: RowField[];
  items: Values[];
  blank: Values;
  one: string;
  max?: number;
  onSave: (items: Values[]) => Promise<void>;
  onDirty: (dirty: boolean) => void;
  /** The page has the save button. */
  ref: Ref<PartHandle>;
  /** Extra content for one line, such as a button that sets several fields. */
  extra?: (row: Values, change: (values: Values) => void, index: number) => ReactNode;
}

/** Lines that can be typed over, moved, added and removed, and are saved together. */
export function RowsEditor({ fields, items, blank, one, max = 200, onSave, onDirty, ref, extra }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const next = useRef(items.length);
  const [rows, setRows] = useState(() => items.map((item, key) => ({ key, item })));
  const [saved, setSaved] = useState(rows);
  const dirty = rows !== saved;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState("");
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  const update = (changed: typeof rows) => {
    setRows(changed);
    // The messages belong to line numbers, which may now be different.
    setErrors({});
  };
  const change = (index: number, values: Values) =>
    update(rows.map((row, i) => (i === index ? { ...row, item: { ...row.item, ...values } } : row)));
  const move = (index: number, by: -1 | 1) => {
    const changed = [...rows];
    [changed[index], changed[index + by]] = [changed[index + by]!, changed[index]!];
    update(changed);
  };

  async function save() {
    setProblem("");
    setErrors({});
    try {
      await onSave(rows.map(({ item }) => Object.fromEntries(Object.entries(item).map(([name, value]) => [name, value === "" ? null : value]))));
      // Something typed during the save makes a new list, which is still to be saved.
      setSaved(rows);
    } catch (error) {
      setProblem(messageOf(error));
      if (error instanceof ApiError) setErrors(error.fields);
      throw error;
    }
  }

  const show = () => (list.current?.querySelector<HTMLElement>("[aria-invalid=true]") ?? list.current?.querySelector<HTMLElement>("[role=alert]"))?.focus();
  useImperativeHandle(ref, () => ({ save, show }));

  return (
    <div ref={list} className="grid gap-4">
      {rows.length === 0 && <p className="rounded-2xl border border-line bg-white p-6">Nothing here yet.</p>}
      <ol className="grid gap-3">
        {rows.map(({ key, item }, i) => (
          <li key={key} aria-label={`${one} ${i + 1}`} className="rounded-2xl border border-line bg-white p-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {fields.map((field) => {
                const error = errors[`items.${i}.${field.name}`];
                return (
                  <div key={field.name} className={field.kind === "check" ? "self-end" : undefined}>
                    <Cell field={field} value={item[field.name]} invalid={Boolean(error)} onChange={(value) => change(i, { [field.name]: value })} />
                    {error && <p className="mt-1 text-sm font-semibold text-danger">{error}</p>}
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div>{extra?.(item, (values) => change(i, values), i)}</div>
              <div className="flex gap-1">
                <Button look="quiet" aria-label={`Move up: ${one} ${i + 1}`} disabled={i === 0} onClick={() => move(i, -1)}>
                  ↑
                </Button>
                <Button look="quiet" aria-label={`Move down: ${one} ${i + 1}`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                  ↓
                </Button>
                <Button look="quiet" aria-label={`Remove: ${one} ${i + 1}`} onClick={() => update(rows.filter((_, at) => at !== i))} className="text-danger!">
                  Remove
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ol>
      {problem && (
        <p role="alert" tabIndex={-1} className="rounded-2xl border border-danger bg-white p-4 font-semibold text-danger">
          {problem}
        </p>
      )}
      <div>
        <Button disabled={rows.length >= max} onClick={() => update([...rows, { key: next.current++, item: blank }])}>
          Add {one}
        </Button>
      </div>
    </div>
  );
}

function Cell({ field, value, invalid, onChange }: { field: RowField; value: unknown; invalid: boolean; onChange: (value: unknown) => void }) {
  const { kind, label, max, lang, options } = field;
  if (kind === "check") return <Check label={label} checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />;
  const shared = { lang, "aria-invalid": invalid || undefined, value: value === null || value === undefined ? "" : String(value) };
  return (
    <Labelled label={label}>
      {kind === "select" ? (
        <Select {...shared} onChange={(e) => onChange(e.target.value)}>
          {options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      ) : kind === "long" ? (
        <Textarea {...shared} rows={2} maxLength={max} onChange={(e) => onChange(e.target.value)} />
      ) : kind === "number" ? (
        <Input {...shared} type="number" step="any" onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />
      ) : (
        <Input {...shared} maxLength={max} onChange={(e) => onChange(e.target.value)} />
      )}
    </Labelled>
  );
}
