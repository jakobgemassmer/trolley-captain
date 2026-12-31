/* Einkaufen im Laden: Einkaufsmodus, große Ansicht, „Gab es nicht“, Bildschirm anlassen */
/* Bildschirm anlassen: ab dem ersten Haken oder im Einkaufsmodus, bis alles abgehakt ist oder lange nichts passiert (TAKT.bildschirm) */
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
        if (bildschirm.s === l) bildschirm.s = null;
      });
    } catch (e) {}
  },
  end() {
    bildschirm.on = false;
    clearTimeout(bildschirm.tm);
    const l = bildschirm.s;
    bildschirm.s = null;
    if (l) l.release().catch(() => {});
  },
};
/* ---- Einkaufsmodus ----
   Große Schrift, der Bildschirm bleibt an, und versehentlich ändern lässt sich nichts: nur abhaken, wischen und Geschäft wechseln.
   Gespeichert ist, wann zuletzt etwas getippt wurde. So überlebt er ein Neuladen, aber nicht bis zum nächsten Einkauf.
   In den Einstellungen gibt es die große Ansicht auch dauerhaft, dann ohne die Sperren. */
let einkaufsmodus = now() - Number(speicher.get(SPEICHERNAMEN.einkauf)) < FRIST.einkauf,
  modusGemerkt = 0;
const grossDauerhaft = () => speicher.get(SPEICHERNAMEN.gross) === "1";
function groesseZeigen() {
  document.body.classList.toggle("ek", einkaufsmodus);
  document.body.classList.toggle("gross", einkaufsmodus || grossDauerhaft());
  $("wg").setAttribute("aria-pressed", einkaufsmodus);
}
function modusMerken() {
  if (dauer() - modusGemerkt < MINUTE && modusGemerkt) return;
  modusGemerkt = dauer();
  speicher.set(SPEICHERNAMEN.einkauf, String(now()));
}
function einkaufsmodusSetzen(an) {
  if (an === einkaufsmodus) return;
  einkaufsmodus = an;
  modusGemerkt = 0;
  aufgeklappt = null;
  if (an) {
    if (document.activeElement) document.activeElement.blur();
    modusMerken();
    bildschirm.go();
  } else {
    speicher.del(SPEICHERNAMEN.einkauf);
    bildschirm.end();
  }
  groesseZeigen();
}
$("wg").onclick = () => {
  coachDone("w");
  einkaufsmodusSetzen(!einkaufsmodus);
  render();
  if (!einkaufsmodus) return toast("Einkaufsmodus aus");
  if (hinweisGesehen("e")) return toast("Einkaufsmodus an. Der Wagen schaltet ihn wieder aus.", MITTEL);
  speicher.set(SPEICHERNAMEN.hinweis + "e", "1");
  toast(
    "Einkaufsmodus: Tippen hakt ab, nach rechts wischen heißt „Gab es nicht“. Der Wagen oben schaltet ihn aus.",
    8e3,
  );
};
addEventListener("pointerdown", () => {
  if (!einkaufsmodus) return;
  modusMerken();
  bildschirm.go();
});
/* ---- „Gab es nicht“ ----
   Die Markierung sehen alle. Sie verschwindet mit „Einkauf abschließen“, spätestens am nächsten Tag. Das Produkt bleibt offen. */
const fehlt = i => fehltHeute(i, now()),
  nochZuHolen = i => !i.d && !fehlt(i);
function fehltSetzen(i, an) {
  i.f = an ? 1 : 0;
  i.t = i.ft = newer(i.t);
}
function gabEsNicht(i, an = !fehlt(i)) {
  const c = liste,
    setzen = x => {
      fehltSetzen(i, x);
      aufgeklappt = null;
      save();
      render();
    };
  setzen(an);
  if (an)
    toast(`„${i.n}“ gab es nicht und bleibt auf der Liste`, 0, {
      t: "Rückgängig",
      f() {
        if (liste === c && fehlt(i)) setzen(false);
      },
    });
}
/* Alles im Wagen weg, Markierungen weg, wieder normale Ansicht */
function einkaufAbschliessen() {
  const c = liste,
    l = sichtbare().filter(fehlt);
  l.forEach(i => fehltSetzen(i, false));
  einkaufsmodusSetzen(false);
  loeschen(imWagen(), "Einkauf abgeschlossen", () => {
    if (liste === c) l.forEach(i => fehltSetzen(i, true));
  });
}
groesseZeigen();
if (einkaufsmodus) bildschirm.go();
