"use client";

import { type ComponentType, type ReactNode, useEffect, useState } from "react";
import { isCapable, prefersStill, whenIdle } from "./device";
import type { LoadedModel } from "./load-model";

/** The drawing makes its working pass first. Then 3D may take its place. */
const DRAWING_MS = 5000;

type Scene = ComponentType<{ model: LoadedModel; onLost: () => void }>;

/** Shows the drawing at once and changes it to 3D later, only on strong computers. */
export function HeroModel({ url, children }: { url: string; children: ReactNode }) {
  const [ready, setReady] = useState<{ Scene: Scene; model: LoadedModel } | null>(null);

  useEffect(() => {
    if (prefersStill() || !isCapable()) return;
    const abort = new AbortController();
    let cancelIdle = () => {};
    let model: LoadedModel | undefined;
    const timer = window.setTimeout(() => {
      cancelIdle = whenIdle(async () => {
        try {
          const [{ HeroScene }, { loadModel }] = await Promise.all([import("./scene"), import("./load-model")]);
          model = await loadModel(url, () => {}, abort.signal);
          if (abort.signal.aborted) model.dispose();
          else setReady({ Scene: HeroScene, model });
        } catch {
          // The drawing simply stays.
        }
      });
    }, DRAWING_MS);
    return () => {
      abort.abort();
      window.clearTimeout(timer);
      cancelIdle();
      model?.dispose();
    };
  }, [url]);

  return (
    <div className="relative">
      <div className={`transition-opacity duration-700 ${ready ? "opacity-0" : ""}`}>{children}</div>
      {ready && (
        <div data-hero-3d="" className="fade-in absolute inset-0">
          <ready.Scene model={ready.model} onLost={() => setReady(null)} />
        </div>
      )}
    </div>
  );
}
