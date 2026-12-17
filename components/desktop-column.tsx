import type { ReactNode } from "react";
import { type StyleProp, View, type ViewStyle } from "react-native";

/**
 * Groups part of a screen into a column for the website's desktop layout. When `desktop` is
 * false (always on iOS/Android) it adds nothing, so the phone layout stays exactly as it was.
 */
export function DesktopColumn({
  desktop,
  style,
  children,
}: {
  desktop: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  if (!desktop) return <>{children}</>;
  return <View style={style}>{children}</View>;
}
