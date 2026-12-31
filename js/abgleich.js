/* Abgleich mit Supabase: laden, hochladen, zusammenführen, Echtzeit */
/* Anfrage an den Server. Bricht nach dem Zeitlimit ab, sonst würde eine hängende Verbindung den Abgleich blockieren. */
async function anfrage(l, q, o = {}) {
  if (DEMO) throw { status: 0 };
  const t = Date.now(),
    r = await fetch(SERVER.url + "/rest/v1/items?" + q, {
      cache: "no-store",
      headers: kopfzeilen(!!o.body, l),
      ...o,
      signal: AbortSignal.timeout(SERVER.zeitlimit),
    });
  uhrStellen(Date.parse(r.headers.get("Date")), t, Date.now());
  return r;
}
/* Geht die Uhr dieses Geräts falsch, rechnet die App mit der Zeit des Servers. Er nennt sie auf die Sekunde genau. */
function uhrStellen(server, von, bis) {
  if (!server) return;
  const ab = Math.round(server + 500 - (von + bis) / 2),
    neu = Math.abs(ab) > TAKT.uhr ? ab : 0;
  if (Math.abs(neu - uhrFehler) > TAKT.uhr) {
    speicher.set(SPEICHERNAMEN.uhr, String(neu));
    uhrUmstellen(neu, true);
  } else uhrFehler = neu;
}
/* Alles, was noch nicht gesendet ist, trägt die Zeit der falschen Uhr und rückt mit. Sonst würde es später jede Änderung der anderen
   schlagen oder gegen jede verlieren. alle = auch in den nicht geöffneten Listen. Bei einem anderen Tab übernimmt der das. */
function uhrUmstellen(neu, alle) {
  const um = neu - uhrFehler;
  uhrFehler = neu;
  if (aktuell !== null && zeitenVerschieben(inhalt, gedaechtnis, um)) save(true);
  if (!alle) return;
  verzeichnis.l
    .filter(e => e.k !== aktuell && !e.rm)
    .forEach(e => {
      const text = speicher.get(speicherListe(e.k)) || "",
        c = unterwegs.get(e.k) || { inhalt: ausText(text), gedaechtnis: loadSY(e.k), text };
      if (zeitenVerschieben(c.inhalt, c.gedaechtnis, um))
        c.text = ablegen(e.k, c.inhalt, c.gedaechtnis, c.text) || c.text;
    });
}
/* Zeiten aller Änderungen, die der Server noch nicht hat, um so viel verschieben, aber nie in die Zukunft. Gibt zurück, ob es welche gab. */
function zeitenVerschieben(inhalt, y, um) {
  const jetzt = now();
  let etwas = false;
  const neu = (t, rid) => {
    const da = y.k[rid] ?? -1;
    if (!(t > da) || !t) return t;
    etwas = true;
    return Math.max(Math.min(t + um, jetzt), da + 1);
  };
  const alles = (o, rid, ...teile) =>
    teile.forEach(x => {
      o[x] = neu(o[x], rid);
    });
  inhalt.items.forEach(i => alles(i, "i" + i.id, "t", "ct", "dt", ...(i.ft ? ["ft"] : [])));
  inhalt.stores.forEach(s => alles(s, "s" + s.id, "t", "nt", "at", ...(s.pt ? ["pt"] : [])));
  inhalt.rezepte.forEach(r => alles(r, "r" + r.id, "t"));
  Object.keys(inhalt.ppl).forEach(id => alles(inhalt.ppl[id], "p" + id, "t"));
  Object.keys(inhalt.gone).forEach(id => alles(inhalt.gone, "s" + id, id));
  Object.keys(inhalt.learn).forEach(k => alles(inhalt.learn[k], "l" + k.slice(0, k.indexOf("|")), 1));
  Object.keys(inhalt.lt).forEach(id => alles(inhalt.lt, "l" + id, id));
  return etwas;
}
const kopfzeilen = (j, l = liste) => ({
  apikey: SERVER.key,
  "x-list-id": l.id,
  ...(j ? { "Content-Type": "application/json", ...(zugangscode() ? { "x-code": zugangscode() } : {}) } : {}),
});
/* Alle Zeilen einer Abfrage laden, seitenweise */
async function zeilenLaden(l, q) {
  const all = [],
    P = SERVER.seite;
  let n;
  do {
    const r = await anfrage(l, q + "&limit=" + P + "&offset=" + all.length);
    if (!r.ok) throw { status: r.status };
    const j = await r.json();
    if (!Array.isArray(j) || j.length > P) throw { status: -1 };
    all.push(...j);
    n = j.length;
  } while (n === P && all.length < SERVER.zeilen);
  return all;
}
/* Der Abgleich arbeitet immer auf einem festen Satz c = {liste, inhalt, gedaechtnis}: der geöffneten Liste oder einer anderen, frisch
   aus dem Speicher gelesenen. Für beide gilt derselbe Ablauf, siehe abgleichen(). Wird währenddessen eine Liste geöffnet, geschlossen
   oder verlassen, bricht er ab. */
const istOffen = c => liste === c.liste;
const nochGueltig = c => {
  if (!istOffen(c) && (!c.nebenbei || aktuell === c.liste.k || !entry(c.liste.k))) throw { status: 0 };
};
/* Stand nach dem Einarbeiten auf dem Gerät ablegen */
function behalten(c) {
  if (istOffen(c)) save(true);
  else c.text = ablegen(c.liste.k, c.inhalt, c.gedaechtnis, c.text) || c.text;
}
const seit = y => {
  const ms = Date.parse(y.cur);
  return ms ? "&updated_at=gt." + encodeURIComponent(new Date(ms - TAKT.ueberlappung).toISOString()) : "";
};
/* Zeilen vom Server prüfen und entschlüsseln. Unlesbares wird übergangen. */
async function* entschluesseln(rows, l) {
  for (const r of rows) {
    if (!isObj(r) || typeof r.id !== "string" || typeof r.data !== "string" || r.data.length > SERVER.zeichen) continue;
    let o;
    try {
      o = await unseal(r.id, r.data, l);
    } catch (e) {
      continue;
    }
    if (isObj(o)) yield { rid: r.id, k: r.id[0], id: r.id.slice(1), o, t: alsZeit(o.t), r };
  }
}
/* Entfernt hier, was auf dem Server nicht mehr steht. Eigene Änderungen, die er noch nicht kennt, bleiben. */
function mitServerVergleichen(ids, { inhalt, gedaechtnis: y }) {
  if (!ids.has("mlist")) {
    y.k = {};
    return;
  } /* Liste fehlt dort ganz: alles wieder hochladen */
  const lost = (rid, t) => !ids.has(rid) && rid in y.k && t <= y.k[rid];
  inhalt.items = inhalt.items.filter(i => !lost("i" + i.id, i.t));
  inhalt.rezepte = inhalt.rezepte.filter(r => !lost("r" + r.id, r.t));
  inhalt.stores.filter(s => lost("s" + s.id, s.t || 0)).forEach(s => cutStore(s.id, inhalt));
  Object.keys(y.k).forEach(k => {
    if (!ids.has(k)) delete y.k[k];
  });
}
/* Zeilen vom Server nach Art sortiert und geprüft. Wirft {gone}, wenn die Liste für alle gelöscht ist.
   gesehen = [Kennung, Zeit] je Zeile, bis = neuester Zeitpunkt des Servers */
async function zeilenPruefen(all, l) {
  const p = { items: [], stores: [], gone: [], ppl: [], learn: [], rezepte: [], name: null, gesehen: [], bis: 0 };
  for await (const { rid, k, id, o, t, r } of entschluesseln(all, l)) {
    if (rid === "mlist" && o.x) throw { gone: { x: o.x, zugang: !!o.r } };
    if (rid === "mlist" || !KENNUNG.test(id) || !(rid === "mname" || ZEILE[k]) || t !== Number(r.t)) continue;
    if (rid === "mname") p.name = { n: alsText(o.n, GRENZEN.lname), t };
    else ZEILE[k](p, id, o, t);
    p.gesehen.push([rid, t]);
    p.bis = Math.max(p.bis, Date.parse(r.updated_at) || 0);
  }
  return p;
}
/* Je Art einer Zeile: i = Produkt, s = Geschäft, l = gelernte Gänge, p = Person, r = Rezept oder Vorlage */
const ZEILE = {
  i(p, id, o) {
    const i = produkt(id, o);
    if (i) p.items.push({ ...i, ohneMenge: typeof o.q !== "string" });
  },
  s(p, id, o, t) {
    if (o.x) p.gone.push([id, t]);
    if (o.x || !Array.isArray(o.al)) return;
    const aisles = o.al.map(a => (Array.isArray(a) ? { id: a[0], name: a[1] } : null)),
      s = geschaeft(id, { ...o, s: o.f, aisles });
    if (s) p.stores.push(s);
  },
  l(p, id, o, t) {
    if (!o.x) p.learn.push([id, o.l, t]);
  },
  r(p, id, o) {
    const r = rezept(id, o);
    if (r) p.rezepte.push(r);
  },
  p(p, id, o, t) {
    p.ppl.push({ id, n: alsText(o.n, GRENZEN.pname), t, ...(o.x ? { x: 1 } : {}), ...(o.g ? { g: 1 } : {}) });
  },
};
/* Neues vom Server laden und einarbeiten */
async function holen(c) {
  /* Der Server vergisst Löschvermerke nach 30 Tagen. Nach so langer Pause deshalb alles laden und vergleichen.
     Ebenso einmal nach dem Update auf v 3, weil ältere Versionen Rezepte übergangen haben. */
  const y = c.gedaechtnis,
    first = !y.cur,
    full = !first && (y.v !== 3 || Date.parse(y.cur) < now() - FRIST.vergleich);
  const all = await zeilenLaden(
      c.liste,
      "select=id,data,deleted,t,updated_at" + (full ? "" : seit(y)) + "&order=updated_at.asc,id.asc",
    ),
    p = await zeilenPruefen(all, c.liste);
  nochGueltig(c);
  if (full) {
    mitServerVergleichen(new Set(all.map(r => r.id)), c);
    c.inhalt.voll = now();
  }
  const vorher = gespeichert,
    name = lname(entry(c.liste.k)),
    neu = einarbeiten(c, p, first);
  if (full || p.gesehen.length) behalten(c);
  p.gesehen.forEach(([rid, t]) => {
    y.k[rid] = Math.max(y.k[rid] || 0, t);
  });
  const bis = Math.max(p.bis, Date.parse(y.cur) || 0);
  if (bis) y.cur = new Date(bis).toISOString();
  y.v = 3;
  saveSY(c);
  if (!istOffen(c)) return;
  /* Die neueste Zeile kommt jedes Mal wieder mit (seit). Neu gezeichnet wird nur, wenn sich etwas geändert hat: Sonst ginge ein Tipp
     verloren, der gerade in diesen Moment fällt. */
  if (gespeichert !== vorher || ungesichert.has(y) || lname(entry(c.liste.k)) !== name) render();
  if (neu.length) joined(neu);
}
/* Geprüfte Zeilen in die Liste übernehmen. Gibt die Namen der Personen zurück, die neu dabei sind. */
function einarbeiten(c, p, first) {
  const { inhalt } = c,
    e = entry(c.liste.k);
  if (p.name && e && p.name.n && p.name.t > e.nt)
    verzeichnisAendern(x => {
      const a = x.l.find(z => z.k === e.k);
      if (a) {
        a.n = p.name.n;
        a.nt = p.name.t;
      }
    });
  const neu = personenUebernehmen(inhalt, p.ppl, e, first);
  if (p.items.length || p.stores.length || p.gone.length) uebernehmen(c, p);
  p.learn.forEach(x => gelerntUebernehmen(inhalt, ...x));
  p.rezepte.forEach(r => {
    if (inhalt.rezepte.length < GRENZEN.rezepte || inhalt.rezepte.some(o => o.id === r.id))
      rezeptMischen(inhalt.rezepte, r);
  });
  alleUmstellen(inhalt);
  /* Platzhalter-Geschäft einer frisch geteilten Liste entfernen, wenn die Liste eigene Geschäfte hat */
  const sm = first && inhalt.stores.length > 1 && geschaeftMit("sm", inhalt);
  if (sm && !sm.t && !p.stores.some(s => s.id === "sm")) dropStore("sm", inhalt);
  return neu;
}
/* Personen übernehmen. Gibt die Namen derer zurück, die neu dabei sind. */
function personenUebernehmen(inhalt, l, e, first) {
  const neu = [];
  l.forEach(({ id, ...p }) => {
    const o = inhalt.ppl[id];
    if (o && o.t >= p.t) return;
    if (!o && Object.keys(inhalt.ppl).length >= GRENZEN.ppl) return;
    if (!p.x && (!o || o.x) && !first && e && id !== e.me) neu.push(p.n);
    inhalt.ppl[id] = p;
  });
  return neu;
}
/* Geprüfte Produkte und Geschäfte vom Server übernehmen */
function uebernehmen(c, p) {
  geschaefteUebernehmen(c, p);
  produkteUebernehmen(c, p.items);
  doppelteVereinen(c.inhalt, new Set(p.items.filter(i => !i.x && !i.d).map(i => i.id)));
}
function geschaefteUebernehmen({ inhalt, gedaechtnis }, p) {
  const kopie = s => ({ ...s, aisles: s.aisles.map(a => ({ ...a })) });
  /* erst neue Geschäfte übernehmen, dann gelöschte entfernen */
  p.stores.forEach(s => {
    if (!geschaeftMit(s.id, inhalt) && !(inhalt.gone[s.id] >= s.t) && inhalt.stores.length < GRENZEN.stores)
      inhalt.stores.push(kopie(s));
  });
  p.gone.forEach(([id, t]) => {
    if (!(inhalt.gone[id] >= t)) inhalt.gone[id] = t;
    const s = geschaeftMit(id, inhalt);
    if (s && t >= (s.t || 0)) cutStore(id, inhalt);
  });
  p.stores.forEach(r => {
    const s = geschaeftMit(r.id, inhalt);
    if (!s) return;
    /* Hat jemand einen Gang angelegt, während hier derselbe Laden sortiert wurde, bleibt er erhalten. Nur aus Zeilen, die dieses
       Gerät noch nicht kannte: Sonst käme ein gerade gelöschter Gang gleich wieder. */
    const frisch = r.t > (gedaechtnis.k["s" + r.id] || 0);
    geschaeftMischen(s, r);
    if (s.s && frisch)
      p.items.forEach(i => {
        if (i.x || i.s !== s.id || !i.a || hatGang(s, i.a) || s.aisles.length >= GRENZEN.aisles) return;
        const g = r.aisles.find(a => a.id === i.a);
        if (g) s.aisles.push({ ...g });
      });
  });
  geschaefteOrdnen(inhalt.stores);
}
function produkteUebernehmen(c, l) {
  const { inhalt } = c,
    by = new Map(inhalt.items.map(i => [i.id, i]));
  l.forEach(({ ohneMenge, ...r }) => {
    const o = by.get(r.id);
    if (o) {
      produktMischen(o, { ...r, v: ohneMenge });
      return;
    }
    platzSchaffen(c);
    if (inhalt.items.length >= GRENZEN.items) return;
    inhalt.items.push(r);
    by.set(r.id, r);
    if (!r.x) merken(inhalt.hist, r.n, geschaeftVon(r, inhalt), r.t);
  });
  /* Produkte gelöschter Geschäfte umziehen. Erst jetzt, sonst würde der Umzug neuere Angaben der anderen überschreiben. */
  inhalt.items.forEach(i => {
    if (!i.x && inhalt.gone[i.s] && !geschaeftMit(i.s, inhalt)) {
      i.s = inhalt.stores[0].id;
      i.a = gangVermuten(i.n, i.s, inhalt);
      edited(i);
    }
  });
}
/* Gleiches Produkt gleichzeitig auf zwei Geräten eingetragen: Alle Geräte behalten denselben Eintrag (kleinste Kennung) */
function doppelteVereinen(inhalt, neu) {
  const keep = new Map();
  inhalt.items
    .filter(i => !i.x && !i.d)
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .forEach(i => {
      const k = geschaeftVon(i, inhalt) + "|" + schluessel(i.n),
        o = keep.get(k);
      if (!o) {
        keep.set(k, i);
        return;
      }
      if (!neu.has(i.id) && !neu.has(o.id)) return;
      const t = Math.max(o.t, i.t) + 1,
        q = groessereMenge(o.q || "", i.q || ""),
        no = o.o || i.o || "";
      if (q !== (o.q || "") || no !== (o.o || "")) {
        if (q) o.q = q;
        if (no) o.o = no;
        o.t = o.ct = t;
      }
      i.x = 1;
      i.t = t;
    });
}
/* Alles, was der Server noch nicht hat */
function outbox({ liste, inhalt, gedaechtnis }) {
  const w = [],
    e = entry(liste.k),
    neu = (rid, t) => !(rid in gedaechtnis.k) || t > gedaechtnis.k[rid],
    put = (rid, o, t, del) => {
      if (neu(rid, t)) w.push([rid, o, t, !!del]);
    };
  inhalt.items.forEach(i =>
    put(
      "i" + i.id,
      {
        n: i.n,
        a: i.a,
        s: i.s || "",
        d: i.d ? 1 : 0,
        x: i.x ? 1 : 0,
        t: i.t,
        q: i.q || "",
        ...(i.o ? { o: i.o } : {}),
        ...(i.w ? { w: i.w } : {}),
        ...(i.e ? { e: i.e } : {}),
        ...(i.ct < i.t ? { ct: i.ct } : {}),
        ...(i.dt < i.t ? { dt: i.dt } : {}),
        ...(i.ft ? { f: i.f, ft: i.ft } : {}),
      },
      i.t,
      i.x,
    ),
  );
  if (!("mlist" in gedaechtnis.k)) w.push(["mlist", { v: 1, t: 0 }, 0, false]);
  Object.keys(inhalt.gone).forEach(id =>
    put("s" + id, { name: "x", f: 0, al: [], x: 1, t: inhalt.gone[id] }, inhalt.gone[id], true),
  );
  Object.keys(inhalt.gone).forEach(id => {
    if ("l" + id in gedaechtnis.k) put("l" + id, { x: 1, t: inhalt.gone[id] }, inhalt.gone[id], true);
  });
  inhalt.stores.forEach(s =>
    put(
      "s" + s.id,
      {
        name: s.name,
        f: s.s ? 1 : 0,
        al: s.aisles.map(a => [a.id, a.name]),
        ...(s.ty ? { ty: s.ty } : {}),
        t: s.t,
        ...(s.nt < s.t ? { nt: s.nt } : {}),
        ...(s.at < s.t ? { at: s.at } : {}),
        ...(s.pt ? { p: s.p, pt: s.pt } : {}),
      },
      s.t,
    ),
  );
  inhalt.rezepte.forEach(({ id, ...r }) => put("r" + id, r, r.t, r.x));
  inhalt.stores.forEach(s => {
    const t = inhalt.lt[s.id] || 0;
    if (neu("l" + s.id, t)) {
      const l = gelerntZeile(inhalt, s.id);
      if (l) put("l" + s.id, { l, t }, t);
    }
  });
  if (e) {
    if (e.nt) put("mname", { n: e.n, t: e.nt }, e.nt);
    const m = inhalt.ppl[e.me];
    if (m) put("p" + e.me, { n: m.n, x: m.x ? 1 : 0, t: m.t, ...(m.g ? { g: 1 } : {}) }, m.t);
  }
  return w;
}
/* Grenzen der Datenbank, siehe items_guard() in datenbank/schema.sql */
const warum = t => ({ full: /voll/.test(t), neu: /neuen Listen/.test(t), code: /Zugangscode/.test(t) });
async function hochladen(l, ch) {
  const body = [];
  for (const [rid, o, t, del] of ch)
    body.push({ list_id: l.id, id: rid, data: await seal(rid, o, l), deleted: del, t });
  const versuch = async (kopf = {}) => {
    const r = await anfrage(l, "on_conflict=list_id,id", {
      method: "POST",
      headers: {
        ...kopfzeilen(true, l),
        ...kopf,
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify(body),
    });
    return r.ok ? null : { status: r.status, ...warum(await r.text().catch(() => "")) };
  };
  let fehler = await versuch();
  /* Neue Liste ohne Zugangscode: Es genügt, schon bei einer Liste dabei zu sein, nur nicht als Gast. Welche, erfährt der Server nur in diesem Moment.
     Die erste kann dort inzwischen fehlen, deshalb notfalls noch zwei andere. */
  if (fehler && fehler.code)
    for (const e of bekannteListen(l).slice(0, 3)) {
      fehler = await versuch({ "x-beleg": (await derive(e.sec)).id, "x-mitglied": await mitgliedNachweis(e.sec) });
      if (!fehler || !fehler.code) break;
    }
  if (fehler) throw fehler;
}
/* Listen dieses Geräts, die der Server schon kennt, außer l und denen, in denen man nur Gast ist */
const bekannteListen = l =>
  verzeichnis.l.filter(e => !istGast(e.sec) && !(l && e.sec === l.sec) && Object.keys(loadSY(e.k).k).length > 0);
async function senden(c, w = outbox(c)) {
  for (let x = 0; x < w.length; x += SERVER.paket) {
    const ch = w.slice(x, x + SERVER.paket);
    await hochladen(c.liste, ch);
    ch.forEach(([rid, , t]) => {
      c.gedaechtnis.k[rid] = Math.max(c.gedaechtnis.k[rid] || 0, t);
    });
  }
  saveSY(c);
  return w.length;
}
/* Eigenen Eintrag in der Personenliste aktuell halten (höchstens zweimal am Tag, sonst nur bei neuem Namen) */
let namensfrage = false; /* Beim Beitreten wird gerade nach dem Namen gefragt: erst danach melden, sonst erscheint man namenlos */
function melden(inhalt, e) {
  if (namensfrage) return false;
  const m = inhalt.ppl[e.me],
    n = meinName || "",
    g = istGast(e.sec);
  if (m && !m.x && m.n === n && !m.g === !g && m.t > now() - FRIST.gesehen) return false;
  inhalt.ppl[e.me] = { n, t: newer(m && m.t), ...(g ? { g: 1 } : {}) };
  return true;
}
/* Vergessenes im Wagen verschwindet nach sieben Tagen. Der Zeitstempel rückt nur um eins vor: So gewinnt jede echte
   Änderung, die ein anderes Handy inzwischen gemacht hat. */
function wagenAufraeumen(inhalt) {
  const l = inhalt.items.filter(i => !i.x && i.d && !geradeAbgehakt.has(i.id) && i.t < now() - FRIST.erledigt);
  l.forEach(i => {
    i.x = 1;
    i.t++;
  });
  return l.length > 0;
}
/* Abgleich-Gedächtnis klein halten: Zeilen, die es hier nicht mehr gibt, braucht es nicht */
function vergessen({ inhalt, gedaechtnis }) {
  const ids = new Set(inhalt.items.map(i => "i" + i.id));
  Object.keys(gedaechtnis.k).forEach(k => {
    if (k[0] === "i" && !ids.has(k)) delete gedaechtnis.k[k];
  });
}
/* ---- Ein Durchgang ----
   Holen, einarbeiten, aufräumen, senden. Für die geöffnete Liste und alle anderen gleich. Gibt zurück, wie viele Zeilen gesendet wurden. */
async function abgleichen(c) {
  await holen(c);
  const e = entry(c.liste.k),
    dabei = c.inhalt.ppl[e && e.me],
    alt = wagenAufraeumen(c.inhalt);
  /* In einer nicht geöffneten Liste meldet sich nur, wer dort schon dabei ist und jetzt anders heißt */
  const neu = e && (istOffen(c) || (dabei && !dabei.x && dabei.n !== (meinName || ""))) && melden(c.inhalt, e);
  if (alt || neu) behalten(c);
  if (alt && istOffen(c)) render();
  /* Eine Liste, die der Server nicht kennt, legt nur das Öffnen an */
  if (c.nebenbei && !c.gedaechtnis.cur) return 0;
  const n = await senden(c);
  nochGueltig(c);
  vergessen(c);
  return n;
}
/* Was der Kopf der Liste anzeigt, wenn der Abgleich scheitert */
function fehlerArt(e) {
  const s = e && e.status;
  if (e && e.full) return "full";
  if (e && e.neu) return "neu";
  if (e && e.code) return "code";
  if (s === 401 || s === 403) return "deny";
  return s === -1 || (s >= 400 && s < 500 && s !== 408 && s !== 429) ? "bad" : "off";
}
/* Die geöffnete Liste abgleichen */
async function sync() {
  if (!liste) return;
  if (DEMO) return demoAbgleich({ liste, inhalt, gedaechtnis });
  if (laeuft) {
    nochmal = true;
    return;
  }
  const c = { liste, inhalt, gedaechtnis };
  laeuft = true;
  nochmal = false;
  standZeigen();
  try {
    if (await abgleichen(c)) echtzeit.ping();
    netz = "ok";
    letzterAbgleich = dauer();
    if (beigetreten) {
      beigetreten = false;
      toast("„" + lname(entry(aktuell)) + "“ ist jetzt bei deinen Listen", MITTEL);
      restSheet(); /* erst jetzt steht fest, wie die Liste heißt */
    }
  } catch (e) {
    if (!istOffen(c)) return;
    if (e && e.gone) {
      await finishDelete(c.liste, e.gone);
      return;
    }
    netz = fehlerArt(e);
  }
  laeuft = false;
  standZeigen();
  if (nochmal && liste) setTimeout(sync, TAKT.nochmal);
}
/* Eine nicht geöffnete Liste abgleichen. immer = auch dann, wenn hier nichts auf das Senden wartet. Klappt es nicht, bleibt alles
   liegen und der nächste Versuch holt es nach. */
const unterwegs = new Map();
async function nebenbeiAbgleichen(e, immer) {
  if (DEMO || unterwegs.has(e.k)) return;
  unterwegs.set(e.k, null);
  try {
    const text = speicher.get(speicherListe(e.k)) || "",
      c = { liste: { k: e.k, sec: e.sec }, inhalt: ausText(text), gedaechtnis: loadSY(e.k), text, nebenbei: true },
      m = c.inhalt.ppl[e.me],
      umbenannt = m && !m.x && m.n !== (meinName || "");
    unterwegs.set(e.k, c);
    if (!immer && (!c.gedaechtnis.cur || !(umbenannt || outbox(c).length))) return;
    try {
      const d = await derive(e.sec);
      c.liste = { ...c.liste, id: d.id, key: d.key };
      await abgleichen(c);
    } catch (x) {
      if (x && x.gone && entry(e.k) && aktuell !== e.k) await finishDelete(c.liste, x.gone);
    }
  } finally {
    unterwegs.delete(e.k);
  }
}
/* Nicht geöffnete Listen: noch nicht gesendete Änderungen nachreichen */
async function flushOthers() {
  for (const e of verzeichnis.l.slice()) {
    if (e.k === aktuell || !entry(e.k)) continue;
    if (e.rm) await retire(e);
    else await nebenbeiAbgleichen(e);
  }
}
/* Echtzeit: Supabase Realtime Broadcast (Kanal = list_id). Es wird nur "es gab eine Änderung" gemeldet, keine Daten. */
const echtzeit = {
  ws: null,
  hb: 0,
  tm: 0,
  rc: 0,
  seq: 0,
  ok: false,
  wait: false,
  late: false,
  topic() {
    return "realtime:tc-" + liste.id;
  },
  send(o) {
    try {
      if (echtzeit.ws && echtzeit.ws.readyState === 1) echtzeit.ws.send(JSON.stringify(o));
    } catch (e) {}
  },
  open() {
    if (DEMO || echtzeit.ws || !liste || document.hidden || typeof WebSocket === "undefined") return;
    let ws;
    try {
      ws = new WebSocket(
        SERVER.url.replace("https", "wss") + "/realtime/v1/websocket?apikey=" + SERVER.key + "&vsn=1.0.0",
      );
    } catch (e) {
      return;
    }
    echtzeit.ws = ws;
    const tp = echtzeit.topic();
    ws.onopen = () => {
      echtzeit.rc = 0;
      echtzeit.send({
        topic: tp,
        event: "phx_join",
        payload: {
          config: {
            broadcast: { self: false, ack: false },
            presence: { key: "" },
            postgres_changes: [],
            private: false,
          },
        },
        ref: String(++echtzeit.seq),
        join_ref: "1",
      });
      clearInterval(echtzeit.hb);
      echtzeit.hb = setInterval(() => {
        if (echtzeit.ok && echtzeit.wait) {
          ws.onclose();
          try {
            ws.close();
          } catch (e) {}
          return;
        } /* letzter Herzschlag blieb ohne Antwort */
        echtzeit.wait = true;
        echtzeit.send({ topic: "phoenix", event: "heartbeat", payload: {}, ref: String(++echtzeit.seq) });
      }, TAKT.herzschlag);
    };
    ws.onmessage = e => {
      let m;
      try {
        m = JSON.parse(e.data);
      } catch (_) {
        return;
      }
      if (!isObj(m)) return;
      if (m.event === "phx_reply") {
        if (m.topic === "phoenix") echtzeit.wait = false;
        else if (m.topic === tp && isObj(m.payload) && m.payload.status === "ok" && !echtzeit.ok) {
          echtzeit.ok = true;
          if (echtzeit.late) echtzeit.ping();
        }
      }
      if (m.event === "broadcast" && m.topic === tp) {
        clearTimeout(echtzeit.dt);
        echtzeit.dt = setTimeout(sync, TAKT.meldung);
      }
    };
    ws.onclose = () => {
      if (echtzeit.ws !== ws) return;
      echtzeit.reset();
      if (liste && !document.hidden) {
        echtzeit.rc = Math.min(echtzeit.rc + 1, 6);
        clearTimeout(echtzeit.tm);
        echtzeit.tm = setTimeout(echtzeit.open, 1000 * Math.pow(2, echtzeit.rc));
      }
    };
    ws.onerror = () => {
      try {
        ws.close();
      } catch (e) {}
    };
  },
  reset() {
    clearInterval(echtzeit.hb);
    echtzeit.ws = null;
    echtzeit.ok = echtzeit.wait = false;
  },
  close() {
    clearTimeout(echtzeit.tm);
    const w = echtzeit.ws;
    echtzeit.reset();
    if (w) {
      w.onclose = null;
      try {
        w.close();
      } catch (e) {}
    }
  },
  msg: tp => ({
    topic: tp,
    event: "broadcast",
    payload: { type: "broadcast", event: "ch", payload: {} },
    ref: String(++echtzeit.seq),
    join_ref: "1",
  }),
  /* Den anderen Bescheid geben. Steht die Verbindung noch nicht, geschieht das direkt nach dem Beitritt. */
  ping() {
    echtzeit.late = !echtzeit.ok;
    if (liste && echtzeit.ok) echtzeit.send(echtzeit.msg(echtzeit.topic()));
  },
  /* Liste wechseln oder verlassen: letzte Änderungen hochladen, den anderen Bescheid geben, erst dann die Verbindung schließen */
  bye(c) {
    const w = echtzeit.ws,
      tp = liste ? echtzeit.topic() : "";
    if (w) w.onclose = w.onmessage = null;
    echtzeit.ws = null;
    echtzeit.close();
    echtzeit.late = false;
    const end = n => {
      if (w)
        try {
          if (n && w.readyState === 1) w.send(JSON.stringify(echtzeit.msg(tp)));
          w.close();
        } catch (e) {}
    };
    /* sofort zusammenstellen: Beim Verlassen ist die Liste gleich nicht mehr im Verzeichnis */
    const o = c.liste ? outbox(c) : [];
    if (o.length)
      loeschvermerk(c.liste)
        .then(g => (g ? 0 : senden(c, o)))
        .then(end, () => end(0));
    else end(0);
  },
};
