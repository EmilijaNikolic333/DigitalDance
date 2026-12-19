import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/avatar";
import { GifButton } from "@/components/gif-button";
import { GifImage } from "@/components/gif-image";
import { useTheme } from "@/contexts/theme-context";
import { LIMITS } from "@/lib/field-limits";
import type { Gif, Profile } from "@/lib/database.types";
import { goToUserProfile } from "@/lib/profile-navigation";
import { setOpenChat } from "@/lib/notification-toast";
import { createChannel, supabase } from "@/lib/supabase";
import type { Palette } from "@/lib/theme";
import { isBlockedEitherWay } from "@/services/blocks";
import { type ConversationMessage, getConversation, markMessagesAsRead, sendMessage } from "@/services/messages";
import { getProfileById } from "@/services/profiles";
import { WEB_PAGE_CONTENT } from "@/lib/desktop-styles";

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<ConversationMessage>>(null);
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const [otherUser, setOtherUser] = useState<Profile | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    Promise.all([getProfileById(id), getConversation(id), supabase.auth.getUser(), isBlockedEitherWay(id)]).then(
      ([profileResult, conversationResult, { data: userData }, blockedResult]) => {
        setOtherUser(profileResult.data);
        setMessages(conversationResult.data);
        setLoadError(conversationResult.error ?? profileResult.error ?? null);
        setCurrentUserId(userData.user?.id ?? null);
        setBlocked(blockedResult);
        setLoading(false);
        markMessagesAsRead(id);
      }
    );
  }, [id]);

  // New messages from this person show up right away. Every message also creates a
  // "new_message" notification, and the notifications table is live (realtime), so the chat
  // listens for those and loads the conversation again.
  useEffect(() => {
    setOpenChat(id);
    let channel: ReturnType<typeof createChannel> | null = null;
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      const me = data.session?.user?.id;
      if (!me || cancelled) return;
      channel = createChannel(`chat-${id}-${me}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${me}` },
          (payload) => {
            if ((payload.new as { type?: string }).type !== "new_message") return;
            getConversation(id).then(({ data: latest, error }) => {
              if (cancelled || error) return;
              setMessages(latest);
              markMessagesAsRead(id);
            });
          }
        )
        .subscribe();
    });
    return () => {
      cancelled = true;
      setOpenChat(null);
      if (channel) supabase.removeChannel(channel);
    };
  }, [id]);

  const send = async (content: string, gif?: Gif) => {
    setSendError(null);
    setSending(true);
    const { data, error } = await sendMessage(id, content, gif);
    setSending(false);

    if (error || !data) {
      setSendError(error ?? "Couldn't send message");
      return;
    }

    setMessages((current) => [...current, data]);
    // A GIF is sent on its own; text being typed stays in the field.
    if (!gif) setText("");
  };

  const handleSend = () => {
    const trimmed = text.trim();
    if (trimmed) send(trimmed);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={palette.text} />
      </View>
    );
  }

  return (
    <View style={styles.background}>
      <LinearGradient colors={palette.gradient} style={StyleSheet.absoluteFill} />

      <View
        style={[styles.header, { paddingTop: insets.top + 10 }, WEB_PAGE_CONTENT]}
        onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}
      >
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="chevron-back" size={26} color={palette.text} />
        </Pressable>
        <Pressable style={styles.headerProfile} onPress={() => goToUserProfile(id, currentUserId)}>
          <Avatar url={otherUser?.avatar_url} size={36} />
          <Text style={styles.headerName} numberOfLines={1}>
            {otherUser?.full_name || "User"}
          </Text>
        </Pressable>
      </View>

      {loadError ? <Text style={styles.error}>{loadError}</Text> : null}

      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={headerHeight}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, WEB_PAGE_CONTENT]}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={<Text style={styles.emptyText}>No messages yet. Say hello!</Text>}
          renderItem={({ item }) => {
            const isMine = item.sender_id === currentUserId;
            // Stickers have no background, so they go straight on the page, without a bubble.
            const isSticker = !!item.gif?.sticker;
            const onBubble = isMine && !isSticker;
            return (
              <View style={[styles.bubbleRow, isMine ? styles.bubbleRowMine : styles.bubbleRowTheirs]}>
                <View style={[styles.bubble, isSticker ? styles.bubbleSticker : isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  {item.sharedVideo ? (
                    <Pressable
                      style={styles.sharedCard}
                      onPress={() =>
                        router.push({
                          pathname: "/watch",
                          params: { url: item.sharedVideo!.video_url, videoId: item.sharedVideo!.id },
                        })
                      }
                    >
                      {item.sharedVideo.thumbnail_url ? (
                        <Image source={{ uri: item.sharedVideo.thumbnail_url }} style={styles.sharedThumb} contentFit="cover" />
                      ) : (
                        <View style={[styles.sharedThumb, styles.sharedThumbFallback]}>
                          <Ionicons name="videocam" size={20} color="#fff" />
                        </View>
                      )}
                      <View style={styles.sharedPlayBadge}>
                        <Ionicons name="play" size={14} color="#fff" />
                      </View>
                      <Text
                        style={[styles.sharedCardText, isMine && styles.bubbleTextMine]}
                        numberOfLines={2}
                      >
                        {item.sharedVideo.description || "Video"}
                      </Text>
                    </Pressable>
                  ) : item.sharedEvent ? (
                    <Pressable
                      style={styles.sharedCard}
                      onPress={() =>
                        router.push({ pathname: "/event/[id]", params: { id: item.sharedEvent!.id } })
                      }
                    >
                      {item.sharedEvent.cover_image_url ? (
                        <Image
                          source={{ uri: item.sharedEvent.cover_image_url }}
                          style={styles.sharedThumb}
                          contentFit="cover"
                        />
                      ) : (
                        <View style={[styles.sharedThumb, styles.sharedThumbFallback]}>
                          <Ionicons name="calendar" size={20} color="#fff" />
                        </View>
                      )}
                      <Text
                        style={[styles.sharedCardText, isMine && styles.bubbleTextMine]}
                        numberOfLines={2}
                      >
                        {item.sharedEvent.title}
                      </Text>
                    </Pressable>
                  ) : item.gif ? (
                    <GifImage gif={item.gif} maxWidth={isSticker ? 140 : 210} maxHeight={isSticker ? 140 : 240} />
                  ) : (
                    <Text style={[styles.bubbleText, isMine && styles.bubbleTextMine]}>{item.text}</Text>
                  )}
                  <View style={styles.bubbleFooter}>
                    <Text style={[styles.bubbleTime, onBubble && styles.bubbleTimeMine]}>
                      {formatTime(item.sent_at)}
                    </Text>
                    {isMine ? (
                      <Ionicons
                        name={item.read_at ? "checkmark-done" : "checkmark"}
                        size={14}
                        color={onBubble ? (item.read_at ? "#fff" : "rgba(255,255,255,0.6)") : item.read_at ? palette.text : palette.textMuted}
                        style={styles.readTick}
                      />
                    ) : null}
                  </View>
                </View>
              </View>
            );
          }}
        />

        {sendError ? <Text style={styles.error}>{sendError}</Text> : null}

        {blocked ? (
          <View style={[styles.blockedBanner, { paddingBottom: insets.bottom + 14 }]}>
            <Text style={styles.blockedBannerText}>You can&apos;t message this user.</Text>
          </View>
        ) : (
          <View style={[styles.inputRow, { paddingBottom: keyboardVisible ? 0 : insets.bottom + 10 }, WEB_PAGE_CONTENT]}>
            <GifButton onPick={(gif) => send(gif.sticker ? "Sticker" : "GIF", gif)} disabled={sending} />
            <TextInput
              style={styles.input}
              value={text}
              onChangeText={setText}
              placeholder="Message..."
              placeholderTextColor={palette.textMuted}
              multiline
              maxLength={LIMITS.message}
            />
            <Pressable
              style={[styles.sendButton, !text.trim() && styles.sendButtonDisabled]}
              onPress={handleSend}
              disabled={sending || !text.trim()}
            >
              {sending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Ionicons name="send" size={18} color="#fff" />
              )}
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    background: { flex: 1 },
    centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: p.gradient[0] },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      paddingBottom: 12,
    },
    headerProfile: { flexDirection: "row", alignItems: "center", gap: 12, flexShrink: 1 },
    headerName: { fontSize: 16, fontWeight: "700", color: p.text, flexShrink: 1 },
    body: { flex: 1 },
    list: { flexGrow: 1, padding: 16, gap: 8 },
    emptyText: { fontSize: 13, color: p.textMuted, textAlign: "center", marginTop: 40 },
    bubbleRow: { width: "100%", flexDirection: "row", marginBottom: 4 },
    bubbleRowMine: { justifyContent: "flex-end" },
    bubbleRowTheirs: { justifyContent: "flex-start" },
    bubble: {
      maxWidth: "78%",
      borderRadius: 18,
      paddingHorizontal: 14,
      paddingVertical: 9,
    },
    bubbleMine: { backgroundColor: p.buttonBg, borderBottomRightRadius: 4 },
    bubbleTheirs: { backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder, borderBottomLeftRadius: 4 },
    bubbleSticker: { paddingHorizontal: 4, paddingVertical: 4 },
    bubbleText: { fontSize: 14, color: p.raisedText },
    bubbleTextMine: { color: p.buttonText },
    sharedCard: { width: 180 },
    sharedThumb: {
      width: "100%",
      height: 120,
      borderRadius: 12,
      backgroundColor: p.accent,
    },
    sharedThumbFallback: { alignItems: "center", justifyContent: "center" },
    sharedPlayBadge: {
      position: "absolute",
      top: 44,
      left: 74,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: "rgba(0,0,0,0.4)",
      alignItems: "center",
      justifyContent: "center",
    },
    sharedCardText: { fontSize: 13, fontWeight: "700", color: p.text, marginTop: 6 },
    bubbleFooter: { flexDirection: "row", alignItems: "center", alignSelf: "flex-end", marginTop: 3 },
    bubbleTime: { fontSize: 10, color: p.textMuted },
    bubbleTimeMine: { color: "rgba(255,255,255,0.7)" },
    readTick: { marginLeft: 3 },
    error: { color: "#D0342C", fontSize: 12, textAlign: "center", paddingHorizontal: 16, marginBottom: 6 },
    inputRow: {
      flexDirection: "row",
      alignItems: "flex-end",
      gap: 10,
      paddingHorizontal: 16,
      paddingTop: 10,
    },
    input: {
      flex: 1,
      minWidth: 0,
      maxHeight: 100,
      backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder,
      borderRadius: 20,
      paddingHorizontal: 16,
      paddingVertical: 10,
      fontSize: 14,
      color: p.raisedText,
    },
    sendButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: p.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    sendButtonDisabled: { opacity: 0.5 },
    blockedBanner: { paddingHorizontal: 16, paddingTop: 10, alignItems: "center" },
    blockedBannerText: { fontSize: 13, color: p.textMuted, fontWeight: "600" },
  });
}
