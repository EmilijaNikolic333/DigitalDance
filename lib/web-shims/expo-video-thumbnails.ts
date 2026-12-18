/**
 * Web stand-in for expo-video-thumbnails (wired up in metro.config.js, web builds only).
 * The package throws on web, so frames are grabbed in the browser: the video plays muted in a
 * hidden <video>, is moved to each time and drawn on a canvas. iOS/Android use the real package.
 *
 * Phone browsers (Safari on iPhone above all) only decode a video that is on the page and has
 * started playing, and don't like several videos loading at once. So there is one hidden video,
 * kept on the page, reused for every frame of the same file, and frames are taken one at a time.
 * Every step has a time limit, so a video the browser can't read fails instead of waiting forever.
 */
export interface VideoThumbnailsOptions {
  /** Position in milliseconds. */
  time?: number;
  /** JPEG quality from 0 to 1. */
  quality?: number;
}

export interface VideoThumbnailsResult {
  uri: string;
  width: number;
  height: number;
}

const LOAD_TIMEOUT_MS = 15000;
const SEEK_TIMEOUT_MS = 6000;
/** Covers are shown small; a smaller picture also keeps phones from running out of memory. */
const MAX_SIDE = 720;

let current: { src: string; video: HTMLVideoElement; ready: Promise<void> } | null = null;
/** Files the browser couldn't read: their other frames fail at once instead of waiting again. */
const unreadable = new Set<string>();
/** Frames are taken one after another. */
let queue: Promise<unknown> = Promise.resolve();

function waitFor(video: HTMLVideoElement, event: string, timeoutMs: number, done: () => boolean) {
  return new Promise<void>((resolve, reject) => {
    if (done()) return resolve();
    const timer = setTimeout(() => finish(new Error("timeout")), timeoutMs);
    const onEvent = () => finish();
    const onError = () => finish(new Error("error"));
    function finish(error?: Error) {
      clearTimeout(timer);
      video.removeEventListener(event, onEvent);
      video.removeEventListener("error", onError);
      if (error) reject(error);
      else resolve();
    }
    video.addEventListener(event, onEvent);
    video.addEventListener("error", onError);
  });
}

function releaseCurrent() {
  if (!current) return;
  current.video.pause();
  current.video.removeAttribute("src");
  current.video.load();
  current.video.remove();
  current = null;
}

function videoFor(src: string) {
  if (current?.src === src) return current;
  releaseCurrent();

  const video = document.createElement("video");
  // Remote videos (Supabase Storage) must allow CORS for the canvas; local blob:/data: don't need it.
  if (/^https?:/.test(src)) video.crossOrigin = "anonymous";
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("muted", "");
  video.preload = "auto";
  // On the page but out of sight: phone browsers don't decode videos that aren't on the page.
  Object.assign(video.style, {
    position: "fixed",
    left: "0",
    top: "0",
    width: "2px",
    height: "2px",
    opacity: "0",
    pointerEvents: "none",
  });
  document.body.appendChild(video);
  video.src = src;
  video.load();

  const ready = (async () => {
    await waitFor(video, "loadeddata", LOAD_TIMEOUT_MS, () => video.readyState >= 2);
    // A short muted play lets iPhone Safari decode frames; it is paused straight away.
    try {
      await video.play();
    } catch {
      // Not allowed or not needed: the frames may still be readable.
    }
    video.pause();
  })();

  current = { src, video, ready };
  return current;
}

async function grabFrame(src: string, options: VideoThumbnailsOptions): Promise<VideoThumbnailsResult> {
  if (unreadable.has(src)) throw new Error("Couldn't read a frame from this video.");
  const entry = videoFor(src);
  let loaded = false;
  try {
    await entry.ready;
    loaded = true;
    const { video } = entry;

    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    // Stay just inside the video so the last frame can still be decoded; 0 is often black.
    const target = Math.max(0.05, Math.min((options.time ?? 0) / 1000, Math.max(0, duration - 0.15)));
    if (Math.abs(video.currentTime - target) > 0.01) {
      const seeked = waitFor(video, "seeked", SEEK_TIMEOUT_MS, () => false);
      video.currentTime = target;
      await seeked;
    }

    const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight, 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    if (!canvas.width || !canvas.height) throw new Error("no picture");
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    const uri = canvas.toDataURL("image/jpeg", options.quality ?? 0.7);
    return { uri, width: canvas.width, height: canvas.height };
  } catch {
    // Start over with a fresh video next time instead of reusing a broken one.
    if (current === entry) releaseCurrent();
    if (!loaded) unreadable.add(src);
    throw new Error("Couldn't read a frame from this video.");
  }
}

export function getThumbnailAsync(sourceUri: string, options: VideoThumbnailsOptions = {}): Promise<VideoThumbnailsResult> {
  const result = queue.then(() => grabFrame(sourceUri, options));
  queue = result.catch(() => undefined);
  return result;
}
