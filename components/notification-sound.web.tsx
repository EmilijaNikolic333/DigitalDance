import { useCallback, useEffect } from "react";

import { onFirstGesture } from "@/lib/first-gesture";

/**
 * Website: a short chime (public/notification.wav). Browsers allow a page sound only after the
 * page was touched, and iPhone Safari only for an element first played from a touch: so the
 * first touch plays a moment of silence on this element, and the chime can play later.
 */
const SOUND = "/notification.wav";
const SILENCE = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA";

let element: HTMLAudioElement | null = null;

function audio(): HTMLAudioElement {
  if (!element) {
    const a = new Audio(SOUND);
    a.preload = "auto";
    a.volume = 0.7;
    element = a;
    onFirstGesture(() => {
      a.src = SILENCE;
      a.play()
        .catch(() => {})
        .finally(() => {
          a.pause();
          a.src = SOUND;
        });
    });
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
