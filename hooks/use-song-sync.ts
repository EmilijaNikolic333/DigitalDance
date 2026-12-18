import type { VideoPlayer } from "expo-video";
import { useEffect } from "react";

/** How far (in seconds) the song may be from the video before it is moved back in step. */
const MAX_DRIFT = 0.35;

/** Plays the song from the point that matches `videoTime` (a song shorter than the video repeats). */
function playSongFrom(songPlayer: VideoPlayer, videoTime: number) {
  const songTime = songPlayer.duration > 0 ? videoTime % songPlayer.duration : videoTime;
  if (Math.abs(songPlayer.currentTime - songTime) > MAX_DRIFT) songPlayer.currentTime = songTime;
  songPlayer.play();
}

/**
 * Keeps a video's song, played as a second track, tied to the video: it stops when the video
 * stops and starts over when the video does, so only the part that was recorded is heard.
 *
 * The end of a looping video is detected in two ways: iOS/Android send "playToEnd", but in the
 * browser a looping <video> never reports its end, so there the time updates catch it.
 * The video player needs a `timeUpdateEventInterval` for that.
 */
export function useSongSync(player: VideoPlayer, songPlayer: VideoPlayer, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const subscriptions = [
      player.addListener("playToEnd", () => playSongFrom(songPlayer, 0)),
      // While the video plays, the song is kept at the same point: this restarts it when the
      // video loops, and pulls it back when it ran ahead while the video stopped to load.
      player.addListener("timeUpdate", ({ currentTime }) => {
        if (player.playing) playSongFrom(songPlayer, currentTime);
      }),
      player.addListener("playingChange", ({ isPlaying }) => {
        // Start the song at the video's point, not wherever it last stopped.
        if (isPlaying) playSongFrom(songPlayer, player.currentTime);
        else songPlayer.pause();
      }),
    ];
    return () => subscriptions.forEach((s) => s.remove());
  }, [player, songPlayer, enabled]);
}
