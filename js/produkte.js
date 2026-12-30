/* Produkte eintragen, abhaken und löschen, Laufweg lernen */
/* Platz schaffen: Löschvermerke, die der Server schon hat, müssen nicht hier liegen */
function platzSchaffen({ inhalt, gedaechtnis }) {
  if (inhalt.items.length >= GRENZEN.items) {
    const x = inhalt.items.findIndex(i => i.x && gedaechtnis.k["i" + i.id] >= i.t);
    if (x >= 0) inhalt.items.splice(x, 1);
  }
}
/* Getipptes eintragen. Zwei Produkte ohne Komma trennt die App gleich, ab drei zeigt sie erst, was sie verstanden hat. */
function add(txt) {
  const l = eingabeLesen(txt);
  if (l.some(p => p.teile > 2)) pasteSheet(l, txt);
  else addAll(l);
}
/* Produkte eintragen. l = [{n, q, o}] aus parse() oder eingabeLesen(), wohin = Kennung des Geschäfts */
function addAll(l, wohin = inhalt.sel) {
  const schonDa = [],
    anders = [];
  let voll = false;
  l.forEach(({ n, q, o, roh, teile, tipp }) => {
    n = alsText(n[0].toUpperCase() + n.slice(1), GRENZEN.name);
    o = alsText(o, GRENZEN.note);
    if (!n) return;
    const da = inhalt.items.find(i => !i.x && !i.d && geschaeftVon(i) === wohin && same(i.n, n));
    if (!da && inhalt.items.filter(i => !i.x).length >= GRENZEN.items) {
      voll = true;
      return;
    }
    merken(inhalt.hist, n, wohin);
    vorschlagErlauben(n);
    const vorher = da && { ...ergaenzen(da, q, o), als: n },
      i = da || neuerEintrag(n, q, o, wohin);
    if (da) schonDa.push(vorher);
    if (tipp || teile > 1) anders.push({ i, vorher, roh, tipp, wohin });
  });
  save();
  if (voll) toast("Die Liste ist voll. Leere erst erledigte Produkte.", LANG);
  else if (anders.length) andersMelden(anders);
  else if (schonDa.length) schonDaMelden(schonDa);
  render();
  const zeile = hervorgehoben && rowEl(hervorgehoben);
  if (zeile) zeile.scrollIntoView({ block: "center", behavior: "smooth" });
}
/* Steht schon auf der Liste: Menge und Notiz ergänzen. Nur eine Notiz dazu, etwa „Brot viel“, lässt die Menge, wie sie ist. */
function ergaenzen(i, q, o) {
  const vorher = { i, q: i.q || "", o: i.o || "", zurueck: rueckgaengig([i]) },
    notiz = o && !vorher.o.toLowerCase().includes(o.toLowerCase()),
    menge = notiz && !q ? vorher.q : mengenAddieren(vorher.q, q);
  if (notiz) i.o = alsText(vorher.o ? vorher.o + ", " + o : o, GRENZEN.note);
  if (menge) i.q = menge;
  vorher.neu = (i.q || "") !== vorher.q || (i.o || "") !== vorher.o;
  if (vorher.neu) edited(i);
  return vorher;
}
/* Wer das Produkt eingetragen hat und wann */
function vonMir(i) {
  const e = entry(aktuell);
  if (e) i.w = e.me;
  i.e = now();
}
/* Neu eintragen. Liegt das Produkt noch vom letzten Einkauf im Wagen, wird dieser Eintrag wieder geöffnet. */
function neuerEintrag(n, q, o, wohin) {
  const s = geschaeftMit(wohin);
  let i = inhalt.items.find(
    i =>
      !i.x &&
      i.d &&
      !geradeAbgehakt.has(i.id) &&
      geschaeftVon(i) === wohin &&
      same(i.n, n) &&
      i.t < now() - FRIST.wiederholt,
  );
  if (i) {
    i.n = n;
    i.d = false;
    if (!s || !hatGang(s, i.a)) i.a = gangVermuten(n, wohin);
    vonMir(i);
    delete i.q;
    delete i.o;
    edited(i);
    i.dt = i.t;
  } else {
    platzSchaffen({ inhalt, gedaechtnis });
    const t = now();
    i = { id: uid() + uid(), n, a: gangVermuten(n, wohin), s: wohin, d: false, t, ct: t, dt: t };
    vonMir(i);
    inhalt.items.push(i);
  }
  if (q) i.q = q;
  if (o) i.o = o;
  return i;
}
/* Diese Texte künftig nicht mehr berichtigen oder trennen */
const soGewollt = l =>
  l.forEach(t => {
    inhalt.eigen[clean(t).toLowerCase()] = inhalt.eigen[clean(parse(t).n).toLowerCase()] = now();
  });
/* Meldung, wenn die App etwas berichtigt oder getrennt hat. „Rückgängig“ trägt es so ein, wie es getippt war, und merkt sich das. */
function andersMelden(l) {
  const c = liste,
    [{ i, tipp, vorher }] = l,
    menge = vorher && vorher.neu && i.q ? ". Neue Menge: " + i.q : "";
  toast(
    l.length === 1 && tipp ? `„${tipp}“ als „${i.n}“ eingetragen` + menge : l.length + " Produkte eingetragen",
    LANG,
    {
      t: "Rückgängig",
      f() {
        if (liste !== c) return;
        l.forEach(({ i, vorher }) => {
          if (vorher) vorher.zurueck();
          else alsGeloescht(i);
        });
        const roh = [...new Set(l.map(x => x.roh))];
        soGewollt(roh);
        addAll(roh.map(parse), l[0].wohin);
      },
    },
  );
}
/* Meldung zu Produkten, die schon auf der Liste standen, und das letzte davon kurz hervorheben */
function schonDaMelden(l) {
  const { i, q } = l[l.length - 1],
    neu = l.filter(x => x.neu),
    /* „Karotten“ getippt, „Möhren“ steht da */
    was =
      l.length === 1 && grundform(l[0].als) !== grundform(i.n)
        ? `„${i.n}“ steht schon da. `
        : "Produkt war schon vorhanden. ",
    zurueck = neu.length ? { t: "Rückgängig", f: () => neu.reverse().forEach(x => x.zurueck()) } : null;
  if (l.length > 1) toast(l.length + " Produkte waren schon vorhanden. Angaben ergänzt", LANG, zurueck);
  else if (zurueck) toast(was + ((i.q || "") !== q ? "Neue Menge: " + i.q : "Notiz: " + i.o), LANG, zurueck);
  else toast(was + "Menge: " + q);
  hervorgehoben = i.id;
  setTimeout(() => {
    hervorgehoben = null;
    const r = rowEl(i.id);
    if (r) r.querySelector(".it").classList.remove("hi");
  }, TAKT.hervor);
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
  if (w.c.length && now() - w.ct > FRIST.einkauf) einkaufBeenden(s);
  if (!w.c.includes(g)) w.c.push(g);
  w.ct = now();
}
/* Einkauf zu Ende: Er zählt ab drei verschiedenen Gängen */
function einkaufBeenden(s) {
  const w = inhalt.way[s.id];
  if (!w) return;
  if (w.c.length >= LAUFWEG.gaenge) w.l = [...w.l, w.c].slice(-LAUFWEG.einkaeufe);
  w.c = [];
}
function laufwegVorschlag(s) {
  const w = s.s && inhalt.way[s.id],
    r =
      w &&
      w.l.length >= LAUFWEG.gleich &&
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
/* ---- Wieder einkaufen ----
   Merkt sich, was im Wagen liegt, egal wer es abgehakt hat. Läuft vor jedem Speichern, Bekanntes zählt nicht noch einmal. */
function kaeufeMerken(j) {
  j.items
    .filter(i => i.d)
    .sort((a, b) => a.dt - b.dt)
    .forEach(i => kaufMerken(j.kauf, i.n, geschaeftVon(i, j), i.dt));
}
/* Haken wieder weg: Das war kein Einkauf */
function kaufVergessen(i) {
  const k = clean(i.n).toLowerCase(),
    e = inhalt.kauf[k];
  if (!Array.isArray(e) || e.at(-1) !== i.dt) return;
  e.pop();
  if (e.length < 3) delete inhalt.kauf[k];
}
/* Regelmäßig Gekauftes, das wieder fällig ist und nicht auf der Liste steht, das Überfälligste zuerst. Es zählen ganze Tage,
   sonst entschiede die Reihenfolge beim Abhaken. Nicht während des Einkaufs. */
function wiederEinkaufen() {
  const jetzt = now(),
    da = new Set(inhalt.items.filter(i => !i.x && !i.d).map(i => schluessel(i.n)));
  if (jetzt - inhalt.kaufZu < FRIST.ausgeblendet) return [];
  if (sichtbare().some(i => i.d && jetzt - i.dt < FRIST.einkauf)) return [];
  return Object.entries(inhalt.kauf)
    .map(([k, [n, s, ...z]]) => {
      const tage = da.has(schluessel(n)) || inhalt.nie[k] ? 0 : rhythmus(z, jetzt);
      return {
        k,
        n,
        s: geschaeftMit(s) ? s : inhalt.sel,
        tage,
        faellig: tage && Math.round((jetzt - z.at(-1)) / TAG) / tage,
      };
    })
    .filter(x => x.tage && (inhalt.view === "all" || inhalt.view === x.s))
    .sort((a, b) => b.faellig - a.faellig || a.n.localeCompare(b.n, "de"))
    .slice(0, GRENZEN.vorschlaege);
}
function tick(i) {
  if (i.d) kaufVergessen(i);
  i.d = !i.d;
  ticked(i);
  try {
    navigator.vibrate && navigator.vibrate(10);
  } catch (_) {}
  if (i.d) {
    merken(inhalt.hist, i.n, geschaeftVon(i), i.dt, 0);
    geradeAbgehakt.add(i.id);
    bildschirm.go();
    laufwegMerken(i);
  } else geradeAbgehakt.delete(i.id);
  save();
  render();
  clearTimeout(hakenTimer);
  hakenTimer = setTimeout(settle, TAKT.abgehakt);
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
/* Bildschirm beim Einkaufen anlassen: ab dem ersten Haken, bis alles abgehakt ist oder lange nichts passiert (TAKT.bildschirm) */
const bildschirm = {
  s: null,
  on: false,
  tm: 0,
  go() {
    bildschirm.on = true;
    clearTimeout(bildschirm.tm);
    bildschirm.tm = setTimeout(bildschirm.end, TAKT.bildschirm);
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
