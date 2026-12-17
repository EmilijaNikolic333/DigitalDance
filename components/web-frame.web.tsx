import { usePathname } from "expo-router";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { AppNavBar } from "@/components/app-nav-bar.web";
import { useTheme } from "@/contexts/theme-context";

/** Pages with their own wide desktop layout; every other app page sits in a centred column. */
const WIDE_PAGES = ["/", "/events"];
const COLUMN_MAX_WIDTH = 820;

/**
 * Website layout for logged-in users: a top navigation bar instead of the mobile bottom tabs,
 * and the page below it. The public /explore pages and the login pages keep their own layout.
 */
export function WebFrame({ children, signedIn }: { children: ReactNode; signedIn: boolean }) {
  const pathname = usePathname();
  const { palette } = useTheme();

  if (!signedIn || pathname.startsWith("/explore")) return children;

  const wide = WIDE_PAGES.includes(pathname);

  return (
    <View style={[styles.outer, { backgroundColor: palette.gradient[palette.gradient.length - 1] }]}>
      <AppNavBar />
      <View style={[styles.content, !wide && styles.column]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1 },
  content: { flex: 1, width: "100%", alignSelf: "center", overflow: "hidden" },
  column: { maxWidth: COLUMN_MAX_WIDTH, boxShadow: "0 0 24px rgba(0,0,0,0.10)" },
});
