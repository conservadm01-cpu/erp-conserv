// Service worker mínimo: permite instalar o app (PWA). Não faz cache de
// dados, para nunca mostrar informação desatualizada do condomínio.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
