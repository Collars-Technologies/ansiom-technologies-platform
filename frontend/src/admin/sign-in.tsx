"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { api, ApiError, messageOf, refresh, keepSession as keep } from "./client";
import { nextAddress } from "./next-address";
import type { Profile } from "./types";
import { Button, Input, Labelled } from "./ui";
import { Logo } from "./shell";

export const MIN_PASSWORD = 12;

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-surface p-4">
      <div className="w-full max-w-md rounded-card border border-line bg-white p-7 sm:p-9">
        <Logo />
        <h1 className="mt-6 mb-6 text-3xl">{title}</h1>
        {children}
      </div>
    </main>
  );
}

const Problem = ({ text }: { text: string }) => (
  <p role="alert" className="font-semibold text-danger empty:hidden">
    {text}
  </p>
);

export function LoginForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Someone who is still signed in goes straight on.
  useEffect(() => {
    refresh().then((session) => session && router.replace(nextAddress(location.search)), () => {});
  }, [router]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      keep(await api.post<{ accessToken: string; user: Profile }>("/auth/login", { email: data.get("email"), password: data.get("password") }));
      router.replace(nextAddress(location.search));
    } catch (problem) {
      setError(messageOf(problem));
      setBusy(false);
    }
  }

  return (
    <Box title="Sign in">
      <form method="post" onSubmit={onSubmit} className="grid gap-5">
        <Labelled label="Email">
          <Input name="email" type="email" autoComplete="username" required />
        </Labelled>
        <Labelled label="Password">
          <Input name="password" type="password" autoComplete="current-password" required />
        </Labelled>
        <Problem text={error} />
        <Button type="submit" look="main" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
        <Link href="/admin/forgot-password" className="inline-flex min-h-11 items-center justify-center font-semibold text-blue-700 underline">
          Forgot your password?
        </Link>
      </form>
    </Box>
  );
}

export function ForgotForm() {
  const [state, setState] = useState<"ready" | "busy" | "sent">("ready");
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = new FormData(e.currentTarget).get("email");
    setState("busy");
    setError("");
    try {
      await api.post("/auth/forgot-password", { email });
      setState("sent");
    } catch (problem) {
      setError(messageOf(problem));
      setState("ready");
    }
  }

  return (
    <Box title="Forgot password">
      {state === "sent" ? (
        <p role="status">If this address has an account, an email with a link is on its way.</p>
      ) : (
        <form method="post" onSubmit={onSubmit} className="grid gap-5">
          <Labelled label="Email">
            <Input name="email" type="email" autoComplete="username" required />
          </Labelled>
          <Problem text={error} />
          <Button type="submit" look="main" disabled={state === "busy"}>
            Send me a link
          </Button>
        </form>
      )}
      <BackToLogin />
    </Box>
  );
}

const BackToLogin = () => (
  <Link href="/admin/login" className="mt-4 inline-flex min-h-11 items-center font-semibold text-blue-700 underline">
    Back to sign-in
  </Link>
);

/** Opened from the email for new accounts and for forgotten passwords. */
export function ResetForm() {
  const [state, setState] = useState<"ready" | "busy" | "done">("ready");
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (data.get("password") !== data.get("repeat")) return setError("The two passwords are different.");
    setState("busy");
    setError("");
    try {
      await api.post("/auth/reset-password", {
        token: new URLSearchParams(location.search).get("token") ?? "",
        password: data.get("password"),
      });
      setState("done");
    } catch (problem) {
      setError(problem instanceof ApiError && problem.fields.token ? "This link is no longer valid. Ask for a new one." : messageOf(problem));
      setState("ready");
    }
  }

  return (
    <Box title="Choose a password">
      {state === "done" ? (
        <p role="status">Your password is saved. You can sign in now.</p>
      ) : (
        <form method="post" onSubmit={onSubmit} className="grid gap-5">
          <Labelled label={`New password (at least ${MIN_PASSWORD} characters)`}>
            <Input name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} required />
          </Labelled>
          <Labelled label="Repeat the password">
            <Input name="repeat" type="password" autoComplete="new-password" required />
          </Labelled>
          <Problem text={error} />
          <Button type="submit" look="main" disabled={state === "busy"}>
            Save password
          </Button>
        </form>
      )}
      <BackToLogin />
    </Box>
  );
}
