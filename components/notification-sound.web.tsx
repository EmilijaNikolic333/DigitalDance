import { useCallback, useEffect } from "react";

/**
 * Website: a short chime (public/notification.wav). Browsers allow a page sound only after the
 * page was touched, and iPhone Safari only for an element first played from a touch. So the
 * next touch anywhere (whenever it comes: the chime is set up after logging in, when the first
 * touches are already over) plays a moment of silence on this element; the chime can then play
 * whenever a notification arrives.
 */
const SOUND = "/notification.wav";
const SILENCE = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA";
const GESTURES = ["touchend", "click", "keydown"] as const;

let element: HTMLAudioElement | null = null;

function unlock() {
  const a = element;
  if (!a) return;
  for (const type of GESTURES) document.removeEventListener(type, unlock, true);
  a.src = SILENCE;
  a.play()
    .catch(() => {})
    .finally(() => {
      a.pause();
      a.src = SOUND;
      a.load();
    });
}

function audio(): HTMLAudioElement {
  if (!element) {
    element = new Audio(SOUND);
    element.preload = "auto";
    element.volume = 0.7;
    for (const type of GESTURES) document.addEventListener(type, unlock, { capture: true, passive: true });
  }
  return element;
}

export function useNotificationSound(): () => void {
  useEffect(() => {
    audio();
  }, []);
  return useCallback(() => {
    const a = audio();
    a.currentTime = 0;
    a.play().catch(() => {});
  }, []);
}
