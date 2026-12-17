/**
 * Web stand-in for expo-video-thumbnails (wired up in metro.config.js, web builds only).
 * The package throws on web, so frames are grabbed in the browser: load the video in a hidden
 * <video>, seek to the time, draw it on a canvas. iOS/Android use the real package.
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

export function getThumbnailAsync(sourceUri: string, options: VideoThumbnailsOptions = {}): Promise<VideoThumbnailsResult> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.crossOrigin = "anonymous"; // remote videos (Supabase Storage) must allow CORS for the canvas
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";

    const cleanup = () => {
      video.removeAttribute("src");
      video.load();
    };
    const fail = () => {
      cleanup();
      reject(new Error("Couldn't read a frame from this video."));
    };

    video.addEventListener("error", fail, { once: true });
    video.addEventListener(
      "loadedmetadata",
      () => {
        const seconds = (options.time ?? 0) / 1000;
        // Stay just inside the video so the last frame can still be decoded.
        video.currentTime = Math.min(seconds, Math.max(0, video.duration - 0.1));
      },
      { once: true }
    );
    video.addEventListener(
      "seeked",
      () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
          const uri = canvas.toDataURL("image/jpeg", options.quality ?? 0.7);
          resolve({ uri, width: canvas.width, height: canvas.height });
          cleanup();
        } catch {
          fail();
        }
      },
      { once: true }
    );

    video.src = sourceUri;
  });
}
