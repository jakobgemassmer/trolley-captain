/* Verschlüsselung im Browser. Der Server bekommt nur, was seal() zurückgibt */
const bytes = s => new TextEncoder().encode(s);
const base64url = a => {
  let t = "";
  a.forEach(c => (t += String.fromCharCode(c)));
  return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const ausBase64url = s => {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const b = atob(s),
    a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
};
const alsHex = a => Array.from(a, x => x.toString(16).padStart(2, "0")).join("");
/* Aus dem Geheimnis (#secret) werden drei getrennte Werte abgeleitet (HKDF-SHA-256):
   list_id = öffentlich, ordnet die Zeilen in Supabase zu. Schlüssel = AES-GCM, verlässt den Browser nie (nicht auslesbar).
   mitglied = Nachweis, dass man die Liste mit allen Rechten hat und nicht nur als Gast. */
async function ableiten(sec, info) {
  const raw = ausBase64url(sec);
  if (raw.length < 32) throw new Error("kurz");
  const base = await crypto.subtle.importKey("raw", raw, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "HKDF", hash: "SHA-256", salt: bytes("trolley-captain/v1"), info: bytes(info) },
      base,
      256,
    ),
  );
}
async function derive(sec) {
  let id, key;
  if (istGast(sec)) {
    const b = ausBase64url(sec.slice(1));
    id = b.slice(0, 32);
    key = b.slice(32);
  } else [id, key] = await Promise.all([ableiten(sec, "list-id"), ableiten(sec, "encryption-key")]);
  return {
    id: alsHex(id),
    key: await crypto.subtle.importKey("raw", key, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]),
  };
}
const mitgliedNachweis = async sec => alsHex(await ableiten(sec, "member"));
/* Schlüssel für Gäste: list_id und Schlüssel der Liste, aber nicht das Geheimnis dahinter. Damit lässt sich alles lesen und schreiben,
   der Nachweis eines Mitglieds aber nicht berechnen. Ohne ihn nimmt der Server keine neuen Listen an. */
async function gastSchluessel(sec) {
  const b = new Uint8Array(64);
  b.set(await ableiten(sec, "list-id"));
  b.set(await ableiten(sec, "encryption-key"), 32);
  return "~" + base64url(b);
}
async function seal(rid, obj, liste) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: bytes(liste.id + ":" + rid) },
      liste.key,
      bytes(JSON.stringify(obj)),
    ),
  );
  const o = new Uint8Array(12 + ct.length);
  o.set(iv);
  o.set(ct, 12);
  return base64url(o);
}
async function unseal(rid, data, liste) {
  const a = ausBase64url(data);
  if (a.length < 29) throw new Error("kurz");
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: a.slice(0, 12), additionalData: bytes(liste.id + ":" + rid) },
    liste.key,
    a.slice(12),
  );
  return JSON.parse(new TextDecoder().decode(pt));
}
const neuerSchluessel = () => {
  const r = new Uint8Array(32);
  crypto.getRandomValues(r);
  return base64url(r);
};
