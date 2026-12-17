import { Platform, useWindowDimensions } from "react-native";

/** Window width from which the website uses its desktop layouts. */
export const DESKTOP_MIN_WIDTH = 900;

/**
 * True only on the website in a wide window. Screens use it to switch to a desktop layout;
 * on iOS/Android it is always false, so the phone layout is unchanged.
 */
export function useIsDesktop() {
  const { width } = useWindowDimensions();
  return Platform.OS === "web" && width >= DESKTOP_MIN_WIDTH;
}
