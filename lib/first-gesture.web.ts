/**
 * Browsers let a page start sound only after the person touched it (a tap, a click or a key).
 * The callbacks run inside that touch, which is the only moment iPhone Safari accepts turning
 * a video's sound on: doing it later, from React state, would make Safari stop the video.
 */
const GESTURES = ["touchend", "click", "keydown"] as const;

let done = false;
const waiting = new Set<() => void>();

function activated() {
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  return !!activation?.hasBeenActive;
}

function fire() {
  if (done) return;
  done = true;
  for (const callback of waiting) callback();
  waiting.clear();
  for (const type of GESTURES) document.removeEventListener(type, fire, true);
}

if (typeof document !== "undefined") {
  for (const type of GESTURES) document.addEventListener(type, fire, { capture: true, passive: true });
}

export function hasUserGesture(): boolean {
  return done || (typeof navigator !== "undefined" && activated());
}

/** Runs `callback` inside the first touch on the page; returns a function that cancels it. */
export function onFirstGesture(callback: () => void): () => void {
  if (done) return () => {};
  waiting.add(callback);
  return () => {
    waiting.delete(callback);
  };
}
