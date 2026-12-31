/* Gast-Schlüssel: liest und schreibt dieselbe Liste, verrät aber weder das Geheimnis noch den Nachweis eines Mitglieds */
const test = require("node:test"),
  assert = require("node:assert/strict"),
  { hkdfSync } = require("node:crypto"),
  vm = require("vm"),
  { read, umgebung } = require("./umgebung");
const ctx = umgebung("js/kern.js");
Object.assign(ctx, { crypto: globalThis.crypto, btoa, atob, TextDecoder });
vm.runInContext(read("js/krypto.js"), ctx);
const K = vm.runInContext(
    "({derive,gastSchluessel,mitgliedNachweis,seal,unseal,parseSecret,parseSecrets,istGast,neuerSchluessel})",
    ctx,
  ),
  hkdf = (sec, info) =>
    Buffer.from(hkdfSync("sha256", Buffer.from(sec, "base64url"), "trolley-captain/v1", info, 32)).toString("hex");

test("Kennung und Schlüssel bestehender Listen bleiben dieselben", async () => {
  const sec = "Z".repeat(43),
    l = await K.derive(sec);
  assert.equal(l.id, hkdf(sec, "list-id"));
  const roh = await globalThis.crypto.subtle.importKey(
    "raw",
    Buffer.from(hkdf(sec, "encryption-key"), "hex"),
    "AES-GCM",
    false,
    ["decrypt"],
  );
  assert.equal((await K.unseal("i1", await K.seal("i1", { n: "Milch" }, l), { id: l.id, key: roh })).n, "Milch");
});
test("Gast und Mitglied lesen, was der andere schreibt", async () => {
  const sec = K.neuerSchluessel(),
    g = await K.gastSchluessel(sec),
    a = await K.derive(sec),
    b = await K.derive(g);
  assert.equal(a.id, b.id);
  assert.equal((await K.unseal("i1", await K.seal("i1", { n: "Brot" }, a), b)).n, "Brot");
  assert.equal((await K.unseal("i2", await K.seal("i2", { n: "Käse" }, b), a)).n, "Käse");
});
test("Im Gast-Schlüssel stecken weder Geheimnis noch Nachweis", async () => {
  const sec = K.neuerSchluessel(),
    roh = Buffer.from((await K.gastSchluessel(sec)).slice(1), "base64url").toString("hex"),
    nachweis = await K.mitgliedNachweis(sec);
  assert.equal(nachweis, hkdf(sec, "member"));
  assert.equal(roh, hkdf(sec, "list-id") + hkdf(sec, "encryption-key"));
  assert.ok(!roh.includes(nachweis) && !roh.includes(Buffer.from(sec, "base64url").toString("hex")));
});
test("Gast-Links lesen, auch wenn ein Messenger das ~ umschreibt", async () => {
  const g = await K.gastSchluessel(K.neuerSchluessel()),
    m = K.neuerSchluessel();
  for (const t of [g, "https://x.example/#secret=" + g, "https://x.example/#secret=" + g.replace("~", "%7E")])
    assert.equal(K.parseSecret(t), g);
  assert.deepEqual([...K.parseSecrets(`#secret=${m}&also=${g}.${m}`)], [m, g]);
  assert.ok(K.istGast(g) && !K.istGast(m));
  /* Abgeschnitten gilt er nicht */
  assert.equal(K.parseSecret("#secret=" + g.slice(0, -1)), "");
});
