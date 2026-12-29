/* Abgleich mit Supabase: laden, hochladen, zusammenführen, Echtzeit */
/* Anfrage an den Server. Bricht nach dem Zeitlimit ab, sonst würde eine hängende Verbindung den Abgleich blockieren. */
async function anfrage(l, q, o = {}) {
  const t = Date.now(),
    r = await fetch(CFG.server.url + "/rest/v1/items?" + q, {
      cache: "no-store",
      headers: kopfzeilen(!!o.body, l),
      ...o,
      signal: AbortSignal.timeout(CFG.server.zeitlimit),
    });
  uhrStellen(Date.parse(r.headers.get("Date")), t, Date.now());
  return r;
}
/* Geht die Uhr dieses Geräts falsch, rechnet die App mit der Zeit des Servers. Er nennt sie auf die Sekunde genau.
   Lief die Uhr voraus, bekommen Änderungen, die noch nicht gesendet sind, die richtige Zeit. Sonst würden sie später
   jede Änderung der anderen schlagen. */
function uhrStellen(server, von, bis) {
  if (!server) return;
  const ab = Math.round(server + 500 - (von + bis) / 2),
    alt = uhrFehler;
  uhrFehler = Math.abs(ab) > CFG.takt.uhr ? ab : 0;
  if (uhrFehler - alt > -CFG.takt.uhr || !liste) return;
  const t = now(),
    zurueck = (o, k, ...teile) => {
      const da = gedaechtnis.k[k];
      if (!(o.t > t) || da >= o.t) return;
      o.t = Math.max(t, (da || 0) + 1);
      teile.forEach(x => {
        o[x] = Math.min(o[x], o.t);
      });
    };
  inhalt.items.forEach(i => zurueck(i, "i" + i.id, "ct", "dt"));
  inhalt.stores.forEach(s => zurueck(s, "s" + s.id, "nt", "at"));
  Object.keys(inhalt.ppl).forEach(id => zurueck(inhalt.ppl[id], "p" + id));
}
const kopfzeilen = (j, l = liste) => ({
  apikey: CFG.server.key,
  "x-list-id": l.id,
  ...(j ? { "Content-Type": "application/json" } : {}),
});
/* Alle Zeilen einer Abfrage laden, seitenweise */
async function zeilenLaden(l, q) {
  const all = [],
    P = CFG.server.seite;
  let n;
  do {
    const r = await anfrage(l, q + "&limit=" + P + "&offset=" + all.length);
    if (!r.ok) throw { status: r.status };
    const j = await r.json();
    if (!Array.isArray(j) || j.length > P) throw { status: -1 };
    all.push(...j);
    n = j.length;
  } while (n === P && all.length < CFG.server.zeilen);
  return all;
}
/* Sync arbeitet immer auf einem festen Satz c={liste,inhalt,gedaechtnis}. Wird währenddessen die Liste gewechselt, bricht er ab. */
const nochOffen = c => {
  if (liste !== c.liste) throw { status: 0 };
};
const seit = y => {
  const ms = Date.parse(y.cur);
  return ms ? "&updated_at=gt." + encodeURIComponent(new Date(ms - CFG.takt.ueberlappung).toISOString()) : "";
};
/* Zeilen vom Server prüfen und entschlüsseln. Unlesbares wird übergangen. */
async function* entschluesseln(rows, l) {
  for (const r of rows) {
    if (!isObj(r) || typeof r.id !== "string" || typeof r.data !== "string" || r.data.length > CFG.server.zeichen)
      continue;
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
function mitServerVergleichen(ids, y) {
  if (!ids.has("mlist")) {
    y.k = {};
    return;
  } /* Liste fehlt dort ganz: alles wieder hochladen */
  const lost = (rid, t) => !ids.has(rid) && rid in y.k && t <= y.k[rid];
  inhalt.items = inhalt.items.filter(i => !lost("i" + i.id, i.t));
  inhalt.stores.filter(s => lost("s" + s.id, s.t || 0)).forEach(s => cutStore(s.id));
  Object.keys(y.k).forEach(k => {
    if (!ids.has(k)) delete y.k[k];
  });
}
/* Zeilen vom Server nach Art sortiert und geprüft. Wirft {gone}, wenn die Liste für alle gelöscht ist.
   gesehen = [Kennung, Zeit] je Zeile, bis = neuester Zeitpunkt des Servers */
async function zeilenPruefen(all, l) {
  const p = { items: [], stores: [], gone: [], ppl: [], learn: [], name: null, gesehen: [], bis: 0 };
  for await (const { rid, k, id, o, t, r } of entschluesseln(all, l)) {
    if (!KENNUNG.test(id) || (!"islp".includes(k) && rid !== "mname" && rid !== "mlist")) continue;
    if (rid === "mlist") {
      if (o.x) throw { gone: { x: o.x, zugang: !!o.r } };
      continue;
    }
    if (t !== Number(r.t)) continue;
    if (k === "i") {
      const i = produkt(id, o);
      if (i) p.items.push({ ...i, ohneMenge: typeof o.q !== "string" });
    } else if (k === "s") {
      if (o.x) p.gone.push([id, t]);
      else if (Array.isArray(o.al)) {
        const s = geschaeft(id, {
          ...o,
          s: o.f,
          aisles: o.al.map(a => (Array.isArray(a) ? { id: a[0], name: a[1], e: a[2] } : null)),
        });
        if (s) p.stores.push(s);
      }
    } else if (k === "l") {
      if (!o.x) p.learn.push([id, o.l, t]);
    } else if (k === "p") p.ppl.push({ id, n: alsText(o.n, GRENZEN.pname), t, ...(o.x ? { x: 1 } : {}) });
    else p.name = { n: alsText(o.n, GRENZEN.lname), t };
    p.gesehen.push([rid, t]);
    p.bis = Math.max(p.bis, Date.parse(r.updated_at) || 0);
  }
  return p;
}
async function holen(c) {
  /* Der Server vergisst Löschvermerke nach 30 Tagen. Nach so langer Pause deshalb alles laden und vergleichen.
     Ebenso einmal nach dem Update auf v 2, weil ältere Versionen die gelernten Gänge übergangen haben. */
  const y = c.gedaechtnis,
    first = !y.cur,
    full = !first && (y.v !== 2 || Date.parse(y.cur) < now() - CFG.frist.vergleich);
  const all = await zeilenLaden(
      c.liste,
      "select=id,data,deleted,t,updated_at" + (full ? "" : seit(y)) + "&order=updated_at.asc,id.asc",
    ),
    p = await zeilenPruefen(all, c.liste);
  nochOffen(c);
  if (full) mitServerVergleichen(new Set(all.map(r => r.id)), y);
  const e = entry(c.liste.k);
  if (p.name && e && p.name.n && p.name.t > e.nt)
    verzeichnisAendern(x => {
      const a = x.l.find(z => z.k === e.k);
      if (a) {
        a.n = p.name.n;
        a.nt = p.name.t;
      }
    });
  const neu = personenUebernehmen(p.ppl, e, first);
  if (p.items.length || p.stores.length || p.gone.length) uebernehmen(p);
  p.learn.forEach(x => gelerntUebernehmen(...x));
  /* Platzhalter-Geschäft einer frisch geteilten Liste entfernen, wenn die Liste eigene Geschäfte hat */
  const sm = first && inhalt.stores.length > 1 && geschaeftMit("sm");
  if (sm && !sm.t && !p.stores.some(s => s.id === "sm")) dropStore("sm");
  if (full || p.gesehen.length) {
    save(true);
    render();
  }
  p.gesehen.forEach(([rid, t]) => {
    y.k[rid] = Math.max(y.k[rid] || 0, t);
  });
  const bis = Math.max(p.bis, Date.parse(y.cur) || 0);
  if (bis) y.cur = new Date(bis).toISOString();
  y.v = 2;
  saveSY(c);
  if (neu.length) joined(neu);
}
/* Personen übernehmen. Gibt die Namen derer zurück, die neu dabei sind. */
function personenUebernehmen(l, e, first) {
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
function uebernehmen(p) {
  const kopie = s => ({ ...s, aisles: s.aisles.map(a => ({ ...a })) });
  /* erst neue Geschäfte übernehmen, dann gelöschte entfernen */
  p.stores.forEach(s => {
    if (!geschaeftMit(s.id) && !(inhalt.gone[s.id] >= s.t) && inhalt.stores.length < GRENZEN.stores)
      inhalt.stores.push(kopie(s));
  });
  p.gone.forEach(([id, t]) => {
    if (!(inhalt.gone[id] >= t)) inhalt.gone[id] = t;
    const s = geschaeftMit(id);
    if (s && t >= (s.t || 0)) cutStore(id);
  });
  p.stores.forEach(r => {
    const s = geschaeftMit(r.id);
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
  const by = new Map(inhalt.items.map(i => [i.id, i]));
  p.items.forEach(({ ohneMenge, ...r }) => {
    const o = by.get(r.id);
    if (o) {
      produktMischen(o, { ...r, v: ohneMenge });
      return;
    }
    platzSchaffen();
    if (inhalt.items.length >= GRENZEN.items) return;
    inhalt.items.push(r);
    by.set(r.id, r);
    if (!r.x) merken(inhalt.hist, r.n);
  });
  /* Produkte gelöschter Geschäfte umziehen. Erst jetzt, sonst würde der Umzug neuere Angaben der anderen überschreiben. */
  inhalt.items.forEach(i => {
    if (!i.x && inhalt.gone[i.s] && !geschaeftMit(i.s)) {
      i.s = inhalt.stores[0].id;
      i.a = gangVermuten(i.n, i.s);
      edited(i);
    }
  });
  doppelteVereinen(new Set(p.items.filter(i => !i.x && !i.d).map(i => i.id)));
}
/* Gleiches Produkt gleichzeitig auf zwei Geräten eingetragen: Alle Geräte behalten denselben Eintrag (kleinste Kennung) */
function doppelteVereinen(neu) {
  const keep = new Map();
  inhalt.items
    .filter(i => !i.x && !i.d)
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .forEach(i => {
      const k = geschaeftVon(i) + "|" + (clean(i.n) || i.n).toLowerCase(),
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
        ...(i.ct < i.t ? { ct: i.ct } : {}),
        ...(i.dt < i.t ? { dt: i.dt } : {}),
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
        al: s.aisles.map(a => [a.id, a.name, ...(a.e ? [a.e] : [])]),
        t: s.t,
        ...(s.nt < s.t ? { nt: s.nt } : {}),
        ...(s.at < s.t ? { at: s.at } : {}),
      },
      s.t,
    ),
  );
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
    if (m) put("p" + e.me, { n: m.n, x: m.x ? 1 : 0, t: m.t }, m.t);
  }
  return w;
}
/* Grenzen der Datenbank, siehe items_guard() in datenbank/schema.sql */
const warum = t => ({ full: /voll/.test(t), neu: /neuen Listen/.test(t) });
async function hochladen(l, ch) {
  const body = [];
  for (const [rid, o, t, del] of ch)
    body.push({ list_id: l.id, id: rid, data: await seal(rid, o, l), deleted: del, t });
  const r = await anfrage(l, "on_conflict=list_id,id", {
    method: "POST",
    headers: { ...kopfzeilen(true, l), Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw { status: r.status, ...warum(await r.text().catch(() => "")) };
}
async function senden(c, w = outbox(c)) {
  for (let x = 0; x < w.length; x += CFG.server.paket) {
    const ch = w.slice(x, x + CFG.server.paket);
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
    n = meinName || "";
  if (m && !m.x && m.n === n && m.t > now() - CFG.frist.gesehen) return false;
  inhalt.ppl[e.me] = { n, t: newer(m && m.t) };
  return true;
}
/* Vergessenes im Wagen verschwindet nach sieben Tagen. Der Zeitstempel rückt nur um eins vor: So gewinnt jede echte
   Änderung, die ein anderes Handy inzwischen gemacht hat. */
function wagenAufraeumen() {
  const l = inhalt.items.filter(i => !i.x && i.d && !geradeAbgehakt.has(i.id) && i.t < now() - CFG.frist.erledigt);
  l.forEach(i => {
    i.x = 1;
    i.t++;
  });
  if (l.length) render();
  return l.length > 0;
}
/* Abgleich-Gedächtnis klein halten: Zeilen, die es hier nicht mehr gibt, braucht es nicht */
function vergessen({ inhalt, gedaechtnis }) {
  const ids = new Set(inhalt.items.map(i => "i" + i.id));
  Object.keys(gedaechtnis.k).forEach(k => {
    if (k[0] === "i" && !ids.has(k)) delete gedaechtnis.k[k];
  });
}
async function sync() {
  if (!liste) {
    return;
  }
  if (laeuft) {
    nochmal = true;
    return;
  }
  const c = { liste, inhalt, gedaechtnis };
  laeuft = true;
  nochmal = false;
  standZeigen();
  try {
    await holen(c);
    const e = entry(c.liste.k),
      old = wagenAufraeumen();
    if ((e && melden(inhalt, e)) || old) save(true);
    const n = await senden(c);
    nochOffen(c);
    netz = "ok";
    letzterAbgleich = dauer();
    vergessen(c);
    if (n) echtzeit.ping();
    if (beigetreten) {
      beigetreten = false;
      toast("„" + lname(entry(aktuell)) + "“ ist jetzt bei deinen Listen", MITTEL);
    }
  } catch (e) {
    if (liste !== c.liste) return;
    if (e && e.gone) {
      await finishDelete(c.liste, e.gone);
      return;
    }
    const s = e && e.status;
    netz =
      e && e.full
        ? "full"
        : e && e.neu
          ? "neu"
          : s === 401 || s === 403
            ? "deny"
            : s === -1 || (s >= 400 && s < 500 && s !== 408 && s !== 429)
              ? "bad"
              : "off";
  }
  laeuft = false;
  standZeigen();
  if (nochmal && liste) setTimeout(sync, 300);
}
/* Nicht geöffnete Listen: noch nicht gesendete Änderungen nachreichen */
async function flushOthers() {
  for (const e of verzeichnis.l.slice()) {
    if (e.k === aktuell) continue;
    if (e.rm) {
      await retire(e);
      continue;
    }
    try {
      const s = load(e.k),
        y = loadSY(e.k),
        m = s.ppl[e.me];
      if (m && !m.x && m.n !== (meinName || "")) {
        melden(s, e);
        speicher.set(speicherListe(e.k), s);
      }
      const c = { liste: { k: e.k, sec: e.sec }, inhalt: s, gedaechtnis: y };
      if (!y.cur || !outbox(c).length) continue;
      const d = await derive(e.sec);
      if (e.k === aktuell) continue;
      c.liste = { k: e.k, sec: e.sec, id: d.id, key: d.key };
      const g = await loeschvermerk(c.liste);
      if (g) {
        await finishDelete(c.liste, g);
        continue;
      }
      await senden(c);
    } catch (x) {}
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
    if (echtzeit.ws || !liste || document.hidden || typeof WebSocket === "undefined") return;
    let ws;
    try {
      ws = new WebSocket(
        CFG.server.url.replace("https", "wss") + "/realtime/v1/websocket?apikey=" + CFG.server.key + "&vsn=1.0.0",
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
      }, CFG.takt.herzschlag);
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
        echtzeit.dt = setTimeout(sync, 150);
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
