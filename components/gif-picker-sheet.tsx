import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@/contexts/theme-context";
import type { Gif } from "@/lib/database.types";
import { WEB_SHEET } from "@/lib/desktop-styles";
import type { Palette } from "@/lib/theme";
import { type GifKind, type GifResult, searchGifs } from "@/services/gifs";

/** Ready-made searches; the first one is shown when the picker opens. */
const TOPICS: { label: string; query: string }[] = [
  { label: "Dance", query: "dance" },
  { label: "Hip hop", query: "hip hop dance" },
  { label: "Ballet", query: "ballet" },
  { label: "Breakdance", query: "breakdance" },
  { label: "Latin", query: "salsa dance" },
  { label: "Jazz", query: "jazz dance" },
  { label: "Contemporary", query: "contemporary dance" },
  { label: "Heels", query: "heels dance" },
  { label: "Applause", query: "applause" },
];

const KINDS: { kind: GifKind; label: string }[] = [
  { kind: "gifs", label: "GIFs" },
  { kind: "stickers", label: "Stickers" },
];

/** Searching waits until typing stops, because the number of searches per hour is limited. */
const TYPING_PAUSE_MS = 600;

interface GifPickerSheetProps {
  visible: boolean;
  onClose: () => void;
  onPick: (gif: Gif) => void;
}

/** Bottom sheet for choosing a GIF or sticker: dance topics, search and an endless grid. */
export function GifPickerSheet({ visible, onClose, onPick }: GifPickerSheetProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <GifPicker onClose={onClose} onPick={onPick} />
    </Modal>
  );
}

/** Separate from the Modal so that it starts fresh every time the sheet opens. */
function GifPicker({ onClose, onPick }: Omit<GifPickerSheetProps, "visible">) {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const [kind, setKind] = useState<GifKind>("gifs");
  const [text, setText] = useState("");
  const [query, setQuery] = useState(TOPICS[0].query);
  const [results, setResults] = useState<GifResult[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Only the latest request may change the list; slower, older answers are ignored.
  const requestRef = useRef(0);

  const load = useCallback(async (nextKind: GifKind, q: string, nextPage: number) => {
    const request = ++requestRef.current;
    const result = await searchGifs(nextKind, q, nextPage);
    if (request !== requestRef.current) return;
    setResults((current) => {
      if (nextPage === 1) return result.data;
      // The same GIF can come back on the next page.
      const known = new Set(current.map((item) => item.id));
      return [...current, ...result.data.filter((item) => !known.has(item.id))];
    });
    setPage(nextPage);
    setHasNext(result.hasNext);
    setError(result.error ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    load(kind, query, 1);
  }, [kind, query, load]);

  const selectKind = (next: GifKind) => {
    if (next === kind) return;
    setKind(next);
    setLoading(true);
    setResults([]);
  };

  const search = useCallback(
    (next: string) => {
      if (next === query) return;
      setQuery(next);
      setLoading(true);
      setResults([]);
    },
    [query]
  );

  useEffect(() => {
    const typed = text.trim().toLowerCase();
    if (typed.length < 2) return;
    const timeout = setTimeout(() => search(typed), TYPING_PAUSE_MS);
    return () => clearTimeout(timeout);
  }, [text, search]);

  const loadMore = () => {
    if (loading || !hasNext || error) return;
    setLoading(true);
    load(kind, query, page + 1);
  };

  const retry = () => {
    setLoading(true);
    setError(null);
    load(kind, query, 1);
  };

  return (
    <View style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close GIFs" />

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={[styles.sheet, WEB_SHEET]}>
        <View style={styles.handle} />

        <View style={styles.kinds}>
          {KINDS.map((item) => {
            const active = kind === item.kind;
            return (
              <Pressable
                key={item.kind}
                style={[styles.kind, active && styles.kindActive]}
                onPress={() => selectKind(item.kind)}
                accessibilityRole="button"
              >
                <Text style={[styles.kindText, active && styles.kindTextActive]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.searchRow}>
          <View style={styles.search}>
            <Ionicons name="search" size={18} color={palette.textMuted} />
            {/* KLIPY requires this exact placeholder. */}
            <TextInput
              style={styles.input}
              value={text}
              onChangeText={setText}
              placeholder="Search KLIPY"
              placeholderTextColor={palette.textMuted}
              maxLength={50}
              returnKeyType="search"
              autoCorrect={false}
            />
          </View>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={palette.text} />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.topics}
          contentContainerStyle={styles.topicsContent}
          keyboardShouldPersistTaps="handled"
        >
          {TOPICS.map((topic) => {
            const active = query === topic.query;
            return (
              <Pressable
                key={topic.label}
                style={[styles.topic, active && styles.topicActive]}
                onPress={() => {
                  setText("");
                  search(topic.query);
                }}
              >
                <Text style={[styles.topicText, active && styles.topicTextActive]}>{topic.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <FlatList
          // Remounted for every search, also because the number of columns can't change on its own.
          key={`${kind}|${query}`}
          data={results}
          keyExtractor={(item) => item.id}
          numColumns={kind === "stickers" ? 3 : 2}
          style={styles.list}
          columnWrapperStyle={styles.columns}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          onEndReached={loadMore}
          onEndReachedThreshold={0.6}
          renderItem={({ item }) => (
            <Pressable
              style={[styles.cell, kind === "stickers" && styles.stickerCell]}
              onPress={() => onPick(item.gif)}
              accessibilityRole="button"
              accessibilityLabel={`${kind === "stickers" ? "Sticker" : "GIF"}: ${item.gif.title}`}
            >
              <Image source={{ uri: item.previewUrl }} style={styles.preview} contentFit={kind === "stickers" ? "contain" : "cover"} />
            </Pressable>
          )}
          ListEmptyComponent={
            loading ? undefined : error ? (
              <View style={styles.message}>
                <Text style={styles.messageText}>{error}</Text>
                <Pressable style={styles.retry} onPress={retry}>
                  <Text style={styles.retryText}>Try again</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.message}>
                <Text style={styles.messageText}>Nothing found. Try another word.</Text>
              </View>
            )
          }
          ListFooterComponent={loading ? <ActivityIndicator color={palette.text} style={styles.spinner} /> : undefined}
        />

        <Text style={[styles.credit, { paddingBottom: insets.bottom + 8 }]}>Powered by KLIPY</Text>
      </KeyboardAvoidingView>
    </View>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    overlay: { flex: 1, backgroundColor: "rgba(9, 58, 125, 0.4)", justifyContent: "flex-end" },
    sheet: {
      height: "75%",
      backgroundColor: p.gradient[0],
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingTop: 10,
    },
    handle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: "rgba(192, 107, 228, 0.4)",
      alignSelf: "center",
      marginBottom: 10,
    },
    kinds: {
      flexDirection: "row",
      alignSelf: "center",
      gap: 4,
      padding: 4,
      marginBottom: 12,
      borderRadius: 22,
      backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder,
    },
    kind: { paddingVertical: 7, paddingHorizontal: 22, borderRadius: 18 },
    kindActive: { backgroundColor: p.selectedBg },
    kindText: { color: p.raisedText, fontSize: 14, fontWeight: "700" },
    kindTextActive: { color: p.selectedText },
    searchRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16 },
    search: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder,
      borderRadius: 20,
      paddingHorizontal: 14,
    },
    input: { flex: 1, minWidth: 0, paddingVertical: 10, fontSize: 14, color: p.raisedText },
    topics: { flexGrow: 0, marginVertical: 12 },
    topicsContent: { paddingHorizontal: 16, gap: 8 },
    topic: {
      paddingVertical: 7,
      paddingHorizontal: 14,
      borderRadius: 18,
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
    },
    topicActive: { backgroundColor: p.selectedBg, borderColor: p.selectedBg },
    topicText: { color: p.raisedText, fontSize: 13, fontWeight: "600" },
    topicTextActive: { color: p.selectedText },
    list: { flex: 1 },
    listContent: { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
    columns: { gap: 8 },
    // maxWidth keeps a lone GIF in the last row the same size as the others.
    cell: { flex: 1, maxWidth: "49%", height: 130, borderRadius: 12, overflow: "hidden", backgroundColor: p.raisedCard },
    stickerCell: { maxWidth: "32%", height: 110, padding: 8 },
    preview: { width: "100%", height: "100%" },
    spinner: { marginVertical: 20 },
    message: { alignItems: "center", gap: 12, marginTop: 40 },
    messageText: { color: p.textMuted, fontSize: 13, textAlign: "center" },
    retry: { backgroundColor: p.buttonBg, paddingVertical: 9, paddingHorizontal: 22, borderRadius: 18 },
    retryText: { color: p.buttonText, fontWeight: "700", fontSize: 13 },
    credit: { color: p.textMuted, fontSize: 11, fontWeight: "600", textAlign: "center", paddingTop: 8 },
  });
}
