import { usePathname } from "expo-router";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { useTheme } from "@/contexts/theme-context";

const APP_MAX_WIDTH = 520;

/**
 * Website: the app screens were designed for a phone, so on a wide window they sit in a
 * centred phone-width column. The public /explore pages have their own wide layout and are
 * left full width.
 */
export function WebFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { palette } = useTheme();

  if (pathname.startsWith("/explore")) return children;

  return (
    <View style={[styles.outer, { backgroundColor: palette.gradient[palette.gradient.length - 1] }]}>
      <View style={styles.column}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, alignItems: "center" },
  column: {
    flex: 1,
    width: "100%",
    maxWidth: APP_MAX_WIDTH,
    overflow: "hidden",
    boxShadow: "0 0 24px rgba(0,0,0,0.12)",
  },
});
