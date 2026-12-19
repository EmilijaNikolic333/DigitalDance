import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useMemo } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/contexts/theme-context";
import { setPostLoginRedirect } from "@/lib/post-login-redirect";
import type { Palette } from "@/lib/theme";

interface JoinPromptProps {
  visible: boolean;
  onClose: () => void;
  /** App page to open after logging in, e.g. the video being watched. */
  returnTo: string;
}

/** Website: shown to a visitor who tries something that needs an account, without leaving the page. */
export function JoinPrompt({ visible, onClose, returnTo }: JoinPromptProps) {
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const goTo = (path: "/(auth)/login" | "/(auth)/register") => {
    onClose();
    setPostLoginRedirect(returnTo);
    router.push(path);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={styles.card}>
          <View style={styles.icon}>
            <Ionicons name="heart" size={26} color={palette.selectedText} />
          </View>
          <Text style={styles.title}>Join DigitalDance</Text>
          <Text style={styles.text}>
            Sign up for free to like, comment, save videos, follow dancers and post your own.
          </Text>
          <Pressable style={styles.primary} onPress={() => goTo("/(auth)/register")} accessibilityRole="link">
            <Text style={styles.primaryText}>Sign up</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={() => goTo("/(auth)/login")} accessibilityRole="link">
            <Text style={styles.secondaryText}>Log in</Text>
          </Pressable>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button">
            <Text style={styles.dismiss}>Keep watching</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    overlay: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
      backgroundColor: "rgba(23, 15, 43, 0.55)",
    },
    card: {
      width: "100%",
      maxWidth: 360,
      alignItems: "center",
      gap: 12,
      padding: 24,
      borderRadius: 24,
      backgroundColor: p.card,
    },
    icon: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: p.selectedBg,
    },
    title: { fontSize: 20, fontWeight: "800", color: p.text },
    text: { fontSize: 14, lineHeight: 20, color: p.text, textAlign: "center", marginBottom: 4 },
    primary: { width: "100%", alignItems: "center", paddingVertical: 13, borderRadius: 24, backgroundColor: p.buttonBg },
    primaryText: { color: p.buttonText, fontWeight: "700", fontSize: 15 },
    secondary: {
      width: "100%",
      alignItems: "center",
      paddingVertical: 12,
      borderRadius: 24,
      borderWidth: 1.5,
      borderColor: p.buttonBg,
    },
    secondaryText: { color: p.text, fontWeight: "700", fontSize: 15 },
    dismiss: { color: p.textMuted, fontWeight: "700", fontSize: 13, marginTop: 4 },
  });
}
