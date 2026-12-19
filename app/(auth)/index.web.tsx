import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { useTheme } from "@/contexts/theme-context";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { clearPostLoginRedirect } from "@/lib/post-login-redirect";
import type { Palette } from "@/lib/theme";

/**
 * Website onboarding: the first page for anyone who isn't logged in, also right after logging
 * out. Same content as the app's (auth)/index.tsx, side by side in a wide window, plus a way to
 * the public Spotlight and events. The mobile app keeps using (auth)/index.tsx.
 */
export default function WebOnboardingScreen() {
  const { palette, darkMode } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const desktop = useIsDesktop();
  const { height } = useWindowDimensions();
  // Phones: the dancer takes what is left after the logo, the text and the buttons (an Android
  // phone's browser leaves less height than an iPhone), between 150 and 380.
  const dancerHeight = desktop ? Math.min(620, Math.max(360, height - 120)) : Math.max(150, Math.min(380, height - 470));

  // Plain log in / sign up: land on the profile, not on an event picked earlier.
  const goTo = (path: "/(auth)/register" | "/(auth)/login") => {
    clearPostLoginRedirect();
    router.push(path);
  };

  const dancer = (
    <Image
      source={
        darkMode
          ? require("@/assets/images/onboarding-dancer-dark.png")
          : require("@/assets/images/onboarding-dancer.png")
      }
      style={[desktop ? styles.desktopDancer : styles.dancer, { height: dancerHeight }]}
      contentFit="contain"
    />
  );

  return (
    <LinearGradient colors={palette.gradient} style={styles.background}>
      <ScrollView contentContainerStyle={[styles.container, desktop && styles.desktopContainer]}>
        <View style={desktop ? styles.desktopIntro : styles.intro}>
          <Image
            source={darkMode ? require("@/assets/images/icon-dark.png") : require("@/assets/images/icon.png")}
            style={styles.logo}
            contentFit="contain"
          />
          {desktop ? null : dancer}
          {desktop ? (
            <Text style={styles.tagline}>Share your dance, find auditions and connect with dancers and organizers.</Text>
          ) : null}

          <View style={styles.buttons}>
            <Pressable style={styles.primary} onPress={() => goTo("/(auth)/register")} accessibilityRole="link">
              <Text style={styles.primaryText}>Get Started</Text>
            </Pressable>
            <Pressable style={styles.secondary} onPress={() => goTo("/(auth)/login")} accessibilityRole="link">
              <Text style={styles.secondaryText}>Log in</Text>
            </Pressable>
          </View>

          <View style={styles.browseBox}>
            <Text style={styles.browseTitle}>Or look around without an account</Text>
            <View style={styles.browseLinks}>
              <Pressable onPress={() => router.push("/explore/spotlight")} accessibilityRole="link" hitSlop={8}>
                <Text style={styles.browse}>Watch videos</Text>
              </Pressable>
              <Pressable onPress={() => router.push("/explore")} accessibilityRole="link" hitSlop={8}>
                <Text style={styles.browse}>Browse events</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {desktop ? dancer : null}
      </ScrollView>
    </LinearGradient>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    background: { flex: 1 },
    container: { flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 24 },
    desktopContainer: {
      flexDirection: "row",
      gap: 64,
      width: "100%",
      maxWidth: 1200,
      alignSelf: "center",
      paddingHorizontal: 40,
    },
    intro: { width: "100%", alignItems: "center", gap: 20 },
    desktopIntro: { flex: 1, alignItems: "center", gap: 28 },
    logo: { width: "100%", height: 110 },
    tagline: { fontSize: 20, lineHeight: 30, color: p.text, textAlign: "center", maxWidth: 440 },
    dancer: { width: "100%" },
    desktopDancer: { flex: 1 },
    buttons: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 14 },
    primary: {
      backgroundColor: p.buttonBg,
      borderWidth: 1.5,
      borderColor: p.buttonBg,
      paddingVertical: 14,
      paddingHorizontal: 40,
      borderRadius: 28,
    },
    primaryText: { color: p.buttonText, fontWeight: "700", fontSize: 16 },
    secondary: {
      borderWidth: 1.5,
      borderColor: p.text,
      paddingVertical: 14,
      paddingHorizontal: 40,
      borderRadius: 28,
    },
    secondaryText: { color: p.text, fontWeight: "700", fontSize: 16 },
    browseBox: { alignItems: "center", gap: 10 },
    browseTitle: { color: p.text, fontSize: 14, opacity: 0.8 },
    browseLinks: { flexDirection: "row", gap: 28 },
    browse: { color: p.text, fontWeight: "700", fontSize: 14, textDecorationLine: "underline" },
  });
}
