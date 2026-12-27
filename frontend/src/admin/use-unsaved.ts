"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { useFeedback } from "./feedback";

/**
 * Warns before typed text is lost: on links, on closing the tab and on the Back button.
 *
 * `ask` is for buttons that close a form. `release` must be awaited before code moves on by itself
 * after a successful save.
 */
export function useUnsaved(dirty: boolean) {
  const router = useRouter();
  const { confirm } = useFeedback();
  /** True while an extra history entry stands guard: the first Back press only removes that entry. */
  const guarded = useRef(false);
  const released = useRef<(() => void) | null>(null);

  const ask = useCallback(
    async () => !dirty || confirm({ title: "Leave without saving?", text: "Your changes on this page will be lost.", action: "Leave" }),
    [dirty, confirm],
  );

  const release = useCallback(
    () =>
      new Promise<void>((done) => {
        if (!guarded.current) return done();
        released.current = done;
        history.back();
      }),
    [],
  );

  useEffect(() => {
    if (!dirty) {
      // Saved while staying here: the extra entry is not needed any more.
      void release();
      return;
    }
    if (!guarded.current) {
      history.pushState(null, "", location.href);
      guarded.current = true;
    }
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    // Links inside the panel do not unload the page, so they are caught here.
    const onClick = async (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href^='/admin']") : null;
      if (!link || link.target || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      // Replacing also removes the extra entry.
      if (await ask()) router.replace(link.getAttribute("href")!);
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, ask, release, router]);

  useEffect(() => {
    const onBack = async () => {
      if (!guarded.current) return;
      guarded.current = false;
      if (released.current) {
        released.current();
        released.current = null;
      } else if (await ask()) {
        history.back();
      } else {
        history.pushState(null, "", location.href);
        guarded.current = true;
      }
    };
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, [ask]);

  return { ask, release };
}
