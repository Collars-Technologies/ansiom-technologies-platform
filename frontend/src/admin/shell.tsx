"use client";

import { Picture } from "@/components/ui/picture";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef } from "react";
import { FeedbackProvider } from "./feedback";
import { ROLE } from "./format";
import { entryFor, MENU } from "./menu";
import { can, SessionProvider, useUser } from "./session";
import { Button } from "./ui";

export function Shell({ children }: { children: ReactNode }) {
  return (
    <FeedbackProvider>
      <SessionProvider>
        <Frame>{children}</Frame>
      </SessionProvider>
    </FeedbackProvider>
  );
}

function Menu() {
  const { user, signOut } = useUser();
  const active = entryFor(usePathname())?.href;
  return (
    <nav aria-label="Admin" className="grid gap-6 p-4">
      {MENU.map((group) => {
        const items = group.items.filter((item) => can(user, item.roles));
        if (items.length === 0) return null;
        return (
          <div key={group.title}>
            <p className="px-3 pb-1 text-sm text-soft">{group.title}</p>
            <ul>
              {items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active === item.href ? "page" : undefined}
                    className="flex min-h-10 items-center rounded-xl px-3 font-semibold text-ink hover:bg-surface aria-[current=page]:bg-blue-700 aria-[current=page]:text-white max-lg:min-h-12"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <div className="border-t border-line pt-4">
        <Link href="/admin/profile" className="block rounded-xl px-3 py-2 hover:bg-surface">
          <span className="block font-semibold text-ink">{user.fullName}</span>
          <span className="text-sm text-soft">{ROLE[user.role]}</span>
        </Link>
        <Button look="quiet" onClick={signOut} className="mt-1 px-3!">
          Sign out
        </Button>
      </div>
    </nav>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const { user } = useUser();
  const path = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const entry = entryFor(path);
  const allowed = !entry || can(user, entry.roles);

  useEffect(() => drawer.current?.close(), [path]);

  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a href="#admin-main" className="sr-only z-50 rounded-xl bg-ink px-5 py-3 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white px-4 py-2 lg:hidden">
        <Logo />
        <Button aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>
          Menu
        </Button>
      </header>
      <dialog ref={drawer} aria-label="Menu" className="ml-auto h-dvh max-h-none w-72 max-w-[85vw] overflow-y-auto bg-white backdrop:bg-ink/50">
        <div className="flex justify-end p-2">
          <Button onClick={() => drawer.current?.close()}>Close</Button>
        </div>
        <Menu />
      </dialog>
      <aside className="sticky top-0 h-dvh overflow-y-auto border-r border-line bg-white max-lg:hidden">
        <div className="px-5 pt-5">
          <Logo />
        </div>
        <Menu />
      </aside>
      <main id="admin-main" tabIndex={-1} className="mx-auto w-full max-w-7xl px-4 py-6 outline-none sm:px-8">
        {allowed ? (
          children
        ) : (
          <>
            <h1 className="mb-3 text-3xl">No access</h1>
            <p>Your role does not include this page. Ask a super admin if you need it.</p>
          </>
        )}
      </main>
    </div>
  );
}

export const Logo = () => (
  <Link href="/admin" aria-label="Admin home" className="inline-flex min-h-11 items-center">
    <Picture src="/logo.webp" alt="AT CNC" width={96} height={54} className="h-11 w-auto" />
  </Link>
);
