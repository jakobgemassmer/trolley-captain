/* Fenster: mehrere Zeilen einfügen */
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
  ".pi": (x, b) => {
    const p = eingefuegt[x];
    p.on = !p.on;
    b.classList.toggle("on", p.on);
    b.setAttribute("aria-checked", p.on);
    pasteCount();
  },
  pgo: einfuegenFertig,
});
