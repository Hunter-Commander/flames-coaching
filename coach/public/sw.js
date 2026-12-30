// Shows news from clients while the app is closed. It doesn't touch any requests.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* Sent without text. */ }
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).filter((c) => c.visibilityState === "visible");
    open.forEach((c) => c.postMessage("news"));
    if (d.count >= 0) await self.navigator.setAppBadge?.(d.count).catch(() => {});
    // With the app in front, its bell already shows it. Only Chrome and Edge allow keeping quiet.
    if (open.length && !d.always && self.navigator.userAgentData) return;
    const hour = new Date().getHours();
    await self.registration.showNotification(d.title || "News from your clients", {
      body: d.body || "", tag: d.tag || "news", renotify: true, icon: "/coach-192.png", badge: "/alert-badge.png", data: d.path || "/notifications",
      // Still there in the morning, without a sound at night.
      silent: !d.always && (hour >= 22 || hour < 7),
    });
  })());
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data, self.location.origin).href;
  e.waitUntil((async () => {
    const [at] = await self.clients.matchAll({ type: "window" });
    if (!at) return self.clients.openWindow(url);
    await at.focus().catch(() => {});
    return at.navigate(url).catch(() => self.clients.openWindow(url));
  })());
});
