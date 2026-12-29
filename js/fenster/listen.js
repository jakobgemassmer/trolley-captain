/* Fenster: Listen wechseln, anlegen, umbenennen */
/* ---- Listen ---- */
const LISTEN_EMOJIS = ["🛒", "🏠", "🛋️", "🎁", "🎉", "🏖️", "👶", "🐾"];
function listenZusatz(e, s, n) {
  const o = others(s, e),
    nm = o.filter(p => p.n).map(p => p.n),
    un = o.length - nm.length;
  const w = nm
    .slice(0, 3)
    .concat(nm.length + un > Math.min(nm.length, 3) ? [nm.length - Math.min(nm.length, 3) + un + " weitere"] : []);
  return (n ? n + " offen" : "nichts offen") + (w.length ? " · mit " + und(w) : "");
}
const offeneProdukte = s => s.items.filter(i => !i.x && !i.d).length;
function listSheet() {
  coachDone("l");
  sheet(
    `<h2>Meine Listen</h2>${lists()
      .map(e => {
        const s = e.k === aktuell ? inhalt : load(e.k),
          [em, tx] = splitName(lname(e));
        return `<div class="lr${e.k === aktuell ? " on" : ""}"><button class="lb" data-lo="${esc(e.k)}"${e.k === aktuell ? ' aria-current="true"' : ""}><span class="le">${esc(em || "🛒")}</span><span class="lt"><b>${esc(tx || em)}</b><small data-lc="${esc(e.k)}">${esc(listenZusatz(e, s, offeneProdukte(s)))}</small></span></button><button class="lp" data-lr="${esc(e.k)}" aria-label="${esc(lname(e))} umbenennen">${ICONS.pen}</button></div>`;
      })
      .join("")}` +
      `<button class="add2" id="nl">+ Neue Liste</button><button class="skip wi" id="sc">${ICONS.scan}Geteilte Liste öffnen</button>`,
  );
  lists().forEach(e => {
    if (e.k !== aktuell) peek(e);
  });
}
/* Zahl der offenen Produkte einer nicht geöffneten Liste nachladen, ohne sie zu öffnen */
async function peek(e) {
  try {
    const s = load(e.k),
      y = loadSY(e.k),
      d = await derive(e.sec),
      l = { id: d.id, key: d.key };
    const all = await zeilenLaden(
      l,
      "select=id,data,deleted,t&or=(id.like.i*,id.eq.mname)" + seit(y) + "&order=id.asc",
    );
    const by = new Map(s.items.map(i => [i.id, i]));
    for await (const { rid, k, id, o, t } of entschluesseln(all, l)) {
      if (rid === "mname" && t > e.nt)
        verzeichnisAendern(x => {
          const a = x.l.find(z => z.k === e.k),
            n = alsText(o.n, GRENZEN.lname);
          if (a && n) {
            a.n = n;
            a.nt = t;
          }
        });
      if (k === "i") {
        const a = by.get(id);
        if (!a || t > a.t) by.set(id, { x: o.x, d: o.d });
      }
    }
    const el = [...$("sh").querySelectorAll("[data-lc]")].find(z => z.dataset.lc === e.k);
    if (!el) return;
    el.textContent = listenZusatz(e, s, offeneProdukte({ items: [...by.values()] }));
    const [em, tx] = splitName(lname(entry(e.k) || e)),
      b = el.closest(".lb");
    b.querySelector(".le").textContent = em || "🛒";
    b.querySelector("b").textContent = tx || em;
  } catch (z) {}
}
let listenEmoji = "🛒",
  geschaefteMitnehmen = true;
const symbolReihe = () =>
  `<div class="emr" role="group" aria-label="Symbol">${LISTEN_EMOJIS.map(x => `<button data-le="${x}" class="${listenEmoji === x ? "on" : ""}" aria-pressed="${listenEmoji === x}">${x}</button>`).join("")}</div>`;
function newListSheet() {
  listenEmoji = "🛒";
  geschaefteMitnehmen = true;
  const own = inhalt.stores.filter(s => s.id !== "sm" || s.aisles.length || s.s);
  sheet(
    `<h2>Neue Liste</h2><input class="fi" id="nln" placeholder="Name, z. B. WG oder Urlaub" maxlength="${GRENZEN.lname - 3}" autocomplete="off" enterkeyhint="done" aria-label="Name der Liste">${symbolReihe()}` +
      (own.length
        ? `<button class="lr on sel" id="lcp" role="checkbox" aria-checked="true"><span class="ck"></span><span class="lt"><b>Geschäfte übernehmen</b><small>${esc(
            own
              .slice(0, 3)
              .map(s => s.name)
              .join(", ") + (own.length > 3 ? " und " + (own.length - 3) + " weitere" : ""),
          )}, samt Gängen</small></span></button>`
        : "") +
      `<button class="fin" id="nlk">Erstellen</button>`,
  );
  $("nln").focus();
}
function neueListeAnlegen() {
  const n = alsText($("nln").value, GRENZEN.lname - 3);
  if (!n) {
    $("nln").focus();
    return toast("Gib der Liste einen Namen");
  }
  const s = $("lcp") && geschaefteMitnehmen ? copyStores(inhalt) : aufbereiten({ ob: 1 });
  closeSheet();
  openList(neuerSchluessel(), { inhalt: s, name: splitName(n)[0] ? n : listenEmoji + " " + n });
}
/* ---- Ungesendete Einträge einer Liste, die es nicht mehr gibt ----
   restZeigen = es gibt etwas, das noch nicht gezeigt wurde. Wer das Fenster nur schließt, wird beim nächsten Start wieder gefragt. */
let restZeigen = true;
function restSheet() {
  const r = restLesen()[0];
  if (!r || !restZeigen || document.body.classList.contains("so")) return;
  restZeigen = false;
  const l = aufbereiten(isObj(r.inhalt) ? r.inhalt : {}).items,
    n = l.length,
    name = esc(alsText(r.n, GRENZEN.lname) || CFG.texte.liste);
  sheet(
    `<h2>„${name}“ ${r.zugang ? "hat einen neuen Zugang" : "gibt es nicht mehr"}</h2><p class="hint">${r.zugang ? "Lass dich neu einladen. " : ""}${n === 1 ? "Einen Eintrag" : n + " Einträge"} hattest du noch nicht gesendet:</p>` +
      l
        .map(
          i =>
            `<div class="lr"><span class="lt"><b>${esc(i.n)}</b>${i.o ? `<small>${esc(i.o)}</small>` : ""}</span>${i.q ? `<span class="pq">${esc(i.q)}</span>` : ""}</div>`,
        )
        .join("") +
      `<button class="fin" id="rsk">In neue Liste übernehmen</button><button class="skip" id="rsx">Verwerfen</button>`,
  );
}
const restVerwerfen = () => {
  const l = restLesen().slice(1);
  if (l.length) speicher.set(SPEICHERNAMEN.gerettet, l);
  else speicher.del(SPEICHERNAMEN.gerettet);
  restZeigen = l.length > 0;
  closeSheet();
};
function restUebernehmen() {
  const r = restLesen()[0];
  if (!r) return closeSheet();
  if (verzeichnis.l.length >= GRENZEN.lists)
    return toast("Höchstens " + GRENZEN.lists + " Listen. Verlasse erst eine andere.", LANG);
  const s = aufbereiten(isObj(r.inhalt) ? r.inhalt : {});
  restVerwerfen();
  openList(neuerSchluessel(), {
    inhalt: copyStores(s, s.items),
    name: alsText(r.n, GRENZEN.lname - 11) + " (gerettet)",
  });
}
let umbenennenK = "";
function umbenennenSheet(k) {
  const e = entry(k);
  if (!e) return;
  umbenennenK = k;
  const [em, tx] = splitName(e.n);
  listenEmoji = em || "🛒";
  sheet(
    `<h2>Liste umbenennen</h2><input class="fi" id="rnn" value="${esc(tx)}" placeholder="Name der Liste" maxlength="${GRENZEN.lname - 3}" autocomplete="off" enterkeyhint="done" aria-label="Name der Liste">${symbolReihe()}<p class="hint">Der Name ändert sich für alle, die diese Liste nutzen.</p><button class="fin m0" id="rnk">Speichern</button>`,
  );
  $("rnn").focus();
}
function umbenennen() {
  const n = alsText($("rnn").value, GRENZEN.lname - 3);
  if (!n) return toast("Gib der Liste einen Namen");
  verzeichnisAendern(x => {
    const a = x.l.find(z => z.k === umbenennenK);
    if (a) {
      a.n = splitName(n)[0] ? n : listenEmoji + " " + n;
      a.nt = newer(a.nt);
    }
  });
  if (umbenennenK === aktuell) {
    save();
    render();
  } else flushOthers();
  listSheet();
}
$("ln").onclick = () => {
  if (liste) listSheet();
};
Object.assign(TIPP, {
  ".lo": k => {
    const e = entry(k);
    closeSheet();
    if (e) openList(e.sec);
  },
  ".lr": umbenennenSheet,
  ".le": (e, b) => {
    listenEmoji = e;
    b.parentNode.querySelectorAll("button").forEach(x => {
      x.classList.toggle("on", x === b);
      x.setAttribute("aria-pressed", x === b);
    });
  },
  lcp() {
    const b = $("lcp");
    geschaefteMitnehmen = !geschaefteMitnehmen;
    b.classList.toggle("on", geschaefteMitnehmen);
    b.setAttribute("aria-checked", geschaefteMitnehmen);
  },
  nl: newListSheet,
  nlk: neueListeAnlegen,
  rsk: restUebernehmen,
  rsx: restVerwerfen,
  rnk: umbenennen,
  sc() {
    scanSheet();
  },
});
Object.assign(EINGABE, { nln: neueListeAnlegen, rnn: umbenennen });
