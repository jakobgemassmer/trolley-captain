/* Baut die Demo aus denselben Dateien wie die App: node werkzeug/demo.js _site legt sie in _site/demo ab. Läuft bei jeder
   Veröffentlichung, von Hand ist nichts zu pflegen. Anders ist nur die Seite selbst: data-demo schaltet alles rund um den Server ab
   (siehe DEMO in js/config/grund.js), und die Inhaltsrichtlinie erlaubt keine fremde Adresse mehr. */
const fs = require("fs"),
  path = require("path");
const ERSETZEN = [
  [/<html lang="de">/, '<html lang="de" data-demo>'],
  [/connect-src [^;]+;/, "connect-src 'self';"],
  [/manifest-src 'self'; worker-src 'self';/, "manifest-src 'none'; worker-src 'none';"],
  /* Nicht zum Installieren gedacht */
  [/<meta name="apple-mobile-web-app-capable"[^>]*>\n<meta name="mobile-web-app-capable"[^>]*>\n/, ""],
  [/<link rel="manifest"[^>]*>\n/, ""],
  [/<title>Trolley Captain<\/title>/, "<title>Trolley Captain Demo</title>"],
];
const demoSeite = html =>
  ERSETZEN.reduce((t, [was, neu]) => {
    if (!was.test(t)) throw new Error("Nicht gefunden: " + was);
    return t.replace(was, neu);
  }, html);
/* Alles, was die App laut sw.js braucht, ohne Installieren und QR-Scanner */
const demoDateien = sw =>
  [...sw.match(/^const F = \[([^\]]*)\];/m)[1].matchAll(/"([^"]+)"/g)]
    .map(m => m[1])
    .filter(f => f !== "./" && !/^manifest|^vendor\/|maskable|icon-512/.test(f));
function bauen(ziel) {
  const lesen = f => fs.readFileSync(path.join(ziel, f), "utf8");
  for (const f of demoDateien(lesen("sw.js"))) {
    const nach = path.join(ziel, "demo", f);
    fs.mkdirSync(path.dirname(nach), { recursive: true });
    if (f === "index.html") fs.writeFileSync(nach, demoSeite(lesen(f)));
    else fs.copyFileSync(path.join(ziel, f), nach);
  }
}
module.exports = { demoSeite, demoDateien };
if (require.main === module) bauen(process.argv[2]);
