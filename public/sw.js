/* Felixia Hub service worker — phone notifications (web push) only. No offline caching. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let msg = {};
  try {
    msg = event.data ? event.data.json() : {};
  } catch {
    msg = { title: "Felixia Hub", body: event.data ? event.data.text() : "" };
  }
  const title = msg.title || "Felixia Hub";
  const jobs = [
    self.registration.showNotification(title, {
      body: msg.body || "",
      icon: "/icon-192.png",
      badge: "/badge-96.png",
      tag: msg.tag || undefined,
      renotify: !!msg.tag,
      data: { url: msg.url || "/" },
      vibrate: [80, 40, 80],
    }),
  ];
  // number on the app icon (installed app, where supported)
  if (typeof msg.badge === "number" && "setAppBadge" in self.navigator) {
    jobs.push(msg.badge > 0 ? self.navigator.setAppBadge(msg.badge).catch(() => {}) : self.navigator.clearAppBadge().catch(() => {}));
  }
  event.waitUntil(Promise.all(jobs));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (w.url.startsWith(self.location.origin) && "focus" in w) {
          return w.focus().then((f) => (f && "navigate" in f ? f.navigate(url) : undefined));
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
