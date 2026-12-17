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
 * browser a looping <video> never reports its end, so there a jump back in time is used.
 * The video player needs a `timeUpdateEventInterval` for that.
 */
export function useSongSync(player: VideoPlayer, songPlayer: VideoPlayer, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let lastTime = 0;

    const subscriptions = [
      player.addListener("playToEnd", () => playSongFrom(songPlayer, 0)),
      player.addListener("timeUpdate", ({ currentTime }) => {
        const restarted = currentTime < lastTime - 0.5;
        lastTime = currentTime;
        if (restarted && player.playing) playSongFrom(songPlayer, currentTime);
      }),
      player.addListener("playingChange", ({ isPlaying }) => {
        if (isPlaying) songPlayer.play();
        else songPlayer.pause();
      }),
    ];
    return () => subscriptions.forEach((s) => s.remove());
  }, [player, songPlayer, enabled]);
}
