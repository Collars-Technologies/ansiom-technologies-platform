"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, useSyncExternalStore } from "react";
import { buttonClass } from "@/components/ui/button";

type ArElement = HTMLElement & { canActivateAR: boolean; activateAR: () => Promise<void> };

/** Android phones open Google's Scene Viewer, iPhones open Quick Look. Computers have neither. */
const isPhoneWithAr = () =>
  /Android/i.test(navigator.userAgent) || document.createElement("a").relList.supports("ar");

const never = () => () => {};

/**
 * Shows the machine in the visitor's own workshop. The first tap prepares it and the second opens
 * the camera, because phones allow the camera app to open only directly after a tap.
 */
export function ArButton({ url, name }: { url: string; name: string }) {
  const t = useTranslations("viewer");
  const offered = useSyncExternalStore(never, isPhoneWithAr, () => false);
  const holder = useRef<HTMLDivElement>(null);
  const element = useRef<ArElement>(null);
  const [state, setState] = useState<"ready" | "preparing" | "prepared" | "failed">("ready");

  async function onClick() {
    if (state === "preparing") return;
    if (state === "prepared") return void element.current?.activateAR();
    setState("preparing");
    try {
      await import("@google/model-viewer");
      const viewer = document.createElement("model-viewer") as ArElement;
      const loaded = new Promise((resolve, reject) => {
        viewer.addEventListener("load", resolve, { once: true });
        viewer.addEventListener("error", reject, { once: true });
      });
      const settings = { src: url, alt: name, ar: "", "ar-modes": "scene-viewer quick-look", "ar-scale": "fixed", loading: "eager" };
      for (const [key, value] of Object.entries(settings)) viewer.setAttribute(key, value);
      element.current = viewer;
      holder.current?.replaceChildren(viewer);
      await loaded;
      setState(viewer.canActivateAR ? "prepared" : "failed");
    } catch {
      setState("failed");
    }
  }

  if (!offered) return null;
  return (
    <>
      {state === "failed" ? (
        <p role="status">{t("arFailed")}</p>
      ) : (
        <button type="button" onClick={onClick} aria-disabled={state === "preparing"} className={buttonClass("outline")}>
          {t(state === "prepared" ? "arOpen" : state === "preparing" ? "arPreparing" : "ar")}
        </button>
      )}
      <div ref={holder} aria-hidden="true" className="pointer-events-none fixed bottom-0 left-0 size-px overflow-hidden opacity-0" />
    </>
  );
}
