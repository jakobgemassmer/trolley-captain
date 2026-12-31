/* Offline-Speicher. Die App startet immer aus dem Speicher und damit auch bei schlechtem Empfang sofort.
   Eine neue Version lädt im Hintergrund und gilt ab dem nächsten Start oder der nächsten Rückkehr nach einer Pause. Beim Veröffentlichen ersetzt die
   GitHub-Action „dev“ durch die Kennung des Commits. Bei „dev“ kommt alles frisch vom Rechner. */
const V = "dev";
const C = "trolley-captain-" + V;
const F = [
  "./",
  "index.html",
  "js/config/grund.js",
  "js/config/server.js",
  "js/config/zeiten.js",
  "js/config/grenzen.js",
  "js/config/bedienung.js",
  "js/config/namen.js",
  "js/config/demo.js",
  "js/config/sprache.js",
  "js/farben.js",
  "js/kern.js",
  "js/qr.js",
  "js/katalog.js",
  "js/verstehen.js",
  "js/kategorien.js",
  "js/sprache.js",
  "js/chat.js",
  "js/rezept.js",
  "js/speicher.js",
  "js/krypto.js",
  "js/abgleich.js",
  "js/listen.js",
  "js/umzug.js",
  "js/produkte.js",
  "js/ansicht.js",
  "js/einkauf.js",
  "js/fenster.js",
  "js/fenster/eintragen.js",
  "js/fenster/geschaefte.js",
  "js/fenster/rezepte.js",
  "js/fenster/sicherung.js",
  "js/fenster/ansagen.js",
  "js/fenster/listen.js",
  "js/fenster/zugang.js",
  "js/fenster/personen.js",
  "js/fenster/einstellungen.js",
  "js/fenster/scannen.js",
  "js/demo.js",
  "js/start.js",
  "style.css",
  "manifest.webmanifest",
  "manifest-dunkel.webmanifest",
  "daten/katalog.json",
  "vendor/jsQR.js",
  "icons/favicon.svg",
  "icons/favicon.png",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png",
  "icons/kurz-neu.png",
  "icons/kurz-ansagen.png",
  "icons/kurz-einkaufen.png",
];
const laden = c =>
  Promise.all(
    F.map(async u => {
      const r = await fetch(new Request(u + "?v=" + V, { cache: "reload" }));
      if (!r.ok) throw new Error(u);
      await c.put(u, r);
    }),
  );
/* Ganz oder gar nicht: Fehlt eine Datei, bleibt die alte Version vollständig in Betrieb */
self.addEventListener("install", e =>
  e.waitUntil(
    caches
      .open(C)
      .then(laden)
      .then(() => self.skipWaiting()),
  ),
);
/* Alle Apps unter derselben Adresse teilen sich im Browser einen Speicher. Räumt eine andere App dort auf, fehlen hier
   Dateien. Die Seite fragt deshalb bei jedem Start nach, und die App lädt Fehlendes neu. Nur, solange online noch dieselbe Version
   steht: Eine neue holt sich der Browser ohnehin vollständig. */
async function reparieren() {
  const c = await caches.open(C);
  if ((await c.keys()).length >= F.length) return;
  const r = await fetch("sw.js", { cache: "no-store" });
  if (r.ok && (await r.text()).includes(`const V = "${V}"`)) await laden(c);
}
self.addEventListener("message", e => {
  if (e.data === "pruefen") e.waitUntil(reparieren().catch(() => {}));
});
self.addEventListener("activate", e =>
  e.waitUntil(
    caches
      .keys()
      .then(k => Promise.all(k.filter(x => x.startsWith("trolley-captain-") && x !== C).map(x => caches.delete(x))))
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", e => {
  if (V === "dev" || e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(
    caches
      .open(C)
      .then(c => c.match(e.request, { ignoreSearch: true }))
      .then(r => r || fetch(e.request)),
  );
});
