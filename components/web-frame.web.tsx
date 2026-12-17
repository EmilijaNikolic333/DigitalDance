import { LinearGradient } from "expo-linear-gradient";
import { usePathname } from "expo-router";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { AppNavBar } from "@/components/app-nav-bar.web";
import { ThemeToggle } from "@/components/theme-toggle";
import { useTheme } from "@/contexts/theme-context";

/**
 * Website layout for logged-in users: a top navigation bar instead of the mobile bottom tabs,
 * and the page below it across the whole window. Each page centres its own content
 * (WEB_PAGE_CONTENT, or its desktop layout), so scrolling uses the full window.
 * The public /explore pages and the login pages keep their own layout. The light/dark mode
 * button is always top right: in the navigation bar, in the /explore header, or on its own here.
 */
export function WebFrame({ children, signedIn }: { children: ReactNode; signedIn: boolean }) {
  const pathname = usePathname();
  const { palette } = useTheme();

  const isPublicPage = pathname.startsWith("/explore");

  if (!signedIn) {
    return (
      <View style={styles.outer}>
        {children}
        {isPublicPage ? null : <ThemeToggle style={styles.floatingToggle} />}
      </View>
    );
  }
  if (isPublicPage) return children;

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
  floatingToggle: { position: "absolute", top: 20, right: 24, zIndex: 20 },
});
