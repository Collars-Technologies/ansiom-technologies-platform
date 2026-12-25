type Connection = { saveData?: boolean };
type HintedNavigator = Navigator & { connection?: Connection; deviceMemory?: number };

export const prefersStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function hasWebGL(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

/** Strong enough to load 3D without being asked: a computer with a mouse, enough memory and no data saver. */
export function isCapable(): boolean {
  const { connection, deviceMemory = 8 } = navigator as HintedNavigator;
  return (
    window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches &&
    !connection?.saveData &&
    deviceMemory >= 4 &&
    hasWebGL()
  );
}

/** Runs when the page has nothing better to do. Returns a function that cancels. */
export function whenIdle(task: () => void): () => void {
  if (typeof window.requestIdleCallback !== "function") {
    const timer = window.setTimeout(task, 500);
    return () => window.clearTimeout(timer);
  }
  const id = window.requestIdleCallback(task, { timeout: 4000 });
  return () => window.cancelIdleCallback(id);
}
