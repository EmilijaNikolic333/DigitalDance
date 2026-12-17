import { type VideoPlayer, VideoView } from "expo-video";
import { Platform, StyleSheet, type ViewStyle } from "react-native";

/**
 * Website only: expo-video's web player plays only through a mounted <video> element, so a
 * song played as a second, invisible track never made a sound. This mounts a hidden one for it.
 * On iOS/Android the player plays without a view, so this renders nothing.
 */
export function SongAudio({ player }: { player: VideoPlayer }) {
  if (Platform.OS !== "web") return null;
  return <VideoView playsInline player={player} style={styles.hidden} nativeControls={false} />;
}

/**
 * Fills the parent. On the web a <video> doesn't stretch from left/right/top/bottom alone (it
 * keeps its own size and shows only its top-left corner), so it also gets 100% width/height.
 */
export const VIDEO_FILL: ViewStyle[] =
  Platform.OS === "web" ? [StyleSheet.absoluteFill, { width: "100%", height: "100%" }] : [StyleSheet.absoluteFill];

const styles = StyleSheet.create({
  hidden: { position: "absolute", width: 1, height: 1, opacity: 0 },
});
