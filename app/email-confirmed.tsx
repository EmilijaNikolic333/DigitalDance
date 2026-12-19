import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { useTheme } from "@/contexts/theme-context";
import { WEB_FORM_CONTENT } from "@/lib/desktop-styles";
import { supabase } from "@/lib/supabase";
import type { Palette } from "@/lib/theme";

/** What the confirmation link brought back in the address, read once on the first render. */
function readLinkResult(): "confirmed" | "expired" {
  if (Platform.OS !== "web" || typeof window === "undefined") return "confirmed";
  const params = new URLSearchParams(window.location.hash.slice(1) + "&" + window.location.search.slice(1));
  return params.get("error") || params.get("error_code") ? "expired" : "confirmed";
}

/**
 * The page the link in the "confirm your email" message opens (website; from the phone app too,
 * as the link opens in the browser). Says whether it worked and leads to the login.
 */
export default function EmailConfirmedScreen() {
  const { palette, darkMode } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [result] = useState(readLinkResult);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    // The link also carries a login key in the address; it isn't used, so it is taken out of it.
    if (Platform.OS === "web" && (window.location.hash || window.location.search)) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);

  const confirmed = result === "confirmed";

  return (
    <LinearGradient colors={palette.gradient} style={styles.background}>
      <ScrollView contentContainerStyle={[styles.content, WEB_FORM_CONTENT]}>
        <Image
          source={darkMode ? require("@/assets/images/icon-dark.png") : require("@/assets/images/icon.png")}
          style={styles.logo}
          contentFit="contain"
        />
        <Ionicons
          name={confirmed ? "checkmark-circle" : "alert-circle"}
          size={64}
          color={confirmed ? palette.statusAccepted : palette.accent}
          style={styles.icon}
        />
        <Text style={styles.title}>{confirmed ? "Email confirmed!" : "This link doesn't work anymore"}</Text>
        <Text style={styles.text}>
          {confirmed
            ? signedIn
              ? "Your account is ready."
              : "Your account is ready. Log in to start dancing with DigitalDance."
            : "It has expired or was already used. If you already confirmed your email, just log in. If not, sign up again to get a new link."}
        </Text>

        <Pressable
          style={styles.button}
          onPress={() => router.replace(signedIn ? "/profile" : "/login")}
          accessibilityRole="link"
        >
          <Text style={styles.buttonText}>{signedIn ? "Continue" : "Go to login"}</Text>
        </Pressable>
      </ScrollView>
    </LinearGradient>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    background: { flex: 1 },
    content: { flexGrow: 1, justifyContent: "center", alignItems: "center", padding: 28 },
    logo: { width: "100%", height: 110, marginBottom: 16 },
    icon: { marginBottom: 12 },
    title: { fontSize: 26, fontWeight: "700", color: p.text, marginBottom: 8, textAlign: "center" },
    text: { fontSize: 15, lineHeight: 22, color: p.text, textAlign: "center", marginBottom: 26 },
    button: {
      alignSelf: "stretch",
      backgroundColor: p.buttonBg,
      paddingVertical: 15,
      borderRadius: 28,
      alignItems: "center",
    },
    buttonText: { color: p.buttonText, fontWeight: "700", fontSize: 16 },
  });
}
