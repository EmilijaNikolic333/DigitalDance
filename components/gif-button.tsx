import { useMemo, useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text } from "react-native";

import { GifPickerSheet } from "@/components/gif-picker-sheet";
import { useTheme } from "@/contexts/theme-context";
import type { Gif } from "@/lib/database.types";
import type { Palette } from "@/lib/theme";
import { GIFS_ENABLED } from "@/services/gifs";

/** "GIF" button next to a text field; opens the picker and passes on the chosen GIF or sticker. */
export function GifButton({ onPick, disabled }: { onPick: (gif: Gif) => void; disabled?: boolean }) {
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [open, setOpen] = useState(false);

  if (!GIFS_ENABLED) return null;

  return (
    <>
      <Pressable
        style={[styles.button, disabled && styles.disabled]}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
        disabled={disabled}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel="Add a GIF or sticker"
      >
        <Text style={styles.text}>GIF</Text>
      </Pressable>
      <GifPickerSheet
        visible={open}
        onClose={() => setOpen(false)}
        onPick={(gif) => {
          setOpen(false);
          onPick(gif);
        }}
      />
    </>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    button: {
      height: 38,
      paddingHorizontal: 10,
      borderRadius: 19,
      borderWidth: 1.5,
      borderColor: p.accent,
      backgroundColor: p.card,
      alignItems: "center",
      justifyContent: "center",
    },
    disabled: { opacity: 0.5 },
    text: { color: p.accent, fontWeight: "800", fontSize: 12 },
  });
}
