/* Fenster: Geschäfte auswählen und bearbeiten, Kategorien ordnen */
/* emojisOffen = Kategorie mit offener Emoji-Auswahl, knoepfeOffen = Zeile mit offenen Knöpfen hinter dem Griff,
   neuerTyp = im Fenster für ein neues Geschäft angetippt, namenAendern = Feld für den Namen offen,
   gewaehlteGeschaefte = gewählte Geschäfte der ersten Frage */
let emojisOffen = null,
  knoepfeOffen = null,
  neuerTyp = "",
  namenAendern = false,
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
      `<div class="ar"><input id="obn" placeholder="Anderes Geschäft" autocomplete="off" aria-label="Anderes Geschäft"><button class="gb" id="oba">Hinzufügen</button></div><div class="chips" id="obv"></div>` +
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
/* Bekannte Geschäfte, die zum Getippten passen, ohne die vorhandenen. Ab drei Buchstaben auch vertippt: „Decatl“, „Rosman“ */
function geschaeftIdeen(q, da = inhalt.stores.map(s => s.name)) {
  const k = vergleichsform(q),
    have = new Set(da.map(vergleichsform)),
    fehler = k.length < 3 ? 0 : k.length < 5 ? 1 : k.length < 8 ? 1.5 : 2;
  const passt = e => {
    const l = [e[0], ...e.slice(2)].map(vergleichsform);
    if (l.some(x => have.has(x))) return 9;
    return Math.min(
      ...l.map(x => (x.startsWith(k) ? 0 : x.includes(k) ? 0.5 : fehler ? Math.max(1, abstand(k, x, 2, true)) : 9)),
    );
  };
  return katalog.s
    .map(e => [passt(e), e[0]])
    .filter(x => x[0] <= Math.max(fehler, 0.5))
    .sort((a, b) => a[0] - b[0])
    .map(x => x[1]);
}
const ideenHtml = (l, art) => l.map(n => `<button class="chip" data-${art}="${esc(n)}">${esc(n)}</button>`).join("");
/* ---- Geschäftstyp wählen ----
   Die üblichen zuerst. zuerst = passt zum getippten Namen und springt nach vorn. */
const UEBLICH = ["supermarkt", "drogerie", "biomarkt", "getraenke", "baeckerei", "baumarkt", "moebel", "apotheke"];
function typenHtml(an, zuerst) {
  const l = [...new Set([zuerst, ...UEBLICH, ...katalogIndex.typen.map(t => t.id)])].map(typMit).filter(Boolean),
    t = typMit(an),
    k = t ? t.kat.map(x => x.n) : [];
  return (
    `<div class="tyg" role="group" aria-label="Typ">${l.map(t => `<button data-ty="${t.id}" aria-pressed="${t.id === an}"><i aria-hidden="true">${t.e}</i>${esc(t.n)}</button>`).join("")}</div>` +
    `<button class="tyo" data-ty="${OHNE_KATEGORIEN}" aria-pressed="${an === OHNE_KATEGORIEN}">Ohne Kategorien</button>` +
    `<p class="hint">${t ? `Kategorien: ${esc(k.slice(0, 4).join(", "))}${k.length > 4 ? ` und ${k.length - 4} weitere` : ""}` : "Schlichte Liste, Neues steht oben. Gut für Läden, in denen du nur wenig kaufst."}</p>`
  );
}
function neuesGeschaeftSheet() {
  neuerTyp = "";
  sheet(
    `<h2>Neues Geschäft</h2><label class="fl" for="nsn">Name</label><input class="fi" id="nsn" placeholder="z. B. REWE" maxlength="${GRENZEN.sname}" autocomplete="off" enterkeyhint="done"><div class="chips" id="nss"></div><p class="fl">Typ</p><div id="nst"></div><button class="fin" id="nsa">Hinzufügen</button>`,
  );
  neuesGeschaeftZeigen();
  $("nsn").focus();
}
function neuesGeschaeftZeigen() {
  const n = $("nsn").value.trim(),
    l = geschaeftIdeen(n).slice(0, n ? 5 : 6),
    typ = n && typVermuten(n);
  $("nss").innerHTML = ideenHtml(storeCat(n) ? [] : l, "ns");
  $("nst").innerHTML = typenHtml(neuerTyp || typ || "supermarkt", typ);
}
function newStore(n) {
  n = alsText(n, GRENZEN.sname);
  if (!n) {
    $("nsn").focus();
    return toast("Bitte einen Namen eingeben");
  }
  const e = storeCat(n);
  if (e) n = e[0];
  if (inhalt.stores.some(s => vergleichsform(s.name) === vergleichsform(n))) return toast(n + " gibt es schon");
  if (inhalt.stores.length >= GRENZEN.stores) return toast("Höchstens " + GRENZEN.stores + " Geschäfte");
  inhalt.stores.push(newStoreRow(n, neuerTyp || undefined));
  save();
  render();
  zurueck();
  if ($("gl")) $("gl").lastElementChild.scrollIntoView({ block: "nearest" });
}
/* Griff einer Zeile und die Knöpfe dahinter. x = Platz, n = wie viele es gibt */
const griffHtml = (name, offen) =>
  `<button class="hd" data-h="1" aria-label="${esc(name)} verschieben oder löschen" aria-expanded="${offen}">${ICONS.grip}</button>`;
const knoepfeHtml = (x, n, was, fest) =>
  `<div class="ar gt"><button data-m="-1"${x ? "" : " disabled"}>${ICONS.up}Nach oben</button><button data-m="1"${x < n - 1 ? "" : " disabled"}>${ICONS.dn}Nach unten</button><button data-m="x" aria-label="${was} löschen"${fest ? " disabled" : ""}>${ICONS.x}Löschen</button></div>`;
/* Alle Geschäfte: Name, darunter klein die Kategorien */
function geschaefteSheet() {
  const n = inhalt.stores.length;
  const zeile = (s, x) => {
    const h = knoepfeOffen === s.id,
      k = s.s ? s.aisles.map(a => splitName(a.name)[1] || a.name).join(", ") : "Ohne Kategorien";
    return `<div class="gw" data-a="${esc(s.id)}"><div class="ar gg"><button class="lad" data-e="1"><b>${esc(s.name)}</b><small>${esc(k)}</small></button>${griffHtml(s.name, h)}</div>${h ? knoepfeHtml(x, n, "Geschäft", n < 2) : ""}</div>`;
  };
  sheet(
    `<h2>Geschäfte</h2><p class="hint">Tippe auf ein Geschäft, um Name und Kategorien zu ändern. Am Griff rechts ziehst du es an seinen Platz.</p><div id="gl" data-art="geschaefte">${inhalt.stores.map(zeile).join("")}</div><button class="add2" id="ns">+ Neues Geschäft</button>`,
  );
}
/* Ein Geschäft: Name, Typ und Kategorien. Offen ist höchstens eins: die Emojis einer Kategorie oder die Knöpfe hinter ihrem Griff */
function ladenSheet(id) {
  offenesGeschaeft = id;
  const s = geschaeftMit(id);
  if (!s) return zurueck(); /* inzwischen von jemand anderem gelöscht */
  const n = s.aisles.length,
    typ = s.s && typMit(typVon(s));
  const zeile = (a, x) => {
    const tx = splitName(a.name)[1],
      em = emojisOffen === a.id,
      h = knoepfeOffen === a.id;
    return `<div class="gw" data-a="${esc(a.id)}"><div class="ar gg"><button class="ez${em ? " on" : ""}" data-em="1" aria-label="Emoji von ${esc(tx)} ändern" aria-expanded="${em}">${zeichenHtml(zeichenVon(a))}</button><input value="${esc(tx)}" maxlength="${GRENZEN.gangtext}" autocomplete="off" enterkeyhint="done" aria-label="Name der Kategorie">${griffHtml(tx, h)}</div>${h ? knoepfeHtml(x, n, "Kategorie") : ""}${em ? emoPanel(a) : ""}</div>`;
  };
  sheet(
    `<h2>Geschäft</h2>` +
      (namenAendern
        ? `<div class="ar"><input class="fi" id="lnn" value="${esc(s.name)}" maxlength="${GRENZEN.sname}" autocomplete="off" enterkeyhint="done" aria-label="Name des Geschäfts"><button class="gb" id="lno">Fertig</button></div>`
        : `<button class="lna" id="lnb" aria-label="Name ${esc(s.name)} ändern"><b>${esc(s.name)}</b>${ICONS.pen}</button>`) +
      `<div class="ar lty"><span>Typ: <b>${esc(typ ? typ.n : "Ohne Kategorien")}</b></span><button class="gb" id="tya">Ändern</button></div>` +
      (s.s
        ? `<p class="fl">Kategorien, in der Reihenfolge deines Wegs durch den Laden</p><div id="gl" data-art="kategorien">${s.aisles.map(zeile).join("")}</div><button class="add2" id="na">+ Neue Kategorie</button>${fehlende(s).length ? `<button class="skip" id="nd">Fehlende Kategorien ergänzen</button>` : ""}`
        : `<p class="hint">Dieses Geschäft ist eine schlichte Liste, Neues steht oben. Kategorien bekommt es, wenn du einen Typ wählst.</p>`),
  );
}
const fehlende = s => kategorienVon(typVon(s)).filter(k => !hatGang(s, k.id));
function geschaeftUmbenennen() {
  const s = geschaeftMit(offenesGeschaeft),
    n = alsText($("lnn").value, GRENZEN.sname),
    c = storeCat(n);
  namenAendern = false;
  if (s && n && n !== s.name) {
    s.name = c && vergleichsform(c[0]) === vergleichsform(n) ? c[0] : n;
    renamed(s);
    save();
    render();
  }
  ladenSheet(offenesGeschaeft);
}
function typSheet() {
  const s = geschaeftMit(offenesGeschaeft);
  if (!s) return zurueck();
  sheet(
    `<h2>Typ von ${esc(s.name)}</h2><p class="hint">Danach richten sich die Kategorien. Selbst angelegte bleiben erhalten.</p>${typenHtml(s.s ? typVon(s) : OHNE_KATEGORIEN, typVermuten(s.name))}`,
  );
}
function typSetzen(typ) {
  const s = geschaeftMit(offenesGeschaeft);
  if (!s) return zurueck();
  const c = liste,
    alt = { s: s.s, ty: s.ty, aisles: s.aisles };
  if (typ === (s.s ? typVon(s) : OHNE_KATEGORIEN)) return zurueck();
  kategorienTauschen(s, typ);
  const setzen = x => {
    Object.assign(s, x);
    sorted(s);
    save();
    render();
  };
  setzen({ s: typ === OHNE_KATEGORIEN ? 0 : 1, ty: typ });
  zurueck();
  toast(typ === OHNE_KATEGORIEN ? s.name + " ist jetzt eine schlichte Liste" : "Kategorien umgestellt", 0, {
    t: "Rückgängig",
    f() {
      if (liste !== c || geschaeftMit(s.id) !== s) return;
      setzen(alt);
      if ($("gl") && $("gl").dataset.art === "kategorien") ladenSheet(s.id);
    },
  });
}
/* Emoji einer Kategorie ändern: passende zuerst, dann alle anderen */
function emoPanel(a) {
  if (!katalogIndex.emo.length)
    return `<div class="emg"><p>Emojis werden geladen, sobald die App online ist.</p></div>`;
  const e = zeichenVon(a),
    alle = [
      ...new Set([
        e,
        ...emoPool(splitName(a.name)[1]),
        ...katalogIndex.emo.map(x => x[0]),
        ...katalogIndex.idee.flatMap(x => x[2].split(" ")),
      ]),
    ];
  return `<div class="emg"><div class="all" tabindex="0" role="group" aria-label="Emojis">${alle.map(x => `<button data-pe="${esc(x)}"${x === e ? ' class="on" aria-pressed="true"' : ""}>${emojiHtml(x)}</button>`).join("")}</div></div>`;
}
function emojiSetzen(e) {
  const s = geschaeftMit(offenesGeschaeft),
    a = s && s.aisles.find(a => a.id === emojisOffen);
  emojisOffen = null;
  if (a && e !== splitName(a.name)[0]) {
    setSign(a, e);
    sorted(s);
    save();
    render();
  }
  ladenSheet(offenesGeschaeft);
}
/* Neue Kategorie: passende Vorschläge beim Tippen, sonst ein eigener Name */
function newAisleSheet() {
  const s = geschaeftMit(offenesGeschaeft);
  if (!s) return zurueck();
  emojisOffen = knoepfeOffen = null;
  sheet(
    `<h2>Neue Kategorie</h2><p class="hint">Für ${esc(s.name)}. Du kannst sie danach an ihren Platz ziehen.</p><input class="fi" id="ann" placeholder="Name, z. B. Käsetheke" maxlength="${GRENZEN.gangtext}" autocomplete="off" enterkeyhint="done" aria-label="Name der Kategorie"><div id="ans">${aisleSug("")}</div><button class="skip" id="anx">Abbrechen</button>`,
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
      `<button class="lr" data-an="${esc(n)}"><span class="le">${zeichenHtml(e)}</span><span class="lt"><b>${esc(own ? "„" + n + "“ hinzufügen" : n)}</b></span></button>`;
  const namen = [...l.map(x => x[0]), ...s.aisles.map(a => splitName(a.name)[1])],
    eigen = q && !namen.some(n => vergleichsform(n) === vergleichsform(q));
  return (
    da
      .map(
        a =>
          `<button class="lr" data-ad="${esc(a.id)}"><span class="le">${zeichenHtml(zeichenVon(a))}</span><span class="lt"><b>${esc(splitName(a.name)[1])}</b><small>Gibt es bei ${esc(s.name)} schon</small></span></button>`,
      )
      .join("") +
    l.map(x => b(x[0], x[1])).join("") +
    (eigen
      ? (l.length || da.length ? `<p class="fl">Oder eigener Name</p>` : "") + b(q, emoPool(q)[0] || "🛒", true)
      : "")
  );
}
/* Zu einer vorhandenen Kategorie springen, mit offenen Knöpfen zum Verschieben */
function aisleShow(id) {
  knoepfeOffen = id;
  zurueck();
  const z = [...$("gl").children].find(x => x.dataset.a === id);
  if (z) z.scrollIntoView({ block: "center" });
}
function aisleAdd(n) {
  const s = geschaeftMit(offenesGeschaeft);
  n = alsText(n, GRENZEN.gangtext);
  if (!s) return;
  if (!n) {
    $("ann").focus();
    return toast("Bitte einen Namen eingeben");
  }
  if (s.aisles.some(x => vergleichsform(splitName(x.name)[1]) === vergleichsform(n)))
    return toast(n + " gibt es schon");
  const [em, tx] = splitName(n),
    typisch = fehlende(s).find(k => splitName(k.name)[1] === n),
    idee = katalogIndex.idee.find(x => x[0] === n),
    a = typisch || { id: uid(), name: "" };
  if (!typisch) setSign(a, em || (idee ? idee[2].split(" ")[0] : emoPool(tx)[0]) || "🛒", tx || n);
  s.aisles.push(a);
  sorted(s);
  save();
  render();
  zurueck();
  $("gl").lastElementChild.scrollIntoView({ block: "center" });
}
/* ---- Am Griff ziehen: Geschäfte und Kategorien ----
   $("gl") enthält die Zeilen, data-art sagt, was darin steht. l = die Liste dazu, neu() übernimmt eine andere Reihenfolge */
function gezeigteListe() {
  if ($("gl").dataset.art === "geschaefte")
    return {
      l: inhalt.stores,
      neu(l) {
        inhalt.stores = l;
        plaetze(l);
      },
      zeichnen: geschaefteSheet,
    };
  const s = geschaeftMit(offenesGeschaeft);
  return {
    l: s ? s.aisles : [],
    neu(l) {
      s.aisles = l;
      sorted(s);
    },
    zeichnen: () => ladenSheet(offenesGeschaeft),
  };
}
/* Die gezogene Zeile bleibt im Dokument stehen und wird nur verschoben gezeichnet, die Nachbarn rücken um sie herum. Sonst
   verliert der Browser den Finger. */
let ziehen = null,
  ziehEnde = -1000;
/* Abstand zu seinem Platz. Weiter als bis zur ersten und letzten Zeile geht es nicht. */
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
  /* Getauscht wird, sobald die Zeile gut zur Hälfte beim Nachbarn ist */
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
  if (!d.el.isConnected) return;
  const g = gezeigteListe();
  if (e.type === "pointerup") {
    const o = [...$("gl").children].map(x => x.dataset.a),
      at = a => {
        const x = o.indexOf(a.id);
        return x < 0 ? o.length : x;
      },
      neu = g.l.slice().sort((a, b) => at(a) - at(b));
    if (neu.some((a, x) => a !== g.l[x])) {
      g.neu(neu);
      save();
      render();
    }
  }
  g.zeichnen();
};
$("sh").addEventListener("pointerup", ziehFertig);
$("sh").addEventListener("pointercancel", ziehFertig);
/* Mit der Tastatur: Pfeiltasten auf dem Griff */
$("sh").addEventListener("keydown", e => {
  const m = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (m && e.target.dataset.h) {
    e.preventDefault();
    verschieben(m, e.target.closest(".gw").dataset.a, "[data-h]");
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
function storeDel(s) {
  const x = inhalt.stores.indexOf(s),
    u = rueckgaengig(inhalt.items.filter(i => !i.x && geschaeftVon(i) === s.id)),
    bk = { ...s },
    c = liste;
  inhalt.gone[s.id] = newer(s.t);
  dropStore(s.id);
  save();
  render();
  knoepfeOffen = null;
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
      if ($("gl") && $("gl").dataset.art === "geschaefte") geschaefteSheet();
    },
  });
}
/* m = x löscht die Zeile, -1 und 1 verschieben sie. Danach steht der Fokus wieder auf demselben Knopf. */
function verschieben(m, id, f = `[data-m="${m}"]`) {
  const { l, neu, zeichnen } = gezeigteListe(),
    x = l.findIndex(a => a.id === id),
    y = x + Number(m),
    k = l.slice();
  if (x < 0) return zeichnen();
  if (m === "x") {
    if (l === inhalt.stores) return storeDel(l[x]);
    k.splice(x, 1);
  } else {
    if (!l[y]) return;
    [k[x], k[y]] = [k[y], k[x]];
  }
  neu(k);
  save();
  render();
  zeichnen();
  const g = [...$("gl").children].find(e => e.dataset.a === id),
    b = g && (g.querySelector(f + ":not(:disabled)") || g.querySelector("[data-h]"));
  if (b) {
    b.focus({ preventScroll: true });
    g.scrollIntoView({ block: "nearest" });
  }
}
const ladenOeffnen = id => {
  emojisOffen = knoepfeOffen = null;
  namenAendern = false;
  weiter(() => ladenSheet(id), geschaefteSheet);
};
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
    const x = inhalt.stores.findIndex(s => s.id === "sm" && !s.aisles.length);
    if (x >= 0) inhalt.stores[x] = { ...newStoreRow(inhalt.stores[x].name, "supermarkt"), id: "sm" };
    inhalt.ob = 0;
    gewaehlteGeschaefte = [];
    save();
    render();
    closeSheet();
    coachList();
  },
  ms() {
    emojisOffen = knoepfeOffen = null;
    weiter(geschaefteSheet, menuSheet);
  },
  ns() {
    knoepfeOffen = null;
    weiter(neuesGeschaeftSheet, geschaefteSheet);
  },
  ".ns": n => {
    $("nsn").value = n;
    neuerTyp = "";
    neuesGeschaeftZeigen();
  },
  nsa: () => newStore($("nsn").value),
  ".ty": t => {
    if (!$("nst")) return typSetzen(t);
    neuerTyp = t;
    const y = $("nst").querySelector(".tyg").scrollTop;
    neuesGeschaeftZeigen();
    $("nst").querySelector(".tyg").scrollTop = y;
  },
  ".oe": n => {
    if (!gewaehlteGeschaefte.includes(n)) gewaehlteGeschaefte.push(n);
    geschaefteFrageSheet();
  },
  ".e": (_, b) => ladenOeffnen(b.closest(".gw").dataset.a),
  ".m": (m, b) => verschieben(m, b.closest(".gw").dataset.a),
  lnb() {
    namenAendern = true;
    ladenSheet(offenesGeschaeft);
    if ($("lnn")) $("lnn").select();
  },
  lno: geschaeftUmbenennen,
  tya() {
    emojisOffen = knoepfeOffen = null;
    namenAendern = false;
    weiter(typSheet, () => ladenSheet(offenesGeschaeft));
  },
  na() {
    const s = geschaeftMit(offenesGeschaeft);
    if (s && s.aisles.length >= GRENZEN.aisles) toast("Höchstens " + GRENZEN.aisles + " Kategorien");
    else weiter(newAisleSheet, () => ladenSheet(offenesGeschaeft));
  },
  anx: zurueck,
  ".an": aisleAdd,
  ".ad": aisleShow,
  nd() {
    const s = geschaeftMit(offenesGeschaeft);
    if (!s) return zurueck();
    s.aisles.push(...fehlende(s).slice(0, GRENZEN.aisles - s.aisles.length));
    sorted(s);
    save();
    render();
    ladenSheet(offenesGeschaeft);
  },
  ".em": (_, b) => {
    const id = b.closest(".gw").dataset.a;
    emojisOffen = emojisOffen === id ? null : id;
    knoepfeOffen = null;
    ladenSheet(offenesGeschaeft);
  },
  ".h": (_, b) => {
    if (dauer() - ziehEnde < WISCHEN.sperre) return;
    const id = b.closest(".gw").dataset.a;
    knoepfeOffen = knoepfeOffen === id ? null : id;
    emojisOffen = null;
    gezeigteListe().zeichnen();
  },
  ".pe": emojiSetzen,
});
Object.assign(EINGABE, {
  obn: geschaefteFrageEigenes,
  nsn: TIPP.nsa,
  lnn: geschaeftUmbenennen,
  ann() {
    aisleAdd($("ann").value);
  },
});
$("sh").onchange = e => {
  const r = e.target.closest(".gw"),
    s = geschaeftMit(offenesGeschaeft),
    a = r && s && s.aisles.find(x => x.id === r.dataset.a),
    tx = a && alsText(e.target.value, GRENZEN.gangtext);
  if (!tx) return;
  const alt = zeichenVon(a);
  renameAisle(a, tx);
  sorted(s);
  save();
  render();
  if (emojisOffen === a.id || zeichenVon(a) !== alt) ladenSheet(offenesGeschaeft);
};
$("sh").oninput = e => {
  const t = e.target;
  if (t.id === "nsn") neuesGeschaeftZeigen();
  if (t.id === "obn")
    $("obv").innerHTML =
      t.value.trim().length < 3 ? "" : ideenHtml(geschaeftIdeen(t.value, gewaehlteGeschaefte).slice(0, 4), "oe");
  if (t.id === "ann") $("ans").innerHTML = aisleSug(t.value);
};
