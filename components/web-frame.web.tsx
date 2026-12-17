import { LinearGradient } from "expo-linear-gradient";
import { usePathname } from "expo-router";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { AppNavBar } from "@/components/app-nav-bar.web";
import { useTheme } from "@/contexts/theme-context";

/**
 * Website layout for logged-in users: a top navigation bar instead of the mobile bottom tabs,
 * and the page below it across the whole window. Each page centres its own content
 * (WEB_PAGE_CONTENT, or its desktop layout), so scrolling uses the full window.
 * The public /explore pages and the login pages keep their own layout.
 */
export function WebFrame({ children, signedIn }: { children: ReactNode; signedIn: boolean }) {
  const pathname = usePathname();
  const { palette } = useTheme();

  if (!signedIn || pathname.startsWith("/explore")) return children;

  return (
    <View style={styles.outer}>
      <AppNavBar />
      <LinearGradient colors={palette.gradient} style={styles.content}>
        {children}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1 },
  content: { flex: 1 },
});
