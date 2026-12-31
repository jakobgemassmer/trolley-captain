/* Fenster: Listen wechseln, anlegen, umbenennen */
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
      .map(
        e =>
          `<div class="lr${e.k === aktuell ? " on" : ""}" data-lz="${esc(e.k)}">${listenKnopf(e)}<button class="lp" data-lr="${esc(e.k)}" aria-label="${esc(lname(e))} umbenennen">${ICONS.pen}</button></div>`,
      )
      .join("")}` +
      (nurGast() ? "" : `<button class="add2" id="nl">+ Neue Liste</button>`) +
      `${DEMO ? "" : `<button class="skip wi" id="sc">${ICONS.scan}Geteilte Liste öffnen</button>`}`,
  );
  /* Name und Zahlen der anderen Listen auffrischen */
  lists().forEach(async ({ k }) => {
    if (k === aktuell) return;
    await nebenbeiAbgleichen(entry(k), true);
    const el = [...$("sh").querySelectorAll("[data-lz]")].find(z => z.dataset.lz === k),
      e = entry(k);
    if (el && e) el.firstElementChild.outerHTML = listenKnopf(e);
    else if (el) el.remove(); /* inzwischen für alle gelöscht */
  });
}
function listenKnopf(e) {
  const s = e.k === aktuell ? inhalt : load(e.k),
    [em, tx] = splitName(lname(e));
  return `<button class="lb" data-lo="${esc(e.k)}"${e.k === aktuell ? ' aria-current="true"' : ""}><span class="le">${esc(em || "🛒")}</span><span class="lt"><b>${esc(tx || em)}</b><small>${esc(listenZusatz(e, s, offeneProdukte(s)))}</small></span></button>`;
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
          )}, samt Kategorien</small></span></button>`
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
   restZeigen = es gibt etwas, das noch nicht gezeigt wurde. Nach „Später“ fragt die App beim nächsten Start wieder, oder sobald
   eine Liste dazukommt. restZiel = Kennung der gewählten Liste, "" = neue Liste */
let restZeigen = true,
  restZiel = "";
const restInhalt = r => aufbereiten(isObj(r.inhalt) ? r.inhalt : {}),
  restName = r => alsText(r.n, GRENZEN.lname) || TEXTE.liste;
function restSheet() {
  const r = restLesen()[0];
  if (!r || !restZeigen || beigetreten || fensterOffen()) return;
  restZeigen = false;
  const l = restInhalt(r).items,
    n = l.length,
    namen = l.map(i => i.n + (i.q ? " (" + i.q + ")" : "")),
    kurz = n < 4;
  /* Nach einer neuen Einladung heißt die Liste wie vorher */
  const gleich = lists().find(e => lname(e) === restName(r));
  restZiel = gleich ? gleich.k : "";
  const wahl = (k, em, tx) =>
    `<button class="lr sel${restZiel === k ? " on" : ""}" role="radio" aria-checked="${restZiel === k}" data-rz="${esc(k)}"><span class="le">${esc(em)}</span><span class="lt"><b>${esc(tx)}</b></span></button>`;
  sheet(
    `<h2>${kurz ? esc(und(l.map(i => i.n))) : n + " Einträge"} retten</h2><p class="hint">„${esc(restName(r))}“ ${r.zugang ? "hat einen neuen Zugang" : "gibt es nicht mehr"}. ${kurz ? "" : esc(und(namen)) + ": "}${n === 1 ? "Dieser Eintrag" : n === 2 ? "Beides" : "Alles"} war noch nicht gesendet. Wohin damit?</p>` +
      `<div role="radiogroup" aria-label="Liste wählen">${lists()
        .map(e => {
          const [em, tx] = splitName(lname(e));
          return wahl(e.k, em || "🛒", tx || em);
        })
        .join("")}${wahl("", "＋", "Neue Liste")}</div>` +
      (r.zugang && !gleich ? `<p class="hint sm">Noch nicht neu eingeladen? Dann wähle „Später“.</p>` : "") +
      `<button class="fin" id="rsk">Übernehmen</button><button class="add2" id="rss">Später</button><button class="skip" id="rsx">Verwerfen</button>`,
  );
}
/* Den gezeigten Rest vergessen */
function restErledigt() {
  const l = restLesen().slice(1);
  if (l.length) speicher.set(SPEICHERNAMEN.gerettet, l);
  else speicher.del(SPEICHERNAMEN.gerettet);
  restZeigen = l.length > 0;
}
const restVerwerfen = () => {
  restErledigt();
  closeSheet();
};
async function restUebernehmen() {
  const r = restLesen()[0],
    ziel = entry(restZiel);
  if (!r) return closeSheet();
  if (!ziel && verzeichnis.l.length >= GRENZEN.lists)
    return toast("Höchstens " + GRENZEN.lists + " Listen. Verlasse erst eine andere.", LANG);
  if (!ziel && !darfAnlegen()) return codeSheet(restUebernehmen);
  const alt = restInhalt(r);
  closeSheet();
  if (!ziel) {
    restErledigt();
    openList(neuerSchluessel(), { inhalt: copyStores(alt, alt.items), name: restName(r) });
    return;
  }
  if (!(await openList(ziel.sec)) || aktuell !== ziel.k) return;
  if (inhalt.items.filter(i => !i.x).length + alt.items.length > GRENZEN.items)
    return toast("Die Liste ist voll. Leere erst erledigte Produkte.", LANG);
  /* Jedes Produkt ins Geschäft mit demselben Namen, sonst ins gerade gewählte */
  alt.stores.forEach(s => {
    const l = alt.items.filter(i => geschaeftVon(i, alt) === s.id),
      hier = inhalt.stores.find(x => vergleichsform(x.name) === vergleichsform(s.name));
    if (l.length)
      addAll(
        l.map(i => ({ n: i.n, q: i.q || "", o: i.o || "" })),
        hier ? hier.id : inhalt.sel,
      );
  });
  restErledigt();
  const n = alt.items.length;
  toast(n + (n === 1 ? " Eintrag" : " Einträge") + " übernommen", MITTEL);
}
let umbenennenK = "";
function umbenennenSheet(k) {
  const e = entry(k);
  if (!e) return;
  umbenennenK = k;
  const [em, tx] = splitName(e.n);
  listenEmoji = em || "🛒";
  sheet(
    `<h2>Liste umbenennen</h2><input class="fi" id="rnn" value="${esc(tx)}" placeholder="Name der Liste" maxlength="${GRENZEN.lname - 3}" autocomplete="off" enterkeyhint="done" aria-label="Name der Liste">${symbolReihe()}${DEMO ? "" : `<p class="hint">Der Name ändert sich für alle, die diese Liste nutzen.</p>`}<button class="fin m0" id="rnk">Speichern</button>`,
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
  zurueck();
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
  ".lr": k => weiter(() => umbenennenSheet(k), listSheet),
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
  nl: () => weiter(() => mitCode(newListSheet), listSheet),
  nlk: neueListeAnlegen,
  rsk: restUebernehmen,
  rsx: restVerwerfen,
  rss: closeSheet,
  ".rz": (k, b) => {
    restZiel = k;
    b.parentNode.querySelectorAll("button").forEach(x => {
      x.classList.toggle("on", x === b);
      x.setAttribute("aria-checked", x === b);
    });
  },
  rnk: umbenennen,
  sc: () => weiter(scanSheet, listSheet),
});
Object.assign(EINGABE, { nln: neueListeAnlegen, rnn: umbenennen });
