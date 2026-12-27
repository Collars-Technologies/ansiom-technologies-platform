"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "./ui";

export interface Action {
  label: string;
  run: () => void;
  danger?: boolean;
}

/** Actions that are needed rarely, behind one button. */
export function ActionsMenu({ actions, disabled }: { actions: Action[]; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const items = () => [...(box.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];

  useEffect(() => {
    if (!open) return;
    items()[0]?.focus();
    const onPress = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", onPress);
    return () => document.removeEventListener("pointerdown", onPress);
  }, [open]);

  function onKey(e: React.KeyboardEvent) {
    if (!open) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      const list = items();
      list.at((list.indexOf(document.activeElement as HTMLElement) + step) % list.length)?.focus();
    } else if (e.key === "Escape" || e.key === "Tab") {
      setOpen(false);
      if (e.key === "Escape") box.current?.querySelector("button")?.focus();
    }
  }

  return (
    <div ref={box} onKeyDown={onKey} className="relative">
      <Button aria-label="More actions" aria-haspopup="menu" aria-expanded={open} disabled={disabled} onClick={() => setOpen(!open)} className="max-sm:px-3">
        More<span className="max-sm:hidden">actions</span>
      </Button>
      {open && (
        <div role="menu" aria-label="More actions" className="absolute right-0 z-30 mt-1 grid w-64 rounded-2xl border border-line bg-white p-2 shadow-raised">
          {actions.map(({ label, run, danger }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                setOpen(false);
                run();
              }}
              className={`min-h-11 rounded-xl px-3 text-left font-semibold hover:bg-surface focus:bg-surface ${danger ? "text-danger" : "text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
