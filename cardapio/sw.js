/* so para instalar e mostrar avisos; nao guarda nada em cache */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(clients.claim()));
self.addEventListener("fetch", () => {});
self.addEventListener("notificationclick", e => { e.notification.close(); e.waitUntil(clients.matchAll({ type: "window" }).then(l => l[0] ? l[0].focus() : clients.openWindow("./"))) });
