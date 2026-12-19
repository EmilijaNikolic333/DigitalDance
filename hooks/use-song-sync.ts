import type { VideoPlayer } from "expo-video";
import { useEffect } from "react";

/** A video's song track: an expo-video player on phones, a shared <audio> on the website. */
export interface SongTrack {
  currentTime: number;
  readonly duration: number;
  readonly playing: boolean;
  muted: boolean;
  play(): void;
  pause(): void;
}

/** How far (in seconds) the song may be from the video before it is moved back in step. */
const MAX_DRIFT = 0.6;
/**
 * After moving the song, give it this long to settle before moving it again. A song that is
 * still loading reports an old time for a moment; moving it again each time made it stutter.
 */
const SEEK_PAUSE_MS = 1500;

/**
 * Keeps a video's song, played as a second track, tied to the video: it stops when the video
 * stops and starts over when the video does, so only the part that was recorded is heard.
 *
 * The end of a looping video is detected in two ways: iOS/Android send "playToEnd", but in the
 * browser a looping <video> never reports its end, so there the time updates catch it.
 * The video player needs a `timeUpdateEventInterval` for that.
 */
export function useSongSync(player: VideoPlayer, songPlayer: SongTrack, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let lastSeek = 0;

    /** Plays the song from the point that matches `videoTime` (a song shorter than the video repeats). */
    const playSongFrom = (videoTime: number, force: boolean) => {
      const songTime = songPlayer.duration > 0 ? videoTime % songPlayer.duration : videoTime;
      const now = Date.now();
      if (Math.abs(songPlayer.currentTime - songTime) > MAX_DRIFT && (force || now - lastSeek > SEEK_PAUSE_MS)) {
        songPlayer.currentTime = songTime;
        lastSeek = now;
      }
      if (!songPlayer.playing) songPlayer.play();
    };

    const subscriptions = [
      player.addListener("playToEnd", () => playSongFrom(0, true)),
      // While the video plays, the song is kept at the same point: this restarts it when the
      // video loops, and pulls it back when it ran ahead while the video stopped to load.
      player.addListener("timeUpdate", ({ currentTime }) => {
        if (player.playing) playSongFrom(currentTime, false);
      }),
      player.addListener("playingChange", ({ isPlaying }) => {
        // Start the song at the video's point, not wherever it last stopped.
        if (isPlaying) playSongFrom(player.currentTime, true);
        else songPlayer.pause();
      }),
    ];
    return () => subscriptions.forEach((s) => s.remove());
  }, [player, songPlayer, enabled]);
}
