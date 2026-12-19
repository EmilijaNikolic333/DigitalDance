// DigitalDance website: shows notifications. Chrome on Android shows them only through a service
// worker (a page there can't create one itself). The site sends what to show from
// services/local-notifications.web.ts while it is open; there is no push from the server yet.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Tapping a notification opens the notifications page, in the open tab if there is one.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.path) || "/profile/notifications";
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows[0];
      if (open) {
        await open.focus();
        open.postMessage({ type: "open", path });
        return;
      }
      await self.clients.openWindow(path);
    })()
  );
});
