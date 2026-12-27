"use client";

import { type FormEvent, useState } from "react";
import { api, download, messageOf, type Session, keepSession as keep } from "./client";
import { useFeedback } from "./feedback";
import type { Field, Values } from "./form-values";
import { day, moment, ROLE } from "./format";
import { RecordForm } from "./record-form";
import { useUser } from "./session";
import { MIN_PASSWORD } from "./sign-in";
import type { Page, Profile } from "./types";
import { Button, Card, type Column, Heading, Input, Labelled, Loaded, Pager, Table } from "./ui";
import { useData } from "./use-data";

const SETTINGS: Field[] = [
  { name: "company_name", label: "Company name", required: true, section: "Company" },
  { name: "address", label: "Address", required: true },
  { name: "business_hours", label: "Opening hours", hint: "In this form: Mo-Sa 09:00-18:00" },
  { name: "founding_year", label: "Founding year", hint: "Stays hidden on the website while it is empty" },
  { name: "phone", label: "Phone", required: true, section: "Contact" },
  { name: "whatsapp", label: "WhatsApp", required: true },
  { name: "email", label: "Public email", required: true },
  { name: "sales_inbox", label: "Send new enquiries to", required: true, hint: "Not shown on the website" },
  { name: "facebook_url", label: "Facebook", hint: "Starts with https://. Empty links are not shown", section: "Social media" },
  { name: "instagram_url", label: "Instagram" },
  { name: "linkedin_url", label: "LinkedIn" },
  { name: "youtube_url", label: "YouTube" },
];

export function SettingsPage() {
  const { data, error, reload, set } = useData<Record<string, string>>("/admin/settings");
  const [round, setRound] = useState(0);
  return (
    <>
      <Heading title="Contact details" />
      <Loaded data={data} error={error} reload={reload}>
        {data && (
          <RecordForm
            key={round}
            fields={SETTINGS.filter((field) => field.name in data)}
            initial={data as Values}
            isNew={false}
            onSave={async (request) => {
              set(await api.put<Record<string, string>>("/admin/settings", request));
              // Shows the numbers the way the server stored them.
              setRound(round + 1);
            }}
          />
        )}
      </Loaded>
    </>
  );
}

interface Subscriber {
  id: number;
  email: string;
  locale: string;
  consentAt: string;
  confirmedAt: string | null;
  unsubscribedAt: string | null;
}

export function NewsletterPage() {
  const feedback = useFeedback();
  const [page, setPage] = useState(0);
  const { data, error, reload } = useData<Page<Subscriber>>(`/admin/newsletter?size=50&page=${page}`);

  async function remove(row: Subscriber) {
    if (!(await feedback.confirm({ title: `Delete ${row.email}?`, text: "The address is erased. This cannot be undone.", action: "Delete" }))) return;
    try {
      await api.remove(`/admin/newsletter/${row.id}`);
      feedback.done("Deleted");
    } catch (problem) {
      feedback.failed(problem);
    }
    reload();
  }

  const columns: Column<Subscriber>[] = [
    { label: "Email", show: (row) => <strong className="break-all text-ink">{row.email}</strong> },
    { label: "Language", show: (row) => (row.locale === "hi" ? "Hindi" : "English") },
    { label: "Signed up", show: (row) => day(row.consentAt) },
    { label: "State", show: (row) => (row.unsubscribedAt ? "Left" : row.confirmedAt ? "Confirmed" : "Waiting for confirmation") },
    {
      label: "",
      show: (row) => (
        <Button look="quiet" aria-label={`Delete: ${row.email}`} onClick={() => remove(row)} className="text-danger!">
          Delete
        </Button>
      ),
    },
  ];

  return (
    <>
      <Heading title="Newsletter">
        <Button onClick={() => download("/admin/newsletter/export", "newsletter.csv").catch(feedback.failed)}>Export CSV</Button>
      </Heading>
      <p className="mb-5 max-w-3xl">Write only to confirmed addresses. The export contains only those.</p>
      <Loaded data={data} error={error} reload={reload}>
        <Table label="Newsletter" rows={data?.items ?? []} columns={columns} empty="Nobody has signed up yet." />
        {data && <Pager {...data} onPage={setPage} />}
      </Loaded>
    </>
  );
}

interface Entry {
  id: number;
  userName: string | null;
  action: string;
  entityType: string;
  entityId: number | null;
  changes: unknown;
  ipAddress: string | null;
  createdAt: string;
}

const words = (code: string) => code.toLowerCase().replaceAll(/[_-]/g, " ");

export function AuditPage() {
  const [page, setPage] = useState(0);
  const { data, error, reload } = useData<Page<Entry>>(`/admin/audit-log?size=50&page=${page}`);
  const columns: Column<Entry>[] = [
    { label: "When", show: (row) => moment(row.createdAt) },
    { label: "Who", show: (row) => row.userName ?? "System" },
    { label: "What", show: (row) => `${words(row.action)}: ${words(row.entityType)}${row.entityId ? ` ${row.entityId}` : ""}` },
    { label: "Address", show: (row) => row.ipAddress ?? "" },
    {
      label: "Details",
      show: (row) =>
        row.changes ? (
          <details>
            <summary className="inline-flex min-h-11 items-center font-semibold text-blue-700">Show</summary>
            <pre className="max-h-64 max-w-[70vw] overflow-auto text-sm whitespace-pre-wrap lg:max-w-md" tabIndex={0}>
              {JSON.stringify(row.changes, null, 2)}
            </pre>
          </details>
        ) : null,
    },
  ];
  return (
    <>
      <Heading title="Activity log" />
      <Loaded data={data} error={error} reload={reload}>
        <Table label="Activity log" rows={data?.items ?? []} columns={columns} empty="Nothing has been changed yet." />
        {data && <Pager {...data} onPage={setPage} />}
      </Loaded>
    </>
  );
}

export function ProfilePage() {
  const { user, setUser } = useUser();
  const [problem, setProblem] = useState("");
  const feedback = useFeedback();

  async function changePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    if (data.get("password") !== data.get("repeat")) return setProblem("The two new passwords are different.");
    setProblem("");
    try {
      // All other devices are signed out. This one gets a new session.
      keep(await api.put<Session>("/auth/me/password", { currentPassword: data.get("current"), password: data.get("password") }));
      form.reset();
      feedback.done("Password changed");
    } catch (error) {
      setProblem(messageOf(error));
    }
  }

  return (
    <>
      <Heading title="My profile" />
      <div className="grid max-w-3xl gap-5">
        <p>
          {user.email}, {ROLE[user.role]}
        </p>
        <RecordForm
          fields={[{ name: "fullName", label: "Full name", required: true, max: 120 }]}
          initial={{ fullName: user.fullName }}
          isNew={false}
          onSave={async (request) => setUser(await api.put<Profile>("/auth/me", request))}
        />
        <Card title="Change password">
          <form method="post" onSubmit={changePassword} className="grid gap-4">
            {/* Lets password managers know which account this is. */}
            <input type="hidden" name="username" autoComplete="username" value={user.email} readOnly />
            <Labelled label="Current password">
              <Input name="current" type="password" autoComplete="current-password" required />
            </Labelled>
            <Labelled label={`New password (at least ${MIN_PASSWORD} characters)`}>
              <Input name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} required />
            </Labelled>
            <Labelled label="Repeat the new password">
              <Input name="repeat" type="password" autoComplete="new-password" required />
            </Labelled>
            {problem && (
              <p role="alert" className="font-semibold text-danger">
                {problem}
              </p>
            )}
            <Button type="submit" className="justify-self-start">
              Change password
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
