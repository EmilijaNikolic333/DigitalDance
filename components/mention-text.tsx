import { type StyleProp, Text, type TextStyle } from "react-native";

import type { Mention } from "@/lib/database.types";
import { splitMentions } from "@/lib/mentions";

interface MentionTextProps {
  text: string;
  mentions: Mention[] | null | undefined;
  onPressMention: (userId: string) => void;
  style?: StyleProp<TextStyle>;
  mentionStyle: StyleProp<TextStyle>;
  numberOfLines?: number;
}

/** Text in which tagged people ("@username") stand out and open their profile when tapped. */
export function MentionText({ text, mentions, onPressMention, style, mentionStyle, numberOfLines }: MentionTextProps) {
  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {splitMentions(text, mentions).map((segment, index) => {
        const { mention } = segment;
        if (!mention) return segment.text;
        return (
          <Text key={index} style={mentionStyle} onPress={() => onPressMention(mention.id)} accessibilityRole="link">
            {segment.text}
          </Text>
        );
      })}
    </Text>
  );
}
