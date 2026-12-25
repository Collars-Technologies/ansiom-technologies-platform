"use client";

import { useEffect } from "react";

const PULL = 0.25;

/**
 * Tilt, magnetic buttons and smooth wheel scrolling, only with a mouse and only if the visitor has
 * not asked for less motion. Elements opt in with data-tilt="8" (degrees) or data-magnetic.
 */
export function PointerEffects() {
  useEffect(() => {
    const allowed = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    if (!allowed.matches) return;

    let active: HTMLElement | null = null;
    let frame = 0;
    const reset = () => {
      if (active) active.style.transform = "";
      active = null;
    };
    const onMove = (e: PointerEvent) => {
      const target = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-tilt],[data-magnetic]") : null;
      if (target !== active) reset();
      if (!target) return;
      active = target;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (active !== target) return;
        const box = target.getBoundingClientRect();
        const x = (e.clientX - box.left) / box.width - 0.5;
        const y = (e.clientY - box.top) / box.height - 0.5;
        const degrees = Number(target.dataset.tilt);
        target.style.transform = degrees
          ? `perspective(900px) rotateX(${(-y * degrees).toFixed(2)}deg) rotateY(${(x * degrees).toFixed(2)}deg)`
          : `translate(${(x * box.width * PULL).toFixed(1)}px, ${(y * box.height * PULL).toFixed(1)}px)`;
      });
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", reset);

    // Smooth scrolling is a bonus, so it waits until the page has finished its own work.
    let stopped = false;
    let lenis: { destroy: () => void } | undefined;
    const timer = window.setTimeout(async () => {
      const { default: Lenis } = await import("lenis");
      if (!stopped) lenis = new Lenis({ autoRaf: true, lerp: 0.14, anchors: { offset: -96 } });
    }, 2500);

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      lenis?.destroy();
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", reset);
    };
  }, []);
  return null;
}
