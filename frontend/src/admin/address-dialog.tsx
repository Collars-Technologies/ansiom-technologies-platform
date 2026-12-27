"use client";

import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { messageOf } from "./client";
import { Button, Input } from "./ui";

interface Props {
  slug: string;
  path: string;
  /** Visitors may know the present address. */
  known: boolean;
  onChange: (slug: string) => Promise<void>;
  onClose: () => void;
}

/** Changing an address is rare and has consequences, so it stands apart from the form. */
export function AddressDialog({ slug, path, known, onChange, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [value, setValue] = useState(slug);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const folder = path.slice(0, path.length - slug.length);

  useEffect(() => dialog.current?.showModal(), []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await onChange(value.trim());
      dialog.current?.close();
    } catch (problem) {
      setError(messageOf(problem));
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby={`${id}-title`} className="m-auto w-full max-w-lg rounded-2xl p-6 text-text shadow-raised backdrop:bg-ink/50">
      <form method="post" onSubmit={submit}>
        <h2 id={`${id}-title`} className="text-xl">
          Change web address
        </h2>
        <p className="mt-3">
          {known
            ? "Google and saved links know the present address. Visitors of the old address will be sent to the new one for good, but the place in Google can suffer. Texts, photos and prices can be changed without this."
            : "This page has never been on the website, so nobody knows its address yet."}
        </p>
        <label htmlFor={id} className="mt-5 mb-1 block font-semibold break-all text-ink">
          {folder}…
        </label>
        <Input id={id} value={value} required maxLength={120} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} onChange={(e) => setValue(e.target.value)} />
        {error && (
          <p id={`${id}-error`} role="alert" className="mt-2 font-semibold text-danger">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <Button onClick={() => dialog.current?.close()}>Cancel</Button>
          <Button type="submit" look="main" disabled={busy || value.trim() === slug}>
            {busy ? "Changing…" : "Change address"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
