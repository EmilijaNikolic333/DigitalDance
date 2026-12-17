import { LinearGradient } from "expo-linear-gradient";
import { usePathname } from "expo-router";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { AppNavBar } from "@/components/app-nav-bar.web";
import { useTheme } from "@/contexts/theme-context";

/** Pages with their own desktop layout, given the full width under the navigation bar. */
function isWidePage(pathname: string) {
  return pathname === "/" || pathname === "/events" || pathname === "/profile" || pathname.startsWith("/user/");
}

/** Every other page (forms, chat, event details...) is centred at a readable width. */
const PAGE_MAX_WIDTH = 820;

/**
 * Website layout for logged-in users: a top navigation bar instead of the mobile bottom tabs,
 * and the page below it on one background that spans the whole window. The public /explore
 * pages and the login pages keep their own layout.
 */
export function WebFrame({ children, signedIn }: { children: ReactNode; signedIn: boolean }) {
  const pathname = usePathname();
  const { palette } = useTheme();

  if (!signedIn || pathname.startsWith("/explore")) return children;

  return (
    <View style={styles.outer}>
      <AppNavBar />
      {/* Same gradient as the pages draw, over the same height, so a centred page has no visible edges. */}
      <LinearGradient colors={palette.gradient} style={styles.content}>
        <View style={[styles.page, !isWidePage(pathname) && styles.narrow]}>{children}</View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1 },
  content: { flex: 1 },
  page: { flex: 1, width: "100%", alignSelf: "center" },
  narrow: { maxWidth: PAGE_MAX_WIDTH },
});
