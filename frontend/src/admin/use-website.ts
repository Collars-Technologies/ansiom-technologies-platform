"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Status } from "./types";

/** "idle" before the first save on this page, and for drafts. */
export type Sync = "idle" | "updating" | "synced" | "late";

const EVERY_MS = 700;
const PATIENCE_MS = 15_000;
/** After that the website still catches up, but nobody is watching any more. */
const GIVE_UP_MS = 180_000;

interface Saved {
  id: number;
  version: number;
  path: string;
  status: Status;
}

/** Looks at the public page as a visitor gets it. Only that proves that a change has arrived. */
async function arrived(type: string, { id, version, path, status }: Saved, signal: AbortSignal): Promise<boolean> {
  const pages = await Promise.all(
    [path, `/hi${path}`].map((address) => fetch(address, { cache: "no-store", credentials: "omit", redirect: "manual", signal })),
  );
  if (status !== "PUBLISHED") return pages.every((page) => page.status === 404 || page.type === "opaqueredirect");
  const texts = await Promise.all(pages.map((page) => (page.ok ? page.text() : "")));
  const mark = new RegExp(`${type}-${id}-(\\d+)`);
  return texts.every((text) => Number(mark.exec(text)?.[1] ?? -1) >= version);
}

/** Tells honestly whether the website already shows the last save. */
export function useWebsite(type: string) {
  const [sync, setSync] = useState<Sync>("idle");
  const running = useRef<AbortController | null>(null);

  const stop = useCallback(() => running.current?.abort(), []);
  useEffect(() => stop, [stop]);

  const watch = useCallback(
    (saved: Saved) => {
      stop();
      const control = new AbortController();
      running.current = control;
      setSync("updating");
      const start = Date.now();
      void (async () => {
        while (!control.signal.aborted && Date.now() - start < GIVE_UP_MS) {
          const there = await arrived(type, saved, control.signal).catch(() => false);
          if (control.signal.aborted) return;
          if (there) return setSync("synced");
          const late = Date.now() - start > PATIENCE_MS;
          if (late) setSync("late");
          await new Promise((done) => setTimeout(done, late ? 5000 : EVERY_MS));
        }
      })();
    },
    [type, stop],
  );

  const forget = useCallback(() => {
    stop();
    setSync("idle");
  }, [stop]);

  return { sync, watch, forget };
}
