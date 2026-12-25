"use client";

import { useEffect, useRef } from "react";

const DURATION_MS = 1200;

/** The page contains the final number. It counts up once when it scrolls into view. */
export function Counter({ value }: { value: number }) {
  const element = useRef<HTMLSpanElement>(null);
  const format = (n: number) => n.toLocaleString("en-IN");

  useEffect(() => {
    const span = element.current;
    if (!span || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        watcher.disconnect();
        const start = performance.now();
        const step = (now: number) => {
          const part = Math.min(1, (now - start) / DURATION_MS);
          span.textContent = Math.round(value * (1 - (1 - part) ** 3)).toLocaleString("en-IN");
          if (part < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      },
      { threshold: 0.6 },
    );
    watcher.observe(span);
    return () => {
      watcher.disconnect();
      cancelAnimationFrame(frame);
      span.textContent = value.toLocaleString("en-IN");
    };
  }, [value]);

  return (
    // The invisible copy keeps the width steady and gives screen readers one finished number.
    <span className="relative inline-block tabular-nums">
      <span className="opacity-0">{format(value)}</span>
      <span ref={element} aria-hidden="true" className="absolute inset-0">
        {format(value)}
      </span>
    </span>
  );
}
