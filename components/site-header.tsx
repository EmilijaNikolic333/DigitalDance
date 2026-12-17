import { Image } from "expo-image";
import { router, usePathname } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { NavMenu } from "@/components/nav-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { useTheme } from "@/contexts/theme-context";
import { clearPostLoginRedirect, setPostLoginRedirect } from "@/lib/post-login-redirect";
import type { Palette } from "@/lib/theme";

// Below this width (phones) the buttons move into a drop-down menu.
const MENU_BREAKPOINT = 600;

/**
 * Top bar of the public website, above the scrolling page: logo, log in and sign up. Logged-in users never see it: the
 * explore layout sends them to the app pages.
 *
 * `returnTo` is the app page to open after logging in, e.g. the event being viewed; without it
 * logging in leads to the profile.
 */
export function SiteHeader({ returnTo }: { returnTo?: string }) {
  const { palette, darkMode } = useTheme();
  const pathname = usePathname();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const narrow = useWindowDimensions().width < MENU_BREAKPOINT;

  const goTo = (path: "/(auth)/login" | "/(auth)/register") => {
    if (returnTo) setPostLoginRedirect(returnTo);
    else clearPostLoginRedirect();
    router.push(path);
  };

  return (
    <View style={styles.bar}>
      <View style={[styles.inner, narrow && styles.innerNarrow]}>
        <Pressable onPress={() => router.push("/(auth)")} accessibilityRole="link">
          <Image
            source={darkMode ? require("@/assets/images/icon-dark.png") : require("@/assets/images/icon.png")}
            style={narrow ? styles.logoNarrow : styles.logo}
            contentFit="contain"
          />
        </Pressable>

        <View style={styles.actions}>
          {narrow ? null : (
            <>
              <Pressable style={styles.secondary} onPress={() => goTo("/(auth)/login")}>
                <Text style={styles.secondaryText}>Log in</Text>
              </Pressable>
              <Pressable style={styles.primary} onPress={() => goTo("/(auth)/register")}>
                <Text style={styles.primaryText}>Sign up</Text>
              </Pressable>
            </>
          )}
          <ThemeToggle />
        </View>
      </View>
      {narrow ? (
        <NavMenu
          items={[
            {
              label: "Events",
              icon: "calendar-outline",
              active: pathname === "/explore",
              onPress: () => router.navigate("/explore"),
            },
            { label: "Log in", icon: "log-in-outline", onPress: () => goTo("/(auth)/login") },
            { label: "Sign up", icon: "person-add-outline", onPress: () => goTo("/(auth)/register") },
          ]}
        />
      ) : null}
    </View>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    // Same bar as the navigation for logged-in users (app-nav-bar.web.tsx).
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
    },
    // Room on the right for the menu button (nav-menu.tsx).
    innerNarrow: { paddingLeft: 16, paddingRight: 66 },
    logo: { width: 140, height: 40 },
    logoNarrow: { width: 70, height: 40 },
    actions: { flexDirection: "row", alignItems: "center", gap: 10 },
    secondary: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 22, borderWidth: 1.5, borderColor: p.buttonBg },
    secondaryText: { color: p.text, fontWeight: "700" },
    primary: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 22, backgroundColor: p.buttonBg },
    primaryText: { color: p.buttonText, fontWeight: "700" },
  });
}
