import { useMemo } from "react";
import { Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle } from "react-native";

import { Avatar } from "@/components/avatar";
import { useTheme } from "@/contexts/theme-context";
import type { Palette } from "@/lib/theme";
import type { MentionCandidate } from "@/services/mentions";

interface MentionSuggestionsProps {
  suggestions: MentionCandidate[];
  onPick: (person: MentionCandidate) => void;
  style?: StyleProp<ViewStyle>;
}

/** The list of people offered while a tag ("@...") is being typed. Empty list shows nothing. */
export function MentionSuggestions({ suggestions, onPick, style }: MentionSuggestionsProps) {
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  if (suggestions.length === 0) return null;

  return (
    <View style={[styles.list, style]}>
      {suggestions.map((person) => (
        <Pressable
          key={person.id}
          style={styles.row}
          onPress={() => onPick(person)}
          accessibilityRole="button"
          accessibilityLabel={`Tag ${person.username}`}
        >
          <Avatar url={person.avatar_url} size={28} />
          <View style={styles.info}>
            <Text style={styles.username} numberOfLines={1}>
              @{person.username}
            </Text>
            {person.full_name ? (
              <Text style={styles.name} numberOfLines={1}>
                {person.full_name}
              </Text>
            ) : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    list: {
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
      borderRadius: 16,
      paddingVertical: 4,
      overflow: "hidden",
    },
    row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 7 },
    info: { flex: 1 },
    username: { fontSize: 14, fontWeight: "700", color: p.raisedText },
    name: { fontSize: 12, color: p.raisedTextMuted },
  });
}
