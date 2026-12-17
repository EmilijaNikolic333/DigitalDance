/**
 * Web build: the browser's Notification API stands in for expo-notifications, which can't show
 * local notifications on web. iOS/Android use local-notifications.ts.
 */

/** Asks for browser notification permission if not already granted. */
export async function requestNotificationPermissions(): Promise<boolean> {
  if (typeof Notification === "undefined") return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  return (await Notification.requestPermission()) === "granted";
}

/** Shows a browser notification while the site is open. */
export async function showLocalNotification(title: string, body: string, data?: Record<string, unknown>) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  new Notification(title, { body, data });
}
