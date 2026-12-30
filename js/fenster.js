/* Fenster von unten: öffnen, schließen, eine Ebene zurück, Knöpfe verteilen. Die Fenster selbst liegen in js/fenster/
   Unterseiten öffnet weiter(). Der Pfeil links, die Zurück-Geste und Escape gehen eine Ebene zurück, das x schließt alles. */
/* stapel = Fenster darunter, jeweils die Funktion, die es wieder zeichnet */
let stapel = [],
  vorherFokus = null;
const HINTERGRUND = ["header", ".pr", "#tabs", "#ib", "#sik", "#list", ".bar", "#start"];
const fensterOffen = () => document.body.classList.contains("so");
/* ---- Verlauf des Browsers ----
   Jede Ebene hat einen eigenen Eintrag, damit die Zurück-Geste genau eine Ebene schließt. eintraege = so viele sind es gerade,
   eigenes = Die App geht selbst zurück und wartet noch auf den Browser. */
let eintraege = 0,
  eigenes = false,
  verlaufUhr = 0;
const ebenen = () => (fensterOffen() ? stapel.length + 1 : 0);
function verlaufAngleichen() {
  if (eigenes) return;
  while (eintraege < ebenen())
    try {
      history.pushState({ tc: eintraege + 1 }, "");
      eintraege++;
    } catch (e) {
      return;
    }
  /* Kurz warten: Oft öffnet sich gleich das nächste Fenster */
  clearTimeout(verlaufUhr);
  if (eintraege > ebenen())
    verlaufUhr = setTimeout(() => {
      const weg = ebenen() - eintraege;
      if (weg >= 0) return;
      eigenes = true;
      history.go(weg);
    }, FENSTER.zurueck);
}
addEventListener("popstate", () => {
  eintraege = (isObj(history.state) && Number(history.state.tc)) || 0;
  if (eigenes) {
    eigenes = false;
    setHash();
  } else if (eintraege < ebenen()) {
    fixHash();
    let f = closeSheet;
    if (eintraege) while (stapel.length >= eintraege) f = stapel.pop();
    f();
  }
  verlaufAngleichen();
});
/* Unterseite öffnen. f zeichnet sie, her zeichnet beim Zurückgehen das jetzige Fenster wieder */
function weiter(f, her) {
  stapel.push(her);
  f();
  $("sh").scrollTop = 0;
}
/* Eine Ebene zurück, von der obersten aus schließt sich das Fenster */
function zurueck() {
  const f = stapel.pop();
  if (f) f();
  else closeSheet();
}
/* Fenster zeichnen. h beginnt mit der Überschrift <h2>, daneben stehen Zurück und Schließen. */
function sheet(h) {
  qrOn = false;
  clearTimeout(qrTimer);
  scanner.stop();
  const s = $("sh"),
    neu = !fensterOffen();
  s.innerHTML =
    '<div class="gz"><div class="grab"></div></div>' +
    h.replace(
      /^<h2>.*?<\/h2>/s,
      t =>
        `<div class="ko">${stapel.length ? `<button id="zr" aria-label="Zurück">${ICONS.left}</button>` : ""}${t}<button id="zu" aria-label="Schließen">${ICONS.x}</button></div>`,
    );
  s.style.transform = "";
  if (neu) {
    vorherFokus = document.activeElement;
    s.scrollTop = 0;
    document.body.classList.add("so");
    HINTERGRUND.forEach(q => {
      const e = document.querySelector(q);
      if (e) e.inert = true;
    });
    coachOff();
  }
  verlaufAngleichen();
  if (!s.contains(document.activeElement)) s.focus({ preventScroll: true });
}
/* Steht dieses Element noch in einem offenen Fenster? Nach dem Warten auf das Netz fragen, bevor sich etwas ändert */
const nochOffen = e => fensterOffen() && $("sh").contains(e);
function closeSheet() {
  stapel = [];
  if (!fensterOffen()) return;
  document.body.classList.remove("so");
  if (namensfrage) {
    namensfrage = false;
    sync();
  }
  scanner.stop();
  neuesGeschaeftOffen = false;
  emojisOffen = knoepfeOffen = null;
  HINTERGRUND.forEach(q => {
    const e = document.querySelector(q);
    if (e) e.inert = false;
  });
  $("sh").style.transform = "";
  if (qrOn) {
    qrOn = false;
    clearTimeout(qrTimer);
    setTimeout(() => {
      if (!qrOn && !fensterOffen()) $("sh").innerHTML = "";
    }, FENSTER.leeren);
  }
  if (vorherFokus && vorherFokus.focus && document.contains(vorherFokus) && vorherFokus !== document.body)
    vorherFokus.focus({ preventScroll: true });
  vorherFokus = null;
  setHash();
  setTimeout(coachList, FENSTER.hinweis);
  setTimeout(restSheet, FENSTER.leeren);
  verlaufAngleichen();
}
/* Nach „Zurück“ kann in der Adresse noch eine früher geöffnete Liste stehen */
function fixHash() {
  const s = parseSecret(location.hash);
  if (!s || verzeichnis.l.some(e => e.sec === s) || !liste) setHash();
}
/* Fenster am Griff nach unten ziehen */
let griff = null;
$("sh").addEventListener("pointerdown", e => {
  if (e.target.closest(".gz, .ko") && !e.target.closest("button") && !e.button) {
    griff = { y: e.clientY, d: 0, id: e.pointerId };
    try {
      $("sh").setPointerCapture(e.pointerId);
    } catch (_) {}
    $("sh").classList.add("drag");
  }
});
$("sh").addEventListener("pointermove", e => {
  if (griff && e.pointerId === griff.id) {
    griff.d = Math.max(0, e.clientY - griff.y);
    $("sh").style.transform = "translateY(" + griff.d + "px)";
  }
});
const griffLos = () => {
  if (!griff) return;
  const d = griff.d;
  griff = null;
  $("sh").classList.remove("drag");
  $("sh").style.transform = "";
  if (d > FENSTER.ziehen) closeSheet();
};
$("sh").addEventListener("pointerup", griffLos);
$("sh").addEventListener("pointercancel", griffLos);
addEventListener("keydown", e => {
  if (e.key === "Escape" && fensterOffen()) zurueck();
});
$("ov").onclick = closeSheet;
/* Zeile mit Symbol, Titel und Erklärung */
const zeile = (id, ic, t, s, cl = "") =>
  `<button class="lr ${cl}" id="${id}"><span class="le">${ic}</span><span class="lt"><b>${t}</b><small>${esc(s)}</small></span></button>`;
/* Jedes Fenster meldet seine Knöpfe selbst an: „ok“ = Knopf mit id="ok", „.lo“ = Knopf mit data-lo="…".
   EINGABE = was die Eingabetaste im Feld mit dieser id macht */
const TIPP = {},
  EINGABE = {};
$("sh").onclick = e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id && TIPP[b.id]) {
    TIPP[b.id]();
    return;
  }
  for (const k in b.dataset)
    if (TIPP["." + k]) {
      TIPP["." + k](b.dataset[k], b);
      return;
    }
};
$("sh").onkeydown = e => {
  const f = e.key === "Enter" && e.target && EINGABE[e.target.id];
  if (f) {
    e.preventDefault();
    f();
  }
};
Object.assign(TIPP, { ok: closeSheet, zu: closeSheet, zr: zurueck, qok: zurueck });
