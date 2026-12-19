import { Image } from "expo-image";
import { Platform } from "react-native";

import { supabase } from "@/lib/supabase";
import { type FeedVideo, getFeedVideos } from "@/services/videos";

/**
 * The Spotlight list, kept between visits so that coming back to Spotlight (or arriving there
 * right after logging in) shows the videos at once while a fresh copy loads in the background.
 * It carries the person's own likes and saves, so it is dropped when someone logs in or out.
 */
let cached: FeedVideo[] | null = null;
let inFlight: Promise<{ data: FeedVideo[]; error?: string }> | null = null;
/** Website: the first video, already downloading before Spotlight is opened. */
let warmVideo: HTMLVideoElement | null = null;

supabase.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
    cached = null;
    inFlight = null;
  }
});

export function getCachedFeed(): FeedVideo[] | null {
  return cached;
}

/**
 * `onFirstVideos`: the list before its counts, when nothing is on screen yet (see getFeedVideos).
 * Only the call that started the request gets it.
 */
export function loadFeed(onFirstVideos?: (videos: FeedVideo[]) => void): Promise<{ data: FeedVideo[]; error?: string }> {
  if (!inFlight) {
    const request = getFeedVideos(onFirstVideos).then((result) => {
      // A newer request (after logging in or out) replaced this one.
      if (inFlight === request) {
        if (!result.error) cached = result.data;
        inFlight = null;
      }
      return result;
    });
    inFlight = request;
  }
  return inFlight;
}

/** Starts loading Spotlight ahead of time: the list, the first covers and the first video. */
export function preloadFeed() {
  if (cached) return;
  let warmed = false;
  const warm = (data: FeedVideo[]) => {
    if (warmed) return;
    warmed = true;
    const covers = data.slice(0, 2).flatMap((v) => (v.thumbnail_url ? [v.thumbnail_url] : []));
    if (covers.length > 0) Image.prefetch(covers);
    const first = data[0]?.video_url;
    if (Platform.OS === "web" && first && typeof document !== "undefined" && warmVideo?.src !== first) {
      warmVideo = document.createElement("video");
      warmVideo.preload = "auto";
      warmVideo.muted = true;
      warmVideo.src = first;
    }
  };
  loadFeed(warm).then(({ data }) => warm(data));
}
