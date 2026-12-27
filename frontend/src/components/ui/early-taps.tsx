/**
 * On a slow phone the buttons are visible seconds before their part of the page has started, and a tap
 * on them would be lost. This small script runs while the page is still arriving and keeps the last one.
 * Every part starts at its own moment, so a tap waits for the part that it belongs to.
 */
const LISTEN = `(function(){var s=window.earlyTaps={started:new WeakSet()};document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("button");for(var n=b;n;n=n.parentElement)if(s.started.has(n))return;if(b)s.button=b},true)})()`;

declare global {
  interface Window {
    earlyTaps?: { started: WeakSet<Element>; button?: HTMLButtonElement };
  }
}

export const RememberEarlyTaps = () => <script dangerouslySetInnerHTML={{ __html: LISTEN }} />;

/**
 * Use as the `ref` of a part with buttons. React calls it at the moment the part has started. From then
 * on its buttons work by themselves, and a tap that came too early is done now.
 */
export function doEarlyTap(part: HTMLElement | null) {
  const taps = window.earlyTaps;
  if (!part || !taps) return;
  taps.started.add(part);
  const button = taps.button;
  if (!button || !part.contains(button)) return;
  taps.button = undefined;
  // After React has finished what it is doing.
  setTimeout(() => button.isConnected && button.click());
}
