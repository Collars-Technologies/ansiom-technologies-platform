"use client";

import { type FocusEvent, type KeyboardEvent, type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import { doEarlyTap } from "@/components/ui/early-taps";
import { ChevronIcon } from "@/components/ui/icons";
import { usePathname } from "@/i18n/navigation";

/** Opens on click, and on hover with a mouse. Escape, a click outside or leaving it closes it. */
export function MegaMenu({ label, children }: { label: string; children: ReactNode }) {
  const path = usePathname();
  // Remembering where it was opened closes it by itself after a link is followed.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === path;
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<number>(undefined);
  const panel = useId();

  const close = () => setOpenedOn(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpenedOn(null);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  /** A short wait stops the menu from flickering when the mouse only passes over. */
  const hover = (next: boolean) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpenedOn(next ? path : null), next ? 120 : 220);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      close();
      button.current?.focus();
    }
  };

  const onBlur = (e: FocusEvent) => {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close();
  };

  const started = useCallback((element: HTMLDivElement | null) => {
    root.current = element;
    doEarlyTap(element);
  }, []);

  return (
    <div
      ref={started}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      onPointerEnter={(e) => e.pointerType === "mouse" && hover(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && hover(false)}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={(e) => {
          window.clearTimeout(timer.current);
          // A mouse has already opened it by hovering, so its click must not close it again.
          const mouse = (e.nativeEvent as PointerEvent).pointerType === "mouse";
          setOpenedOn(open && !mouse ? null : path);
        }}
        className="flex min-h-12 items-center gap-1 px-3 font-semibold text-ink hover:text-blue-700"
      >
        {label}
        <ChevronIcon className={`size-4 transition duration-150 ${open ? "rotate-180" : ""}`} />
      </button>
      <div
        id={panel}
        // "invisible" also takes the links out of the keyboard order.
        className={`absolute inset-x-5 top-full rounded-b-card border border-line bg-white p-8 shadow-raised transition duration-250 ease-out-soft ${
          open ? "visible opacity-100" : "invisible -translate-y-2 opacity-0"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
