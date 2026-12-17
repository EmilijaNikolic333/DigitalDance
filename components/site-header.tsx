import { Image } from "expo-image";
import { router } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/contexts/theme-context";
import { clearPostLoginRedirect } from "@/lib/post-login-redirect";
import type { Palette } from "@/lib/theme";

/**
 * Top bar of the public website: logo, log in and sign up. Logged-in users never see it: the
 * explore layout sends them to the app pages.
 */
export function SiteHeader() {
  const { palette, darkMode } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  return (
    <View style={styles.bar}>
      <Pressable onPress={() => router.push("/explore")} accessibilityRole="link">
        <Image
          source={darkMode ? require("@/assets/images/icon-dark.png") : require("@/assets/images/icon.png")}
          style={styles.logo}
          contentFit="contain"
        />
      </Pressable>

      <View style={styles.actions}>
        {/* Plain log in / sign up: land on the profile, not on an event picked earlier. */}
        <Pressable
          style={styles.secondary}
          onPress={() => {
            clearPostLoginRedirect();
            router.push("/(auth)/login");
          }}
        >
          <Text style={styles.secondaryText}>Log in</Text>
        </Pressable>
        <Pressable
          style={styles.primary}
          onPress={() => {
            clearPostLoginRedirect();
            router.push("/(auth)/register");
          }}
        >
          <Text style={styles.primaryText}>Sign up</Text>
        </Pressable>
      </View>
    </View>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    bar: {
      width: "100%",
      maxWidth: 1200,
      alignSelf: "center",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 14,
    },
    logo: { width: 150, height: 44 },
    actions: { flexDirection: "row", gap: 10 },
    secondary: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 22, borderWidth: 1.5, borderColor: p.buttonBg },
    secondaryText: { color: p.text, fontWeight: "700" },
    primary: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 22, backgroundColor: p.buttonBg },
    primaryText: { color: p.buttonText, fontWeight: "700" },
  });
}
