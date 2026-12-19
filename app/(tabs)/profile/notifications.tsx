import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/contexts/theme-context";
import type { Notification, NotificationType } from "@/lib/database.types";
import type { Palette } from "@/lib/theme";
import { goToUserProfile } from "@/lib/profile-navigation";
import { supabase } from "@/lib/supabase";
import { getApplicantById } from "@/services/applications";
import { getEventById } from "@/services/events";
import { getMessageById } from "@/services/messages";
import { getNotifications, markAllNotificationsAsRead, markNotificationAsRead } from "@/services/notifications";
import { getProfileById } from "@/services/profiles";
import { getVideoById } from "@/services/videos";
import { WEB_PAGE_CONTENT } from "@/lib/desktop-styles";

const ICON_BY_TYPE: Record<NotificationType, keyof typeof Ionicons.glyphMap> = {
  new_like: "heart",
  new_comment: "chatbubble-ellipses",
  new_save: "bookmark",
  new_event: "calendar",
  new_message: "mail",
  new_follower: "person-add",
  application_status: "checkmark-circle",
  new_applicant: "person",
  new_repost: "repeat",
  rate_reminder: "star",
  comment_mention: "at",
  video_mention: "at",
};

function formatNotificationTime(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const load = useCallback(() => {
    if (!hasLoadedRef.current) setLoading(true);
    getNotifications().then(({ data, error: loadError }) => {
      setNotifications(data);
      setError(loadError ?? null);
      setLoading(false);
      hasLoadedRef.current = true;
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const hasUnread = notifications.some((n) => !n.is_read);
  const markAllRead = () => {
    setNotifications((current) => current.map((n) => (n.is_read ? n : { ...n, is_read: true })));
    markAllNotificationsAsRead();
  };

  const handlePress = async (notification: Notification) => {
    if (!notification.is_read) {
      setNotifications((current) =>
        current.map((n) => (n.id === notification.id ? { ...n, is_read: true } : n))
      );
      markNotificationAsRead(notification.id);
    }

    if (!notification.reference_id) return;

    switch (notification.type) {
      case "new_event":
        router.push({ pathname: "/event/[id]", params: { id: notification.reference_id } });
        break;
      case "application_status": {
        // reference_id is the application's id, not the event's - resolve the event through it.
        const applicant = await getApplicantById(notification.reference_id);
        if (applicant) {
          router.push({ pathname: "/event/[id]", params: { id: applicant.event_id } });
        }
        break;
      }
      case "new_message": {
        // reference_id is the message's id - the sender is always the other person in the chat.
        const message = await getMessageById(notification.reference_id);
        // This screen is a modal - /chat isn't, so close the modal first or the chat
        // screen renders behind it instead of on top.
        router.back();
        if (message) {
          router.push({ pathname: "/chat/[id]", params: { id: message.sender_id } });
        } else {
          router.push("/(tabs)/inbox");
        }
        break;
      }
      case "new_like": {
        const video = await getVideoById(notification.reference_id);
        if (!video) break;

        // Show who liked it, so it's clear whose profile a tap on the heart leads to.
        const liker = notification.actor_id ? (await getProfileById(notification.actor_id)).data : null;

        // Stay inside the profile tab's own stack (this screen is nested in it) so closing
        // the player returns here instead of jumping out to the Feed tab.
        router.push({
          pathname: "/(tabs)/profile/watch",
          params: {
            url: video.video_url,
            videoId: video.id,
            ownerId: video.user_id,
            actorId: liker?.id,
            actorName: liker?.full_name ?? undefined,
            actorAvatar: liker?.avatar_url ?? undefined,
            actorIcon: "heart",
          },
        });
        break;
      }
      case "new_comment":
      case "comment_mention":
      case "video_mention": {
        const video = await getVideoById(notification.reference_id);
        // For a comment, open the video with its comments already showing, so it's clear which video it was on.
        if (video) {
          router.push({
            pathname: "/(tabs)/profile/watch",
            params: { url: video.video_url, videoId: video.id, ownerId: video.user_id,
              ...(notification.type === "video_mention" ? null : { showComments: "1" }),
            },
          });
        }
        break;
      }
      case "new_save":
      case "new_repost": {
        // Show who did it, so it's clear whose profile a tap on the icon leads to.
        const actor = notification.actor_id ? (await getProfileById(notification.actor_id)).data : null;
        const actorIcon = notification.type === "new_save" ? "bookmark" : "repeat";

        // reference_id can be a video or an event - try video first, then fall back to event.
        const video = await getVideoById(notification.reference_id);
        if (video) {
          router.push({
            pathname: "/(tabs)/profile/watch",
            params: {
              url: video.video_url,
              videoId: video.id,
              ownerId: video.user_id,
              actorId: actor?.id,
              actorName: actor?.full_name ?? undefined,
              actorAvatar: actor?.avatar_url ?? undefined,
              actorIcon,
            },
          });
          break;
        }
        const event = await getEventById(notification.reference_id);
        if (event) {
          router.push({
            pathname: "/event/[id]",
            params: {
              id: event.id,
              actorId: actor?.id,
              actorName: actor?.full_name ?? undefined,
              actorAvatar: actor?.avatar_url ?? undefined,
              actorIcon,
            },
          });
        }
        break;
      }
      case "new_applicant":
        router.push({ pathname: "/(tabs)/profile/event-applications", params: { id: notification.reference_id } });
        break;
      case "new_follower":
        // reference_id is the new follower's id - always someone else.
        goToUserProfile(notification.reference_id, null);
        break;
      case "rate_reminder": {
        // reference_id is the event's id - route straight to wherever the rating UI actually
        // lives: Done events (organizer) or Applications (accepted dancer).
        const [event, { data: userData }] = await Promise.all([
          getEventById(notification.reference_id),
          supabase.auth.getUser(),
        ]);
        router.back();
        if (event && event.organizer_id === userData.user?.id) {
          router.push({ pathname: "/(tabs)/profile", params: { tab: "events", eventsSubTab: "done" } });
        } else {
          router.push({ pathname: "/(tabs)/profile", params: { tab: "applications", applicationsSubTab: "done" } });
        }
        break;
      }
      default:
        break;
    }
  };

  return (
    <LinearGradient colors={palette.gradient} style={styles.background}>
      <View style={[styles.header, WEB_PAGE_CONTENT]}>
        <Pressable onPress={() => router.back()} style={styles.closeButton} hitSlop={12}>
          <Ionicons name="close" size={26} color={palette.text} />
        </Pressable>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Notifications</Text>
          {hasUnread ? (
            <Pressable onPress={markAllRead} style={styles.markAllButton} hitSlop={8} accessibilityRole="button">
              <Ionicons name="checkmark-done" size={16} color={palette.raisedText} />
              <Text style={styles.markAllText}>Mark all as read</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={palette.text} style={styles.centered} />
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>Couldn&apos;t load your notifications. Check your connection.</Text>
          <Pressable style={styles.retryButton} onPress={load}>
            <Text style={styles.retryButtonText}>Try again</Text>
          </Pressable>
        </View>
      ) : notifications.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>No notifications yet.</Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, WEB_PAGE_CONTENT]}
          renderItem={({ item }) => (
            <Pressable
              style={[styles.row, !item.is_read && styles.rowUnread]}
              onPress={() => handlePress(item)}
            >
              <View style={[styles.iconWrap, !item.is_read && styles.iconWrapUnread]}>
                <Ionicons
                  name={ICON_BY_TYPE[item.type] ?? "notifications"}
                  size={18}
                  color={item.is_read ? palette.textMuted : "#fff"}
                />
              </View>
              <View style={styles.rowInfo}>
                <Text style={[styles.message, !item.is_read && styles.messageUnread]} numberOfLines={2}>
                  {item.message}
                </Text>
                <Text style={styles.time}>{formatNotificationTime(item.created_at)}</Text>
              </View>
              {!item.is_read ? <View style={styles.unreadDot} /> : null}
            </Pressable>
          )}
        />
      )}
    </LinearGradient>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    background: { flex: 1 },
    header: { paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16 },
    closeButton: { position: "absolute", top: 16, left: 16, zIndex: 1 },
    title: { fontSize: 22, fontWeight: "700", color: p.text },
    titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
    markAllButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 7,
      paddingHorizontal: 12,
      borderRadius: 16,
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
    },
    markAllText: { fontSize: 12, fontWeight: "700", color: p.raisedText },
    centered: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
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
      backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder,
      borderRadius: 16,
      padding: 12,
      marginBottom: 10,
    },
    // Dark mode: a brighter lilac than the read rows, so unread ones stand out.
    rowUnread:
      p.card === "#fff"
        ? { backgroundColor: p.gradient[1] }
        : { backgroundColor: p.appliedBg, borderColor: p.appliedBorder },
    iconWrap: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: p.gradient[0],
      alignItems: "center",
      justifyContent: "center",
    },
    iconWrapUnread: { backgroundColor: p.accent },
    rowInfo: { flex: 1, gap: 3 },
    message: { fontSize: 13, color: p.raisedText },
    messageUnread: { fontWeight: "700" },
    time: { fontSize: 11, color: p.raisedTextMuted, fontWeight: "700" },
    unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: p.accent },
  });
}
