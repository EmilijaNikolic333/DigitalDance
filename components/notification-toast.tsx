import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { type ComponentProps, type ReactNode, useEffect, useMemo, useState } from "react";
import { Animated, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { FullWindowOverlay } from "react-native-screens";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useNotificationSound } from "@/components/notification-sound";
import { useTheme } from "@/contexts/theme-context";
import type { NotificationType } from "@/lib/database.types";
import { hideNotificationToast, useNotificationToast } from "@/lib/notification-toast";
import type { Palette } from "@/lib/theme";

/** How long a notification stays up before it slides away on its own. */
const SHOW_MS = 5000;

type IconName = ComponentProps<typeof Ionicons>["name"];

const ICONS: Partial<Record<NotificationType, IconName>> = {
  new_like: "heart",
  new_comment: "chatbubble-ellipses",
  comment_mention: "at",
  video_mention: "at",
  new_follower: "person-add",
  new_message: "chatbubbles",
  new_save: "bookmark",
  new_repost: "repeat",
  new_event: "calendar",
  new_applicant: "people",
  application_status: "checkmark-circle",
  rate_reminder: "star",
};

/**
 * A new notification pops up at the top of whatever page is open, with a short sound; tapping
 * it opens the notifications page (the bell). Works the same in the app and on the website,
 * whatever the browser or phone allows for system notifications.
 */
export function NotificationToast() {
  const toast = useNotificationToast();
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const insets = useSafeAreaInsets();
  const playSound = useNotificationSound();
  const [slide] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!toast) return;
    playSound();
    slide.setValue(0);
    Animated.spring(slide, { toValue: 1, useNativeDriver: Platform.OS !== "web", friction: 8 }).start();
    const timer = setTimeout(() => hideNotificationToast(toast.id), SHOW_MS);
    return () => clearTimeout(timer);
  }, [toast, playSound, slide]);

  if (!toast) return null;

  const open = () => {
    hideNotificationToast(toast.id);
    // Closes an event, a profile or a video open on top, then shows the bell's page.
    router.dismissTo("/(tabs)/profile/notifications");
  };

  const card = (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        { top: Platform.OS === "web" ? 12 : insets.top + 6 },
        {
          opacity: slide,
          transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }],
        },
      ]}
    >
      <Pressable style={styles.card} onPress={open} accessibilityRole="button" accessibilityLabel="Open notifications">
        <View style={styles.iconWrap}>
          <Ionicons name={(toast.type && ICONS[toast.type]) || "notifications"} size={18} color="#fff" />
        </View>
        <Text style={styles.message} numberOfLines={2}>
          {toast.message}
        </Text>
        <Pressable onPress={() => hideNotificationToast(toast.id)} hitSlop={10} accessibilityLabel="Close">
          <Ionicons name="close" size={18} color={palette.raisedTextMuted} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );

  return <Overlay>{card}</Overlay>;
}

/** iOS: above screens opened as a sheet or full screen too, which cover the rest of the app. */
function Overlay({ children }: { children: ReactNode }) {
  if (Platform.OS === "ios") return <FullWindowOverlay>{children}</FullWindowOverlay>;
  return <>{children}</>;
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    wrap: {
      position: "absolute",
      left: 12,
      right: 12,
      alignItems: "center",
      zIndex: 2000,
      elevation: 20,
    },
    card: {
      width: "100%",
      maxWidth: 440,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: 18,
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.18,
      shadowRadius: 14,
    },
    iconWrap: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: p.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    message: { flex: 1, color: p.raisedText, fontSize: 14, fontWeight: "600", lineHeight: 19 },
  });
}
