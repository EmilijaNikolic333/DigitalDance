import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Distance from the top for buttons laid over a picture or a video (close, save, repost...).
 * A fixed 50 left them a little low wherever no status bar sits above: on the website, and on
 * iPhone in a screen opened as a sheet. Elsewhere they go just below the status bar.
 *
 * `sheet`: the screen opens as an iOS sheet (starting below the status bar) rather than full screen.
 */
export function useTopOffset(sheet: boolean): number {
  const insets = useSafeAreaInsets();
  if (Platform.OS === "web") return 16;
  if (Platform.OS === "ios" && sheet) return 16;
  return Math.max(insets.top, 20) + 4;
}
