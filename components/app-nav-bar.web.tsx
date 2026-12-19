import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { type Href, router, usePathname } from "expo-router";
import { type ComponentProps, useEffect, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { NavMenu } from "@/components/nav-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { useTheme } from "@/contexts/theme-context";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { confirmLogout } from "@/lib/confirm-logout";
import { preloadFeed } from "@/lib/feed-cache";
import type { Palette } from "@/lib/theme";
import { setNavigationTarget } from "@/lib/tour-navigation";

type IconName = ComponentProps<typeof Ionicons>["name"];

/**
 * Goes to a main page from anywhere. An event, a profile, a chat or a video opens as a separate
 * screen over the main pages; plain navigate changed the page underneath while that screen
 * stayed on top. dismissTo closes those screens first.
 */
function goTo(href: Href) {
  router.dismissTo(href);
}

const LINKS: { href: Href; label: string; icon: IconName; match: (path: string) => boolean }[] = [
  // "/(tabs)", not "/": "/" also matches the onboarding page, and closing an open event
  // "back to /" then found nothing to go to.
  { href: "/(tabs)", label: "Spotlight", icon: "play-circle-outline", match: (p) => p === "/" },
  { href: "/events", label: "Events", icon: "calendar-outline", match: (p) => p.startsWith("/events") || p.startsWith("/event/") },
  { href: "/search", label: "Search", icon: "search-outline", match: (p) => p.startsWith("/search") },
  { href: "/inbox", label: "Inbox", icon: "chatbubbles-outline", match: (p) => p.startsWith("/inbox") || p.startsWith("/chat") },
  { href: "/profile", label: "Profile", icon: "person-circle-outline", match: (p) => p.startsWith("/profile") },
];

/**
 * Website top bar for logged-in users; replaces the mobile app's bottom tab bar. In a narrow
 * window (phones) the links move into a drop-down menu.
 */
export function AppNavBar() {
  const { palette, darkMode } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const pathname = usePathname();
  const desktop = useIsDesktop();

  // Logged-in pages: Spotlight starts loading now, so it opens without waiting.
  useEffect(() => {
    preloadFeed();
  }, []);

  const logo = (
    <Pressable onPress={() => goTo("/(tabs)")} accessibilityRole="link">
      <Image
        source={darkMode ? require("@/assets/images/icon-dark.png") : require("@/assets/images/icon.png")}
        style={desktop ? styles.logo : styles.logoNarrow}
        contentFit="contain"
      />
    </Pressable>
  );

  if (!desktop) {
    return (
      <View style={styles.bar}>
        <View style={[styles.inner, styles.innerNarrow]}>
          {logo}
          <ThemeToggle />
        </View>
        <NavMenu
          buttonRef={setNavigationTarget}
          items={[
            ...LINKS.map((link) => ({
              label: link.label,
              icon: link.icon,
              active: link.match(pathname),
              onPress: () => goTo(link.href),
            })),
            { label: "Log out", icon: "log-out-outline" as const, onPress: confirmLogout },
          ]}
        />
      </View>
    );
  }

  return (
    <View style={styles.bar}>
      <View style={styles.inner}>
        {logo}

        <View ref={setNavigationTarget} style={styles.links}>
          {LINKS.map((link) => {
            const active = link.match(pathname);
            return (
              <Pressable
                key={link.label}
                style={[styles.link, active && styles.linkActive]}
                onPress={() => goTo(link.href)}
                accessibilityRole="link"
              >
                <Ionicons name={link.icon} size={18} color={active ? palette.selectedText : palette.text} />
                <Text style={[styles.linkText, active && styles.linkTextActive]}>{link.label}</Text>
              </Pressable>
            );
          })}
          <Pressable style={styles.logout} onPress={confirmLogout} accessibilityRole="button">
            <Ionicons name="log-out-outline" size={18} color={palette.text} />
            <Text style={styles.linkText}>Log out</Text>
          </Pressable>
          <ThemeToggle />
        </View>
      </View>
    </View>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    bar: { width: "100%", backgroundColor: p.card, boxShadow: "0 2px 12px rgba(0,0,0,0.08)", zIndex: 20 },
    inner: {
      width: "100%",
      maxWidth: 1200,
      alignSelf: "center",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 10,
      gap: 16,
    },
    // Room on the right for the menu button (nav-menu.tsx).
    innerNarrow: { paddingLeft: 16, paddingRight: 66 },
    logo: { width: 140, height: 40 },
    logoNarrow: { width: 70, height: 40 },
    links: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap", justifyContent: "center" },
    link: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20 },
    logout: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 8,
      paddingHorizontal: 14,
      marginLeft: 8,
      borderRadius: 20,
      borderWidth: 1.5,
      borderColor: p.buttonBg,
    },
    linkActive: { backgroundColor: p.selectedBg },
    linkText: { color: p.text, fontWeight: "700", fontSize: 15 },
    linkTextActive: { color: p.selectedText },
  });
}
