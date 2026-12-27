"use client";

import { useTranslations } from "next-intl";
import { type ComponentType, type ReactNode, type Ref, useCallback, useEffect, useRef, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { doEarlyTap } from "@/components/ui/early-taps";
import { ArButton } from "./ar-button";
import { hasWebGL, isCapable, prefersStill, whenIdle } from "./device";
import type { LoadedModel } from "./load-model";
import { type Hotspot, type Light, LIGHTS, type SceneControls } from "./types";

type Scene = ComponentType<{
  model: LoadedModel;
  light: Light;
  explode: number;
  turning: boolean;
  hotspots: Hotspot[];
  picked: number | null;
  onPick: (index: number | null) => void;
  onTouch: () => void;
  onLost: () => void;
  ref?: Ref<SceneControls>;
}>;

interface Props {
  url: string;
  name: string;
  /** True for our drawings. They are always labelled as such. */
  illustrative: boolean;
  hotspots: Hotspot[];
  /** Still picture of the machine. It stays when 3D is not possible. */
  children: ReactNode;
}

type State = "still" | "loading" | "ready" | "failed";

const STAGE: Record<Light, string> = {
  studio: "bg-linear-to-b from-white to-[#dfe7f1]",
  workshop: "bg-linear-to-b from-[#fdf7ea] to-[#e6d9bf]",
  stage: "bg-linear-to-b from-[#0d1a30] to-[#1d2f4d]",
};

/**
 * The 3D view of a machine. The picture is there at once; the 3D code and model follow by themselves
 * on strong computers, and after a tap everywhere else.
 */
export function MachineViewer({ url, name, illustrative, hotspots, children }: Props) {
  const t = useTranslations("viewer");
  const stage = useRef<HTMLDivElement>(null);
  const controls = useRef<SceneControls>(null);
  const abort = useRef<AbortController>(null);
  const [state, setState] = useState<State>("still");
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState<{ Scene: Scene; model: LoadedModel } | null>(null);
  const [light, setLight] = useState<Light>("studio");
  const [explode, setExplode] = useState(0);
  const [turning, setTurning] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);

  const start = useCallback(async () => {
    if (abort.current) return;
    if (!hasWebGL()) return setState("failed");
    const control = new AbortController();
    abort.current = control;
    setState("loading");
    try {
      const [{ default: Scene }, { loadModel }] = await Promise.all([import("./scene"), import("./load-model")]);
      const model = await loadModel(url, setProgress, control.signal);
      if (control.signal.aborted) return model.dispose();
      setTurning(!prefersStill());
      setLoaded({ Scene, model });
      setState("ready");
    } catch {
      if (control.signal.aborted) return;
      abort.current = null;
      setState("failed");
    }
  }, [url]);

  useEffect(() => {
    const element = stage.current;
    let cancelIdle = () => {};
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        watcher.disconnect();
        cancelIdle = whenIdle(() => void start());
      },
      { rootMargin: "200px" },
    );
    if (element && isCapable()) watcher.observe(element);
    return () => {
      watcher.disconnect();
      cancelIdle();
      abort.current?.abort();
      abort.current = null;
    };
  }, [start]);

  useEffect(() => () => loaded?.model.dispose(), [loaded]);

  const lost = useCallback(() => {
    setLoaded(null);
    setState("failed");
  }, []);
  const stop = useCallback(() => setTurning(false), []);
  const choose = (index: number | null) => {
    setPicked(index);
    setTurning(false);
  };
  const spot = picked === null ? null : hotspots[picked];
  const ready = state === "ready";
  const percent = Math.round(progress * 100);

  return (
    <div ref={doEarlyTap} className="overflow-hidden rounded-card border border-line bg-white">
      <div
        ref={stage}
        role="group"
        aria-label={t("label", { name })}
        className={`relative aspect-square sm:aspect-8/5 ${STAGE[light]}`}
        onKeyDown={(e) => e.key === "Escape" && setPicked(null)}
      >
        {!ready && <div className="absolute inset-0">{children}</div>}
        {loaded && (
          <loaded.Scene
            ref={controls}
            model={loaded.model}
            light={light}
            explode={explode}
            turning={turning}
            hotspots={hotspots}
            picked={picked}
            onPick={choose}
            onTouch={stop}
            onLost={lost}
          />
        )}
        {illustrative && (
          <p className="pointer-events-none absolute top-4 left-4 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-ink">
            {t("illustrative")}
          </p>
        )}
        {(state === "still" || state === "loading") && (
          <div className="absolute inset-x-0 bottom-6 grid justify-items-center px-4">
            {state === "still" ? (
              <button type="button" onClick={start} className={buttonClass("primary")}>
                {t("start")}
              </button>
            ) : (
              <div className="w-full max-w-72 rounded-2xl bg-white p-4 text-center shadow-raised">
                <p id="viewer-loading" className="font-semibold text-ink">
                  {t("loading")}
                </p>
                <div
                  role="progressbar"
                  aria-labelledby="viewer-loading"
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-3 h-2 overflow-hidden rounded-full bg-line"
                >
                  <div className="h-full origin-left bg-gold-500 transition-transform" style={{ transform: `scaleX(${progress})` }} />
                </div>
              </div>
            )}
          </div>
        )}
        {state === "failed" && (
          <p role="status" className="absolute inset-x-4 bottom-4 rounded-2xl bg-white p-4 text-center text-ink">
            {t("failed")}
          </p>
        )}
        {spot && (
          <div role="status" className="absolute inset-x-4 bottom-4 rounded-2xl bg-white p-5 shadow-raised sm:right-auto sm:w-80">
            <p className="pr-10 text-lg font-bold text-ink">{spot.title}</p>
            {spot.value && <p className="mt-1 font-semibold text-gold-700 tabular-nums">{spot.value}</p>}
            <p className="mt-2">{spot.text}</p>
            <button
              type="button"
              aria-label={t("close")}
              onClick={() => setPicked(null)}
              className="absolute top-2 right-2 grid size-11 place-items-center rounded-full text-2xl leading-none text-ink hover:text-blue-700"
            >
              ×
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-5 p-5 sm:p-6">
        {ready && hotspots.length > 0 && (
          // The numbers on the machine can overlap while it turns. This list always works.
          <div role="group" aria-label={t("parts")} className="flex flex-wrap gap-2">
            {hotspots.map((item, i) => (
              <button
                key={item.part + i}
                type="button"
                aria-pressed={picked === i}
                onClick={() => choose(picked === i ? null : i)}
                className="min-h-11 rounded-full border border-control px-4 font-semibold text-ink hover:border-blue-700 aria-pressed:border-gold-500 aria-pressed:bg-gold-500"
              >
                {i + 1}. {item.title}
              </button>
            ))}
          </div>
        )}
        {ready && (
          <div className="flex flex-wrap items-end gap-x-8 gap-y-5">
            <div role="group" aria-label={t("camera")} className="flex flex-wrap gap-2">
              <Tool label={t("left")} onClick={() => controls.current?.turn(-30)} path="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 6 6v3" />
              <Tool label={t("right")} onClick={() => controls.current?.turn(30)} path="m15 5 5 5-5 5M20 10H10a6 6 0 0 0-6 6v3" />
              <Tool label={t("closer")} onClick={() => controls.current?.zoom(0.8)} path="M12 5v14M5 12h14" />
              <Tool label={t("farther")} onClick={() => controls.current?.zoom(1.25)} path="M5 12h14" />
              <Tool label={t("reset")} onClick={() => controls.current?.reset()} path="M4 11 12 4l8 7M6 10v10h12V10" />
              <Tool
                label={t(turning ? "pause" : "turn")}
                onClick={() => setTurning(!turning)}
                path={turning ? "M9 6v12M15 6v12" : "M8 5v14l11-7z"}
              />
            </div>
            {loaded && loaded.model.parts.length > 0 && (
              <label className="grid min-w-52 flex-1 gap-1 font-semibold text-ink">
                {t("explode")}
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(explode * 100)}
                  onChange={(e) => setExplode(Number(e.target.value) / 100)}
                  className="h-11 w-full accent-blue-700"
                />
              </label>
            )}
            <fieldset>
              <legend className="mb-1 font-semibold text-ink">{t("light")}</legend>
              <div className="flex flex-wrap gap-2">
                {LIGHTS.map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={light === name}
                    onClick={() => setLight(name)}
                    className="min-h-11 rounded-full border border-control px-4 font-semibold text-ink hover:border-blue-700 aria-pressed:border-blue-700 aria-pressed:bg-blue-700 aria-pressed:text-white"
                  >
                    {t(name)}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <a href="#quote" className={buttonClass("primary")}>
            {t("quote")}
          </a>
          <ArButton url={url} name={name} />
          {illustrative && <p className="text-sm text-soft sm:ml-auto">{t("note")}</p>}
        </div>
      </div>
    </div>
  );
}

function Tool({ label, onClick, path }: { label: string; onClick: () => void; path: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full border border-control text-ink hover:border-blue-700 hover:text-blue-700"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round" className="size-5 fill-none stroke-current stroke-2">
        <path d={path} />
      </svg>
    </button>
  );
}
