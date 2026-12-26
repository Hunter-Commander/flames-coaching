// Only here to show "Rest over" while another app is open. It doesn't touch any requests.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const path = e.notification.data;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((open) => {
    const at = open.find((c) => new URL(c.url).pathname === path) ?? open[0];
    return at ? at.focus() : self.clients.openWindow(path);
  }));
});
