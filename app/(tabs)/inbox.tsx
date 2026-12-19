import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewInstance,
} from "react-native";

import { Avatar } from "@/components/avatar";
import { PageTour } from "@/components/page-tour";
import { useTheme } from "@/contexts/theme-context";
import { createChannel, supabase } from "@/lib/supabase";
import type { Palette } from "@/lib/theme";
import {
  type ConversationSummary,
  getConversations,
} from "@/services/messages";
import { WEB_PAGE_CONTENT } from "@/lib/desktop-styles";

function formatConversationTime(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function InboxScreen() {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const titleRef = useRef<ViewInstance>(null);
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const load = useCallback(() => {
    if (!hasLoadedRef.current) setLoading(true);
    getConversations().then(({ data, error: loadError }) => {
      setConversations(data);
      setError(loadError ?? null);
      setLoading(false);
      hasLoadedRef.current = true;
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // A new message shows up in the list right away, marked unread. Every message creates a
  // "new_message" notification, and the notifications table is live (realtime).
  useEffect(() => {
    let channel: ReturnType<typeof createChannel> | null = null;
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      const me = data.session?.user?.id;
      if (!me || cancelled) return;
      channel = createChannel(`inbox-${me}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${me}`,
          },
          (payload) => {
            if ((payload.new as { type?: string }).type === "new_message")
              load();
          },
        )
        .subscribe();
    });
    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [load]);

  return (
    <LinearGradient colors={palette.gradient} style={styles.background}>
      <View style={[styles.header, WEB_PAGE_CONTENT]}>
        <View ref={titleRef} style={styles.titleWrap} collapsable={false}>
          <Text style={styles.title}>Inbox</Text>
        </View>
      </View>
      <PageTour
        id="inbox"
        ready={!loading}
        steps={[
          {
            target: titleRef,
            title: "Your messages",
            text: "All your conversations are here. To start one, open someone's profile and tap Message.",
          },
        ]}
      />

      {loading ? (
        <ActivityIndicator
          size="large"
          color={palette.text}
          style={styles.centered}
        />
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>
            Couldn&apos;t load your inbox. Check your connection.
          </Text>
          <Pressable style={styles.retryButton} onPress={load}>
            <Text style={styles.retryButtonText}>Try again</Text>
          </Pressable>
        </View>
      ) : conversations.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>No conversations yet.</Text>
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.otherUserId}
          contentContainerStyle={[styles.list, WEB_PAGE_CONTENT]}
          renderItem={({ item }) => {
            const unread = item.unreadCount > 0;
            return (
              <Pressable
                style={[styles.row, unread && styles.rowUnread]}
                onPress={() =>
                  router.push({
                    pathname: "/chat/[id]",
                    params: { id: item.otherUserId },
                  })
                }
              >
                <Avatar url={item.otherUser?.avatar_url} size={52} />
                <View style={styles.rowInfo}>
                  <Text
                    style={[styles.name, unread && styles.nameUnread]}
                    numberOfLines={1}
                  >
                    {item.otherUser?.full_name || "Unknown"}
                  </Text>
                  <Text
                    style={[styles.preview, unread && styles.previewUnread]}
                    numberOfLines={1}
                  >
                    {item.isMine ? "You: " : ""}
                    {item.lastMessage}
                  </Text>
                </View>
                <View style={styles.rowEnd}>
                  <Text style={[styles.time, unread && styles.timeUnread]}>
                    {formatConversationTime(item.lastMessageAt)}
                  </Text>
                  {unread ? (
                    <View
                      style={styles.unreadBadge}
                      accessibilityLabel={`${item.unreadCount} unread`}
                    >
                      <Text style={styles.unreadBadgeText}>
                        {item.unreadCount > 9 ? "9+" : item.unreadCount}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </LinearGradient>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    background: { flex: 1 },
    header: {
      paddingHorizontal: 24,
      paddingTop: Platform.OS === "web" ? 24 : 60,
      paddingBottom: 16,
    },
    titleWrap: { alignSelf: "flex-start" },
    title: { fontSize: 24, fontWeight: "700", color: p.text },
    centered: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 24,
    },
    emptyText: { fontSize: 14, color: p.text, textAlign: "center" },
    retryButton: {
      marginTop: 16,
      backgroundColor: p.buttonBg,
      paddingVertical: 10,
      paddingHorizontal: 24,
      borderRadius: 20,
    },
    retryButtonText: { color: p.buttonText, fontWeight: "700", fontSize: 14 },
    list: { paddingHorizontal: 20, paddingBottom: 40 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
      borderRadius: 16,
      padding: 12,
      marginBottom: 10,
    },
    rowInfo: { flex: 1, gap: 2 },
    name: { fontSize: 15, fontWeight: "700", color: p.raisedText },
    preview: { fontSize: 13, color: p.raisedTextMuted },
    time: { fontSize: 11, color: p.raisedTextMuted, fontWeight: "700" },
    rowUnread: { borderColor: p.accent, borderWidth: 1.5 },
    nameUnread: { fontWeight: "800" },
    previewUnread: { color: p.raisedText, fontWeight: "700" },
    timeUnread: { color: p.raisedAccent },
    rowEnd: { alignItems: "flex-end", gap: 6 },
    unreadBadge: {
      minWidth: 20,
      height: 20,
      borderRadius: 10,
      paddingHorizontal: 6,
      backgroundColor: p.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    unreadBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  });
}
