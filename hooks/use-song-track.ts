import { useVideoPlayer } from "expo-video";

import type { SongTrack } from "@/hooks/use-song-sync";

/** A video's chosen song, played as a second, looping track (iOS/Android: its own player). */
export function useSongTrack(url: string | null): SongTrack {
  return useVideoPlayer(url, (p) => {
    p.loop = true;
  });
}
