import type { ComponentProps, ReactNode } from "react";

const CONTROL =
  "w-full min-h-12 rounded-input border border-control bg-white px-4 py-2.5 text-base text-ink placeholder:text-soft aria-invalid:border-danger aria-invalid:bg-danger/5";

interface FieldProps {
  id: string;
  label: string;
  /** Shown in brackets after the label, for example "optional". */
  note?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}

/** Label, hint and error around one control. The control points to them with {@link describe}. */
export function Field({ id, label, note, hint, error, children }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold text-ink">
        {label} {note && <span className="font-normal text-soft">({note})</span>}
      </label>
      {children}
      {error ? <FieldError id={id} text={error} /> : hint && <p id={`${id}-hint`} className="mt-1.5 text-sm text-soft">{hint}</p>}
    </div>
  );
}

export const FieldError = ({ id, text }: { id: string; text: string }) => (
  <p id={`${id}-error`} className="mt-1.5 text-sm font-semibold text-danger">
    {text}
  </p>
);

export const Input = (props: ComponentProps<"input">) => <input {...props} className={CONTROL} />;

export const Textarea = (props: ComponentProps<"textarea">) => <textarea {...props} className={CONTROL} />;

export const Select = (props: ComponentProps<"select">) => <select {...props} className={CONTROL} />;

export function Checkbox({ label, id, ...props }: ComponentProps<"input"> & { label: string; id: string }) {
  return (
    <label htmlFor={id} className="flex min-h-12 cursor-pointer items-center gap-3">
      <input {...props} id={id} type="checkbox" className="size-6 shrink-0 accent-blue-700" />
      <span>{label}</span>
    </label>
  );
}
