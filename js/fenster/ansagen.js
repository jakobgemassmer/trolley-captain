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
    if (p.frage) p.frage.nur = p.n;
    return { ...p, s: s ? s.id : inhalt.sel, o: notizen(p.o, p.s && !s ? "von " + p.s : ""), on: true };
  };
  ansage = [...x.l.map(eintrag), ...x.weg.map(p => ({ ...eintrag({ n: p.n, q: "", o: "" }), g: p.g, on: false }))];
  /* Wo die App nachfragt, steht oben */
  ansage.sort((a, b) => !!b.frage - !!a.frage);
  if (x.l.length === 1 && !x.weg.length && !x.l[0].frage) return ansageEintragen();
  weiter(ansageSheet, ansagenSheet);
}
/* „Rhodel“ passt nicht zu Linsen: Vorschläge, nur Linsen, doch so wie gesagt, oder selbst schreiben */
function ansageFrage(p, x) {
  const { w, l, roh, nur, eigen } = p.frage,
    wahl = [...new Set([...l, ...(eigen ? [eigen] : []), nur, ansageSchreiben(roh)])],
    text = w === roh ? `„${roh}“ kennt die App nicht. Was meinst du?` : `„${w}“ passt nicht zu ${nur}. Was meinst du?`;
  return `<div class="asf" role="radiogroup" aria-label="${esc(text)}"><p>${esc(text)}</p><div class="chips">${wahl
    .map(
      n =>
        `<button class="chip${n === p.n ? " on" : ""}" role="radio" aria-checked="${n === p.n}" data-asw="${x}" data-n="${esc(n)}">${esc(n === nur && w !== roh ? "Nur " + n : n)}</button>`,
    )
    .join("")}<button class="chip" data-asn="${x}">Etwas anderes</button></div></div>`;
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
    p.n = p.frage.eigen = e.n;
    if (e.q) p.q = e.q;
    p.neu = false;
    p.on = true;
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
    p.on = !p.on;
    b.classList.toggle("on", p.on);
    b.setAttribute("aria-checked", p.on);
    ansageZaehlen();
  },
  ".asw"(x, b) {
    const p = ansage[x];
    p.n = b.dataset.n;
    p.neu = false;
    p.on = true;
    ansageAuffrischen(`[data-asw="${x}"].on`);
  },
  ".asn"(x, b) {
    b.outerHTML = `<input class="fi" id="asi" data-x="${x}" aria-label="Was meinst du?" placeholder="Zum Beispiel ${esc(ansage[x].frage.l[0] || ansage[x].n)}" maxlength="${GRENZEN.name}" autocomplete="off" enterkeyhint="done">`;
    $("asi").onblur = () => $("asi") && ansageEigenes();
    $("asi").focus();
  },
  ang: ansageEintragen,
});
EINGABE.asi = () => $("asi").blur();
