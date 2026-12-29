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
/* Aus dem Geheimnis (#secret) werden zwei getrennte Werte abgeleitet (HKDF-SHA-256):
   list_id = öffentlich, ordnet die Zeilen in Supabase zu. Schlüssel = AES-GCM, verlässt den Browser nie (nicht auslesbar). */
async function derive(sec) {
  const raw = ausBase64url(sec);
  if (raw.length < 32) throw new Error("kurz");
  const base = await crypto.subtle.importKey("raw", raw, "HKDF", false, ["deriveBits", "deriveKey"]);
  const salt = bytes("trolley-captain/v1");
  const idb = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt, info: bytes("list-id") },
    base,
    256,
  );
  const key = await crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt, info: bytes("encryption-key") },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { id: alsHex(new Uint8Array(idb)), key };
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
