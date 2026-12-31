/* Listen öffnen, verlassen, für alle löschen, Zugang erneuern und aus Links übernehmen */
/* Adresse zeigt immer auf die offene Liste, damit Neuladen und Lesezeichen funktionieren */
const adresseSetzen = url => {
  try {
    history.replaceState(history.state, "", url);
  } catch (e) {}
};
/* Die Demo behält ihren Link, sonst ließe sie sich nicht neu laden. Auf dem iPhone bleibt vor der ersten Liste der Zugangscode stehen:
   Die installierte App hat dort einen eigenen Speicher und kennt nur die Adresse. */
const adressTeil = () =>
  DEMO
    ? location.hash
    : liste
      ? "#secret=" + liste.sec
      : IOS && !STANDALONE && zugangscode()
        ? "#code=" + zugangscode()
        : "";
const setHash = () => adresseSetzen(location.pathname + location.search + adressTeil());
const APP_ADRESSE = location.origin + location.pathname;
const secUrl = () => APP_ADRESSE + "#secret=" + liste.sec;
let beigetreten = false;
/* Liste öffnen. Unbekannte Geheimnisse kommen als weitere Liste dazu, vorhandene Listen bleiben unberührt.
   o.inhalt = Startinhalt einer neuen Liste, o.name = Name, o.join = von jemandem geteilt
   Gibt false zurück, wenn es nicht geht, und null, wenn sich inzwischen etwas anderes getan hat. */
async function openList(sec, o = {}) {
  const t = ++oeffnungNr,
    bekannt = verzeichnis.l.some(x => x.sec === sec);
  let d;
  try {
    d = await derive(sec);
  } catch (e) {
    toast("Link ungültig");
    return false;
  }
  if (t !== oeffnungNr) return null;
  if (liste && liste.sec === sec) {
    setHash();
    return true;
  }
  const da = verzeichnis.l.find(x => x.sec === sec);
  if (bekannt && !da) return null; /* ein anderer Tab hat sie gerade verlassen */
  if (!da && verzeichnis.l.length >= GRENZEN.lists) {
    toast("Höchstens " + GRENZEN.lists + " Listen");
    return false;
  }
  echtzeit.bye({ liste, inhalt, gedaechtnis });
  clearTimeout(syncTimer);
  toastOff();
  const k = da ? da.k : uid() + uid();
  verzeichnisAendern(x => {
    if (!da) x.l.push({ k, sec, n: o.name || "", nt: o.name ? now() : 0, me: uid() + uid() });
    x.cur = k;
  });
  if (!entry(k)) return false;
  listeLaden({ sec, id: d.id, key: d.key, k }, !da && o.inhalt);
  beigetreten = !da && !!o.join;
  namensfrage = beigetreten && meinName === null;
  listeZeigen();
  if (namensfrage) nameSheet(closeSheet, true);
  if (!da) {
    restZeigen = true;
    setTimeout(restSheet, TAKT.rest);
  }
  return true;
}
/* Alles auf die Liste l umstellen. start = Inhalt einer neuen Liste, sonst kommt er aus dem Speicher */
function listeLaden(l, start) {
  liste = l;
  if (aktuell !== l.k) {
    inhalt = start || load(l.k);
    gedaechtnis = loadSY(l.k);
    aktuell = l.k;
    gespeichert = start ? "" : speicher.get(speicherListe(l.k)) || "";
  }
  laeuft = nochmal = zeichnenFaellig = false;
  wischen = null;
  netz = "";
  offenesGeschaeft = aufgeklappt = null;
  geradeAbgehakt.clear();
}
function listeZeigen() {
  save(!alleUmstellen(inhalt));
  setHash();
  document.body.classList.remove("st");
  render();
  window.scrollTo(0, 0);
  sync();
  echtzeit.open();
  bannerZeigen();
  ersteFrage();
  coachList();
}
/* Link oder Code öffnen: die erste Liste zeigen, weitere nur ergänzen. eigene = Es sind sicher die eigenen Listen.
   Gibt false oder null zurück wie openList(), und "später", wenn die Listen da sind, das Paket vom Umzug aber wegen fehlenden Netzes nicht. */
async function openLink(t, eigene) {
  const umzug = parseUmzug(t);
  let l = parseSecrets(t),
    paket = null,
    ohneNetz = false;
  const kannte = new Set(verzeichnis.l.map(e => e.sec));
  if (umzug) {
    toast("Wird übernommen …", SERVER.zeitlimit);
    try {
      paket = await umzugHolen(umzug);
    } catch (e) {
      ohneNetz = true;
    }
    toastOff();
    if (paket) l = paket;
  }
  if (!l.length) {
    setHash();
    if (umzug)
      toast(
        ohneNetz
          ? "Keine Verbindung. Öffne den Link gleich noch einmal."
          : "Dieser Code ist schon benutzt. Zeige auf dem alten Gerät einen neuen an.",
        LANG,
      );
    return false;
  }
  l = await zugaengeVereinen(l);
  const [s, ...also] = l,
    neu = l.filter(x => !kannte.has(x)).length;
  listenAufnehmen(also);
  const ok = await openList(s, { join: !eigene && !umzug && neu === 1 && !kannte.has(s) && !also.length });
  if (!ok) return ok;
  also.forEach(
    x =>
      !kannte.has(x) &&
      nebenbeiAbgleichen(
        verzeichnis.l.find(e => e.sec === x),
        true,
      ),
  );
  if (umzug && !paket && neu) toast("Oft Gekauftes und Laufweg kamen nicht mit", LANG);
  else if (neu && (umzug || also.length)) toast(neu + (neu === 1 ? " Liste" : " Listen") + " übernommen", MITTEL);
  return ohneNetz ? "später" : true;
}
/* Dieselbe Liste kann als Gast oder mit allen Rechten kommen. Ist sie schon da, bleibt es bei einem Eintrag, und die vollen Rechte
   gewinnen. Gibt den Schlüssel zurück, unter dem sie im Verzeichnis steht, sonst den neuen. */
async function zugangVereinen(sec) {
  if (verzeichnis.l.some(e => e.sec === sec) || !verzeichnis.l.some(e => istGast(e.sec) !== istGast(sec))) return sec;
  const { id } = await derive(sec);
  for (const e of verzeichnis.l.slice()) {
    if (istGast(e.sec) === istGast(sec) || (await derive(e.sec)).id !== id) continue;
    if (istGast(sec)) return e.sec;
    verzeichnisAendern(x => {
      const o = x.l.find(z => z.k === e.k);
      if (o) o.sec = sec;
    });
    if (liste && liste.k === e.k) liste.sec = sec;
    return sec;
  }
  return sec;
}
const zugaengeVereinen = async l => {
  const r = [];
  for (const sec of l) r.push(await zugangVereinen(sec).catch(() => sec));
  return [...new Set(r)];
};
/* Neue Listen ins Verzeichnis aufnehmen, ohne sie zu öffnen */
function listenAufnehmen(secs) {
  const neu = secs
    .filter(x => !verzeichnis.l.some(e => e.sec === x))
    .slice(0, Math.max(0, GRENZEN.lists - verzeichnis.l.length));
  if (neu.length)
    verzeichnisAendern(x => neu.forEach(sec => x.l.push({ k: uid() + uid(), sec, n: "", nt: 0, me: uid() + uid() })));
}
function joinGo(t) {
  const l = parseSecrets(t),
    has = !parseUmzug(t) && l.length === 1 && verzeichnis.l.some(e => e.sec === l[0]);
  closeSheet();
  openLink(t).then(ok => {
    if (ok && has) toast("„" + lname(entry(aktuell)) + "“ hast du schon");
  });
}
/* Geschäfte und gelernte Gänge in eine neue Liste übernehmen, auf Wunsch samt Produkten. Alles mit neuen Kennungen,
   damit der Server die Listen nicht miteinander verknüpfen kann. */
function copyStores(inhalt, items) {
  const m = {},
    lt = {},
    t = now(),
    stores = inhalt.stores.map(s => {
      const id = (m[s.id] = uid());
      return { ...s, id, aisles: s.aisles.map(a => ({ ...a })), t, nt: t, at: t, ...(s.pt ? { pt: t } : {}) };
    }),
    learn = {};
  Object.keys(inhalt.learn).forEach(k => {
    const p = k.indexOf("|"),
      id = m[k.slice(0, p)];
    if (id) {
      learn[id + k.slice(p)] = inhalt.learn[k];
      lt[id] = t;
    }
  });
  const way = {},
    kauf = {},
    hist = {};
  Object.keys(inhalt.way).forEach(id => {
    if (m[id]) way[m[id]] = inhalt.way[id];
  });
  if (items)
    Object.keys(inhalt.kauf).forEach(k => {
      const [n, s, ...z] = inhalt.kauf[k];
      kauf[k] = [n, m[s] || "", ...z];
    });
  if (items)
    Object.keys(inhalt.hist).forEach(k => {
      const [n, c, wann] = inhalt.hist[k];
      hist[k] = [n, c, Object.fromEntries(Object.entries(wann).map(([s, t]) => [m[s] || s, t]))];
    });
  return aufbereiten({
    v: 4,
    stores,
    learn,
    lt,
    way,
    kauf,
    sel: m[inhalt.sel],
    view: m[inhalt.view] || "all",
    hist,
    nie: items ? inhalt.nie : {},
    eigen: items ? inhalt.eigen : {},
    rezepte: (items ? inhalt.rezepte : [])
      .filter(r => !r.x)
      .map(r => ({ ...r, id: uid() + uid(), t, z: r.z.map(x => (x.s ? { ...x, s: m[x.s] || "" } : x)) })),
    items: (items || [])
      .filter(i => !i.x)
      /* Personen haben in der neuen Liste andere Kennungen */
      .map(({ w: _, ...i }) => ({ ...i, id: uid() + uid(), s: m[i.s] || stores[0].id })),
  });
}
async function leaveList() {
  const e = entry(aktuell);
  if (!liste || !e) return;
  clearTimeout(syncTimer);
  const m = inhalt.ppl[e.me];
  if (m) {
    m.x = 1;
    touch(m);
  }
  echtzeit.bye({ liste, inhalt, gedaechtnis });
  await dropList(e.k);
}
/* Liste nur von diesem Gerät entfernen, danach next oder die erste andere Liste zeigen */
async function dropList(k, next) {
  verzeichnisAendern(x => {
    x.l = x.l.filter(z => z.k !== k);
  });
  speicher.del(speicherListe(k), speicherAbgleich(k), ...(k ? [] : [SPEICHERNAMEN.alt]));
  if (aktuell !== k) return;
  liste = null;
  aktuell = null;
  inhalt = aufbereiten({});
  gedaechtnis = newSY();
  netz = "";
  laeuft = false;
  aufgeklappt = null;
  geradeAbgehakt.clear();
  bildschirm.end();
  beigetreten = namensfrage = false;
  closeSheet();
  if (lists().length) {
    await openList(next || lists()[0].sec);
    return;
  }
  speicher.del(SPEICHERNAMEN.verhoert);
  setHash();
  render();
  document.body.classList.add("st");
  bannerZeigen();
}
/* ---- Liste für alle löschen ----
   Die App darf auf dem Server nichts löschen, nur als gelöscht markieren. Deshalb:
   1. Vermerk in der Zeile "mlist" (x:1). Ab jetzt lädt kein Gerät mehr etwas hoch.
   2. Alle anderen Zeilen mit leerem Inhalt überschreiben, danach Vermerk x:2. Bricht das ab, macht das nächste Gerät weiter.
   3. Jedes Gerät, das den Vermerk sieht, entfernt die Liste bei sich. Nach 30 Tagen räumt aufraeumen() in der Datenbank die leeren Zeilen weg.
   Der Vermerk selbst bleibt, sonst könnte ein lange unbenutztes Gerät die Liste wiederbeleben. */
async function loeschvermerk(l) {
  const j = await zeilenLaden(l, "select=id,data&id=eq.mlist");
  let o = null;
  try {
    o = await unseal("mlist", j[0].data, l);
  } catch (e) {}
  return isObj(o) && o.x ? { x: o.x, zugang: !!o.r } : null;
}
/* zugang: Nicht gelöscht, sondern der Zugang wurde erneuert. Das sagt die App den anderen dann auch so. */
const vermerken = (l, x, zugang) => {
  const t = now() + x;
  return hochladen(l, [["mlist", { v: 1, x, t, ...(zugang ? { r: 1 } : {}) }, t, false]]);
};
const LEERE_ZEILE = {
  i: { n: "x", a: "", s: "", d: 0, x: 1, q: "" },
  s: { name: "x", f: 0, al: [], x: 1 },
  l: { x: 1 },
  r: { n: "x", z: [], x: 1 },
  p: { n: "", x: 1 },
  m: { n: "" },
};
async function leeren(l, zugang) {
  const done = {};
  /* Mehrere Runden, falls ein anderes Gerät genau jetzt noch etwas hochgeladen hat */
  for (let n = 0; n < 5; n++) {
    const all = await zeilenLaden(l, "select=id,t&order=id.asc");
    const w = all
      .filter(r => r.id !== "mlist" && done[r.id] !== Number(r.t))
      .map(r => {
        const t = newer(Number(r.t));
        return [r.id, { ...LEERE_ZEILE[r.id[0]], t }, t, true];
      });
    if (!w.length) return vermerken(l, 2, zugang);
    for (let x = 0; x < w.length; x += SERVER.paket) await hochladen(l, w.slice(x, x + SERVER.paket));
    w.forEach(([id, , t]) => {
      done[id] = t;
    });
  }
  throw { status: 0 };
}
/* Vermerk ist gesetzt: Inhalte auf dem Server leeren, dann die Liste hier entfernen */
async function finishDelete(l, g, own, next) {
  const open = () => liste === l,
    e = entry(l.k),
    n = lname(e);
  if (open()) {
    laeuft = true;
    clearTimeout(syncTimer);
  }
  try {
    if (g.x < 2) await leeren(l, g.zugang);
  } catch (e) {
    if (open()) {
      laeuft = false;
      netz = "off";
      standZeigen();
    }
    if (own === true) toast("„" + n + "“ ist gelöscht. Der Rest wird erledigt, sobald du wieder Netz hast.", LANG);
    return;
  }
  if (open()) {
    if (own) echtzeit.ping();
    echtzeit.close();
  }
  const rest = own || !e || e.weg ? 0 : retten(l, e, g.zugang);
  await dropList(l.k, next);
  if (rest) restSheet();
  else if (own !== "still")
    toast(
      "„" +
        n +
        "“ " +
        (own
          ? "ist für alle gelöscht"
          : g.zugang
            ? "hat einen neuen Zugang. Lass dich neu einladen."
            : "wurde für alle gelöscht"),
      LANG,
    );
}
/* ---- Ungesendetes retten ----
   Hat jemand die Liste gelöscht oder den Zugang erneuert, während hier ohne Netz etwas notiert wurde, legt die App es zur Seite
   und fragt nach (restSheet). Es bleibt liegen, bis man es übernimmt oder verwirft. Gibt die Zahl der Einträge zurück. */
const restLesen = () => {
  const j = speicher.json(SPEICHERNAMEN.gerettet);
  return (Array.isArray(j) ? j : []).filter(isObj);
};
function retten(l, e, zugang) {
  const offen = l.k === aktuell,
    von = offen ? inhalt : load(l.k),
    y = offen ? gedaechtnis : loadSY(l.k),
    alle = restLesen();
  const items = von.items.filter(i => !i.x && !i.d && !(y.k["i" + i.id] >= i.t));
  if (!items.length || alle.some(r => r.k === e.k)) return items.length;
  const rest = {
    k: e.k,
    n: lname(e),
    zugang: zugang ? 1 : 0,
    inhalt: { ...von, items, hist: {}, nie: {}, eigen: {}, ppl: {}, way: {}, kauf: {}, rezepte: [] },
  };
  /* Ist der Speicher voll, macht die Liste selbst Platz: Sie wird gleich ohnehin entfernt */
  if (!speicher.set(SPEICHERNAMEN.gerettet, [...alle, rest])) {
    speicher.del(speicherListe(l.k));
    speicher.set(SPEICHERNAMEN.gerettet, [...alle, rest]);
  }
  restZeigen = true;
  return items.length;
}
/* Warten, bis ein laufender Abgleich fertig ist */
const warten = async () => {
  for (let n = 0; laeuft && n < 150; n++) await new Promise(f => setTimeout(f, 100));
};
async function deleteList() {
  const l = liste,
    b = $("dlk");
  if (!l || !entry(aktuell)) return;
  if (b) {
    b.disabled = true;
    b.textContent = "Wird gelöscht …";
  }
  clearTimeout(syncTimer);
  await warten();
  if (liste !== l) return;
  const no = () => {
    closeSheet();
    toast("Keine Verbindung. Die Liste wurde nicht gelöscht.", LANG);
  };
  if (laeuft) return no();
  laeuft = true;
  try {
    await vermerken(l, 1);
  } catch (e) {
    laeuft = false;
    if (liste === l) no();
    return;
  }
  verzeichnisAendern(x => {
    const o = x.l.find(z => z.k === l.k);
    if (o) o.weg = 1;
  });
  await finishDelete(l, { x: 1 }, true);
}
/* ---- Zugang erneuern ----
   Wer den Schlüssel hat, behält ihn. Aussperren geht deshalb nur so: gleicher Inhalt in einer neuen Liste mit neuem Schlüssel,
   dann die alte für alle löschen. Erst wenn die neue auf dem Server liegt, wird die alte gelöscht. */
async function renew() {
  const l = liste,
    e = entry(aktuell),
    b = $("rnz");
  if (!l || !e) return;
  if (b) {
    b.disabled = true;
    b.textContent = "Wird erneuert …";
  }
  const no = t => {
    if (liste === l) {
      closeSheet();
      toast(t, LANG);
    }
  };
  if (verzeichnis.l.length >= GRENZEN.lists)
    return no("Höchstens " + GRENZEN.lists + " Listen. Verlasse erst eine andere.");
  /* Alles von den anderen holen, bevor kopiert wird */
  await warten();
  await sync();
  if (liste !== l) return;
  if (netz !== "ok" || outbox({ liste, inhalt, gedaechtnis }).length)
    return no("Keine Verbindung. Der Zugang ist noch der alte.");
  const sec = neuerSchluessel(),
    d = await derive(sec),
    k = uid() + uid(),
    c = {
      liste: { sec, k, id: d.id, key: d.key },
      inhalt: copyStores(inhalt, inhalt.items),
      gedaechtnis: newSY(),
    };
  verzeichnisAendern(x =>
    x.l.splice(x.l.findIndex(z => z.k === e.k) + 1, 0, { k, sec, n: e.n, nt: now(), me: uid() + uid() }),
  );
  try {
    speicher.set(speicherListe(k), c.inhalt);
    await senden(c);
  } catch (x) {
    await dropList(k);
    return no("Keine Verbindung. Der Zugang ist noch der alte.");
  }
  verzeichnisAendern(x => {
    const o = x.l.find(z => z.k === e.k);
    if (o) o.rm = 1;
  });
  closeSheet();
  clearTimeout(syncTimer);
  const ok = await retire(e, sec);
  if (aktuell !== k) await openList(sec);
  toast(
    ok
      ? "Zugang erneuert. Lade die anderen jetzt neu ein."
      : "Der neue Zugang steht. Der alte wird gesperrt, sobald du wieder Netz hast.",
    LANG,
  );
}
/* Alte Fassung nach dem Erneuern für alle löschen. Klappt es nicht, versucht flushOthers() es später erneut. */
async function retire(e, next) {
  try {
    let l = liste;
    if (e.k !== aktuell) {
      const d = await derive(e.sec);
      l = { sec: e.sec, k: e.k, id: d.id, key: d.key };
    }
    const g = await loeschvermerk(l);
    if (!g) await vermerken(l, 1, true);
    await finishDelete(l, g || { x: 1, zugang: true }, "still", next);
    return !entry(e.k);
  } catch (x) {
    return false;
  }
}
