const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "../.."), read = f => fs.readFileSync(path.join(ROOT, f), "utf8"), K = JSON.parse(read("daten/katalog.json"));
const twice = l => { const n = l.map(x => x.toLowerCase()); return n.filter((x, i) => n.indexOf(x) !== i) };

test("Katalog: Gänge, Produkte und Geschäfte sind vollständig und eindeutig", () => {
  const ids = K.gaenge.map(g => g[0]);
  for (const [id, emoji, name, words] of K.gaenge) assert.ok(/^[a-z]{2}$/.test(id) && emoji && name && typeof words === "string", id);
  assert.deepEqual(K.produkte.filter(([n, g]) => !n || n.length > 60 || !ids.includes(g)), []);
  assert.deepEqual(Object.keys(K.stichwoerter).filter(g => !ids.includes(g)), []);
  assert.deepEqual(twice([...K.produkte.map(p => p[0]), ...Object.values(K.stichwoerter).join(" ").split(" ")]), []);
  assert.deepEqual(Object.keys(K.mischung), ids.filter(i => i !== "so")); assert.ok(Object.values(K.mischung).every(m => m.split(" ").length === 3));
  assert.deepEqual(twice(K.geschaefte.map(g => g[0])), []); assert.ok(K.geschaefte.every(g => g[1]));
  assert.ok(K.emojis.every(([e, w]) => e && !/[<>&"'\s]/.test(e) && w)); assert.deepEqual(twice(K.emojis.map(e => e[0])), []);
});
test("Offline-Speicher enthält alles, was die Startseite lädt", () => {
  const files = JSON.parse(read("sw.js").match(/^const F=(.*);$/m)[1]), html = read("index.html");
  for (const f of files) assert.ok(f === "./" || fs.existsSync(path.join(ROOT, f)), f + " fehlt");
  for (const [, f] of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) assert.ok(files.includes(f), f + " fehlt in sw.js");
  assert.ok(files.includes("daten/katalog.json"));
  const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + "/" + e.name) : d + "/" + e.name);
  for (const f of walk("js")) assert.ok(html.includes(`src="${f}"`), f + " fehlt in index.html");
});
test("Nur der Server aus config.js ist in der Inhaltsrichtlinie erlaubt", () => {
  const host = read("js/config.js").match(/url:"https:\/\/([^"]+)"/)[1], csp = read("index.html").match(/connect-src ([^;]+);/)[1];
  assert.deepEqual(csp.split(" "), ["'self'", "https://" + host, "wss://" + host]);
});
