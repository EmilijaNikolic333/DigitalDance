import Ionicons from "@expo/vector-icons/Ionicons";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { useTheme } from "@/contexts/theme-context";
import type { Palette } from "@/lib/theme";

/** Website event lists in a narrow window: shows or hides the style and date filters. */
export function FiltersButton({ open, count, onPress }: { open: boolean; count: number; onPress: () => void }) {
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  return (
    <Pressable style={styles.button} onPress={onPress} accessibilityRole="button" aria-expanded={open}>
      <Ionicons name="options-outline" size={18} color={palette.raisedText} />
      <Text style={styles.text}>{count > 0 ? `Filters (${count})` : "Filters"}</Text>
      <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={palette.raisedText} />
    </Pressable>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    button: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 44,
      paddingHorizontal: 14,
      borderRadius: 22,
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
    },
    text: { color: p.raisedText, fontWeight: "700" },
  });
}
