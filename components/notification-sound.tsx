import * as Haptics from "expo-haptics";
import { useVideoPlayer, type VideoPlayer } from "expo-video";
import { useCallback } from "react";

/** Players are imperative native objects; they are changed through helpers like this one. */
function playFromStart(player: VideoPlayer) {
  player.currentTime = 0;
  player.play();
}

/** iOS/Android: a short chime (through expo-video, which plays audio files too) and a buzz. */
export function useNotificationSound(): () => void {
  const player = useVideoPlayer(require("@/assets/sounds/notification.wav"), (p) => {
    p.volume = 0.7;
    // Doesn't stop a song or music that is already playing.
    p.audioMixingMode = "mixWithOthers";
  });
  return useCallback(() => {
    playFromStart(player);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [player]);
}
