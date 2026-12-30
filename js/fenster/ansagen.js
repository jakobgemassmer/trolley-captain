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
    return { ...p, s: s ? s.id : inhalt.sel, o: notizen(p.o, p.s && !s ? "von " + p.s : ""), on: true };
  };
  ansage = [...x.l.map(eintrag), ...x.weg.map(p => ({ ...eintrag({ n: p.n, q: "", o: "" }), g: p.g, on: false }))];
  if (x.l.length === 1 && !x.weg.length) return ansageEintragen();
  weiter(ansageSheet, ansagenSheet);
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
      return `<button class="lr sel${p.on ? " on" : ""}" data-asg="${x}" role="checkbox" aria-checked="${p.on}"><span class="ck"></span><span class="lt"><b>${p.g ? `<s>${esc(p.n)}</s>` : esc(p.n)}</b>${info.length ? `<small>${esc(info.join(" · "))}</small>` : ""}</span>${p.q ? `<span class="pq">${esc(p.q)}</span>` : ""}</button>`;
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
  ang: ansageEintragen,
});
