/* Fenster: Einkauf ansagen. Eine Web-App darf das Mikrofon der Tastatur nicht selbst einschalten. Das Fenster öffnet deshalb nur ein
   großes Feld samt Tastatur, aufgenommen wird dort. Was herauskommt, liest js/sprache.js. */
let angesagt = "",
  ansage = [];
function ansagenSheet() {
  const erstesMal = !hinweisGesehen("m");
  speicher.set(SPEICHERNAMEN.hinweis + "m", "1");
  sheet(
    `<h2>Einkauf ansagen</h2>` +
      (erstesMal
        ? `<p class="hint" id="anh">Tippe auf das Mikrofon deiner Tastatur und sprich drauflos. Du kannst alles hintereinander sagen, auch Mengen und Korrekturen wie „nein, lieber drei“. Danach prüfst du die Liste.</p>`
        : "") +
      `<textarea class="fi" id="ant" rows="6" aria-label="Dein Einkauf" placeholder="Zwei Liter Milch, Eier und Brot …">${esc(angesagt)}</textarea><button class="fin" id="anl">Liste erstellen</button>`,
  );
  const f = $("ant");
  /* Direkt nach dem Tipp, sonst öffnet das iPhone die Tastatur nicht */
  f.focus();
  f.setSelectionRange(f.value.length, f.value.length);
}
function ansagen() {
  if (!liste) return;
  angesagt = "";
  ansagenSheet();
}
function ansageAuswerten() {
  angesagt = $("ant").value;
  let x;
  try {
    x = gesprochenLesen(angesagt);
  } catch (e) {
    /* Sehr alter Browser: wenigstens an Kommas und bekannten Produkten trennen */
    x = { l: eingabeLesen(angesagt).map(p => ({ ...p, s: "" })), weg: [] };
  }
  if (!x.l.length && !x.weg.length)
    return toast(angesagt.trim() ? "Kein Produkt verstanden" : "Sag oder tippe erst etwas");
  const eintrag = p => {
    const s = p.s && inhalt.stores.find(z => z.name === p.s);
    /* Ein Geschäft, das es in der Liste nicht gibt, bleibt als Notiz stehen */
    if (p.frage) {
      p.frage.nur = p.n;
      p.frage.l = [...new Set([verhoert().get(verhoertAls(p.frage)), ...p.frage.l].filter(Boolean))];
      if (p.frage.l.length) p.frage.leise = false;
    }
    return { ...p, s: s ? s.id : inhalt.sel, o: notizen(p.o, p.s && !s ? "von " + p.s : ""), on: true };
  };
  ansage = [...x.l.map(eintrag), ...x.weg.map(p => ({ ...eintrag({ n: p.n, q: "", o: "" }), g: p.g, on: false }))];
  /* „Gehört zu Tahin“ ändert den Namen dort */
  ansage.forEach(p => {
    if (p.frage && p.frage.zu) p.frage.haupt = ansage.find(y => y.n === p.frage.zu && !y.g);
  });
  /* Wo die App nachfragt, steht oben */
  const fragt = p => !!p.frage && !p.frage.leise;
  ansage.sort((a, b) => fragt(b) - fragt(a));
  if (x.l.length === 1 && !x.weg.length && !fragt(ansage[0])) return ansageEintragen();
  weiter(ansageSheet, ansagenSheet);
}
/* ---- Aus Korrekturen lernen ----
   Tastaturen verhören sich oft gleich. Was du aus „Silbermond“ gemacht hast, ist beim nächsten Mal der erste Vorschlag. Das steht nur im
   Speicher dieses Geräts: Es gehört nicht zur Liste und kommt weder in den Abgleich noch in den Umzug oder die Sicherung. */
const verhoertAls = f => clean(f.roh).toLowerCase(),
  verhoert = () => {
    const j = speicher.json(SPEICHERNAMEN.verhoert);
    return new Map(isObj(j) ? Object.entries(j).filter(x => typeof x[1] === "string") : []);
  };
function verhoertMerken(l) {
  const v = verhoert(),
    vorher = v.size;
  let neu = false;
  l.forEach(p => {
    if (!p.frage) return;
    const k = verhoertAls(p.frage);
    if (p.on && p.n !== p.frage.nur && !same(p.n, p.frage.roh)) {
      v.delete(k);
      v.set(k, alsText(p.n, GRENZEN.name));
      neu = true;
    } else if (p.on) v.delete(k);
  });
  if (neu || v.size !== vorher)
    speicher.set(SPEICHERNAMEN.verhoert, Object.fromEntries([...v].slice(-GRENZEN.verhoert)));
}
/* „Rhodel“ passt nicht zu Linsen: Vorschläge, nur Linsen, doch so wie gesagt, oder selbst schreiben */
function ansageFrage(p, x) {
  if (p.frage.leise)
    return `<div class="asf leise"><div class="chips"><button class="chip" data-asl="${x}">Falsch verstanden?</button></div></div>`;
  const { w, l, roh, nur, eigen, haupt, dran } = p.frage,
    wahl = [...new Set([...l, ...(eigen ? [eigen] : []), nur, ansageSchreiben(roh)])],
    text = w === roh ? `„${roh}“ kennt die App nicht. Was meinst du?` : `„${w}“ passt nicht zu ${nur}. Was meinst du?`;
  return `<div class="asf" role="radiogroup" aria-label="${esc(text)}"><p>${esc(text)}</p><div class="chips">${wahl
    .map(
      n =>
        `<button class="chip${p.on && n === p.n ? " on" : ""}" role="radio" aria-checked="${p.on && n === p.n}" data-asw="${x}" data-n="${esc(n)}">${esc(n === nur && w !== roh ? "Nur " + n : n)}</button>`,
    )
    .join(
      "",
    )}<button class="chip" data-asn="${x}">Etwas anderes</button>${haupt ? `<button class="chip${dran ? " on" : ""}" role="radio" aria-checked="${!!dran}" data-ash="${x}">Gehört zu ${esc(p.frage.zu)}</button>` : ""}${w === roh ? `<button class="chip${p.on || dran ? "" : " on"}" role="radio" aria-checked="${!p.on && !dran}" data-asx="${x}">Weglassen</button>` : ""}</div></div>`;
}
/* Auswahl bei einer Nachfrage. dran = das Wort gehört doch zum Produkt davor */
function ansageWaehlen(p, on, n, dran) {
  const { haupt, zu, roh } = p.frage;
  p.on = on;
  if (n) {
    p.n = n;
    p.neu = false;
  }
  if (haupt) {
    p.frage.dran = dran;
    haupt.n = dran ? zu + " " + roh : zu;
  }
}
/* Neu zeichnen, ohne dass die Liste springt */
function ansageAuffrischen(ziel) {
  const o = $("sh").scrollTop;
  ansageSheet();
  $("sh").scrollTop = o;
  const b = ziel && $("sh").querySelector(ziel);
  if (b) b.focus({ preventScroll: true });
}
function ansageEigenes() {
  const f = $("asi"),
    x = Number(f.dataset.x),
    p = ansage[x],
    e = eingabeLesen(f.value)[0];
  if (e && e.n) {
    p.frage.eigen = e.n;
    if (e.q) p.q = e.q;
    ansageWaehlen(p, true, e.n);
  }
  ansageAuffrischen(`[data-asg="${x}"]`);
}
/* Prüfen, was die App verstanden hat. Gestrichenes steht abgewählt am Ende. */
function ansageSheet() {
  const mehrere = inhalt.stores.length > 1,
    zeile = (p, x) => {
      const info = [
        p.o,
        mehrere && p.s !== inhalt.sel && geschaeftMit(p.s).name,
        p.alt && (p.alt === "ohne Menge" ? "" : "vorher " + p.alt),
        p.statt && "statt " + p.statt,
        p.g,
        !p.g && stehtDa(p.n, p.s) && "steht schon auf der Liste",
        p.neu && "neu",
      ].filter(Boolean);
      return `<button class="lr sel${p.on ? " on" : ""}" data-asg="${x}" role="checkbox" aria-checked="${p.on}"><span class="ck"></span><span class="lt"><b>${p.g ? `<s>${esc(p.n)}</s>` : esc(p.n)}</b>${info.length ? `<small>${esc(info.join(" · "))}</small>` : ""}</span>${p.q ? `<span class="pq">${esc(p.q)}</span>` : ""}</button>${p.frage ? ansageFrage(p, x) : ""}`;
    };
  sheet(`<h2>Stimmt das so?</h2>${ansage.map(zeile).join("")}<button class="fin" id="ang"></button>`);
  ansageZaehlen();
}
function ansageZaehlen() {
  const n = ansage.filter(p => p.on).length;
  $("ang").disabled = !n;
  $("ang").textContent = n ? n + (n === 1 ? " Produkt" : " Produkte") + " auf die Liste" : "Nichts ausgewählt";
}
function ansageEintragen() {
  const l = ansage.filter(p => p.on);
  verhoertMerken(ansage);
  ansage = [];
  angesagt = "";
  closeSheet();
  inLaeden(
    l,
    l.length === 1 ? `„${l[0].n}${l[0].q ? " " + l[0].q : ""}“ eingetragen` : l.length + " Produkte eingetragen",
  );
}
$("mic").onclick = ansagen;
Object.assign(TIPP, {
  anl: ansageAuswerten,
  ".asg"(x, b) {
    const p = ansage[x];
    if (p.frage) {
      ansageWaehlen(p, !p.on);
      return ansageAuffrischen(`[data-asg="${x}"]`);
    }
    p.on = !p.on;
    b.classList.toggle("on", p.on);
    b.setAttribute("aria-checked", p.on);
    ansageZaehlen();
  },
  ".asw"(x, b) {
    ansageWaehlen(ansage[x], true, b.dataset.n);
    ansageAuffrischen(`[data-asw="${x}"].on`);
  },
  ".asl"(x) {
    ansage[x].frage.leise = false;
    ansageAuffrischen(`[data-asn="${x}"]`);
  },
  ".ash"(x) {
    ansageWaehlen(ansage[x], false, "", true);
    ansageAuffrischen(`[data-ash="${x}"]`);
  },
  ".asx"(x) {
    ansageWaehlen(ansage[x], false);
    ansageAuffrischen(`[data-asx="${x}"]`);
  },
  ".asn"(x, b) {
    b.outerHTML = `<input class="fi" id="asi" data-x="${x}" aria-label="Was meinst du?" placeholder="${esc(ansage[x].frage.l.length ? "Zum Beispiel " + ansage[x].frage.l[0] : "Sagen oder tippen")}" maxlength="${GRENZEN.name}" autocomplete="off" enterkeyhint="done">`;
    $("asi").onblur = () => $("asi") && ansageEigenes();
    $("asi").focus();
  },
  ang: ansageEintragen,
});
EINGABE.asi = () => $("asi").blur();
