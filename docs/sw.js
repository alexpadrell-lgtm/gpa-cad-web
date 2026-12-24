/* GPA CAD web · trabajo sin conexión. La versión nueva espera a que se pulse «Actualizar». */
const CACHE = "gpa-cad-f2437e1612", FILES = ["./", "ejemplo.dxf", "fuentes/LICENSE", "fuentes/ibm-plex-mono-latin-400-normal.woff2", "fuentes/ibm-plex-mono-latin-500-normal.woff2", "fuentes/ibm-plex-sans-condensed-latin-400-normal.woff2", "fuentes/ibm-plex-sans-condensed-latin-500-normal.woff2", "fuentes/ibm-plex-sans-condensed-latin-600-normal.woff2", "fuentes/ibm-plex-sans-condensed-latin-700-normal.woff2", "iconos/180.png", "iconos/192.png", "iconos/512.png", "index.html", "libredwg-web.wasm", "manifest.webmanifest", "nuevo.dxf", "worker.js"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))));
self.addEventListener("message", (e) => { if (e.data === "activar") self.skipWaiting(); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("gpa-cad-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
