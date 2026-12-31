/* Gemeinsame Helfer und alles, was auf dem Gerät gespeichert wird: die offene Liste (inhalt) und alle Listen dieses Geräts (verzeichnis) */
const $ = id => document.getElementById(id);
const esc = s =>
  String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const uid = () => Math.random().toString(36).slice(2, 9);
const UA = navigator.userAgent || "";
const IOS = /iPhone|iPad|iPod/.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const ANDROID = /Android/.test(UA);
const STANDALONE = !!((window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone);
/* Uhrzeit. uhrFehler = so viel geht die Uhr dieses Geräts falsch, gemessen an der Zeit des Servers (siehe uhrStellen). Bleibt gespeichert,
   damit auch ein Start ohne Netz richtig rechnet. Für kurze Abstände auf diesem Gerät ist dauer() da: Sie springt nie. */
let uhrFehler = 0;
const now = () => Date.now() + uhrFehler,
  dauer = () => performance.now();
/* Neuer Zeitstempel für eine Änderung: immer neuer als der alte, auch wenn die Uhr eines anderen Handys vorgeht */
const newer = t => Math.max(now(), (t || 0) + 1),
  touch = o => {
    o.t = newer(o.t);
  };
/* Produkt: Angaben geändert, Haken geändert. Geschäft: Name geändert, Gänge geändert. Siehe produktMischen() und geschaeftMischen() in kern.js */
const edited = i => {
    i.t = i.ct = newer(i.t);
  },
  ticked = i => {
    i.t = i.dt = newer(i.t);
  },
  renamed = s => {
    s.t = s.nt = newer(s.t);
  },
  sorted = s => {
    s.t = s.at = newer(s.t);
  },
  /* Reihenfolge der Geschäfte geändert: Jedes, das jetzt woanders steht, merkt sich seinen Platz */
  plaetze = l =>
    l.forEach((s, p) => {
      if (s.p === p) return;
      s.p = p;
      s.t = s.pt = newer(s.t);
    });
/* ty = Geschäftstyp, sonst erkennt ihn die App am Namen. Ohne Katalog (erster Start ohne Netz) kommen die Kategorien später dazu. */
const newStoreRow = (name, ty = typVermuten(name) || "supermarkt") => {
  const t = now(),
    aisles = kategorienVon(ty);
  return { id: uid(), name, s: aisles.length ? 1 : 0, aisles, t, nt: t, at: t, ...(katalog.a.length ? { ty } : {}) };
};
/* Speicher des Browsers. Ist er voll oder gesperrt, läuft die App trotzdem weiter. */
const speicher = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  json(k) {
    try {
      return JSON.parse(speicher.get(k));
    } catch (e) {
      return null;
    }
  },
  set(k, v) {
    try {
      const text = typeof v === "string" ? v : JSON.stringify(v);
      if (localStorage.getItem(k) !== text) localStorage.setItem(k, text);
      return true;
    } catch (e) {
      return false;
    }
  },
  del(...l) {
    l.forEach(k => {
      try {
        localStorage.removeItem(k);
      } catch (e) {}
    });
  },
  /* Alles, dessen Name so beginnt */
  leeren(vorn) {
    try {
      speicher.del(...Object.keys(localStorage).filter(k => k.startsWith(vorn)));
    } catch (e) {}
  },
};
uhrFehler = Math.round(Number(speicher.get(SPEICHERNAMEN.uhr))) || 0;
/* Für die Vorschläge merken: [Name, wie oft, {Geschäft: zuletzt}]. Ganze Sätze und Zeilen aus Rezepten sind kein Vorschlag. */
const merkbar = n => n.length <= GRENZEN.merken && n.split(/\s+/).length <= GRENZEN.merkenWoerter;
function merken(h, n, s, t = now(), c = 1) {
  n = clean(n);
  const k = n.toLowerCase();
  if (!k || k in {} || !merkbar(n)) return;
  const [, oft, wann] = h[k] || [n, 0, {}];
  h[k] = [n, oft + c, { ...wann, ...(s ? { [s]: Math.max(wann[s] || 0, t) } : {}) }];
  const ks = Object.keys(h).filter(x => x !== k);
  if (ks.length > GRENZEN.hist) {
    ks.sort((a, b) => h[a][1] - h[b][1]);
    ks.slice(0, 50).forEach(x => delete h[x]);
  }
}
/* inhalt = Daten der offenen Liste. Kurze Feldnamen, weil sie so gespeichert und verschickt werden:
     items = Produkte, siehe produkt() in kern.js   stores = Geschäfte, siehe geschaeft() in kern.js   gone = gelöschte Geschäfte mit Zeit
     rezepte = Rezepte und Vorlagen, siehe rezept() in kern.js
     learn = gelernte Gänge {Geschäft|Produkt: [Gang, Zeit]}   lt = letzte Zeit gelernter Gänge je Geschäft
     hist = früher eingetragen, für Vorschläge, siehe merken()   nie = „Nicht mehr vorschlagen“ {Name: Zeit}, nur auf diesem Gerät
     eigen = nach „Rückgängig“ so eingetragen, wie es getippt war {Text: Zeit}, nur auf diesem Gerät   ppl = Personen   way = Laufweg   kauf, kaufZu = Einkäufe für „Wieder einkaufen“, siehe kaufMerken()   voll = zuletzt alles mit dem Server verglichen   sel, view = Geschäft im Eingabefeld und Filter   ob = erste Frage offen
   liste = Schlüssel und Kennung der offenen Liste, gedaechtnis = was der Server schon hat, aktuell = ihre Kennung im Verzeichnis */
let inhalt = aufbereiten({}),
  offenesGeschaeft = null,
  qrOn = false,
  qrTimer = null;
/* Jede Liste hat eigene Speicherschlüssel. Die erste (vor der Mehrlisten-Version angelegte) behält die alten. */
const speicherListe = k => SPEICHERNAMEN.liste + (k ? "." + k : ""),
  speicherAbgleich = k => SPEICHERNAMEN.abgleich + (k ? "." + k : "");
/* gespeichert = Text der offenen Liste, wie ihn dieser Tab zuletzt gelesen oder geschrieben hat */
let gespeichert = "";
const load = k => ausText(speicher.get(speicherListe(k)));
function ausText(text) {
  let j;
  try {
    j = JSON.parse(text);
  } catch (e) {}
  try {
    return aufbereiten(migrate(isObj(j) ? j : {}));
  } catch (e) {
    return aufbereiten({});
  }
}
function migrate(j) {
  if (!Array.isArray(j.items)) j.items = [];
  if (!Array.isArray(j.stores)) j.stores = platzhalterGeschaeft();
  if (!j.v || j.v < 4) {
    const ga = Array.isArray(j.aisles) ? j.aisles : ALTE_GAENGE.map(([id, name]) => ({ id, name }));
    j.stores.forEach(s => {
      s.aisles = s.s ? ga.map(a => ({ ...a })) : [];
    });
    const liste = isObj(j.learn) ? j.learn : {};
    j.learn = {};
    Object.keys(liste).forEach(k =>
      j.stores.forEach(s => {
        if (s.s) j.learn[s.id + "|" + k] = liste[k];
      }),
    );
    delete j.aisles;
    j.v = 4;
  }
  return j;
}
function aufbereiten(j) {
  const R = {
      v: 4,
      items: [],
      stores: [],
      learn: {},
      lt: {},
      hist: {},
      nie: {},
      eigen: {},
      gone: {},
      ppl: {},
      way: {},
      kauf: {},
      kaufZu: alsZeit(j.kaufZu),
      voll: alsZeit(j.voll),
      ob: j.ob ? 1 : 0,
      rezepte: [],
    },
    seenS = new Set();
  if (isObj(j.ppl))
    Object.keys(j.ppl)
      .slice(0, GRENZEN.ppl)
      .forEach(k => {
        const p = j.ppl[k];
        if (k !== "__proto__" && alsKennung(k) && isObj(p))
          R.ppl[k] = {
            n: alsText(p.n, GRENZEN.pname),
            t: alsZeit(p.t),
            ...(p.x ? { x: 1 } : {}),
            ...(p.g ? { g: 1 } : {}),
          };
      });
  if (isObj(j.gone))
    Object.keys(j.gone)
      .map(k => [alsKennung(k), alsZeit(j.gone[k])])
      .filter(([id]) => id && id !== "__proto__")
      .sort((a, b) => b[1] - a[1])
      .slice(0, GRENZEN.gone)
      .forEach(([id, t]) => {
        R.gone[id] = t;
      }); /* die neuesten bleiben */
  (Array.isArray(j.stores) ? j.stores : []).slice(0, GRENZEN.stores).forEach(s => {
    const g = isObj(s) && geschaeft(s.id, s);
    if (g && !seenS.has(g.id)) {
      seenS.add(g.id);
      R.stores.push(g);
    }
  });
  geschaefteOrdnen(R.stores);
  if (!R.stores.length) R.stores = platzhalterGeschaeft();
  /* Löschvermerke zuletzt: Passt nicht alles hinein, fallen zuerst sie weg */
  const all = (Array.isArray(j.items) ? j.items : []).filter(isObj);
  all
    .filter(i => !i.x)
    .concat(all.filter(i => i.x))
    .slice(0, GRENZEN.items)
    .forEach(i => {
      const p = produkt(i.id, i);
      if (p) R.items.push(p);
    });
  (Array.isArray(j.rezepte) ? j.rezepte : []).slice(0, GRENZEN.rezepte).forEach(x => {
    const r = isObj(x) && rezept(x.id, x);
    if (r) rezeptMischen(R.rezepte, r);
  });
  if (isObj(j.learn))
    Object.keys(j.learn)
      .slice(0, GRENZEN.learn)
      .forEach(k => {
        if (k === "__proto__" || k.length > 200 || k.indexOf("|") < 1) return;
        const e = j.learn[k],
          v = alsKennung(Array.isArray(e) ? e[0] : e);
        if (v) R.learn[k] = [v, Array.isArray(e) ? alsZeit(e[1]) : 0];
      });
  if (isObj(j.lt))
    R.stores.forEach(s => {
      const t = alsZeit(j.lt[s.id]);
      if (t) R.lt[s.id] = t;
    });
  if (isObj(j.hist))
    Object.keys(j.hist)
      .slice(0, GRENZEN.hist)
      .forEach(k => {
        const e = j.hist[k];
        if (k === "__proto__" || !Array.isArray(e)) return;
        const n = alsText(e[0], GRENZEN.name),
          c = Math.min(Math.max(Math.floor(Number(e[1])) || 1, 1), 1e6);
        if (!n) return;
        merken(R.hist, n, "", 0, c);
        const da = R.hist[clean(n).toLowerCase()];
        if (!da) return;
        /* Aus einer Version ohne Zeiten: gilt ab jetzt noch einen Monat in allen Geschäften ("*") */
        if (!isObj(e[2])) da[2]["*"] = now();
        else
          ["*", ...R.stores.map(s => s.id)].forEach(s => {
            const t = Object.hasOwn(e[2], s) ? alsZeit(e[2][s]) : 0;
            if (t) da[2][s] = Math.max(da[2][s] || 0, t);
          });
      });
  else R.items.forEach(i => merken(R.hist, i.n, geschaeftVon(i, R), i.t));
  for (const x of ["nie", "eigen"])
    if (isObj(j[x]))
      Object.keys(j[x])
        .slice(0, GRENZEN.hist)
        .forEach(k => {
          const t = alsZeit(j[x][k]);
          if (t && !(k in {}) && k.length <= GRENZEN.name) R[x][k] = t;
        });
  if (isObj(j.way))
    R.stores.forEach(s => {
      const w = j.way[s.id],
        ids = x => (Array.isArray(x) ? x : []).map(alsKennung).filter(Boolean).slice(0, GRENZEN.aisles);
      if (isObj(w))
        R.way[s.id] = {
          c: ids(w.c),
          ct: alsZeit(w.ct),
          l: (Array.isArray(w.l) ? w.l : []).slice(-LAUFWEG.einkaeufe).map(ids),
          no: alsText(w.no, 1200),
        };
    });
  if (isObj(j.kauf))
    Object.keys(j.kauf)
      .slice(0, GRENZEN.kauf)
      .forEach(k => {
        const e = j.kauf[k],
          n = !(k in {}) && Array.isArray(e) && alsText(e[0], GRENZEN.name),
          z = n ? e.slice(2).map(alsZeit).filter(Boolean).slice(-RHYTHMUS.merken) : [];
        if (z.length) R.kauf[k] = [n, alsKennung(e[1]), ...z];
      });
  const sd = R.stores.some(s => s.id === j.sel);
  R.sel = sd ? j.sel : R.stores[0] ? R.stores[0].id : "";
  R.view = j.view === "all" || R.stores.some(s => s.id === j.view) ? j.view : "all";
  return R;
}
/* ---- Supabase: Ende-zu-Ende-verschlüsselte Synchronisation ---- */
/* gedaechtnis = Gedächtnis des Abgleichs: cur = bis wann geladen, k = zuletzt abgeglichener Stand je Zeile, v = Fassung */
const newSY = () => ({ v: 3, cur: "", k: {} });
let liste = null,
  gedaechtnis = newSY(),
  aktuell = null,
  netz = "",
  laeuft = false,
  nochmal = false,
  syncTimer,
  oeffnungNr = 0,
  letzterAbgleich = 0;
function loadSY(k) {
  const R = newSY();
  const y = speicher.json(speicherAbgleich(k));
  if (isObj(y) && typeof y.cur === "string" && y.cur.length <= 40 && isObj(y.k)) {
    R.cur = y.cur;
    R.v = y.v === 3 ? 3 : 1;
    Object.keys(y.k)
      .slice(0, SERVER.zeilen)
      .forEach(x => {
        if (x !== "__proto__" && /^[ismplr][A-Za-z0-9_-]{1,23}$/.test(x) && Number.isFinite(y.k[x])) R.k[x] = y.k[x];
      });
  }
  return R;
}
/* ---- Verzeichnis der Listen auf diesem Gerät ----
   Eintrag: k = Speicherschlüssel, sec = Geheimnis, n/nt = Name und Zeitstempel, me = eigene Kennung in dieser Liste
   (je Liste verschieden, damit der Server Listen nicht miteinander verknüpfen kann).
   rm = Zugang wurde erneuert, diese alte Fassung muss noch gelöscht werden. weg = hier für alle gelöscht, Rest steht noch aus.
   Vor jeder Änderung wird neu gelesen, damit ein zweiter Tab keine Liste überschreibt. */
function verzeichnisLesen() {
  const j = speicher.json(SPEICHERNAMEN.listen);
  const R = { cur: "", l: [] };
  if (isObj(j) && Array.isArray(j.l)) {
    j.l.slice(0, GRENZEN.lists).forEach(e => {
      if (
        !isObj(e) ||
        typeof e.sec !== "string" ||
        !SCHLUESSEL.test(e.sec) ||
        typeof e.k !== "string" ||
        !/^[a-z0-9]{0,20}$/.test(e.k) ||
        R.l.some(x => x.k === e.k || x.sec === e.sec)
      )
        return;
      R.l.push({
        k: e.k,
        sec: e.sec,
        n: alsText(e.n, GRENZEN.lname),
        nt: alsZeit(e.nt),
        me: alsKennung(e.me) || uid() + uid(),
        ...(e.rm ? { rm: 1 } : {}),
        ...(e.weg ? { weg: 1 } : {}),
      });
    });
    R.cur = typeof j.cur === "string" ? j.cur : "";
  }
  return R;
}
function verzeichnisAendern(fn) {
  verzeichnis = verzeichnisLesen();
  fn(verzeichnis);
  const ok = speicher.set(SPEICHERNAMEN.listen, verzeichnis);
  if (!ok) toast("Speichern nicht möglich");
  return ok;
}
let verzeichnis = verzeichnisLesen(),
  NEWVER = false,
  CNEW = false;
if (!verzeichnis.l.length) {
  const s0 = speicher.get(SPEICHERNAMEN.alt) || "";
  if (SCHLUESSEL.test(s0)) {
    verzeichnisAendern(x => {
      x.l.push({ k: "", sec: s0, n: "", nt: 0, me: uid() + uid() });
      x.cur = "";
    });
    NEWVER = true;
  }
}
const lists = () => verzeichnis.l.filter(e => !e.rm);
const entry = k => verzeichnis.l.find(e => e.k === k) || null;
const lname = e => (e && e.n) || TEXTE.liste;
/* Eigener Name. null = noch nie gefragt, "" = ohne Namen */
let meinName = speicher.get(SPEICHERNAMEN.name);
if (meinName !== null) meinName = alsText(meinName, GRENZEN.pname);
{
  const e = lists().find(e => e.k === verzeichnis.cur) || lists()[0];
  if (e) {
    aktuell = e.k;
    gedaechtnis = loadSY(aktuell);
    inhalt = load(aktuell);
    gespeichert = speicher.get(speicherListe(aktuell)) || "";
  }
}
/* Das Gedächtnis darf nie mehr behaupten, als wirklich auf dem Gerät liegt: Passte der Inhalt zuletzt nicht in den Speicher
   (ungesichert), bleibt es beim alten Stand und die App lädt das Fehlende beim nächsten Start noch einmal. */
const ungesichert = new WeakSet();
const saveSY = c => {
  if (entry(c.liste.k) && !ungesichert.has(c.gedaechtnis)) speicher.set(speicherAbgleich(c.liste.k), c.gedaechtnis);
};
/* Eine Liste auf dem Gerät ablegen. bekannt = Text, wie ihn dieser Tab zuletzt gelesen oder geschrieben hat: Hat ein anderer Tab
   inzwischen gespeichert, kommt sein Stand erst dazu. Gibt den neuen Text zurück oder "", wenn der Speicher voll oder gesperrt ist. */
function ablegen(k, j, y, bekannt) {
  const da = speicher.get(speicherListe(k));
  if (da && da !== bekannt) vereinen(j, ausText(da), y);
  kaeufeMerken(j);
  /* Löschvermerke nach 30 Tagen vergessen, aber erst wenn der Server sie hat */
  const lim = now() - FRIST.geloescht;
  j.items = j.items.filter(i => !i.x || i.t > lim || !(y.k["i" + i.id] >= i.t));
  j.rezepte = j.rezepte.filter(r => !r.x || r.t > lim || !(y.k["r" + r.id] >= r.t));
  const text = JSON.stringify(j);
  const ok = speicher.set(speicherListe(k), text);
  if (ok) ungesichert.delete(y);
  else ungesichert.add(y);
  return ok ? text : "";
}
/* Die geöffnete Liste speichern und, wenn sich etwas geändert hat, gleich senden (clean = nichts zu senden) */
function save(clean) {
  if (aktuell === null || !entry(aktuell)) return;
  const text = ablegen(aktuell, inhalt, gedaechtnis, gespeichert);
  if (text) gespeichert = text;
  else toast("Speichern nicht möglich");
  if (!clean) {
    nochmal = true;
    if (liste) {
      clearTimeout(syncTimer);
      syncTimer = setTimeout(sync, TAKT.sammeln);
    }
  }
}
/* ---- Zwei Tabs mit derselben Liste ----
   Jeder Tab hält die Liste im Kopf und speichert sie als Ganzes. Hat ein anderer Tab inzwischen gespeichert, wird sein Stand
   übernommen. Gibt zurück, ob dieser Tab etwas weiß, das im Speicher noch fehlt, oder null, wenn dort nichts Neues steht. */
function tabHolen() {
  const text = speicher.get(speicherListe(aktuell));
  if (!text || text === gespeichert) return null;
  gespeichert = text;
  return vereinen(inhalt, ausText(text), gedaechtnis);
}
/* Hat der andere Tab nach langer Pause alles mit dem Server verglichen, fehlt in seinem Stand, was inzwischen gelöscht ist. Dieser Tab
   hat es noch im Kopf und darf es nicht zurückbringen. Das gilt nur für Altes, das der Server schon kannte (y). */
function geloeschtesUebernehmen(inhalt, o, y) {
  const weg = (art, meine, seine) => {
    const da = new Set(seine.map(x => x.id));
    return meine.filter(x => !da.has(x.id) && y.k[art + x.id] >= x.t && x.t < o.voll - FRIST.vergleich).map(x => x.id);
  };
  const items = new Set(weg("i", inhalt.items, o.items));
  inhalt.items = inhalt.items.filter(i => !items.has(i.id));
  const rezepte = new Set(weg("r", inhalt.rezepte, o.rezepte));
  inhalt.rezepte = inhalt.rezepte.filter(r => !rezepte.has(r.id));
  weg("s", inhalt.stores, o.stores).forEach(id => cutStore(id, inhalt));
}
/* Nimmt den Stand o in inhalt auf. y = was der Server von inhalt schon hat, wenn o von einem anderen Tab kommt */
function vereinen(inhalt, o, y) {
  if (y && o.voll > inhalt.voll) geloeschtesUebernehmen(inhalt, o, y);
  inhalt.voll = Math.max(inhalt.voll, o.voll);
  const mehr = (meine, seine) => {
    const t = new Map(seine.map(x => [x.id, x.t]));
    return meine.some(x => !(t.get(x.id) >= x.t));
  };
  const items = new Map(inhalt.items.map(i => [i.id, i]));
  o.items.forEach(i => {
    const da = items.get(i.id);
    if (da) produktMischen(da, i);
    else inhalt.items.push(i);
  });
  Object.keys(o.gone).forEach(id => {
    if (!(inhalt.gone[id] >= o.gone[id])) inhalt.gone[id] = o.gone[id];
  });
  o.stores.forEach(s => {
    const da = geschaeftMit(s.id, inhalt);
    if (da) geschaeftMischen(da, s);
    else if (!(inhalt.gone[s.id] >= s.t) && s.t) inhalt.stores.push(s);
  });
  geschaefteOrdnen(inhalt.stores);
  inhalt.stores.filter(s => inhalt.gone[s.id] >= s.t).forEach(s => cutStore(s.id, inhalt));
  if (inhalt.stores.length > 1 && geschaeftMit("sm", inhalt) && !geschaeftMit("sm", inhalt).t)
    cutStore("sm", inhalt); /* Platzhalter */
  Object.keys(o.ppl).forEach(id => {
    if (!inhalt.ppl[id] || o.ppl[id].t > inhalt.ppl[id].t) inhalt.ppl[id] = o.ppl[id];
  });
  Object.keys(o.learn).forEach(k => {
    if (!inhalt.learn[k] || o.learn[k][1] > inhalt.learn[k][1]) inhalt.learn[k] = o.learn[k];
  });
  Object.keys(o.lt).forEach(id => {
    inhalt.lt[id] = Math.max(inhalt.lt[id] || 0, o.lt[id]);
  });
  Object.keys(o.hist).forEach(k => {
    const da = inhalt.hist[k],
      [n, c, wann] = o.hist[k];
    if (!da) inhalt.hist[k] = o.hist[k];
    else {
      if (c > da[1]) inhalt.hist[k] = [n, c, da[2]];
      Object.keys(wann).forEach(s => {
        inhalt.hist[k][2][s] = Math.max(inhalt.hist[k][2][s] || 0, wann[s]);
      });
    }
  });
  for (const x of ["nie", "eigen"])
    Object.keys(o[x]).forEach(k => {
      inhalt[x][k] = Math.max(inhalt[x][k] || 0, o[x][k]);
    });
  Object.keys(o.way).forEach(id => {
    if (!inhalt.way[id] || o.way[id].ct > inhalt.way[id].ct) inhalt.way[id] = o.way[id];
  });
  Object.keys(o.kauf).forEach(k => {
    if (!inhalt.kauf[k] || o.kauf[k].at(-1) > inhalt.kauf[k].at(-1)) inhalt.kauf[k] = o.kauf[k];
  });
  inhalt.kaufZu = Math.max(inhalt.kaufZu, o.kaufZu);
  if (!o.ob) inhalt.ob = 0;
  o.rezepte.forEach(r => rezeptMischen(inhalt.rezepte, r));
  return mehr(inhalt.items, o.items) || mehr(inhalt.stores, o.stores) || mehr(inhalt.rezepte, o.rezepte);
}
const geschaeftMit = (id, j = inhalt) => j.stores.find(s => s.id === id);
const geschaeftVon = (i, j = inhalt) => (geschaeftMit(i.s, j) ? i.s : j.stores[0] ? j.stores[0].id : "");
const sichtbare = () => inhalt.items.filter(i => !i.x && (inhalt.view === "all" || geschaeftVon(i) === inhalt.view));
