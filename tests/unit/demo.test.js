/* Demo: Links laufen ab und lassen sich nicht verlängern, die Seite erreicht keinen Server, und sie enthält dieselben Dateien wie die App */
const test = require("node:test"),
  assert = require("node:assert/strict"),
  { createHash } = require("node:crypto"),
  vm = require("vm"),
  { read, skripte, umgebung } = require("./umgebung"),
  { demoSeite, demoDateien } = require("../../werkzeug/demo");

const TAG = 864e5,
  TAGE = 4000,
  weiter = w => createHash("sha256").update(w).digest().subarray(0, 16);
/* Glieder der Kette aus einem Geheimnis: kette[n] gilt bis Tag n, kette[0] ist der Anker */
const kette = [Buffer.alloc(16)];
for (let n = 0; n < TAGE; n++) kette.unshift(weiter(kette[0]));
/* Die Demo mit einem eigenen Anker */
function demo() {
  const ctx = umgebung();
  Object.assign(ctx, { crypto: globalThis.crypto, btoa, atob });
  vm.runInContext(read("js/krypto.js"), ctx);
  const code = read("js/demo.js").replaceAll("DEMOLINK.anker", JSON.stringify(kette[0].toString("base64url")));
  vm.runInContext(code + ";this.bis = demoGiltBis;", ctx);
  return ctx.bis;
}
test("Ein Link gilt bis zu seinem Tag einschließlich", async () => {
  const bis = demo(),
    start = Date.UTC(2027, 0, 1);
  for (const n of [0, 1, 89, TAGE])
    assert.equal(await bis("#" + kette[n].toString("base64url")), start + (n + 1) * TAG, String(n));
});
test("Fremde, gekürzte und veränderte Links gelten nicht", async () => {
  const bis = demo(),
    gut = kette[89].toString("base64url");
  for (const h of [
    "",
    "#",
    "#" + gut.slice(1),
    "#x" + gut,
    "#" + "A".repeat(21) + "Q",
    "#" + [...gut].reverse().join(""),
  ])
    assert.equal(await bis(h), 0, h);
});
test("Aus einem Link lässt sich nur ein früherer Tag berechnen", () => {
  assert.deepEqual(weiter(kette[89]), kette[88]);
});
test("Datenbank und Demo rechnen mit derselben Kette", () => {
  const { start, tage } = vm.runInContext("DEMOLINK", umgebung()),
    sql = read("datenbank/schema.sql");
  assert.equal(tage, TAGE);
  assert.match(sql, new RegExp(`for n in 1\\.\\.${tage}-tag loop`));
  assert.match(sql, new RegExp(`date '${new Date(start).toISOString().slice(0, 10)}'`));
});
test("Die Demo darf keinen fremden Server erreichen und ist als Demo markiert", () => {
  const seite = demoSeite(read("index.html")),
    csp = seite.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.doesNotMatch(csp, /https?:|wss?:|\*/);
  assert.match(csp, /connect-src 'self';/);
  assert.match(seite, /<html lang="de" data-demo>/);
  assert.doesNotMatch(seite, /rel="manifest"/);
});
test("Neues in der App ist von selbst in der Demo", () => {
  const dateien = demoDateien(read("sw.js"));
  for (const f of [...skripte, "index.html", "style.css", "daten/katalog.json"]) assert.ok(dateien.includes(f), f);
});
test("Die Demo benutzt eigene Namen im Speicher", () => {
  const ctx = vm.createContext({ document: { documentElement: { hasAttribute: () => true } } });
  for (const f of ["js/config/grund.js", "js/config/namen.js"]) vm.runInContext(read(f), ctx);
  const app = Object.values(vm.runInContext("SPEICHERNAMEN", umgebung()));
  for (const n of Object.values(vm.runInContext("SPEICHERNAMEN", ctx))) {
    assert.match(n, /^tc-demo-/);
    assert.ok(!app.some(a => n.startsWith(a)), n);
  }
});
