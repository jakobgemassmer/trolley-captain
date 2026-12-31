/* Passen die Einstellungen in js/config/ zusammen, und stimmen sie mit Datenbank, Seite und Offline-Speicher überein? */
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  path = require("path"),
  vm = require("vm"),
  { read, skripte, umgebung } = require("./umgebung");
const { SERVER, TAKT, FRIST, GRENZEN, LAUFWEG, RHYTHMUS, TAG } = vm.runInContext(
  "({ SERVER, TAKT, FRIST, GRENZEN, LAUFWEG, RHYTHMUS, TAG })",
  umgebung(),
);

test("App und Datenbank haben dieselben Grenzen", () => {
  const sql = read("datenbank/schema.sql"),
    zahl = r => Number(sql.match(r)[1]),
    zeilen = zahl(/list_id=new\.list_id\)>=(\d+)/),
    grosse = zahl(/length\(data\)>4096\)>=(\d+)/);
  assert.equal(FRIST.geloescht / TAG, zahl(/deleted and updated_at<now\(\)-interval '(\d+) days'/));
  assert.equal(SERVER.zeichen, zahl(/else (\d+) end\)/));
  assert.ok(GRENZEN.items < zeilen);
  assert.ok(SERVER.zeilen >= zeilen);
  assert.ok(2 * GRENZEN.stores < grosse, "Geschäfte und gelernte Gänge passen in die großen Zeilen");
  assert.ok(SERVER.umzugZeilen < grosse);
  /* Verschlüsselt und als Text wird eine Zeile um ein Drittel länger. Umlaute brauchen zwei Zeichen, Anführungszeichen auch. */
  assert.ok(((SERVER.umzugTeil * 2 + 100) * 4) / 3 < SERVER.zeichen);
});
test("Fristen, Pausen und Schwellen passen zueinander", () => {
  assert.ok(FRIST.vergleich < FRIST.geloescht);
  assert.ok(TAKT.nachsehen < TAKT.mitEchtzeit);
  assert.ok(TAKT.ueberlappung < TAKT.nachsehen);
  assert.ok(RHYTHMUS.abstaende < RHYTHMUS.merken);
  assert.ok(LAUFWEG.gleich <= LAUFWEG.einkaeufe);
  assert.ok(GRENZEN.gangtext < GRENZEN.aname);
});
test("Einstellungen lassen sich nicht versehentlich ändern", () => {
  for (const o of [SERVER, TAKT, FRIST, GRENZEN, LAUFWEG, RHYTHMUS]) assert.ok(Object.isFrozen(o));
});
test("Nur der eigene Server ist in der Inhaltsrichtlinie erlaubt", () => {
  const host = new URL(SERVER.url).host,
    csp = read("index.html").match(/connect-src ([^;]+);/)[1];
  assert.deepEqual(csp.split(" "), ["'self'", "https://" + host, "wss://" + host]);
});
test("Der tägliche Wachhalter findet Adresse und Schlüssel", () => {
  const sh = read("datenbank/ping.sh");
  for (const [k, wert] of [
    ["url", SERVER.url],
    ["key", SERVER.key],
  ]) {
    const datei = sh.match(new RegExp(`${k}: "\\\\K\\[\\^"\\]\\+' (js/[\\w/.]+)`))[1];
    assert.equal(read(datei).match(new RegExp(`${k}: "([^"]+)`))[1], wert);
  }
});
test("Beide Beschreibungen der App unterscheiden sich nur in der Farbe", () => {
  const [hell, dunkel] = ["manifest.webmanifest", "manifest-dunkel.webmanifest"].map(f => JSON.parse(read(f))),
    css = read("style.css"),
    farben = [...css.matchAll(/--bg: (#\w+)/g)].map(m => m[1]);
  assert.deepEqual([hell.background_color, dunkel.background_color], farben);
  assert.deepEqual([hell.theme_color, dunkel.theme_color], farben);
  assert.deepEqual(
    { ...hell, background_color: "", theme_color: "" },
    { ...dunkel, background_color: "", theme_color: "" },
  );
});
test("Offline-Speicher lädt die Skripte in derselben Reihenfolge wie die Seite", () => {
  assert.deepEqual(
    [...read("sw.js").matchAll(/^ {2}"(js\/[^"]+)",$/gm)].map(m => m[1]),
    skripte,
  );
});

test("Fenster: Jeder Knopf ist nur einmal angemeldet", () => {
  const da = new Map();
  for (const f of fs.readdirSync(path.join(__dirname, "../../js/fenster")))
    for (const [, block] of read("js/fenster/" + f).matchAll(/Object\.assign\(TIPP, \{\n(.*?)\n\}\);/gs))
      for (const [, k] of block.matchAll(/^ {2}(?:async )?"?(\.?\w+)"?(?=[:(,])/gm)) {
        assert.ok(!da.has(k), `${k} steht in ${da.get(k)} und ${f}`);
        da.set(k, f);
      }
  assert.ok(da.size > 60, "Knöpfe gefunden: " + da.size);
});
