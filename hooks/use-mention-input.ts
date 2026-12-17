import { useEffect, useRef, useState } from "react";
import type { TextInputInstance } from "react-native";

import { getMentionQuery } from "@/lib/mentions";
import { type MentionCandidate, searchPeopleToMention } from "@/services/mentions";

const SEARCH_DELAY_MS = 250;

/**
 * Suggests people while "@..." is typed in a text field. Pass `inputRef` and `onSelectionChange`
 * to the TextInput and show `suggestions` with <MentionSuggestions>. The tags themselves are
 * read from the text when it is saved (see resolveMentions).
 */
export function useMentionInput(text: string, setText: (text: string) => void, maxLength: number) {
  const inputRef = useRef<TextInputInstance>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [people, setPeople] = useState<MentionCandidate[]>([]);

  const cursorPosition = Math.min(cursor ?? text.length, text.length);
  const query = getMentionQuery(text, cursorPosition);

  useEffect(() => {
    if (query === null) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      searchPeopleToMention(query).then((found) => {
        if (!cancelled) setPeople(found);
      });
    }, SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  // Results of the previous search stay visible while typing, as long as they still match.
  const typed = query?.toLowerCase() ?? "";
  const suggestions =
    query === null
      ? []
      : people.filter((p) => p.username.includes(typed) || (p.full_name ?? "").toLowerCase().includes(typed));

  const pick = (person: MentionCandidate) => {
    if (query === null) return;
    const start = cursorPosition - query.length; // right after "@"
    const before = `${text.slice(0, start)}${person.username} `;
    const next = before + text.slice(cursorPosition).replace(/^ /, "");
    if (next.length > maxLength) return;

    setText(next);
    setCursor(before.length);
    inputRef.current?.focus();
  };

  return {
    inputRef,
    onSelectionChange: (e: { nativeEvent: { selection: { end: number } } }) => setCursor(e.nativeEvent.selection.end),
    suggestions,
    pick,
  };
}
