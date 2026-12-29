/* Offline-Speicher. Die App startet immer aus dem Speicher und damit auch bei schlechtem Empfang sofort.
   Eine neue Version lädt im Hintergrund und gilt ab dem nächsten Start. Beim Veröffentlichen ersetzt die
   GitHub-Action „dev“ durch die Kennung des Commits. Bei „dev“ kommt alles frisch vom Rechner. */
const V = "dev";
const C = "trolley-captain-" + V;
const F = [
  "./",
  "index.html",
  "js/config.js",
  "js/kern.js",
  "js/qr.js",
  "js/katalog.js",
  "js/speicher.js",
  "js/krypto.js",
  "js/abgleich.js",
  "js/listen.js",
  "js/produkte.js",
  "js/ansicht.js",
  "js/fenster.js",
  "js/fenster/eintragen.js",
  "js/fenster/geschaefte.js",
  "js/fenster/listen.js",
  "js/fenster/personen.js",
  "js/fenster/einstellungen.js",
  "js/fenster/scannen.js",
  "js/start.js",
  "style.css",
  "manifest.webmanifest",
  "daten/katalog.json",
  "vendor/jsQR.js",
  "icons/favicon.svg",
  "icons/favicon.png",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png",
];
/* Ganz oder gar nicht: Fehlt eine Datei, bleibt die alte Version vollständig in Betrieb */
self.addEventListener("install", e =>
  e.waitUntil(
    caches
      .open(C)
      .then(c =>
        Promise.all(
          F.map(async u => {
            const r = await fetch(new Request(u + "?v=" + V, { cache: "reload" }));
            if (!r.ok) throw new Error(u);
            await c.put(u, r);
          }),
        ),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", e =>
  e.waitUntil(
    caches
      .keys()
      .then(k => Promise.all(k.filter(x => x.startsWith("trolley-captain-") && x !== C).map(x => caches.delete(x))))
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", e => {
  if (V === "dev" || e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches
      .open(C)
      .then(c => c.match(e.request, { ignoreSearch: true }))
      .then(r => r || fetch(e.request)),
  );
});
