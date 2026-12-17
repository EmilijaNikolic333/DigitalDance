import { StyleSheet, Text } from "react-native";

import { useTheme } from "@/contexts/theme-context";

/** Small "12/300" counter shown under a text field that has a length limit. */
export function CharCounter({ value, max }: { value: string; max: number }) {
  const { palette } = useTheme();
  const nearLimit = value.length >= max * 0.9;
  return (
    <Text style={[styles.counter, { color: nearLimit ? "#D0342C" : palette.textMuted }]}>
      {value.length}/{max}
    </Text>
  );
}

const styles = StyleSheet.create({
  counter: { alignSelf: "flex-end", fontSize: 11, marginTop: -8, marginBottom: 12 },
});
