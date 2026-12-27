"use client";

import { useTranslations } from "next-intl";
import { type MouseEvent, type ReactNode, useRef } from "react";
import { doEarlyTap } from "@/components/ui/early-taps";
import { CloseIcon, MenuIcon } from "@/components/ui/icons";

/** The browser's own dialog keeps the focus inside, closes on Escape and returns the focus. */
export function MobileMenu({ children }: { children: ReactNode }) {
  const t = useTranslations("nav");
  const dialog = useRef<HTMLDialogElement>(null);
  const closeAfterLink = (e: MouseEvent) => {
    if ((e.target as Element).closest("a")) dialog.current?.close();
  };
  return (
    <div ref={doEarlyTap} className="lg:hidden">
      <button
        type="button"
        aria-label={t("open")}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className="grid size-12 place-items-center rounded-full text-ink"
      >
        <MenuIcon className="size-7" />
      </button>
      <dialog
        ref={dialog}
        data-lenis-prevent=""
        aria-label={t("label")}
        onClick={closeAfterLink}
        className="m-0 h-dvh max-h-none w-full max-w-none overscroll-contain bg-white text-text open:rise"
      >
        <div className="page pb-10">
          <div className="sticky top-0 flex min-h-18 items-center justify-end bg-white">
            <button
              type="button"
              aria-label={t("close")}
              onClick={() => dialog.current?.close()}
              className="grid size-12 place-items-center rounded-full text-ink"
            >
              <CloseIcon className="size-7" />
            </button>
          </div>
          <nav aria-label={t("label")}>{children}</nav>
        </div>
      </dialog>
    </div>
  );
}
