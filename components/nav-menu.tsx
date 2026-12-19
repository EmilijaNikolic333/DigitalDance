import Ionicons from "@expo/vector-icons/Ionicons";
import { usePathname } from "expo-router";
import { type ComponentProps, type Ref, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View, type ViewStyle, type ViewInstance } from "react-native";

import { useTheme } from "@/contexts/theme-context";
import type { Palette } from "@/lib/theme";

export interface NavMenuItem {
  label: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  onPress: () => void;
  active?: boolean;
}

/**
 * Website top bars in a narrow window (phones): a menu button that drops the links down below
 * the bar. Place it directly inside the bar's outer view, which the list is positioned against.
 */
export function NavMenu({ items, buttonRef }: { items: NavMenuItem[]; buttonRef?: Ref<ViewInstance> }) {
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const pathname = usePathname();
  // Remembers the page it was opened on, so going to another page (also with Back) closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const close = () => setOpenOn(null);

  return (
    <>
      {open ? <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close menu" /> : null}
      <Pressable
        ref={buttonRef}
        style={styles.button}
        onPress={() => setOpenOn(open ? null : pathname)}
        accessibilityRole="button"
        accessibilityLabel="Menu"
        aria-expanded={open}
      >
        <Ionicons name={open ? "close" : "menu"} size={24} color={palette.raisedText} />
      </Pressable>
      {open ? (
        <View style={styles.panel}>
          {items.map((item) => (
            <Pressable
              key={item.label}
              style={[styles.item, item.active && styles.itemActive]}
              onPress={() => {
                close();
                item.onPress();
              }}
              accessibilityRole="link"
            >
              <Ionicons name={item.icon} size={22} color={item.active ? palette.selectedText : palette.text} />
              <Text style={[styles.itemText, item.active && styles.itemTextActive]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    // Covers the page, so a tap anywhere outside the menu closes it.
    backdrop: {
      position: "fixed" as ViewStyle["position"],
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: "rgba(23,15,43,0.35)",
      cursor: "auto",
    },
    button: {
      position: "absolute",
      top: 10,
      right: 16,
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
    },
    panel: {
      position: "absolute",
      top: "100%",
      left: 0,
      right: 0,
      padding: 12,
      gap: 4,
      backgroundColor: p.card,
      borderBottomLeftRadius: 20,
      borderBottomRightRadius: 20,
      boxShadow: "0 12px 24px rgba(0,0,0,0.2)",
    },
    item: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 13, paddingHorizontal: 16, borderRadius: 16 },
    itemActive: { backgroundColor: p.selectedBg },
    itemText: { color: p.text, fontWeight: "700", fontSize: 16 },
    itemTextActive: { color: p.selectedText },
  });
}
