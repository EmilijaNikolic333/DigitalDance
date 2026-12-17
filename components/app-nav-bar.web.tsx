import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { type Href, router, usePathname } from "expo-router";
import { type ComponentProps, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/contexts/theme-context";
import type { Palette } from "@/lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

const LINKS: { href: Href; label: string; icon: IconName; match: (path: string) => boolean }[] = [
  { href: "/", label: "Spotlight", icon: "play-circle-outline", match: (p) => p === "/" },
  { href: "/events", label: "Events", icon: "calendar-outline", match: (p) => p.startsWith("/events") || p.startsWith("/event/") },
  { href: "/search", label: "Search", icon: "search-outline", match: (p) => p.startsWith("/search") },
  { href: "/inbox", label: "Inbox", icon: "chatbubbles-outline", match: (p) => p.startsWith("/inbox") || p.startsWith("/chat") },
  { href: "/profile", label: "Profile", icon: "person-circle-outline", match: (p) => p.startsWith("/profile") },
];

/** Website top bar for logged-in users; replaces the mobile app's bottom tab bar. */
export function AppNavBar() {
  const { palette, darkMode } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const pathname = usePathname();

  return (
    <View style={styles.bar}>
      <View style={styles.inner}>
        <Pressable onPress={() => router.navigate("/")} accessibilityRole="link">
          <Image
            source={darkMode ? require("@/assets/images/icon-dark.png") : require("@/assets/images/icon.png")}
            style={styles.logo}
            contentFit="contain"
          />
        </Pressable>

        <View style={styles.links}>
          {LINKS.map((link) => {
            const active = link.match(pathname);
            return (
              <Pressable
                key={link.label}
                style={[styles.link, active && styles.linkActive]}
                onPress={() => router.navigate(link.href)}
                accessibilityRole="link"
              >
                <Ionicons name={link.icon} size={18} color={active ? palette.selectedText : palette.text} />
                <Text style={[styles.linkText, active && styles.linkTextActive]}>{link.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable style={styles.exploreLink} onPress={() => router.navigate("/explore")} accessibilityRole="link">
          <Text style={styles.exploreText}>Public site</Text>
        </Pressable>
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
    logo: { width: 140, height: 40 },
    links: { flexDirection: "row", gap: 6, flexWrap: "wrap", justifyContent: "center" },
    link: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20 },
    linkActive: { backgroundColor: p.selectedBg },
    linkText: { color: p.text, fontWeight: "700", fontSize: 15 },
    linkTextActive: { color: p.selectedText },
    exploreLink: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1.5, borderColor: p.buttonBg },
    exploreText: { color: p.text, fontWeight: "700" },
  });
}
