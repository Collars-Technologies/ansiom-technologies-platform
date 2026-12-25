"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { api, messageOf, onSignedOut, refresh, keepSession as keep } from "./client";
import type { Profile, Role } from "./types";
import { Button } from "./ui";

interface Session {
  user: Profile;
  setUser: (user: Profile) => void;
  signOut: () => Promise<void>;
}

const Context = createContext<Session | null>(null);

export function useUser(): Session {
  const session = useContext(Context);
  if (!session) throw new Error("SessionProvider is missing");
  return session;
}

export const can = (user: Profile, roles: readonly Role[]) => roles.includes(user.role);

/** Shows the panel only to people who are signed in. The API checks every request again by itself. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [user, setUser] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const toLogin = () => {
      setUser(null);
      router.replace(`/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`);
    };
    onSignedOut(toLogin);
    refresh().then(
      (session) => (session ? setUser(session.user) : toLogin()),
      (problem: unknown) => setError(messageOf(problem)),
    );
  }, [router, attempt]);

  const session = useMemo(
    () =>
      user && {
        user,
        setUser,
        signOut: async () => {
          await api.post("/auth/logout").catch(() => {});
          keep(null);
          // A full load, so that nothing of this person's data stays in memory.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          location.assign("/admin/login");
        },
      },
    [user],
  );

  if (error) {
    return (
      <main className="grid min-h-dvh place-content-center gap-4 p-6 text-center">
        <p role="alert">{error}</p>
        <Button
          onClick={() => {
            setError("");
            setAttempt(attempt + 1);
          }}
        >
          Try again
        </Button>
      </main>
    );
  }
  if (!session) {
    return (
      <main className="grid min-h-dvh place-content-center" aria-busy="true">
        <p role="status">Opening {path === "/admin" ? "the admin panel" : "the page"}…</p>
      </main>
    );
  }
  return <Context.Provider value={session}>{children}</Context.Provider>;
}
