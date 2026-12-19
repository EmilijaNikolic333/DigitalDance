import Ionicons from "@expo/vector-icons/Ionicons";
import { useMemo } from "react";
import { Pressable, type StyleProp, StyleSheet, type ViewStyle } from "react-native";

import { useTheme } from "@/contexts/theme-context";
import type { Palette } from "@/lib/theme";

/** Round button that switches between light and dark mode; shows the mode it switches to. */
export function ThemeToggle({ style }: { style?: StyleProp<ViewStyle> }) {
  const { palette, darkMode, toggleDarkMode } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  return (
    <Pressable
      style={[styles.button, style]}
      onPress={toggleDarkMode}
      accessibilityRole="button"
      accessibilityLabel={darkMode ? "Switch to light mode" : "Switch to dark mode"}
    >
      <Ionicons name={darkMode ? "sunny-outline" : "moon-outline"} size={20} color={palette.raisedText} />
    </Pressable>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    button: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
    },
  });
}
