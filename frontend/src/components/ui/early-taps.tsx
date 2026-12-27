"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    earlyTap?: { button?: HTMLButtonElement; note: (e: Event) => void };
  }
}

/**
 * Runs while the page is still arriving. On a slow phone the buttons are visible seconds before the
 * page has started, and a tap on them would be lost.
 */
const LISTEN = `window.earlyTap={note:function(e){var b=e.target.closest&&e.target.closest("button");if(b)window.earlyTap.button=b}};document.addEventListener("click",window.earlyTap.note,true)`;

export const RememberEarlyTaps = () => <script dangerouslySetInnerHTML={{ __html: LISTEN }} />;

/** Does what the last early tap asked for, once the page has started. */
export function DoEarlyTap() {
  useEffect(() => {
    const early = window.earlyTap;
    if (!early) return;
    delete window.earlyTap;
    document.removeEventListener("click", early.note, true);
    if (early.button?.isConnected) early.button.click();
  }, []);
  return null;
}
