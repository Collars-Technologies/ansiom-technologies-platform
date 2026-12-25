"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect } from "react";
import { useFeedback } from "./feedback";

/** Warns before typed text is lost. Returns a function that asks, for buttons that close a form. */
export function useUnsaved(dirty: boolean, onDirty?: (dirty: boolean) => void): () => Promise<boolean> {
  const router = useRouter();
  const { confirm } = useFeedback();

  useEffect(() => {
    onDirty?.(dirty);
    return () => onDirty?.(false);
  }, [dirty, onDirty]);

  const ask = useCallback(
    async () => !dirty || confirm({ title: "Leave without saving?", text: "Your changes on this page will be lost.", action: "Leave" }),
    [dirty, confirm],
  );

  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    // Links inside the panel do not unload the page, so they are caught here.
    const onClick = async (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href^='/admin']") : null;
      if (!link || link.target || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      if (await ask()) router.push(link.getAttribute("href")!);
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, ask, router]);

  return ask;
}
