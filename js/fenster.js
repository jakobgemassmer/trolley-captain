/* Fenster von unten: öffnen, schließen, Knöpfe verteilen. Die Zurück-Geste schließt das Fenster statt der App.
   Die Fenster selbst liegen in js/fenster/ */
let verlaufEintrag = false,
  eigenesZurueck = false,
  eintragNachholen = false,
  vorherFokus = null;
const HINTERGRUND = ["header", ".pr", "#tabs", "#ib", "#sik", "#list", ".bar", "#start"];
const verlaufMerken = () => {
  if (!verlaufEintrag)
    try {
      history.pushState({ tc: 1 }, "");
      verlaufEintrag = true;
    } catch (e) {}
};
function sheet(h) {
  qrOn = false;
  clearTimeout(qrTimer);
  scanner.stop();
  const s = $("sh"),
    neu = !document.body.classList.contains("so");
  s.innerHTML = '<div class="gz"><div class="grab"></div></div>' + h;
  s.style.transform = "";
  if (neu) {
    vorherFokus = document.activeElement;
    s.scrollTop = 0;
    document.body.classList.add("so");
    HINTERGRUND.forEach(q => {
      const e = document.querySelector(q);
      if (e) e.inert = true;
    });
    if (eigenesZurueck) eintragNachholen = true;
    else verlaufMerken();
    coachOff();
  }
  if (!s.contains(document.activeElement)) s.focus({ preventScroll: true });
}
/* Steht dieses Element noch in einem offenen Fenster? Nach dem Warten auf das Netz fragen, bevor sich etwas ändert */
const nochOffen = e => document.body.classList.contains("so") && $("sh").contains(e);
function closeSheet() {
  if (!document.body.classList.contains("so")) return;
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
      if (!qrOn && !document.body.classList.contains("so")) $("sh").innerHTML = "";
    }, FENSTER.leeren);
  }
  if (vorherFokus && vorherFokus.focus && document.contains(vorherFokus) && vorherFokus !== document.body)
    vorherFokus.focus({ preventScroll: true });
  vorherFokus = null;
  setHash();
  setTimeout(coachList, FENSTER.hinweis);
  setTimeout(restSheet, FENSTER.leeren);
  setTimeout(() => {
    if (verlaufEintrag && !document.body.classList.contains("so")) {
      verlaufEintrag = false;
      eigenesZurueck = true;
      history.back();
    }
  }, FENSTER.zurueck);
}
addEventListener("popstate", () => {
  const own = eigenesZurueck,
    so = document.body.classList.contains("so");
  eigenesZurueck = false;
  if (own) {
    setHash();
    if (eintragNachholen) {
      eintragNachholen = false;
      if (so) verlaufMerken();
    }
    return;
  }
  if (so && verlaufEintrag) {
    verlaufEintrag = false;
    fixHash();
    gangFragen = [];
    closeSheet();
  }
});
/* Nach „Zurück“ kann in der Adresse noch eine früher geöffnete Liste stehen */
function fixHash() {
  const s = parseSecret(location.hash);
  if (!s || verzeichnis.l.some(e => e.sec === s) || !liste) setHash();
}
/* Fenster am Griff nach unten ziehen */
let griff = null;
$("sh").addEventListener("pointerdown", e => {
  if (e.target.closest(".gz") && !e.button) {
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
  if (d > FENSTER.ziehen) {
    gangFragen = [];
    closeSheet();
  }
};
$("sh").addEventListener("pointerup", griffLos);
$("sh").addEventListener("pointercancel", griffLos);
addEventListener("keydown", e => {
  if (e.key === "Escape" && document.body.classList.contains("so")) {
    gangFragen = [];
    closeSheet();
  }
});
$("ov").onclick = () => {
  gangFragen = [];
  closeSheet();
};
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
Object.assign(TIPP, { ok: closeSheet, qok: closeSheet });
