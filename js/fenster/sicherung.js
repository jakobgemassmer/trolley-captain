/* Fenster: Sicherung. Alles von diesem Gerät in einer Datei, verschlüsselt mit einem Passwort. Die Datei bleibt bei dir, nichts davon
   geht an einen Server.
   Inhalt: je Liste der Eintrag im Verzeichnis, die Liste selbst und das Gedächtnis des Abgleichs. Nach dem Einlesen verhält sich das
   Gerät deshalb so, als wäre es seit dem Sichern ohne Netz gewesen: Neueres der anderen gewinnt, Gelöschtes kommt nicht zurück. */
const SICHERUNG = fest({
  datei: "trolley-captain-sicherung.tcs",
  runden: 600_000, // PBKDF2, bremst das Durchprobieren von Passwörtern
  passwort: 8, // mindestens so viele Zeichen
  groesse: 30_000_000, // größere Dateien liest die App nicht
});
async function sicherungSchluessel(passwort, salz, runden) {
  const p = await crypto.subtle.importKey("raw", bytes(passwort.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: salz, iterations: runden },
    p,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
const KENNWORT = "trolley-captain/sicherung";
/* Gibt den Text der Datei zurück */
async function sicherungPacken(passwort) {
  save(true);
  const inhalte = {
      v: 1,
      name: meinName,
      farben: speicher.get(SPEICHERNAMEN.farben),
      gross: speicher.get(SPEICHERNAMEN.gross),
      code: zugangscode(),
      cur: aktuell,
      l: lists()
        .filter(e => !e.weg)
        .map(e => ({ e, j: speicher.json(speicherListe(e.k)), y: speicher.json(speicherAbgleich(e.k)) })),
    },
    salz = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12)),
    daten = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: bytes(KENNWORT) },
      await sicherungSchluessel(passwort, salz, SICHERUNG.runden),
      bytes(JSON.stringify(inhalte)),
    );
  return JSON.stringify({
    app: KENNWORT,
    v: 1,
    runden: SICHERUNG.runden,
    salz: base64url(salz),
    iv: base64url(iv),
    daten: base64url(new Uint8Array(daten)),
  });
}
/* Text einer Datei als Objekt, oder null, wenn es keine Sicherung ist */
function sicherungErkennen(text) {
  let o = null;
  try {
    o = JSON.parse(text);
  } catch (e) {}
  return isObj(o) &&
    o.app === KENNWORT &&
    [o.salz, o.iv, o.daten].every(x => typeof x === "string") &&
    o.runden >= 1000 &&
    o.runden <= 10_000_000
    ? o
    : null;
}
/* Gibt den Inhalt zurück, oder null bei falschem Passwort oder beschädigter Datei */
async function sicherungOeffnen(o, passwort) {
  try {
    const klar = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: ausBase64url(o.iv), additionalData: bytes(KENNWORT) },
        await sicherungSchluessel(passwort, ausBase64url(o.salz), o.runden),
        ausBase64url(o.daten),
      ),
      p = JSON.parse(new TextDecoder().decode(klar));
    return isObj(p) && Array.isArray(p.l) ? p : null;
  } catch (e) {
    return null;
  }
}
/* Listen übernehmen, die es hier noch nicht gibt. Vorhandene bleiben, wie sie sind. Gibt die Schlüssel der neuen zurück. */
function sicherungUebernehmen(p) {
  if (meinName === null && typeof p.name === "string") {
    meinName = alsText(p.name, GRENZEN.pname);
    speicher.set(SPEICHERNAMEN.name, meinName);
  }
  if (!speicher.get(SPEICHERNAMEN.farben) && Object.hasOwn(FARBEN, p.farben)) {
    speicher.set(SPEICHERNAMEN.farben, p.farben);
    farbenZeigen();
  }
  if (!speicher.get(SPEICHERNAMEN.gross) && p.gross === "1") {
    speicher.set(SPEICHERNAMEN.gross, "1");
    groesseZeigen();
  }
  codeUebernehmen(p.code);
  const neu = p.l
    .filter(x => isObj(x) && isObj(x.e) && isObj(x.j) && typeof x.e.sec === "string" && SCHLUESSEL.test(x.e.sec))
    .filter(x => !verzeichnis.l.some(e => e.sec === x.e.sec))
    /* Die zuletzt offene Liste zuerst */
    .sort((a, b) => (b.e.k === p.cur) - (a.e.k === p.cur))
    .slice(0, Math.max(0, GRENZEN.lists - verzeichnis.l.length));
  const da = [];
  for (const { e, j, y } of neu) {
    const k = uid() + uid();
    if (!speicher.set(speicherListe(k), aufbereiten(j))) {
      toast("Der Speicher ist voll", LANG);
      break;
    }
    /* v 0: beim ersten Abgleich alles mit dem Server vergleichen */
    if (isObj(y)) speicher.set(speicherAbgleich(k), { ...y, v: 0 });
    verzeichnisAendern(x => x.l.push({ k, sec: e.sec, n: e.n, nt: e.nt, me: e.me }));
    da.push(e.sec);
  }
  /* Einmal lesen prüft alle Felder */
  verzeichnis = verzeichnisLesen();
  return da;
}
/* ---- Fenster ---- */
function sicherungStand() {
  const t = alsZeit(speicher.get(SPEICHERNAMEN.sicherung)),
    tage = Math.round((new Date(now()).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / TAG);
  if (!t) return "Noch nie gesichert";
  return (
    "Zuletzt " +
    (tage < 1
      ? "heute"
      : tage === 1
        ? "gestern"
        : "am " + new Date(t).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" }))
  );
}
const passwortFeld = hint =>
  `<label class="fl" for="spw">Passwort</label><input class="fi" id="spw" maxlength="200" placeholder="${hint}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done">`;
function sicherungSheet() {
  sheet(
    `<h2>Sicherung</h2><p class="hint">Alle Listen in einer Datei, zum Beispiel für deine Cloud. Geht dein Handy verloren, holst du sie damit zurück.</p>` +
      passwortFeld(`Mindestens ${SICHERUNG.passwort} Zeichen`) +
      `<p class="hint sm">Das Passwort kennst nur du. Die App verschlüsselt damit die Datei auf deinem Gerät. Sie speichert es nicht und schickt es an keinen Server. Vergisst du es, lässt sich die Datei nicht mehr öffnen, und niemand kann es wiederherstellen.</p><button class="fin" id="sis">Datei speichern</button><button class="add2" id="sil">Sicherung einlesen</button><p class="hint sm" id="sst">${sicherungStand()}</p>`,
  );
}
/* Datei herunterladen, auf dem iPhone über „Teilen“: Dort kann man den Ort wählen. Gibt false zurück, wenn man abbricht. */
async function dateiSpeichern(text, name) {
  const datei = new File([text], name, { type: "application/octet-stream" });
  if (IOS && navigator.canShare && navigator.canShare({ files: [datei] }))
    try {
      await navigator.share({ files: [datei] });
      return true;
    } catch (e) {
      if (e.name === "AbortError") return false;
    }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(datei);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), LANG);
  return true;
}
async function sicherungSpeichern() {
  const pw = $("spw").value.trim(),
    b = $("sis");
  if (pw.length < SICHERUNG.passwort) {
    $("spw").focus();
    return toast(`Das Passwort braucht mindestens ${SICHERUNG.passwort} Zeichen`);
  }
  b.disabled = true;
  const ok = await dateiSpeichern(await sicherungPacken(pw), SICHERUNG.datei);
  if (ok) {
    speicher.set(SPEICHERNAMEN.sicherung, String(now()));
    toast("Sicherung gespeichert. Merk dir das Passwort.", LANG);
  }
  if (!nochOffen(b)) return;
  b.disabled = false;
  if (ok) $("spw").value = "";
  $("sst").textContent = sicherungStand();
}
let sicherungDatei = null;
/* Erst die Datei wählen, dann nach dem Passwort fragen */
function sicherungWaehlen() {
  const f = document.createElement("input");
  f.type = "file";
  f.id = "sid";
  f.hidden = true;
  f.onchange = async () => {
    const d = f.files[0];
    if (!d) return;
    sicherungDatei = d.size > SICHERUNG.groesse ? null : sicherungErkennen(await d.text().catch(() => ""));
    if (!sicherungDatei) return toast("Das ist keine Sicherung von Trolley Captain", LANG);
    const zeigen = () => {
      sheet(
        `<h2>Sicherung einlesen</h2><p class="hint">${esc(d.name)}</p>${passwortFeld("Passwort der Sicherung")}<button class="fin" id="sio">Einlesen</button>`,
      );
      $("spw").focus();
    };
    if ($("sis")) weiter(zeigen, sicherungSheet);
    else zeigen();
  };
  /* Safari meldet die Wahl nur, wenn das Feld auf der Seite steht */
  if ($("sid")) $("sid").remove();
  document.body.append(f);
  f.click();
}
async function sicherungEinlesen() {
  const b = $("sio");
  if (b.disabled) return;
  b.disabled = true;
  const p = await sicherungOeffnen(sicherungDatei, $("spw").value.trim());
  if (!nochOffen(b)) return;
  b.disabled = false;
  if (!p) {
    $("spw").select();
    return toast("Das Passwort stimmt nicht, oder die Datei ist beschädigt", LANG);
  }
  $("spw").value = "";
  for (const x of p.l)
    if (isObj(x) && isObj(x.e) && SCHLUESSEL.test(x.e.sec))
      x.e.sec = await zugangVereinen(x.e.sec).catch(() => x.e.sec);
  const neu = sicherungUebernehmen(p);
  sicherungDatei = null;
  closeSheet();
  if (!neu.length) {
    if (liste) render();
    return toast("Die Listen aus der Sicherung sind schon alle da", LANG);
  }
  await openList(neu[0]);
  neu.slice(1).forEach(sec => {
    const e = verzeichnis.l.find(x => x.sec === sec);
    if (e) nebenbeiAbgleichen(e, true);
  });
  toast(`${neu.length} ${neu.length === 1 ? "Liste" : "Listen"} eingelesen`, MITTEL);
}
$("sia").onclick = sicherungWaehlen;
Object.assign(TIPP, {
  msi: () => weiter(sicherungSheet, moveSheet),
  sis: sicherungSpeichern,
  sil: sicherungWaehlen,
  sio: sicherungEinlesen,
});
Object.assign(EINGABE, { spw: () => ($("sio") ? sicherungEinlesen() : sicherungSpeichern()) });
