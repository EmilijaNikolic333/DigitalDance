import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";

import type { NotificationType } from "@/lib/database.types";
import { showNotificationToast } from "@/lib/notification-toast";
import { createChannel, supabase } from "@/lib/supabase";
import { requestNotificationPermissions, showLocalNotification } from "@/services/local-notifications";

/**
 * Watches the notifications table in realtime and surfaces new rows as device notifications.
 * This only fires while the app is running (foreground or backgrounded, not fully killed) -
 * there's no real push set up.
 */
/** Whether the app (or the website's tab) is what the person is looking at right now. */
function isOnScreen(): boolean {
  if (Platform.OS === "web") return typeof document === "undefined" || document.visibilityState === "visible";
  return AppState.currentState === "active";
}

export function useNotificationListener(userId: string | null) {
  useEffect(() => {
    if (!userId) return;

    requestNotificationPermissions();

    const channel = createChannel(`notifications-${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => {
          const row = payload.new as { id: string; message: string | null; type: NotificationType | null };
          const message = row.message || "You have a new notification";
          // On screen: a pop-up at the top of the open page, with a short sound
          // (NotificationToast). Not on screen: the phone's or browser's own notification.
          if (isOnScreen()) showNotificationToast({ id: row.id, type: row.type, message });
          else showLocalNotification("DigitalDance", message, { notificationId: row.id });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(() => {
      router.push("/(tabs)/profile/notifications");
    });
    return () => subscription.remove();
  }, []);
}
