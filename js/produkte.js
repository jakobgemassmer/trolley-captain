/* Produkte eintragen, abhaken und löschen, Laufweg lernen */
/* Platz schaffen: Löschvermerke, die der Server schon hat, müssen nicht hier liegen */
function platzSchaffen() {
  if (inhalt.items.length >= GRENZEN.items) {
    const x = inhalt.items.findIndex(i => i.x && gedaechtnis.k["i" + i.id] >= i.t);
    if (x >= 0) inhalt.items.splice(x, 1);
  }
}
const same = (a, b) => (clean(a) || a).toLowerCase() === (clean(b) || b).toLowerCase();
const add = txt => addAll(aufteilen(txt).map(parse));
function addAll(list) {
  const unk = [],
    dup = [],
    s = geschaeftMit(inhalt.sel);
  let full = false;
  list.forEach(({ n, q, o }) => {
    n = alsText(n[0].toUpperCase() + n.slice(1), GRENZEN.name);
    o = alsText(o, GRENZEN.note);
    if (!n) return;
    const old = inhalt.items.find(i => !i.x && !i.d && geschaeftVon(i) === inhalt.sel && same(i.n, n));
    if (!old && inhalt.items.filter(i => !i.x).length >= GRENZEN.items) {
      full = true;
      return;
    }
    merken(inhalt.hist, n);
    if (old) {
      dup.push({ i: old, q: old.q || "", o: old.o || "", u: rueckgaengig([old]) });
      /* Nur eine Notiz dazu, etwa „Brot viel“: Menge bleibt, Notiz kommt dazu */
      const add = o && !(old.o || "").toLowerCase().includes(o.toLowerCase());
      if (add) {
        old.o = alsText(old.o ? old.o + ", " + o : o, GRENZEN.note);
        edited(old);
      }
      const nq = add && !q ? old.q || "" : mengenAddieren(old.q || "", q);
      if (nq !== (old.q || "")) {
        old.q = nq;
        edited(old);
      }
      return;
    }
    /* Liegt es noch vom letzten Einkauf im Wagen, diesen Eintrag wieder öffnen statt einen neuen anzulegen */
    let it = inhalt.items.find(
      i =>
        !i.x &&
        i.d &&
        !geradeAbgehakt.has(i.id) &&
        geschaeftVon(i) === inhalt.sel &&
        same(i.n, n) &&
        i.t < now() - CFG.frist.wiederholt,
    );
    if (it) {
      it.n = n;
      it.d = false;
      if (!s || !hatGang(s, it.a)) it.a = gangVermuten(n, inhalt.sel);
      delete it.q;
      delete it.o;
      edited(it);
      it.dt = it.t;
    } else {
      platzSchaffen();
      const t = now();
      it = { id: uid() + uid(), n, a: gangVermuten(n, inhalt.sel), s: inhalt.sel, d: false, t, ct: t, dt: t };
      inhalt.items.push(it);
    }
    if (q) it.q = q;
    if (o) it.o = o;
    if (s && s.s && s.aisles.length && !it.a) unk.push(it.id);
  });
  if (full) toast("Die Liste ist voll. Leere erst erledigte Produkte.", LANG);
  else if (dup.length) {
    const d = dup[dup.length - 1],
      ch = dup.filter(x => (x.i.q || "") !== x.q || (x.i.o || "") !== x.o);
    hervorgehoben = d.i.id;
    if (dup.length > 1)
      toast(
        dup.length + " Produkte waren schon vorhanden. Angaben ergänzt",
        LANG,
        ch.length
          ? {
              t: "Rückgängig",
              f: () =>
                ch
                  .slice()
                  .reverse()
                  .forEach(x => x.u()),
            }
          : null,
      );
    else if (ch.length)
      toast("Produkt war schon vorhanden. " + ((d.i.q || "") !== d.q ? "Neue Menge: " + d.i.q : "Notiz: " + d.i.o), 0, {
        t: "Rückgängig",
        f: d.u,
      });
    else toast("Produkt war schon vorhanden. Menge: " + d.q);
    setTimeout(() => {
      hervorgehoben = null;
      const r = rowEl(d.i.id);
      if (r) r.firstElementChild.nextElementSibling.classList.remove("hi");
    }, 1800);
  }
  save();
  render();
  if (hervorgehoben) {
    const r = rowEl(hervorgehoben);
    if (r) r.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  if (unk.length) {
    gangFragen = gangFragen.concat(unk);
    if (!document.body.classList.contains("so")) askNext();
  }
}
const alsGeloescht = i => {
  i.x = 1;
  touch(i);
};
/* Löschen mit Rückgängig */
function loeschen(l, msg) {
  if (!l.length) return;
  const u = rueckgaengig(l, true);
  l.forEach(alsGeloescht);
  aufgeklappt = null;
  save();
  render();
  toast(msg || (l.length > 1 ? l.length + " Produkte entfernt" : l[0].n + " gelöscht"), 0, { t: "Rückgängig", f: u });
}
/* Merkt sich Einträge und gibt eine Funktion zurück, die sie wiederherstellt. Der Haken bleibt, wie er dann ist: Den kann
   inzwischen jemand anderes gesetzt haben. Nach dem Löschen (nurX) gilt das auch für Menge und Notiz. */
function rueckgaengig(items, nurX) {
  const c = liste,
    b = items.map(i => ({ ...i }));
  return () => {
    if (liste !== c) return;
    b.forEach(o => {
      const x = inhalt.items.find(y => y.id === o.id);
      if (!x) return;
      if (o.x) x.x = 1;
      else delete x.x;
      touch(x);
      if (nurX) return;
      ["n", "a", "s", "q", "o"].forEach(k => {
        if (o[k] === undefined) delete x[k];
        else x[k] = o[k];
      });
      x.ct = x.t;
    });
    save();
    render();
  };
}
/* Abhaken: bleibt drei Sekunden an seinem Platz, dann rutscht alles gemeinsam nach unten */
let hakenTimer;
/* ---- Laufweg lernen ----
   inhalt.way je Geschäft, nur auf diesem Gerät: c = Gänge des laufenden Einkaufs in der Reihenfolge des Abhakens, ct = letzter Haken,
   l = die letzten Einkäufe, no = abgelehnter Vorschlag */
const laufwegVon = s => inhalt.way[s.id] || (inhalt.way[s.id] = { c: [], ct: 0, l: [], no: "" });
function laufwegMerken(i) {
  const s = geschaeftMit(geschaeftVon(i)),
    g = gangVon(i);
  if (!g) return;
  const w = laufwegVon(s);
  if (w.c.length && now() - w.ct > CFG.frist.einkauf) einkaufBeenden(s);
  if (!w.c.includes(g)) w.c.push(g);
  w.ct = now();
}
/* Einkauf zu Ende: Er zählt ab drei verschiedenen Gängen */
function einkaufBeenden(s) {
  const w = inhalt.way[s.id];
  if (!w) return;
  if (w.c.length > 2) w.l = [...w.l, w.c].slice(-5);
  w.c = [];
}
function laufwegVorschlag(s) {
  const w = s.s && inhalt.way[s.id],
    r =
      w &&
      w.l.length > 2 &&
      laufweg(
        s.aisles.map(a => a.id),
        w.l,
      );
  return r && r.neu.join() !== w.no ? r : null;
}
function laufwegAntwort(yes) {
  const s = inhalt.stores.find(x => (inhalt.view === "all" || inhalt.view === x.id) && laufwegVorschlag(x));
  if (!s) return;
  const w = laufwegVon(s),
    r = laufwegVorschlag(s),
    old = s.aisles.slice(),
    c = liste;
  w.l = [];
  if (!yes) {
    w.no = r.neu.join();
    save(true);
    render();
    return;
  }
  s.aisles = r.neu.map(id => old.find(a => a.id === id));
  sorted(s);
  save();
  render();
  toast(s.name + " ist neu sortiert", 0, {
    t: "Rückgängig",
    f: () => {
      if (liste !== c || geschaeftMit(s.id) !== s) return;
      s.aisles = old;
      w.no = r.neu.join();
      sorted(s);
      save();
      render();
    },
  });
}
function tick(i) {
  i.d = !i.d;
  ticked(i);
  try {
    navigator.vibrate && navigator.vibrate(10);
  } catch (_) {}
  if (i.d) {
    geradeAbgehakt.add(i.id);
    bildschirm.go();
    laufwegMerken(i);
  } else geradeAbgehakt.delete(i.id);
  save();
  render();
  clearTimeout(hakenTimer);
  hakenTimer = setTimeout(settle, CFG.takt.abgehakt);
}
function settle() {
  if (!geradeAbgehakt.size) return;
  if (wischen && wischen.on) {
    hakenTimer = setTimeout(settle, 600);
    return;
  }
  geradeAbgehakt.forEach(id => {
    const r = rowEl(id);
    if (r && aufgeklappt !== id) r.classList.add("lv");
  });
  setTimeout(() => {
    geradeAbgehakt.clear();
    inhalt.stores.forEach(s => {
      if (!inhalt.items.some(i => !i.x && !i.d && geschaeftVon(i) === s.id)) einkaufBeenden(s);
    });
    save(true);
    render();
    if (!sichtbare().some(i => !i.d)) bildschirm.end();
  }, 260);
}
/* Bildschirm beim Einkaufen anlassen: ab dem ersten Haken, bis alles abgehakt ist oder 20 Minuten nichts passiert */
const bildschirm = {
  s: null,
  on: false,
  tm: 0,
  go() {
    bildschirm.on = true;
    clearTimeout(bildschirm.tm);
    bildschirm.tm = setTimeout(bildschirm.end, CFG.takt.bildschirm);
    bildschirm.req();
  },
  async req() {
    if (!bildschirm.on || bildschirm.s || document.hidden || !navigator.wakeLock) return;
    try {
      const l = await navigator.wakeLock.request("screen");
      if (!bildschirm.on || bildschirm.s) {
        l.release();
        return;
      }
      bildschirm.s = l;
      l.addEventListener("release", () => {
        if (bildschirm.s === l) {
          bildschirm.s = null;
          standZeigen();
        }
      });
      standZeigen();
    } catch (e) {}
  },
  end() {
    bildschirm.on = false;
    clearTimeout(bildschirm.tm);
    const l = bildschirm.s;
    bildschirm.s = null;
    if (l) l.release().catch(() => {});
    standZeigen();
  },
};
