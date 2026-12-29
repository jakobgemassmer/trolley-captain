/* Fenster: Gang erfragen, mehrere Zeilen einfügen */
let gangFragen = [];
/* Ohne Katalog wäre jedes Produkt unbekannt. Kurz nach dem Start warten die Fragen deshalb, bis er geladen ist. */
function gangFragenStellen() {
  if (gangFragen.length && katalog.a.length && !document.body.classList.contains("so")) askNext();
}
/* Unbekanntes Produkt: nach dem Gang fragen */
function askNext() {
  while (gangFragen.length) {
    const i = inhalt.items.find(x => x.id === gangFragen[0]),
      s = i && geschaeftMit(geschaeftVon(i));
    if (i && !i.x && s && s.s && !gangVon(i)) break;
    gangFragen.shift();
  }
  if (!gangFragen.length) {
    if (document.body.classList.contains("so") && /data-q=/.test($("sh").innerHTML)) closeSheet();
    return;
  }
  const i = inhalt.items.find(x => x.id === gangFragen[0]),
    s = geschaeftMit(geschaeftVon(i));
  sheet(
    `<h2>Wo findest du „${esc(i.n)}“?</h2><p class="hint">${esc(s.name)}: In welchem Gang liegt das Produkt? Die App merkt sich deine Wahl.</p><div class="chips">${s.aisles.map(a => `<button class="chip" data-q="${esc(a.id)}">${aisleHtml(a)}</button>`).join("")}</div><button class="skip" id="qskip">Überspringen${gangFragen.length > 1 ? ` (noch ${gangFragen.length - 1})` : ""}</button>`,
  );
}
/* Eingefügter Text mit mehreren Zeilen: erst zeigen, was erkannt wurde */
let eingefuegt = [];
function pasteSheet(l) {
  eingefuegt = l.map(p => ({
    ...p,
    n: p.n[0].toUpperCase() + p.n.slice(1),
    old: inhalt.items.some(i => !i.x && !i.d && geschaeftVon(i) === inhalt.sel && same(i.n, p.n)),
  }));
  eingefuegt.forEach(p => {
    p.on = !p.old;
  });
  sheet(
    `<h2>${eingefuegt.length} Produkte gefunden</h2><p class="hint">Tippe weg, was du schon hast. Der Rest kommt zu ${esc(geschaeftMit(inhalt.sel).name)}.</p>` +
      eingefuegt
        .map(
          (p, x) =>
            `<button class="lr sel${p.on ? " on" : ""}" data-pi="${x}" role="checkbox" aria-checked="${p.on}"><span class="ck"></span><span class="lt"><b>${esc(p.n)}</b>${p.old || p.o ? `<small>${esc([p.o, p.old ? "steht schon auf der Liste" : ""].filter(Boolean).join(" · "))}</small>` : ""}</span>${p.q ? `<span class="pq">${esc(p.q)}</span>` : ""}</button>`,
        )
        .join("") +
      `<button class="fin" id="pgo"></button>`,
  );
  pasteCount();
}
function pasteCount() {
  const n = eingefuegt.filter(p => p.on).length;
  $("pgo").textContent = n ? n + (n === 1 ? " Produkt" : " Produkte") + " übernehmen" : "Nichts übernehmen";
}
function einfuegenFertig() {
  const l = eingefuegt.filter(p => p.on);
  eingefuegt = [];
  closeSheet();
  if (l.length) addAll(l);
}
Object.assign(TIPP, {
  ".q": id => {
    const i = inhalt.items.find(x => x.id === gangFragen[0]),
      s = i && geschaeftMit(geschaeftVon(i));
    if (s && hatGang(s, id)) {
      i.a = id;
      edited(i);
      gangLernen(i, id);
      save();
      render();
    }
    gangFragen.shift();
    askNext();
  },
  qskip() {
    gangFragen.shift();
    askNext();
  },
  ".pi": (x, b) => {
    const p = eingefuegt[x];
    p.on = !p.on;
    b.classList.toggle("on", p.on);
    b.setAttribute("aria-checked", p.on);
    pasteCount();
  },
  pgo: einfuegenFertig,
});
