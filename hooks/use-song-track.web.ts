import { useEffect, useState } from "react";

import type { SongTrack } from "@/hooks/use-song-sync";

/**
 * Website: every video's song goes through one shared <audio> element.
 *
 * Browsers (iPhone Safari most strictly) only let a page start sound after the person touched
 * it, and Safari asks again for every new media element: with an element per video the song of
 * the next video often stayed silent until the video was tapped. One element, unlocked by the
 * first touch anywhere on the page, can then play every song.
 */
let audio: HTMLAudioElement | null = null;
let owner: WebSongTrack | null = null;
let unlocked = false;

/** 0.1 s of silence, played once on the first touch to unlock the element. */
const SILENCE =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA";

function element(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio();
    audio.loop = true;
    audio.preload = "auto";
    audio.setAttribute("playsinline", "");
    // Not pointerdown: iPhone Safari allows sound only from the end of a tap.
    for (const type of ["touchend", "click", "keydown"]) {
      document.addEventListener(type, onGesture, { capture: true, passive: true });
    }
  }
  return audio;
}

/** Inside a touch or key press the browser allows sound: start what should be playing. */
function onGesture() {
  const a = element();
  if (owner?.wantsPlay) {
    if (a.paused) a.play().catch(() => {});
    unlocked = true;
    return;
  }
  if (unlocked) return;
  unlocked = true;
  const previous = owner?.url ?? null;
  a.src = SILENCE;
  a.play()
    .catch(() => {})
    .finally(() => {
      a.pause();
      if (previous && owner?.url === previous) a.src = previous;
    });
}

class WebSongTrack implements SongTrack {
  url: string | null = null;
  wantsPlay = false;
  private mutedValue = false;

  private isOwner() {
    return owner === this && !!audio;
  }

  setSource(url: string | null) {
    this.url = url;
    if (!this.isOwner()) return;
    if (!url) this.release();
    else if (audio!.src !== url) audio!.src = url;
  }

  release() {
    this.wantsPlay = false;
    if (this.isOwner()) {
      audio!.pause();
      owner = null;
    }
  }

  play() {
    if (!this.url) return;
    this.wantsPlay = true;
    const a = element();
    if (owner !== this) {
      if (owner) owner.wantsPlay = false;
      owner = this;
    }
    if (a.src !== this.url) a.src = this.url;
    a.muted = this.mutedValue;
    // Refused until the page has been touched; onGesture starts it then.
    if (a.paused) a.play().catch(() => {});
  }

  pause() {
    this.wantsPlay = false;
    if (this.isOwner()) audio!.pause();
  }

  get playing() {
    return this.isOwner() && !audio!.paused;
  }

  get currentTime() {
    return this.isOwner() ? audio!.currentTime : 0;
  }

  set currentTime(seconds: number) {
    if (this.isOwner() && Number.isFinite(seconds)) audio!.currentTime = seconds;
  }

  get duration() {
    const d = this.isOwner() ? audio!.duration : 0;
    return Number.isFinite(d) ? d : 0;
  }

  get muted() {
    return this.mutedValue;
  }

  set muted(value: boolean) {
    this.mutedValue = value;
    if (this.isOwner()) audio!.muted = value;
  }
}

export function useSongTrack(url: string | null): SongTrack {
  const [track] = useState(() => new WebSongTrack());
  useEffect(() => {
    track.setSource(url);
  }, [track, url]);
  useEffect(() => () => track.release(), [track]);
  return track;
}
