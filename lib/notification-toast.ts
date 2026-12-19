import { useSyncExternalStore } from "react";

import type { NotificationType } from "@/lib/database.types";

/** A new notification, shown for a few seconds at the top of whatever page is open. */
export interface NotificationToastData {
  id: string;
  type: NotificationType | null;
  message: string;
}

let current: NotificationToastData | null = null;

/** The person whose chat is open on screen: their new messages appear there, not as a pop-up. */
let openChatUserId: string | null = null;

export function setOpenChat(userId: string | null) {
  openChatUserId = userId;
}

export function getOpenChat(): string | null {
  return openChatUserId;
}
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function showNotificationToast(toast: NotificationToastData) {
  current = toast;
  emit();
}

export function hideNotificationToast(id: string) {
  if (current?.id !== id) return;
  current = null;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getCurrent = () => current;

export function useNotificationToast(): NotificationToastData | null {
  return useSyncExternalStore(subscribe, getCurrent, getCurrent);
}
