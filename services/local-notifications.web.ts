import { router, type Href } from "expo-router";

/**
 * Web build: the browser's notifications stand in for expo-notifications, which can't show
 * local notifications on web. iOS/Android use local-notifications.ts.
 *
 * They go through a service worker (public/sw.js): Chrome on Android shows notifications only
 * that way, `new Notification()` fails there. Shown while the site is open (also in the
 * background, as long as the browser keeps the tab running).
 */

let registration: Promise<ServiceWorkerRegistration | null> | null = null;

function serviceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!registration) {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      registration = Promise.resolve(null);
    } else {
      registration = navigator.serviceWorker
        .register("/sw.js")
        .then(() => navigator.serviceWorker.ready)
        .catch((err) => {
          console.warn("service worker failed:", err);
          return null;
        });
      // A tapped notification asks the open tab to show the notifications page.
      navigator.serviceWorker.addEventListener("message", (event) => {
        const data = event.data as { type?: string; path?: string } | null;
        if (data?.type === "open" && data.path) router.push(data.path as Href);
      });
    }
  }
  return registration;
}

/** Asks for browser notification permission if not already granted. */
export async function requestNotificationPermissions(): Promise<boolean> {
  if (typeof Notification === "undefined") return false;
  serviceWorker();
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  return (await Notification.requestPermission()) === "granted";
}

/** Shows a browser notification; tapping it opens the notifications page. */
export async function showLocalNotification(title: string, body: string, data?: Record<string, unknown>) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const options: NotificationOptions = {
    body,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: typeof data?.notificationId === "string" ? data.notificationId : undefined,
    data: { ...data, path: "/profile/notifications" },
  };
  const worker = await serviceWorker();
  if (worker) {
    await worker.showNotification(title, options);
    return;
  }
  // No service worker (very old browser): the page's own notification, where allowed.
  try {
    new Notification(title, options);
  } catch {
    // Not allowed here either; the bell in the app still shows it.
  }
}
