/* Listen öffnen, verlassen, für alle löschen, Zugang erneuern und aus Links übernehmen */
/* Adresse zeigt immer auf die offene Liste, damit Neuladen und Lesezeichen funktionieren */
const setHash = () => {
  try {
    history.replaceState(
      history.state,
      "",
      location.pathname + location.search + (liste ? "#secret=" + liste.sec : ""),
    );
  } catch (e) {}
};
const secUrl = () => location.origin + location.pathname + "#secret=" + liste.sec;
/* ---- Alle Listen auf ein neues Handy mitnehmen ---- */
const moveUrl = () => {
  const s = [
    liste.sec,
    ...lists()
      .map(e => e.sec)
      .filter(x => x !== liste.sec),
  ];
  return (
    location.origin + location.pathname + "#secret=" + s[0] + (s.length > 1 ? "&also=" + s.slice(1).join(".") : "")
  );
};
let beigetreten = false;
/* Liste öffnen. Unbekannte Geheimnisse kommen als weitere Liste dazu, vorhandene Listen bleiben unberührt.
   o.S = Startinhalt einer neuen Liste, o.name = Name, o.join = von jemandem geteilt */
async function openList(sec, o = {}) {
  const t = ++oeffnungNr;
  let d;
  try {
    d = await derive(sec);
  } catch (e) {
    toast("Link ungültig");
    return false;
  }
  if (t !== oeffnungNr) return false;
  if (liste && liste.sec === sec) {
    setHash();
    return true;
  }
  let e = verzeichnis.l.find(x => x.sec === sec);
  const add = !e;
  if (add && verzeichnis.l.length >= GRENZEN.lists) {
    toast("Höchstens " + GRENZEN.lists + " Listen");
    return false;
  }
  echtzeit.bye({ liste, inhalt, gedaechtnis });
  clearTimeout(syncTimer);
  toastOff();
  const k = add ? uid() + uid() : e.k;
  if (add) restZeigen = true;
  verzeichnisAendern(x => {
    if (add) x.l.push({ k, sec, n: o.name || "", nt: o.name ? now() : 0, me: uid() + uid() });
    x.cur = k;
  });
  if (!entry(k)) return false;
  liste = { sec, id: d.id, key: d.key, k };
  if (aktuell !== k) {
    inhalt = add && o.inhalt ? o.inhalt : load(k);
    gedaechtnis = loadSY(k);
    aktuell = k;
    gespeichert = add && o.inhalt ? "" : speicher.get(speicherListe(k)) || "";
  }
  laeuft = false;
  nochmal = false;
  netz = "";
  offenesGeschaeft = null;
  aufgeklappt = null;
  geradeAbgehakt.clear();
  zeichnenFaellig = false;
  beigetreten = !!(add && o.join);
  namensfrage = beigetreten && meinName === null;
  save(true);
  setHash();
  document.body.classList.remove("st");
  render();
  window.scrollTo(0, 0);
  sync();
  echtzeit.open();
  bannerZeigen();
  ersteFrage();
  coachList();
  if (namensfrage) nameSheet(closeSheet, true);
  if (add) setTimeout(restSheet, CFG.takt.rest);
  return true;
}
/* Link oder Code öffnen: die erste Liste zeigen, weitere nur ergänzen */
async function openLink(t) {
  const [s, ...also] = parseSecrets(t);
  if (!s) return false;
  const known = verzeichnis.l.some(e => e.sec === s),
    n = addLists(also);
  const ok = await openList(s, { join: !known && !n });
  if (ok && n) toast((known ? n : n + 1) + (known && n === 1 ? " Liste" : " Listen") + " übernommen", MITTEL);
  return ok;
}
/* Listen aus einem Link ergänzen, ohne sie zu öffnen. Namen und Zahlen werden nachgeladen. */
function addLists(secs) {
  const neu = secs
    .filter(x => !verzeichnis.l.some(e => e.sec === x))
    .slice(0, Math.max(0, GRENZEN.lists - verzeichnis.l.length));
  if (neu.length)
    verzeichnisAendern(x => neu.forEach(sec => x.l.push({ k: uid() + uid(), sec, n: "", nt: 0, me: uid() + uid() })));
  neu.forEach(sec =>
    nebenbeiAbgleichen(
      verzeichnis.l.find(e => e.sec === sec),
      true,
    ),
  );
  return neu.length;
}
function joinGo(t) {
  const l = parseSecrets(t),
    has = l.length === 1 && verzeichnis.l.some(e => e.sec === l[0]);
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
      return { ...s, id, aisles: s.aisles.map(a => ({ ...a })), t, nt: t, at: t };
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
    kauf = {};
  Object.keys(inhalt.way).forEach(id => {
    if (m[id]) way[m[id]] = inhalt.way[id];
  });
  if (items)
    Object.keys(inhalt.kauf).forEach(k => {
      const [n, s, ...z] = inhalt.kauf[k];
      kauf[k] = [n, m[s] || "", ...z];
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
    hist: items ? inhalt.hist : {},
    items: (items || []).filter(i => !i.x).map(i => ({ ...i, id: uid() + uid(), s: m[i.s] || stores[0].id })),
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
    for (let x = 0; x < w.length; x += CFG.server.paket) await hochladen(l, w.slice(x, x + CFG.server.paket));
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
    inhalt: { ...von, items, hist: {}, ppl: {}, way: {}, kauf: {} },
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
    c = { liste: { sec, k, id: d.id, key: d.key }, inhalt: copyStores(inhalt, inhalt.items), gedaechtnis: newSY() };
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
