"use client";

import { type ReactNode, useEffect, useRef } from "react";

const WIDE = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";

/**
 * Ties the story steps to the drawing beside them: each step fades in its machine parts while it
 * scrolls past. Parts and steps carry the same data-part / data-step name. Without it, on phones and
 * with reduced motion, the whole machine is simply visible.
 */
export function StoryMotion({ children, className }: { children: ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = root.current;
    if (!element || !window.matchMedia(WIDE).matches) return;
    let stopped = false;
    let undo: (() => void) | undefined;

    const start = async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (stopped) return;
      gsap.registerPlugin(ScrollTrigger);
      const media = gsap.matchMedia(element);
      media.add(WIDE, () => {
        gsap.utils.toArray<HTMLElement>("[data-step]", element).forEach((step) => {
          const name = step.dataset.step!;
          const parts = element.querySelectorAll(`[data-part="${name}"]`);
          const scrollTrigger = { trigger: step, start: "top 75%", end: "top 35%", scrub: 0.4 };
          if (name !== "frame") {
            gsap.fromTo(parts, { autoAlpha: 0.08, y: -46 }, { autoAlpha: 1, y: 0, ease: "power2.out", scrollTrigger });
          }
        });
        gsap.fromTo(
          "[data-progress]",
          { scaleY: 0 },
          { scaleY: 1, ease: "none", scrollTrigger: { trigger: "[data-steps]", start: "top 60%", end: "bottom 60%", scrub: 0.4 } },
        );
      });
      undo = () => media.revert();
    };

    // The library is fetched only when the story is about one screen away.
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        watcher.disconnect();
        void start();
      },
      { rootMargin: "100% 0px" },
    );
    watcher.observe(element);
    return () => {
      stopped = true;
      watcher.disconnect();
      undo?.();
    };
  }, []);

  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}
