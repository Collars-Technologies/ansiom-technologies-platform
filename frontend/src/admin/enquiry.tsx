"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { api } from "./client";
import { type Assignee, ContactLinks, StatusOptions } from "./enquiries";
import { useFeedback } from "./feedback";
import { ENQUIRY_STATUS, moment } from "./format";
import { useUser } from "./session";
import type { EmailState, EnquiryDetail, EnquiryRow } from "./types";
import { Button, Card, Heading, Labelled, Loaded, Select, Textarea } from "./ui";
import { useData } from "./use-data";

export function Enquiry({ id }: { id: string }) {
  const router = useRouter();
  const feedback = useFeedback();
  const { user } = useUser();
  const { data, error, reload } = useData<EnquiryDetail>(`/admin/enquiries/${id}`);
  const { data: people } = useData<Assignee[]>("/admin/enquiries/assignees");
  const [busy, setBusy] = useState(false);

  const act = async (work: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await work();
      feedback.done(message);
      return true;
    } catch (problem) {
      feedback.failed(problem);
      return false;
    } finally {
      setBusy(false);
      reload();
    }
  };

  const change = (row: EnquiryRow, changes: Partial<EnquiryRow>) => {
    const { status, assignedToId, spam, version } = { ...row, ...changes };
    return act(() => api.patch(`/admin/enquiries/${id}`, { status, assignedToId, spam, version }), "Saved");
  };

  async function addNote(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = String(new FormData(form).get("note")).trim();
    if (body && (await act(() => api.post(`/admin/enquiries/${id}/notes`, { body }), "Note added"))) form.reset();
  }

  async function erase(row: EnquiryRow) {
    const yes = await feedback.confirm({
      title: `Erase ${row.reference} for ever?`,
      text: "The enquiry, its notes and its history are removed and cannot be brought back.",
      action: "Erase",
    });
    if (!yes) return;
    setBusy(true);
    try {
      await api.remove(`/admin/enquiries/${id}/permanent`);
      feedback.done("Erased");
      router.replace("/admin/enquiries?deleted=true");
    } catch (problem) {
      feedback.failed(problem);
      setBusy(false);
    }
  }

  const row = data?.enquiry;
  return (
    <>
      <Heading title={row ? row.name : "Enquiry"} back={{ href: "/admin/enquiries", label: "All enquiries" }}>
        {row && <ContactLinks row={row} />}
      </Heading>
      <Loaded data={data} error={error} reload={reload}>
        {data && row && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="grid gap-5">
              {row.deletedAt && <p className="rounded-2xl bg-line p-4 font-semibold text-ink">This enquiry is in the bin.</p>}
              <Card title="What they want">
                <Facts
                  rows={[
                    ["Number", row.reference],
                    ["Phone", row.phoneDisplay],
                    ["Email", row.email],
                    ["City", row.city],
                    ["Machine", row.machine],
                    ["Material", row.material],
                    ["Language", data.locale === "hi" ? "Hindi" : "English"],
                    ["Received", moment(row.createdAt)],
                  ]}
                />
                {data.message && <p className="mt-5 rounded-xl bg-surface p-4 whitespace-pre-wrap text-ink">{data.message}</p>}
              </Card>
              <Card title="Notes">
                <form method="post" onSubmit={addNote} className="grid gap-3">
                  <Labelled label="New note (only for the team)">
                    <Textarea name="note" maxLength={4000} required />
                  </Labelled>
                  <Button type="submit" disabled={busy} className="justify-self-start">
                    Add note
                  </Button>
                </form>
                <ul className="mt-4">
                  {data.notes.map((note) => (
                    <li key={note.id} className="border-t border-line py-3">
                      <p className="whitespace-pre-wrap text-ink">{note.body}</p>
                      <p className="mt-1 text-sm text-soft">
                        {note.author ?? "Former user"}, {moment(note.createdAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
            <div className="grid gap-5">
              {!row.deletedAt && (
                <Card title="Progress">
                  <div className="grid gap-4">
                    <Labelled label="Status">
                      <Select value={row.status} disabled={busy} onChange={(e) => change(row, { status: e.target.value as EnquiryRow["status"] })}>
                        <StatusOptions />
                      </Select>
                    </Labelled>
                    <Labelled label="Assigned to">
                      <Select value={row.assignedToId ?? ""} disabled={busy} onChange={(e) => change(row, { assignedToId: e.target.value ? Number(e.target.value) : null })}>
                        <option value="">Nobody</option>
                        {people?.map((person) => (
                          <option key={person.id} value={person.id}>
                            {person.fullName}
                          </option>
                        ))}
                      </Select>
                    </Labelled>
                  </div>
                </Card>
              )}
              <Card title="History">
                <ol className="grid gap-3">
                  {data.history.map((step, i) => (
                    <li key={i}>
                      <strong className="text-ink">{ENQUIRY_STATUS[step.toStatus]}</strong>
                      <span className="block text-sm text-soft">
                        {moment(step.createdAt)}
                        {step.changedBy && `, ${step.changedBy}`}
                      </span>
                    </li>
                  ))}
                </ol>
              </Card>
              <Card title="Emails">
                {data.emails.length === 0 && <p>None.</p>}
                <ul className="grid gap-3">
                  {data.emails.map((email) => (
                    <li key={email.id}>
                      <strong className="text-ink">{email.toSales ? "To the sales team" : "To the customer"}</strong>
                      <span className="block text-sm break-words">
                        {email.recipient}: {emailState(email)}
                      </span>
                      {email.status !== "SENT" && email.lastError && <span className="block text-sm break-words text-danger">{email.lastError}</span>}
                      {email.status === "FAILED" && !row.deletedAt && (
                        <Button disabled={busy} className="mt-2" onClick={() => act(() => api.post(`/admin/enquiries/${id}/emails/${email.id}/retry`), "Sending again")}>
                          Send again
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </Card>
              <Card title="Where they came from">
                <Facts
                  rows={[
                    ["Page", data.sourcePage],
                    ["Website", data.referrer],
                    ["Source", row.source],
                    ["Medium", data.utmMedium],
                    ["Campaign", data.utmCampaign],
                    ["Keyword", data.utmTerm],
                    ["Advert", data.utmContent],
                  ]}
                />
              </Card>
              <div className="flex flex-wrap gap-2">
                {row.deletedAt ? (
                  <>
                    <Button disabled={busy} onClick={() => act(() => api.post(`/admin/enquiries/${id}/restore`), "Brought back")}>
                      Bring back
                    </Button>
                    {user.role === "SUPER_ADMIN" && (
                      <Button look="danger" disabled={busy} onClick={() => erase(row)}>
                        Erase for ever
                      </Button>
                    )}
                  </>
                ) : (
                  <>
                    <Button disabled={busy} onClick={() => change(row, { spam: !row.spam })}>
                      {row.spam ? "Not spam" : "Mark as spam"}
                    </Button>
                    <Button disabled={busy} className="text-danger!" onClick={() => act(() => api.remove(`/admin/enquiries/${id}`), "Moved to the bin")}>
                      Move to bin
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </Loaded>
    </>
  );
}

function emailState({ status, sentAt, attempts, nextAttemptAt }: EmailState) {
  if (status === "SENT") return `sent ${sentAt ? moment(sentAt) : ""}`;
  if (status === "FAILED") return `not sent after ${attempts} ${attempts === 1 ? "try" : "tries"}`;
  return attempts === 0 ? "waiting to be sent" : `next try ${nextAttemptAt ? moment(nextAttemptAt) : "soon"}`;
}

const Facts = ({ rows }: { rows: [string, string | null][] }) => {
  const known = rows.filter(([, value]) => value);
  if (known.length === 0) return <p>Not known.</p>;
  return (
    <dl className="grid gap-2">
      {known.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3">
          <dt>{label}</dt>
          <dd className="font-semibold break-words text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
};
