/** Form values are plain nested objects. A field finds its value with a path such as "translations.en.name". */
export type Values = { [key: string]: unknown };

export type FieldKind = "text" | "long" | "html" | "check" | "number" | "select" | "lookup" | "many" | "time" | "image";

export interface Field {
  name: string;
  label: string;
  kind?: FieldKind;
  /** Starts a new box with this title. */
  section?: string;
  hint?: string;
  required?: boolean;
  max?: number;
  lang?: "hi";
  options?: { value: string; label: string }[];
  /** Where the choices of "lookup" and "many" come from. */
  source?: Source;
  /** Suggests an address from this field while a new record is written. */
  slugFrom?: string;
}

export type Source = "machines" | "categories" | "divisions" | "industries" | "pages" | "blog/categories" | "blog/authors";

export const read = (values: Values, path: string): unknown =>
  path.split(".").reduce<unknown>((at, key) => (at && typeof at === "object" ? (at as Values)[key] : undefined), values);

export function write(values: Values, path: string, value: unknown): Values {
  const [key = "", ...rest] = path.split(".");
  if (rest.length === 0) return { ...values, [key]: value };
  const inner = values[key];
  return { ...values, [key]: write(inner && typeof inner === "object" ? (inner as Values) : {}, rest.join("."), value) };
}

const isEmpty = (value: unknown) => value === undefined || value === null || (typeof value === "string" && value.trim() === "");

/** What the API expects: only known fields, empty texts as null, and no half-empty Hindi version. */
export function toRequest(fields: Field[], values: Values, version?: number): Values {
  let result: Values = {};
  for (const { name, kind } of fields) {
    const value = read(values, name);
    const fallback = kind === "check" ? false : kind === "many" ? [] : null;
    result = write(result, name, isEmpty(value) ? fallback : typeof value === "string" ? value.trim() : value);
  }
  const translations = result.translations as Record<string, Values> | undefined;
  if (translations?.hi && Object.values(translations.hi).every((value) => value === null || value === false)) {
    result.translations = Object.fromEntries(Object.entries(translations).filter(([lang]) => lang !== "hi"));
  }
  // The English version is always the complete one.
  if (fields.some((field) => field.name === "translations.hi.complete")) result = write(result, "translations.en.complete", true);
  return version === undefined ? result : { ...result, version };
}

/** "2027-01-31T18:30" typed in India, and back. */
export const toIso = (local: string) => (local ? new Date(`${local}:00+05:30`).toISOString() : null);
export const toLocal = (iso: unknown) =>
  typeof iso === "string" ? new Date(new Date(iso).getTime() + 5.5 * 3_600_000).toISOString().slice(0, 16) : "";
