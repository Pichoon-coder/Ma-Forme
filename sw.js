// Service worker : reçoit et affiche les notifications (rappels sport / pesée)
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { corps: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.titre || "Ma Forme", {
    body: d.corps || "",
    icon: "icone-180.png",
    badge: "icone-180.png",
    tag: d.tag || "ma-forme",
    data: { url: d.url || "./" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const cible = new URL(e.notification.data.url || "./", self.registration.scope).href;
  e.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const f of fenetres) { if ("focus" in f) { await f.navigate(cible).catch(() => {}); return f.focus(); } }
    return self.clients.openWindow(cible);
  })());
});
