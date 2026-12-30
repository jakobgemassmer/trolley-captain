/* Fenster: Geschäfte auswählen und bearbeiten, Gänge ordnen */
/* neuesGeschaeftOffen = Feld für ein neues Geschäft offen, emojiPlatz = gewählter Platz bei den Emojis, gewaehlteGeschaefte = gewählte Geschäfte der ersten Frage */
let neuesGeschaeftOffen = false,
  emojisOffen = null,
  knoepfeOffen = null,
  emojiPlatz = 0,
  gewaehlteGeschaefte = [];
/* Erste Frage einer neuen Liste: Welche Geschäfte? (sobald der Katalog da ist) */
function ersteFrage() {
  if (!liste || !inhalt.ob || !katalog.s.length || fensterOffen()) return;
  geschaefteFrageSheet();
}
function geschaefteFrageSheet() {
  const gr = new Map();
  katalog.s.forEach(e => {
    if (!gr.has(e[1])) gr.set(e[1], []);
    gr.get(e[1]).push(e);
  });
  const own = gewaehlteGeschaefte.filter(n => !storeCat(n));
  const chip = n =>
    `<button class="chip${gewaehlteGeschaefte.includes(n) ? " on" : ""}" data-ob="${esc(n)}">${esc(n)}</button>`;
  sheet(
    `<h2>Welche Geschäfte besuchst du regelmäßig?</h2><p class="hint">Tippe alle an, die du nutzt. Weitere kannst du später jederzeit hinzufügen.</p>` +
      [...gr]
        .map(([g, l]) => `<p class="obg">${esc(g)}</p><div class="chips">${l.map(e => chip(e[0])).join("")}</div>`)
        .join("") +
      (own.length ? `<p class="obg">Eigene</p><div class="chips">${own.map(chip).join("")}</div>` : "") +
      `<div class="ar"><input id="obn" placeholder="Anderes Geschäft" autocomplete="off" aria-label="Anderes Geschäft"><button class="gb" id="oba">Hinzufügen</button></div>` +
      `<button class="fin" id="obk">${gewaehlteGeschaefte.length ? `Fertig (${gewaehlteGeschaefte.length})` : "Fertig"}</button><button class="skip" id="obs">Später</button>`,
  );
}
/* Eigenes Geschäft aus dem Textfeld dazunehmen */
function geschaefteFrageEigenes() {
  const v = alsText($("obn").value, GRENZEN.sname);
  if (v) {
    const e = storeCat(v),
      n = e ? e[0] : v;
    if (!gewaehlteGeschaefte.includes(n)) gewaehlteGeschaefte.push(n);
  }
  geschaefteFrageSheet();
}
function geschaefteFrageFertig() {
  if (gewaehlteGeschaefte.length) {
    const old = inhalt.stores.filter(s => s.id === "sm" && !inhalt.items.some(i => !i.x && geschaeftVon(i) === "sm"));
    gewaehlteGeschaefte.slice(0, GRENZEN.stores).forEach(n => {
      if (
        !inhalt.stores.some(s => vergleichsform(s.name) === vergleichsform(n)) &&
        inhalt.stores.length < GRENZEN.stores
      )
        inhalt.stores.push(newStoreRow(n));
    });
    old.forEach(s => {
      if (inhalt.stores.length > 1) {
        inhalt.gone[s.id] = newer(s.t);
        dropStore(s.id);
      }
    });
    inhalt.sel = inhalt.stores[0].id;
  }
  inhalt.ob = 0;
  gewaehlteGeschaefte = [];
  save();
  render();
  closeSheet();
  coachList();
}
function storeSug(q) {
  const k = vergleichsform(q),
    have = new Set(inhalt.stores.map(s => vergleichsform(s.name)));
  const fit = ([n, , ...more], f) => [n, ...more].some(x => f(vergleichsform(x)));
  let l = katalog.s.filter(e => !fit(e, x => have.has(x)));
  if (k) {
    const top = l.filter(e => fit(e, x => x.startsWith(k)));
    l = top.concat(l.filter(e => !top.includes(e) && fit(e, x => x.includes(k))));
  }
  return l
    .slice(0, 8)
    .map(e => `<button class="chip sc" data-ns="${esc(e[0])}">${esc(e[0])}</button>`)
    .join("");
}
function newStore(n) {
  n = alsText(n, GRENZEN.sname);
  if (!n) return toast("Bitte einen Namen eingeben");
  const e = storeCat(n);
  if (e) n = e[0];
  if (inhalt.stores.some(s => vergleichsform(s.name) === vergleichsform(n))) return toast(n + " gibt es schon");
  if (inhalt.stores.length >= GRENZEN.stores) return toast("Höchstens " + GRENZEN.stores + " Geschäfte");
  inhalt.stores.push(newStoreRow(n));
  neuesGeschaeftOffen = false;
  save();
  render();
  geschaefteSheet();
}
function geschaefteSheet() {
  const m = inhalt.stores.length;
  sheet(
    `<h2>Geschäfte</h2><p class="hint">Mit dem Kompass-Schalter werden die Produkte eines Geschäfts nach Gängen sortiert. Die Reihenfolge der Gänge stellst du für jedes Geschäft einzeln ein.</p>${inhalt.stores.map(s => `<div class="ar sr" data-s="${esc(s.id)}"><input value="${esc(s.name)}" aria-label="Name des Geschäfts"><button data-g="1"${s.s ? "" : ' class="off"'} aria-pressed="${s.s ? "true" : "false"}" aria-label="Nach Gängen sortieren">${ICONS.cmp}</button>${s.s ? `<button data-e="1" class="gb">Gänge ›</button>` : ""}<button data-m="x" aria-label="Geschäft löschen"${m > 1 ? "" : " disabled"}>${ICONS.x}</button></div>`).join("")}${neuesGeschaeftOffen ? `<div class="nsb"><input class="fi" id="nsn" placeholder="Name, z. B. REWE" autocomplete="off" aria-label="Name des neuen Geschäfts"><div class="chips" id="nss">${storeSug("")}</div><button class="add2" id="nsa">Hinzufügen</button></div>` : `<button class="add2" id="ns">+ Neues Geschäft</button>`}`,
  );
  if (neuesGeschaeftOffen) {
    const x = $("nsn");
    if (x && x.focus) x.focus();
  }
}
/* Gänge eines Geschäfts. Offen ist höchstens eins: die Emojis eines Gangs (emojisOffen) oder seine Knöpfe hinter dem Griff (knoepfeOffen) */
function aisleSheet(id) {
  offenesGeschaeft = id;
  const s = geschaeftMit(id);
  if (!s) return zurueck(); /* inzwischen von jemand anderem gelöscht */
  const n = s.aisles.length;
  const zeile = (a, x) => {
    const tx = splitName(a.name)[1],
      em = emojisOffen === a.id,
      h = knoepfeOffen === a.id;
    return (
      `<div class="gw" data-a="${esc(a.id)}"><div class="ar gg"><button class="em${em ? " on" : ""}" data-em="1" aria-label="Emojis von ${esc(tx)} ändern" aria-expanded="${em}">${signHtml(signOf(a))}</button><input value="${esc(tx)}" aria-label="Name des Gangs"><button class="hd" data-h="1" aria-label="${esc(tx)} verschieben oder löschen" aria-expanded="${h}">${ICONS.grip}</button></div>` +
      (h
        ? `<div class="ar gt"><button data-m="-1"${x ? "" : " disabled"}>${ICONS.up}Nach oben</button><button data-m="1"${x < n - 1 ? "" : " disabled"}>${ICONS.dn}Nach unten</button><button data-m="x" aria-label="Gang löschen">${ICONS.x}Löschen</button></div>`
        : "") +
      (em ? emoPanel(a) : "") +
      `</div>`
    );
  };
  sheet(
    `<h2>Gänge: ${esc(s.name)}</h2><p class="hint">So läufst du durch ${esc(s.name)}. Halte den Griff rechts und zieh den Gang an seinen Platz. Ein Tipp darauf zeigt weitere Knöpfe.</p><div id="gl">${s.aisles.map(zeile).join("")}</div><button class="add2" id="na">+ Neuen Gang hinzufügen</button><button class="add2" id="nd">Standard-Gänge ergänzen</button>`,
  );
}
/* Emojis eines Gangs ändern: oben fertige Sets, darunter jeden der drei Plätze einzeln */
function emoPanel(a) {
  if (!katalogIndex.emo.length)
    return `<div class="emg"><p>Emojis werden geladen, sobald die App online ist.</p></div>`;
  const tx = splitName(a.name)[1],
    now = signOf(a),
    sets = emoSets(tx),
    p = emoPool(tx);
  const alle = [
    ...new Set([...p, ...katalogIndex.emo.map(x => x[0]), ...katalogIndex.idee.flatMap(x => x[2].split(" "))]),
  ];
  return (
    `<div class="emg">${sets.length ? `<p>Passende Sets</p><div class="set">${sets.map(l => `<button data-set="${esc(l.join(" "))}" class="${l.join() === now.join() ? "on" : ""}" aria-label="${esc(l.join(" "))}">${signHtml(l)}</button>`).join("")}</div>` : ""}` +
    `<p>Einzeln tauschen</p><div class="set">${[0, 1, 2].map(x => `<button data-sl="${x}" class="${x === emojiPlatz ? "on" : ""}" aria-pressed="${x === emojiPlatz}" aria-label="Platz ${x + 1}: ${esc(now[x] || "leer")}">${emojiHtml(now[x] || "＋")}</button>`).join("")}</div>` +
    `<div class="all" tabindex="0" role="group" aria-label="Emojis">${alle.map(e => `<button data-pe="${esc(e)}">${emojiHtml(e)}</button>`).join("")}</div></div>`
  );
}
const openAisle = () => {
  const s = geschaeftMit(offenesGeschaeft);
  return s && s.aisles.find(a => a.id === emojisOffen);
};
/* Emojis übernehmen. l = Liste aus einem Set, sonst kommt e auf den gewählten Platz */
function emoSet(l, e) {
  const s = geschaeftMit(offenesGeschaeft),
    a = openAisle();
  if (!a) return;
  if (!l) {
    l = signOf(a).slice();
    l[Math.min(emojiPlatz, l.length)] = e;
    emojiPlatz = (emojiPlatz + 1) % 3;
  }
  if (emojisPruefen(l.join(" "))) {
    setSign(a, l);
    sorted(s);
    save();
    render();
  }
  emoDraw();
}
/* Neu zeichnen, ohne dass die Auswahl nach oben springt */
function emoDraw() {
  const y = $("sh").querySelector(".all"),
    top = y && y.scrollTop;
  aisleSheet(offenesGeschaeft);
  const z = $("sh").querySelector(".all");
  if (z) z.scrollTop = top;
}
/* Neuer Gang: passende Vorschläge beim Tippen, sonst ein eigener Name */
function newAisleSheet() {
  const s = geschaeftMit(offenesGeschaeft);
  if (!s) return zurueck();
  emojisOffen = knoepfeOffen = null;
  sheet(
    `<h2>Neuer Gang</h2><p class="hint">Für ${esc(s.name)}. Du kannst ihn danach an seinen Platz ziehen.</p><input class="fi" id="ann" placeholder="Name, z. B. Käsetheke" maxlength="${GRENZEN.gangtext}" autocomplete="off" enterkeyhint="done" aria-label="Name des Gangs"><div id="ans">${aisleSug("")}</div><button class="skip" id="anx">Abbrechen</button>`,
  );
  $("sh").scrollTop = 0;
  $("ann").focus();
}
function aisleSug(q) {
  q = alsText(q, GRENZEN.gangtext);
  const s = geschaeftMit(offenesGeschaeft),
    da = aislesWith(q, s),
    l = aisleIdeas(q, s),
    b = (n, e, own) =>
      `<button class="lr" data-an="${esc(n)}"><span class="le">${signHtml(e)}</span><span class="lt"><b>${esc(own ? "„" + n + "“ hinzufügen" : n)}</b></span></button>`;
  const namen = [...l.map(x => x[0]), ...s.aisles.map(a => splitName(a.name)[1])],
    eigen = q && !namen.some(n => vergleichsform(n) === vergleichsform(q)),
    p = emoPool(q);
  return (
    da
      .map(
        a =>
          `<button class="lr" data-ad="${esc(a.id)}"><span class="le">${signHtml(signOf(a))}</span><span class="lt"><b>${esc(splitName(a.name)[1])}</b><small>Gibt es bei ${esc(s.name)} schon</small></span></button>`,
      )
      .join("") +
    l.map(x => b(x[0], x[2].split(" ").slice(0, 3))).join("") +
    (eigen
      ? (l.length || da.length ? `<p class="fl">Oder eigener Name</p>` : "") +
        b(q, p.length > 2 ? p.slice(0, 3) : ["🛒"], true)
      : "")
  );
}
/* Zu einem vorhandenen Gang springen, mit offenen Knöpfen zum Verschieben */
function aisleShow(id) {
  knoepfeOffen = id;
  zurueck();
  const z = [...$("gl").children].find(x => x.dataset.a === id);
  if (z) z.scrollIntoView({ block: "center" });
}
function aisleAdd(n) {
  const s = geschaeftMit(offenesGeschaeft),
    a = { id: uid(), name: "" };
  n = alsText(n, GRENZEN.gangtext);
  if (!s) return;
  if (!n) {
    $("ann").focus();
    return toast("Bitte einen Namen eingeben");
  }
  if (s.aisles.some(x => vergleichsform(splitName(x.name)[1]) === vergleichsform(n)))
    return toast(n + " gibt es schon");
  const [em, tx] = splitName(n),
    p = emoPool(tx);
  if (em) a.name = n;
  else setSign(a, p.length > 2 ? p.slice(0, 3) : ["🛒"], n);
  s.aisles.push(a);
  sorted(s);
  save();
  render();
  zurueck();
  $("gl").lastElementChild.scrollIntoView({ block: "center" });
}
/* ---- Gang am Griff ziehen ----
   Der gezogene Gang bleibt im Dokument stehen und wird nur verschoben gezeichnet, die Nachbarn rücken um ihn herum. Sonst
   verliert der Browser den Finger. */
let ziehen = null,
  ziehEnde = -1000;
/* Abstand zu seinem Platz. Weiter als bis zum ersten und letzten Gang geht es nicht. */
function ziehAbstand(d) {
  const g = $("gl"),
    y = d.el.offsetTop,
    min = g.offsetTop - y;
  return Math.max(
    min,
    Math.min(min + g.offsetHeight - d.el.offsetHeight, d.y - d.y0 + $("sh").scrollTop - d.s0 - (y - d.t0)),
  );
}
function ziehBewegen(d) {
  if (!d.on) {
    if (Math.abs(d.y - d.y0) < 5) return;
    d.on = true;
    d.el.classList.add("dr");
    $("sh")
      .querySelectorAll(".emg,.gt")
      .forEach(x => x.remove());
    emojisOffen = knoepfeOffen = null;
    d.t0 = d.el.offsetTop;
    d.s0 = $("sh").scrollTop;
    d.y0 = d.y;
    ziehRollen(d);
  }
  /* Getauscht wird, sobald der Gang gut zur Hälfte beim Nachbarn ist */
  const h = d.el.offsetHeight,
    mid = () => d.el.offsetTop + ziehAbstand(d) + h / 2,
    half = x => x.offsetTop + x.offsetHeight / 2;
  let x;
  while ((x = d.el.previousElementSibling) && mid() - h * ZIEHEN.tausch <= half(x)) d.el.after(x);
  while ((x = d.el.nextElementSibling) && mid() + h * ZIEHEN.tausch >= half(x)) d.el.before(x);
  d.el.style.transform = "translateY(" + ziehAbstand(d) + "px)";
}
/* Am Rand des Fensters weiterrollen, auf jedem Bildschirm gleich schnell. zeit = Zeitpunkt des letzten Bildes */
function ziehRollen(d, zeit = dauer()) {
  if (ziehen !== d) return;
  const jetzt = dauer(),
    weit = Math.min(jetzt - zeit, ZIEHEN.bild) * ZIEHEN.tempo;
  const r = $("sh").getBoundingClientRect(),
    v = d.y < r.top + ZIEHEN.rand ? -1 : d.y > Math.min(r.bottom, innerHeight) - ZIEHEN.rand ? 1 : 0,
    o = $("sh").scrollTop;
  if (v) {
    $("sh").scrollTop += v * Math.max(1, Math.round(weit));
    if ($("sh").scrollTop !== o) ziehBewegen(d);
  }
  requestAnimationFrame(() => ziehRollen(d, jetzt));
}
$("sh").addEventListener("pointerdown", e => {
  const h = e.target.closest(".hd");
  if (!h || e.button) return;
  const el = h.closest(".gw");
  ziehen = { id: e.pointerId, el, y: e.clientY, y0: e.clientY, s0: $("sh").scrollTop, t0: el.offsetTop, on: false };
  try {
    h.setPointerCapture(e.pointerId);
  } catch (_) {}
});
$("sh").addEventListener("pointermove", e => {
  if (ziehen && e.pointerId === ziehen.id) {
    ziehen.y = e.clientY;
    ziehBewegen(ziehen);
  }
});
const ziehFertig = e => {
  const d = ziehen;
  if (!d || e.pointerId !== d.id) return;
  ziehen = null;
  if (!d.on) return;
  ziehEnde = dauer();
  const s = geschaeftMit(offenesGeschaeft);
  if (!s || !d.el.isConnected) return;
  if (e.type === "pointerup") {
    const o = [...$("gl").children].map(x => x.dataset.a),
      at = a => {
        const x = o.indexOf(a.id);
        return x < 0 ? o.length : x;
      },
      neu = s.aisles.slice().sort((a, b) => at(a) - at(b));
    if (neu.some((a, x) => a !== s.aisles[x])) {
      s.aisles = neu;
      sorted(s);
      save();
      render();
    }
  }
  aisleSheet(offenesGeschaeft);
};
$("sh").addEventListener("pointerup", ziehFertig);
$("sh").addEventListener("pointercancel", ziehFertig);
/* Mit der Tastatur: Pfeiltasten auf dem Griff */
$("sh").addEventListener("keydown", e => {
  const m = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (m && e.target.dataset.h) {
    e.preventDefault();
    aisleMove(m, e.target.closest(".gw").dataset.a, "[data-h]");
  }
});
/* Geschäft entfernen: Produkte wandern ins erste verbleibende Geschäft */
function dropStore(id, j = inhalt) {
  if (!cutStore(id, j)) return;
  const f = j.stores[0].id;
  j.items.forEach(i => {
    if (i.s === id) {
      i.s = f;
      i.a = gangVermuten(i.n, f, j);
      edited(i);
    }
  });
}
/* Nur das Geschäft selbst entfernen, wenn es jemand anderes gelöscht hat */
function cutStore(id, j = inhalt) {
  const x = j.stores.findIndex(s => s.id === id);
  if (x < 0 || j.stores.length < 2) return false;
  j.stores.splice(x, 1);
  if (!geschaeftMit(j.sel, j)) j.sel = j.stores[0].id;
  if (j.view !== "all" && !geschaeftMit(j.view, j)) j.view = "all";
  return true;
}
/* Sortierung nach Gängen ein und aus. Beim ersten Mal kommen die Standard-Gänge dazu. */
function sortToggle(s) {
  s.s = s.s ? 0 : 1;
  sorted(s);
  const first = s.s && !s.aisles.length;
  if (first) s.aisles = standardGaenge();
  save();
  render();
  if (first) gaengeOeffnen(s.id);
  else geschaefteSheet();
}
function storeDel(s) {
  const x = inhalt.stores.indexOf(s),
    u = rueckgaengig(inhalt.items.filter(i => !i.x && geschaeftVon(i) === s.id)),
    bk = { ...s },
    c = liste;
  inhalt.gone[s.id] = newer(s.t);
  dropStore(s.id);
  save();
  render();
  geschaefteSheet();
  toast(bk.name + " entfernt", 0, {
    t: "Rückgängig",
    f: () => {
      if (liste !== c || geschaeftMit(bk.id)) return;
      delete inhalt.gone[bk.id];
      bk.t = newer(bk.t + 1);
      inhalt.stores.splice(x, 0, bk);
      if (inhalt.lt[bk.id]) inhalt.lt[bk.id] = newer(bk.t);
      u();
      if ($("sh").querySelector(".sr")) geschaefteSheet();
    },
  });
}
/* m = x löscht den Gang, -1 und 1 verschieben ihn. Danach steht der Fokus wieder auf demselben Knopf. */
function aisleMove(m, id, f = `[data-m="${m}"]`) {
  const s = geschaeftMit(offenesGeschaeft),
    l = s ? s.aisles : [],
    x = l.findIndex(a => a.id === id),
    y = x + Number(m);
  if (x < 0) return aisleSheet(offenesGeschaeft);
  if (m === "x") l.splice(x, 1);
  else {
    if (!l[y]) return;
    [l[x], l[y]] = [l[y], l[x]];
  }
  sorted(s);
  save();
  render();
  aisleSheet(offenesGeschaeft);
  const g = [...$("gl").children].find(e => e.dataset.a === id),
    b = g && (g.querySelector(f + ":not(:disabled)") || g.querySelector("[data-h]"));
  if (b) {
    b.focus({ preventScroll: true });
    g.scrollIntoView({ block: "nearest" });
  }
}
const gaengeOeffnen = id => {
  emojisOffen = knoepfeOffen = null;
  weiter(() => aisleSheet(id), geschaefteSheet);
};
const storeAt = b => geschaeftMit(b.closest(".sr").dataset.s);
Object.assign(TIPP, {
  ".ob": n => {
    const x = gewaehlteGeschaefte.indexOf(n);
    if (x < 0) gewaehlteGeschaefte.push(n);
    else gewaehlteGeschaefte.splice(x, 1);
    geschaefteFrageSheet();
  },
  oba: geschaefteFrageEigenes,
  obk: geschaefteFrageFertig,
  obs() {
    const s = geschaeftMit("sm");
    if (s && !s.aisles.length) {
      s.aisles = startGaenge(s.name);
      s.s = 1;
      sorted(s);
    }
    inhalt.ob = 0;
    gewaehlteGeschaefte = [];
    save();
    render();
    closeSheet();
    coachList();
  },
  ms() {
    neuesGeschaeftOffen = false;
    weiter(geschaefteSheet, menuSheet);
  },
  ns() {
    neuesGeschaeftOffen = true;
    geschaefteSheet();
  },
  ".ns": newStore,
  nsa() {
    newStore($("nsn").value);
  },
  ".e": (_, b) => gaengeOeffnen(b.closest(".sr").dataset.s),
  ".g": (_, b) => {
    const s = storeAt(b);
    if (s) sortToggle(s);
    else geschaefteSheet();
  },
  ".m": (m, b) => {
    const a = b.closest(".gw");
    if (a) aisleMove(m, a.dataset.a);
    else {
      const s = storeAt(b);
      if (s) storeDel(s);
      else geschaefteSheet();
    }
  },
  na() {
    const s = geschaeftMit(offenesGeschaeft);
    if (s && s.aisles.length >= GRENZEN.aisles) toast("Höchstens " + GRENZEN.aisles + " Gänge");
    else weiter(newAisleSheet, () => aisleSheet(offenesGeschaeft));
  },
  anx: zurueck,
  ".an": aisleAdd,
  ".ad": aisleShow,
  nd() {
    const s = geschaeftMit(offenesGeschaeft);
    if (!s) return zurueck();
    standardGaenge().forEach(a => {
      if (!hatGang(s, a.id) && s.aisles.length < GRENZEN.aisles) s.aisles.push(a);
    });
    sorted(s);
    save();
    render();
    aisleSheet(offenesGeschaeft);
  },
  ".em": (_, b) => {
    const id = b.closest(".gw").dataset.a;
    emojisOffen = emojisOffen === id ? null : id;
    knoepfeOffen = null;
    emojiPlatz = 0;
    aisleSheet(offenesGeschaeft);
  },
  ".h": (_, b) => {
    if (dauer() - ziehEnde < WISCHEN.sperre) return;
    const id = b.closest(".gw").dataset.a;
    knoepfeOffen = knoepfeOffen === id ? null : id;
    emojisOffen = null;
    aisleSheet(offenesGeschaeft);
  },
  ".set": t => {
    emoSet(t.split(" "));
  },
  ".sl": x => {
    emojiPlatz = Number(x);
    emoDraw();
  },
  ".pe": e => emoSet(null, e),
});
Object.assign(EINGABE, {
  obn: geschaefteFrageEigenes,
  nsn: TIPP.nsa,
  ann() {
    aisleAdd($("ann").value);
  },
});
$("sh").onchange = e => {
  const sr = e.target.closest(".sr");
  if (sr) {
    const s = geschaeftMit(sr.dataset.s);
    if (s) {
      const n = alsText(e.target.value, GRENZEN.sname);
      if (n) {
        const c = storeCat(n);
        s.name = c && vergleichsform(c[0]) === vergleichsform(n) ? c[0] : n;
        renamed(s);
        save();
        render();
        geschaefteSheet();
      }
    }
    return;
  }
  const r = e.target.closest(".gw"),
    s = geschaeftMit(offenesGeschaeft),
    a = r && s && s.aisles.find(x => x.id === r.dataset.a),
    tx = a && alsText(e.target.value, GRENZEN.gangtext);
  if (!tx) return;
  const alt = signOf(a).join();
  renameAisle(a, tx);
  sorted(s);
  save();
  render();
  if (emojisOffen === a.id || signOf(a).join() !== alt) aisleSheet(offenesGeschaeft);
};
$("sh").oninput = e => {
  const t = e.target;
  if (t.id === "nsn") $("nss").innerHTML = storeSug(t.value);
  if (t.id === "ann") $("ans").innerHTML = aisleSug(t.value);
};
