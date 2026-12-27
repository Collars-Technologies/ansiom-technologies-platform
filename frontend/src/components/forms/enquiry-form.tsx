"use client";

import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { Checkbox, Field, FieldError, Input, Select, Textarea } from "@/components/ui/field";
import { ChatIcon } from "@/components/ui/icons";
import { track } from "@/lib/analytics";
import { checkEnquiry, type FieldErrors, type FieldName, sendEnquiry, wakeServer } from "@/lib/enquiry";
import { whatsappLink } from "@/lib/phone";
import { EnquiryDone } from "./enquiry-done";
import { useReady } from "@/lib/use-ready";

interface Props {
  machines: { slug: string; name: string; category: { name: string } }[];
  whatsapp: string;
  /** Preselected machine, on machine pages. */
  machine?: string;
  /** A subject in place of the machine list, for example "Distributor enquiry". */
  topic?: string;
}

const SLOW_MS = 6000;

type Problem = "tooMany" | "failed" | null;

/** The fields stay plain browser fields, so typing stays quick on slow phones. */
export function EnquiryForm({ machines, whatsapp, machine = "", topic }: Props) {
  const ready = useReady();
  const t = useTranslations("form");
  const locale = useLocale();
  const form = useRef<HTMLFormElement>(null);
  const key = useRef<string>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [sending, setSending] = useState(false);
  const [slow, setSlow] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const [reference, setReference] = useState<string | null>(null);

  // Links such as /quote?machine=... choose the machine. Read here so that the page stays static.
  useEffect(() => {
    const asked = new URLSearchParams(location.search).get("machine");
    const select = form.current?.elements.namedItem("machine");
    if (asked && select instanceof HTMLSelectElement && machines.some((m) => m.slug === asked)) {
      select.value = asked;
    }
  }, [machines]);

  // After a failed check, go to the first wrong field.
  useEffect(() => {
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [errors]);

  // After a while, say that it is still working, so nobody leaves too early.
  useEffect(() => {
    if (!sending) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [sending]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    const data = new FormData(e.currentTarget);
    const found = checkEnquiry(data);
    setErrors(found);
    setProblem(null);
    if (Object.keys(found).length > 0) return;

    key.current ??= newKey();
    setSending(true);
    const outcome = await sendEnquiry(data, locale, key.current);
    setSending(false);
    if (outcome.kind === "done") {
      track("generate_lead", { machine: String(data.get("machine") || "not chosen") });
      setReference(outcome.reference);
    } else if (outcome.kind === "invalid") {
      setErrors(outcome.errors);
    } else {
      setProblem(outcome.kind);
    }
  }

  /** The same enquiry as a WhatsApp message, for when sending fails. */
  function openWhatsapp() {
    if (!form.current) return;
    const data = new FormData(form.current);
    const name = machines.find((m) => m.slug === data.get("machine"))?.name ?? topic;
    const lines = [
      [t("name"), data.get("name")],
      [t("phone"), data.get("phone")],
      [t("machine"), name],
      [t("city"), data.get("city")],
      [t("material"), data.get("material")],
      [t("message"), data.get("message")],
    ];
    const message = lines.flatMap(([label, value]) => (value ? `${label}: ${value}` : [])).join("\n");
    window.open(whatsappLink(whatsapp, message), "_blank", "noopener");
  }

  if (reference) {
    return (
      <EnquiryDone
        reference={reference}
        onAgain={() => {
          key.current = null;
          setReference(null);
        }}
      />
    );
  }

  /** Name, id and the links to hint and error that screen readers need. */
  const control = (name: FieldName, hint = false) => ({
    id: `enquiry-${name}`,
    name,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `enquiry-${name}-error` : hint ? `enquiry-${name}-hint` : undefined,
  });
  const error = (name: FieldName) => errors[name] && t(errors[name]);

  return (
    <form
      ref={form}
      method="post"
      noValidate
      onSubmit={onSubmit}
      onFocus={wakeServer}
      // Changed content is a new enquiry, so it gets a new key.
      onChange={() => (key.current = null)}
      className="grid gap-5 rounded-card border border-line bg-white p-5 shadow-raised sm:p-8"
    >
      <noscript>
        <p className="font-semibold text-danger">{t("noScript")}</p>
      </noscript>
      <Field id="enquiry-name" label={t("name")} error={error("name")}>
        <Input {...control("name")} required maxLength={120} autoComplete="name" />
      </Field>
      <Field id="enquiry-phone" label={t("phone")} hint={t("phoneHint")} error={error("phone")}>
        <Input {...control("phone", true)} required type="tel" inputMode="tel" maxLength={30} autoComplete="tel" defaultValue="+91 " />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        {topic ? (
          <input type="hidden" name="machine" value={topic} />
        ) : (
        <Field id="enquiry-machine" label={t("machine")} error={error("machine")}>
          <Select {...control("machine")} defaultValue={machine}>
            <option value="">{t("machineAny")}</option>
            {Object.entries(Object.groupBy(machines, (m) => m.category.name)).map(([category, list]) => (
              <optgroup key={category} label={category}>
                {list?.map((m) => (
                  <option key={m.slug} value={m.slug}>
                    {m.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </Field>
        )}
        <Field id="enquiry-city" label={t("city")} note={t("optional")} error={error("city")}>
          <Input {...control("city")} maxLength={120} autoComplete="address-level2" />
        </Field>
      </div>
      <details className="group">
        <summary className="flex min-h-12 items-center font-semibold text-blue-700">{t("more")}</summary>
        <div className="mt-2 grid gap-5">
          <Field id="enquiry-material" label={t("material")} hint={t("materialHint")} error={error("material")}>
            <Input {...control("material", true)} maxLength={120} />
          </Field>
          <Field id="enquiry-email" label={t("email")} error={error("email")}>
            <Input {...control("email")} type="email" maxLength={254} autoComplete="email" />
          </Field>
          <Field id="enquiry-message" label={t("message")} hint={t("messageHint")} error={error("message")}>
            <Textarea {...control("message", true)} rows={4} maxLength={5000} />
          </Field>
        </div>
      </details>
      {/* A trap for bots. People cannot see or reach it. */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label>
          Website <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div>
        <Checkbox {...control("consent")} required label={t("consent")} />
        {errors.consent && <FieldError id="enquiry-consent" text={t(errors.consent)} />}
      </div>
      <div role="alert">
        {problem && (
          <div className="rounded-2xl border border-danger p-4">
            <p className="font-semibold text-danger">{t(problem)}</p>
            <button type="button" onClick={openWhatsapp} className={buttonClass("whatsapp", "mt-4")}>
              <ChatIcon />
              {t("sendWhatsapp")}
            </button>
          </div>
        )}
      </div>
      <p role="status" className="font-semibold text-ink empty:hidden">
        {slow && t("slow")}
      </p>
      <button type="submit" disabled={!ready} aria-disabled={sending} className={buttonClass("primary", "w-full text-lg aria-disabled:opacity-70")}>
        {sending ? t("sending") : t("submit")}
      </button>
    </form>
  );
}

/** randomUUID is missing on pages without https, for example when testing on a phone. */
function newKey(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}
