/* Die Seite selbst: Liste, Kopf, Eingabe, Hinweise */
/* Kurze Meldung unten, auf Wunsch mit einem Knopf (z. B. Rückgängig) */
function toast(m, ms, act) {
  const t = $("ts");
  t.textContent = "";
  const a = document.createElement("span");
  a.textContent = m;
  t.append(a);
  if (act) {
    const b = document.createElement("button");
    b.textContent = act.t;
    b.onclick = () => {
      toastOff();
      act.f();
    };
    t.append(b);
  }
  t.classList.toggle("act", !!act);
  t.classList.add("on");
  clearTimeout(toast.h);
  toast.h = setTimeout(toastOff, ms || (act ? LANG : KURZ));
}
function toastOff() {
  clearTimeout(toast.h);
  $("ts").classList.remove("on", "act");
}
/* Stand des Abgleichs: Wolke = alles angekommen, Wolke mit rotem X = nicht. Tippen erklärt es. */
const NETZ_TEXT = {
  neu: "Gerade lassen sich keine neuen Listen speichern. Die App versucht es weiter, bis dahin liegt alles auf diesem Gerät.",
  code: "Für deine erste Liste brauchst du einen Zugangscode oder eine Einladung. Bis dahin liegt alles auf diesem Gerät.",
  full: "Die Liste ist voll. Leere erledigte Produkte, dann geht es weiter.",
  ok: "Alles gespeichert und für alle aktuell",
  off: "Keine Verbindung. Deine Änderungen werden automatisch nachgereicht.",
  deny: "Der Zugriff auf diese Liste wurde abgelehnt",
  bad: "Der Abgleich hat nicht geklappt. Deine Änderungen bleiben auf diesem Gerät gespeichert.",
};
const NETZ_KURZ = {
  neu: "Noch nicht gespeichert",
  code: "Zugangscode fehlt",
  off: "Kein Netz",
  full: "Liste ist voll",
  deny: "Kein Zugriff",
  bad: "Fehler beim Abgleich",
};
function standZeigen() {
  const v = sichtbare(),
    d = v.filter(i => i.d).length;
  /* Wartet etwas auf den Abgleich, steht das im Klartext da */
  const w =
    liste && netz && netz !== "ok"
      ? outbox({ liste, inhalt, gedaechtnis }).filter(x => /^(i|s|r|mname)/.test(x[0])).length
      : 0;
  $("sb1").textContent = w ? "" : v.length ? d + " von " + v.length + " im Wagen" : "Bereit zum Planen";
  $("sb2").textContent = w ? NETZ_KURZ[netz] + ", " + w + (w === 1 ? " Änderung wartet" : " Änderungen warten") : "";
  const c = $("cl");
  c.hidden = !netz;
  c.classList.toggle("bad", !!netz && netz !== "ok");
  c.setAttribute("aria-label", NETZ_TEXT[netz] || "");
}
/* Alle gezeichneten Symbole */
const svg = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONS = {
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  minus: svg('<path d="M5 12h14"/>'),
  pen: svg('<path d="M4 20l1-4L16 5l3 3L8 19z"/>'),
  scan: svg(
    '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/>',
  ),
  link: svg('<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>'),
  ios: svg('<path d="M8 9H5v12h14V9h-3M12 15V3M8.5 6.5L12 3l3.5 3.5"/>'),
  shr: svg(
    '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6"/>',
  ),
  more: svg(
    '<circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
  ),
  up: svg('<path d="M6 15l6-6 6 6"/>'),
  dn: svg('<path d="M6 9l6 6 6-6"/>'),
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  left: svg('<path d="M15 5l-7 7 7 7"/>'),
  grip: svg('<path d="M5 9h14M5 15h14"/>'),
  shop: svg('<path d="M4 10l1.5-5h13L20 10M5 10v9h14v-9M9 19v-5h6v5"/>'),
  regler: svg('<path d="M4 8h8M18 8h2M4 16h2M12 16h8"/><circle cx="15" cy="8" r="3"/><circle cx="9" cy="16" r="3"/>'),
  buch: svg('<path d="M12 6c-2-1.5-4.5-2-8-2v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4c-3.5 0-6 .5-8 2zM12 6v14"/>'),
  me: svg('<circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4.5-6 8-6s7 2 8 6"/>'),
  dl: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  mv: svg('<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M12 8v7M9 12l3 3 3-3"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  eye: svg(
    '<path d="M3 3l18 18M10.6 6.2A9.6 9.6 0 0 1 12 6c5 0 8.5 4 9.5 6a14 14 0 0 1-2.6 3.3M6.5 7.7A14 14 0 0 0 2.5 12c1 2 4.5 6 9.5 6 1.4 0 2.7-.3 3.8-.8"/>',
  ),
  key: svg('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>'),
  out: svg('<path d="M14 4H6v16h8M10 12h10M17 8.5l3.5 3.5-3.5 3.5"/>'),
  del: svg('<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>'),
  srv: svg(
    '<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/><path d="M8 7.5h.01M8 16.5h.01"/>',
  ),
};
/* aufgeklappt = aufgeklapptes Produkt, gangWahl = Auswahl der Kategorie darin offen, geradeAbgehakt = gerade abgehakt (bleibt noch kurz stehen), hervorgehoben = kurz hervorheben */
let aufgeklappt = null,
  gangWahl = false,
  hervorgehoben = null,
  zeichnenFaellig = false;
const geradeAbgehakt = new Set();
/* Unbekanntes steht unter „Sonstiges“. Statt nachzufragen, bietet die Zeile die Auswahl an. */
const ohneGang = i =>
  !i.d &&
  katalog.a.length > 0 &&
  !!geschaeftMit(geschaeftVon(i)).s &&
  !gangVon(i) &&
  geschaeftMit(geschaeftVon(i)).aisles.length > 2;
const wischText = i => (i.d ? "" : fehlt(i) ? "Gibt es doch" : "Gab es nicht");
const zeileHtml = i =>
  `<div class="sw" data-id="${esc(i.id)}"><div class="swb" aria-hidden="true"><span>${wischText(i)}</span><span>Löschen</span></div><div class="it${i.d ? " d" : fehlt(i) ? " aus" : ""}${hervorgehoben === i.id ? " hi" : ""}"><button class="ck" role="checkbox" aria-checked="${i.d ? "true" : "false"}" aria-label="${esc(i.n)}"></button><span class="nm">${esc(i.n)}${i.d && inhalt.view === "all" && !geradeAbgehakt.has(i.id) ? `<small> · ${esc(geschaeftMit(geschaeftVon(i)).name)}</small>` : ""}${i.o ? `<small class="nt">${esc(i.o)}</small>` : ""}${fehlt(i) ? `<small class="nt gn0">Gab es nicht</small>` : ""}${ohneGang(i) && !einkaufsmodus ? `<button class="kw">Kategorie wählen</button>` : ""}</span>${einkaufsmodus ? (i.q ? `<span class="qy">${esc(i.q)}</span>` : "") : `${i.q ? `<button class="qy" aria-label="Menge ${esc(i.q)} ändern">${esc(i.q)}</button>` : ""}<button class="mo" aria-label="${esc(i.n)} bearbeiten" aria-expanded="${aufgeklappt === i.id}">${ICONS.more}</button>`}</div>${aufgeklappt === i.id ? produktHtml(i) : ""}</div>`;
function produktHtml(i) {
  const s = geschaeftMit(geschaeftVon(i)),
    g = gangVon(i),
    a = s.aisles.find(x => x.id === g);
  return (
    `<div class="ex"><label class="fl" for="xn">Produkt</label><input class="fi" id="xn" value="${esc(i.n)}" maxlength="${GRENZEN.name}" autocomplete="off" enterkeyhint="done">` +
    mengenTeile(i.q)
      .map((q, x, l) => {
        const nr = x || "",
          zusatz = l.length > 1 ? ` (${esc(q)})` : "";
        return `<div class="qr1"><label class="fl" for="xq${nr}">${x ? "und" : "Menge"}</label><div class="stp"><button id="xm${nr}" aria-label="Weniger${zusatz}"${i.q ? "" : " disabled"}>${ICONS.minus}</button><input id="xq${nr}" value="${esc(q)}" maxlength="${GRENZEN.q}" autocomplete="off" enterkeyhint="done"${x ? ' aria-label="Weitere Menge"' : ""}><button class="xp" id="xp${nr}" aria-label="Mehr${zusatz}">${ICONS.plus}</button></div></div>`;
      })
      .join("") +
    `<label class="fl" for="xo">Notiz</label><input class="fi" id="xo" value="${esc(i.o || "")}" maxlength="${GRENZEN.note}" placeholder="z. B. laktosefrei" autocomplete="off" enterkeyhint="done">` +
    (inhalt.stores.length > 1
      ? `<p class="fl">Geschäft</p><div class="chips">${inhalt.stores.map(x => `<button class="chip${x.id === s.id ? " on" : ""}" data-s="${esc(x.id)}">${esc(x.name)}</button>`).join("")}</div>`
      : "") +
    (s.s
      ? `<p class="fl">Kategorie in ${esc(s.name)}</p><div class="chips">${gangWahl ? s.aisles.map(x => `<button class="chip${x.id === g ? " on" : ""}" data-a="${esc(x.id)}">${aisleHtml(x)}</button>`).join("") : `<button class="chip on" id="xg">${aisleHtml(a || SONSTIGES)}</button><button class="chip" id="xg2">Ändern</button>`}</div>`
      : "") +
    `<div class="exb"><button class="del" id="xd">Löschen</button>${i.d ? "" : `<button class="add2" id="xa">${wischText(i)}</button>`}<button class="fin" id="xf">Fertig</button></div></div>`
  );
}
const anzahlOffen = l => l.filter(i => !i.d).length;
/* Kategorie mit ihrem Emoji und Namen, darunter die Produkte */
const gruppeHtml = (a, l) => `<div class="gp"><h3 class="gn">${aisleHtml(a)}</h3>${l.map(zeileHtml).join("")}</div>`;
const SONSTIGES = { id: "so", name: TEXTE.rest };
const eingetragen = i => i.e || i.ct;
function gruppenHtml(s, l) {
  /* Ohne Kategorien: eine schlichte Liste, Neues steht oben */
  if (!s.s)
    return [...l]
      .reverse()
      .sort((a, b) => eingetragen(b) - eingetragen(a))
      .map(zeileHtml)
      .join("");
  const g = new Map(l.map(i => [i, gangVon(i)])),
    so = s.aisles.find(a => a.id === "so");
  let h = "";
  s.aisles.forEach(a => {
    const x = l.filter(i => (g.get(i) || (so ? "so" : "")) === a.id);
    if (x.length) h += gruppeHtml(a, x);
  });
  const r = so ? [] : l.filter(i => !g.get(i));
  return h + (r.length ? gruppeHtml(SONSTIGES, r) : "");
}
/* Karten über der Liste */
function wiederEinkaufenHtml() {
  const l = wiederEinkaufen(),
    wie = new Set(l.map(x => rhythmusText(x.tage)));
  if (!l.length) return "";
  return `<section class="cd wd"><h3>Wieder einkaufen?</h3><p>Kaufst du ${wie.size > 1 ? "regelmäßig" : [...wie][0]}.</p><div>${l.map(x => `<button data-w="${esc(x.k)}">+ ${esc(x.n)}</button>`).join("")}</div><button id="wdx" aria-label="Heute nicht">${ICONS.x}</button></section>`;
}
function laufwegHtml() {
  const s = inhalt.stores.find(x => (inhalt.view === "all" || inhalt.view === x.id) && laufwegVorschlag(x));
  if (!s) return "";
  const r = laufwegVorschlag(s),
    nm = id => {
      const [e, n] = splitName(s.aisles.find(a => a.id === id).name);
      return esc(n || e);
    };
  return `<section class="cd"><h3>Laufweg bei ${esc(s.name)} anpassen?</h3><p>Du holst „${nm(r.erst)}“ meist vor „${nm(r.dann)}“. Soll die Liste so sortiert werden?</p><div><button class="no" id="wn">Nein</button><button id="wy">Anpassen</button></div></section>`;
}
/* n = im Wagen, aus = gab es nicht */
const fertigHtml = (n, aus) =>
  `<section class="cd"><h3>${n ? "Alles eingekauft 🎉" : "Nichts mehr zu holen"}</h3><p>${[n && `${n} ${n === 1 ? "Produkt" : "Produkte"} im Wagen`, aus && `${aus} gab es nicht`].filter(Boolean).join(", ")}</p><div><button id="fi">Einkauf abschließen</button></div></section>`;
function listeHtml(v) {
  const offen = v.filter(i => !i.d || geradeAbgehakt.has(i.id)),
    done = v.filter(i => i.d && !geradeAbgehakt.has(i.id));
  const geschaeft = s => {
    const l = offen.filter(i => geschaeftVon(i) === s.id),
      n = anzahlOffen(l),
      titel = inhalt.view === "all" ? `<h2>${esc(s.name)}${n ? `<span>${n}</span>` : ""}</h2>` : "";
    return l.length ? `<section>${titel}${gruppenHtml(s, l)}</section>` : "";
  };
  const zuEnde = !offen.some(i => !fehlt(i));
  let h = einkaufsmodus ? "" : wiederEinkaufenHtml();
  if (zuEnde) h += laufwegHtml() + (v.length ? fertigHtml(done.length, offen.length) : "");
  h += inhalt.stores.map(geschaeft).join("");
  if (done.length)
    h += `<section><h3>✓ Im Wagen<span>${done.length}</span>${zuEnde ? "" : `<button id="clr">Leeren</button>`}</h3>${done.map(zeileHtml).join("")}</section>`;
  if (!v.length)
    h += `<div class="empty"><b>🛒</b>Noch nichts auf der Liste.<br>${inhalt.stores.length > 1 ? "Wähle unten das Geschäft und tippe" : "Tippe unten"} ein Produkt ein, gern mit Menge. Mehrere trennst du mit Komma.</div>`;
  return h;
}
/* Geschäfte: oben als Filter mit der Zahl offener Produkte, unten als Auswahl zum Eintragen */
function geschaefteZeichnen() {
  const zahl = {};
  inhalt.items.forEach(i => {
    if (i.x || i.d) return;
    const s = geschaeftVon(i);
    zahl[s] = (zahl[s] || 0) + 1;
    zahl.all = (zahl.all || 0) + 1;
  });
  $("tabs").innerHTML = [["all", "Alle"], ...inhalt.stores.map(s => [s.id, s.name])]
    .map(
      ([id, n]) =>
        `<button class="tab${inhalt.view === id ? " on" : ""}" data-v="${esc(id)}"${inhalt.view === id ? ' aria-current="true"' : ""}>${esc(n)}<i>${zahl[id] || ""}</i></button>`,
    )
    .join("");
  const ts = geschaeftMit(inhalt.sel),
    name = ts ? ts.name : "";
  $("tb").hidden = inhalt.stores.length < 2;
  $("tbn").textContent = name;
  $("tb").setAttribute("aria-label", "Geschäft: " + name + ". Ändern");
  $("tg").innerHTML =
    "<em>Eintragen für</em>" +
    inhalt.stores
      .map(
        s =>
          `<button data-t="${esc(s.id)}" class="${inhalt.sel === s.id ? "on" : ""}" aria-pressed="${inhalt.sel === s.id}">${esc(s.name)}</button>`,
      )
      .join("");
}
/* Merkt sich, was in der Liste den Fokus hat, und gibt eine Funktion zurück, die ihn nach dem Neuzeichnen wiederherstellt */
function fokusMerken(f) {
  const zeile = f.closest(".sw"),
    teil = f.id ? "#" + CSS.escape(f.id) : ["ck", "mo"].filter(k => f.classList.contains(k)).map(k => "." + k)[0];
  return () => {
    const r = zeile && teil && rowEl(zeile.dataset.id),
      n = r && r.querySelector(teil);
    if (n) n.focus({ preventScroll: true });
  };
}
function render() {
  const v = sichtbare();
  kopfZeichnen();
  standZeigen();
  $("prog").style.width = (v.length ? (v.filter(i => i.d).length / v.length) * 100 : 0) + "%";
  geschaefteZeichnen();
  /* Während in der Liste getippt wird oder ein Finger darauf liegt, bleibt sie stehen und wird danach neu gezeichnet.
     Sonst ginge ein Tipp oder Wischen verloren, wenn gerade eine Änderung von einem anderen Handy kommt. */
  const f = $("list").contains(document.activeElement) ? document.activeElement : null;
  zeichnenFaellig = !!((f && f.tagName === "INPUT") || wischen);
  if (zeichnenFaellig) return;
  const fokus = f && fokusMerken(f);
  $("list").innerHTML = listeHtml(v);
  if (fokus) fokus();
  coachWagen();
}
const rowEl = id => [...$("list").querySelectorAll(".sw")].find(x => x.dataset.id === id) || null;
const spaeterZeichnen = () =>
  setTimeout(() => {
    if (zeichnenFaellig) render();
  }, 300);
/* Kopf: Name der Liste, Personen */
/* Farbe als Klasse, weil die Inhaltsrichtlinie der Seite keine style-Attribute erlaubt */
const personenFarbe = (n, used) => {
  if (!n) return "x";
  let c = [...n.toLowerCase()].reduce((a, x) => (a * 31 + x.codePointAt(0)) >>> 0, 7) % 7;
  for (let i = 0; i < 7 && used && used.has(c); i++) c = (c + 1) % 7;
  if (used) used.add(c);
  return c;
};
const avatar = (n, used) => `<i class="av p${personenFarbe(n, used)}">${esc(n ? [...n][0].toUpperCase() : "?")}</i>`;
/* Andere Personen einer Liste. Gleicher Name = dieselbe Person mit mehreren Geräten. */
function others(inhalt, e) {
  const m = new Map(),
    me = (meinName || "").toLowerCase();
  Object.keys(inhalt.ppl).forEach(id => {
    const p = inhalt.ppl[id],
      k = p.n.toLowerCase();
    if (p.x || (e && id === e.me) || (k && k === me)) return;
    const o = m.get(k || id);
    if (!o || p.t > o.t) m.set(k || id, p);
  });
  return [...m.values()].sort((a, b) => b.t - a.t);
}
const und = l => (l.length > 1 ? l.slice(0, -1).join(", ") + " und " + l[l.length - 1] : l[0] || "");
function kopfZeichnen() {
  const e = entry(aktuell),
    o = others(inhalt, e),
    us = new Set();
  $("lnt").textContent = lname(e);
  $("shr").classList.toggle("ppl", o.length > 0);
  $("shr").innerHTML = o.length
    ? [meinName || "", ...o.map(p => p.n)]
        .slice(0, o.length > 1 ? 1 + (o.length === 2) : 2)
        .map(n => avatar(n, us))
        .join("") + (o.length > 1 ? `<i class="av pl">+${o.length === 2 ? 1 : o.length}</i>` : "")
    : ICONS.shr;
}
function vorschlaegeZeigen() {
  const v = $("in").value,
    t = v.slice(letzterTeilAb(v)),
    g = $("sg");
  let h = "";
  if (t.trim()) {
    const p = parse(t);
    h =
      (p.q ? `<em>Menge: <b>${esc(p.q)}</b></em>` : "") +
      (p.o ? `<em>Notiz: <b>${esc(p.o)}</b></em>` : "") +
      vorschlaege(p.n)
        .map(n => `<button data-n="${esc(n)}">${esc(n)}</button>`)
        .join("");
  } else if (document.activeElement === $("in")) {
    const l = oftGekauft();
    if (l.length) h = "<em>Oft</em>" + l.map(n => `<button data-a="${esc(n)}">${esc(n)}</button>`).join("");
  }
  g.classList.toggle("on", !!h);
  g.innerHTML = h;
}
/* ---- Erklärungen beim ersten Mal ---- */
const hinweisGesehen = k => speicher.get(SPEICHERNAMEN.hinweis + k) === "1";
function coachDone(k) {
  speicher.set(SPEICHERNAMEN.hinweis + k, "1");
  $({ l: "co", q: "cq", p: "cp", w: "cw" }[k]).hidden = true;
  coachWagen();
}
function coachOff() {
  $("co").hidden = $("cw").hidden = true;
}
/* Tipp zum Einkaufsmodus, sobald das erste Produkt auf der Liste steht. Wartet, bis kein anderer Hinweis und kein Fenster offen ist. */
function coachWagen() {
  $("cw").hidden =
    !liste ||
    einkaufsmodus ||
    hinweisGesehen("w") ||
    fensterOffen() ||
    ["co", "cq", "cp"].some(k => !$(k).hidden) ||
    !inhalt.items.some(i => !i.x);
}
function coachList() {
  if (!(NEWVER || CNEW) || !liste || hinweisGesehen("l") || inhalt.ob || fensterOffen()) return coachWagen();
  $("coh").textContent = NEWVER ? "Neu: mehrere Listen" : "Das ist deine erste Liste";
  $("cot").textContent =
    "Tippe auf den Namen, um ihn zu ändern oder weitere Listen anzulegen. Jede Liste kannst du mit anderen Personen teilen.";
  $("co").hidden = false;
  coachWagen();
}
function coachQty() {
  if (liste && !hinweisGesehen("q")) $("cq").hidden = false;
  coachWagen();
}
const produktAus = t => {
  const r = t.closest(".sw");
  return r ? inhalt.items.find(x => x.id === r.dataset.id && !x.x) : null;
};
/* waehlen = gleich mit der Auswahl der Kategorie */
const aufklappen = (id, waehlen = false) => {
  aufgeklappt = aufgeklappt === id && !waehlen ? null : id;
  gangWahl = waehlen;
  if (document.activeElement && $("list").contains(document.activeElement)) document.activeElement.blur();
  render();
  const r = aufgeklappt && rowEl(aufgeklappt);
  if (!r) return;
  r.lastElementChild.classList.add("neu"); /* nur beim Öffnen einblenden, nicht bei jedem Neuzeichnen */
  const q = r.getBoundingClientRect(),
    u = document.querySelector(".bar").getBoundingClientRect().top - 10,
    o = Math.max(document.querySelector("header").getBoundingClientRect().bottom, 0) + 10;
  if (q.bottom > u) scrollBy({ top: Math.min(q.bottom - u, q.top - o), behavior: "smooth" });
};
/* Knöpfe in der Liste: „xf“ = Knopf mit dieser id, „.a“ = Knopf mit data-a="…". i = Produkt der Zeile, w = Wert von data-… */
const imWagen = () => sichtbare().filter(i => i.d && !geradeAbgehakt.has(i.id));
function geaendert(i) {
  edited(i);
  save();
  render();
}
/* welcher = Nummer des Teils bei „1 l + 2“ */
function mengeAendern(i, d, welcher) {
  const q = mengeSchritt(i.q || "", d, welcher);
  if (q) i.q = q;
  else delete i.q;
  geaendert(i);
}
const gangZeigen = () => {
  gangWahl = true;
  render();
};
const LISTE_TIPP = {
  clr: () => loeschen(imWagen()),
  fi: () => einkaufAbschliessen(),
  wy: () => laufwegAntwort(true),
  wn: () => laufwegAntwort(false),
  wdx() {
    inhalt.kaufZu = now();
    save(true);
    render();
  },
  ".w": (_, k) => {
    const x = wiederEinkaufen().find(x => x.k === k);
    if (x) addAll([{ n: x.n, q: "", o: "" }], x.s);
  },
};
/* Nur mit einem Produkt dazu */
const PRODUKT_TIPP = {
  xf: i => aufklappen(i.id),
  xd: i => loeschen([i]),
  xa: i => gabEsNicht(i),
  xg: gangZeigen,
  xg2: gangZeigen,
  ".s": (i, s) => {
    i.s = s;
    i.a = gangVermuten(i.n, s);
    if (i.f) fehltSetzen(i, false); /* gilt nur für das Geschäft, in dem es fehlte */
    gangWahl = false;
    geaendert(i);
  },
  ".a": (i, a) => {
    i.a = a;
    gangWahl = false;
    gangLernen(i, a);
    geaendert(i);
  },
};
$("list").onclick = e => {
  if (dauer() - wischEnde < WISCHEN.sperre) return;
  const b = e.target.closest("button"),
    d = b && Object.keys(b.dataset)[0],
    k = b && (b.id || (d && "." + d)),
    i = produktAus(e.target),
    m = b && i && /^x([mp])(\d*)$/.exec(b.id);
  if (m) mengeAendern(i, m[1] === "p" ? 1 : -1, Number(m[2]));
  else if (LISTE_TIPP[k]) LISTE_TIPP[k](i, d && b.dataset[d]);
  else if (!i) return;
  else if (PRODUKT_TIPP[k]) PRODUKT_TIPP[k](i, d && b.dataset[d]);
  else if (e.target.closest(".ex")) return;
  else if (einkaufsmodus) tick(i);
  else if (e.target.closest(".kw")) aufklappen(i.id, true);
  else if (e.target.closest(".mo, .qy")) aufklappen(i.id);
  else tick(i);
};
$("list").onchange = e => {
  const i = produktAus(e.target),
    v = e.target.value;
  if (!i) return;
  if (e.target.id === "xn") {
    const p = i.q ? { n: sorteSchreiben(v), q: "" } : mengeTrennen(v),
      n = alsText(p.n, GRENZEN.name);
    if (!n || (n === i.n && !p.q)) return;
    if (n !== i.n) {
      i.n = n;
      merken(inhalt.hist, n, geschaeftVon(i));
      vorschlagErlauben(n);
      const a = gangVermuten(n, geschaeftVon(i));
      if (a) i.a = a;
    }
    if (p.q) i.q = p.q;
  } else if (/^xq\d*$/.test(e.target.id)) {
    const q = mengeTeilSetzen(i.q, Number(e.target.id.slice(2)), v);
    if (q) i.q = q;
    else delete i.q;
  } else if (e.target.id === "xo") {
    const o = alsText(v, GRENZEN.note);
    if (o) i.o = o;
    else delete i.o;
  } else return;
  edited(i);
  save();
  zeichnenFaellig = true;
  standZeigen();
};
$("list").addEventListener("focusin", e => {
  if (/^xq/.test(e.target.id)) e.target.select();
});
$("list").addEventListener("focusout", spaeterZeichnen);
$("list").onkeydown = e => {
  if (e.key === "Enter" && e.target.tagName === "INPUT") {
    e.preventDefault();
    e.target.blur();
  }
};
/* Wischen: nach links löscht, nach rechts heißt „Gab es nicht“ (nicht bei Abgehaktem) */
let wischen = null,
  wischEnde = -1000;
$("list").addEventListener("pointerdown", e => {
  const t = e.target.closest(".it");
  wischen =
    t && !e.button
      ? {
          t,
          w: t.closest(".sw"),
          rechts: !t.classList.contains("d"),
          x: e.clientX,
          y: e.clientY,
          id: e.pointerId,
          on: false,
          dx: 0,
        }
      : null;
});
$("list").addEventListener("pointermove", e => {
  if (!wischen || e.pointerId !== wischen.id) return;
  const dx = e.clientX - wischen.x,
    dy = e.clientY - wischen.y;
  if (!wischen.on) {
    if (Math.abs(dy) > WISCHEN.rollen && Math.abs(dy) > Math.abs(dx)) {
      wischen = null;
      spaeterZeichnen();
      return;
    }
    if ((wischen.rechts ? Math.abs(dx) : -dx) < WISCHEN.start || Math.abs(dx) < Math.abs(dy) * WISCHEN.schraeg) return;
    wischen.on = true;
    wischen.w.classList.add("mv");
    try {
      wischen.t.setPointerCapture(e.pointerId);
    } catch (_) {}
  }
  wischen.dx = wischen.rechts ? dx : Math.min(0, dx);
  wischen.t.style.transform = "translateX(" + wischen.dx + "px)";
  wischen.w.classList.toggle("re", wischen.dx > 0);
  wischen.w.classList.toggle("rdy", Math.abs(wischen.dx) > wischen.w.offsetWidth * WISCHEN.anteil);
});
const wischenFertig = e => {
  const s = wischen;
  if (!s || e.pointerId !== s.id) return;
  wischen = null;
  if (!s.on) return spaeterZeichnen(); /* erst nach dem Klick, der gleich kommt */
  wischEnde = dauer();
  const i = produktAus(s.t),
    ok =
      e.type === "pointerup" && s.w.isConnected && Math.abs(s.dx) > WISCHEN.weg && s.w.classList.contains("rdy") && i;
  s.w.classList.remove("mv");
  const weg = ok && s.dx < 0;
  s.t.style.transform = weg ? "translateX(-105%)" : "";
  setTimeout(() => {
    if (weg && !i.x) loeschen([i]);
    else if (ok && !i.x) gabEsNicht(i);
    else {
      s.w.classList.remove("rdy");
      if (zeichnenFaellig) render();
    }
  }, WISCHEN.ausklang);
};
/* Safari zieht mit der Maus sonst manchmal den Text der Zeile weg und meldet das Loslassen nicht mehr */
$("list").addEventListener("dragstart", e => {
  if (wischen) e.preventDefault();
});
/* Überall, denn losgelassen wird auch außerhalb der Liste */
addEventListener("pointerup", wischenFertig);
addEventListener("pointercancel", wischenFertig);
$("tabs").onclick = e => {
  const b = e.target.closest(".tab");
  if (!b) return;
  inhalt.view = b.dataset.v;
  if (inhalt.view !== "all") inhalt.sel = inhalt.view;
  save(true);
  render();
};
$("tg").onclick = e => {
  const b = e.target.closest("button");
  if (!b) return;
  inhalt.sel = b.dataset.t;
  if (inhalt.view !== "all") inhalt.view = inhalt.sel;
  geschaeftsauswahl(false);
  save(true);
  render();
};
/* Auswahl des Geschäfts: klappt über dem Eingabefeld auf, ein Tipp daneben schließt sie */
function geschaeftsauswahl(on) {
  $("tg").hidden = !on;
  $("tb").setAttribute("aria-expanded", on);
}
$("tb").onclick = () => geschaeftsauswahl($("tg").hidden);
addEventListener("pointerdown", e => {
  if (!$("tg").hidden && !e.target.closest(".bar")) geschaeftsauswahl(false);
});
$("tb").onkeydown = $("tg").onkeydown = e => {
  if (e.key === "Escape") {
    geschaeftsauswahl(false);
    $("tb").focus();
  }
};
$("in").oninput = vorschlaegeZeigen;
/* Das Eingabefeld würde Zeilenumbrüche verschlucken und alles zu einem Produkt machen */
$("in").addEventListener("paste", e => {
  const l = liste && e.clipboardData ? zeilen(e.clipboardData.getData("text/plain")) : [];
  if (l.length > 1 && /\n/.test(e.clipboardData.getData("text/plain").trim())) {
    e.preventDefault();
    pasteSheet(l);
  }
});
$("in").onfocus = () => {
  vorschlaegeZeigen();
  coachQty();
};
$("in").onblur = () =>
  setTimeout(() => {
    if (document.activeElement !== $("in")) vorschlaegeZeigen();
  }, 120);
/* Tipp auf einen Vorschlag darf die Tastatur nicht schließen */
["pointerdown", "mousedown"].forEach(t =>
  ["sg", "cq", "cp", "tb", "tg", "men"].forEach(k => $(k).addEventListener(t, e => e.preventDefault())),
);
/* ---- Lange drücken ----
   Am Rechner geht es auch mit der rechten Maustaste, mit der Tastatur über die Menütaste. sel = welche Teile von el es betrifft */
function langDruecken(el, sel, f) {
  let uhr = 0,
    von = null,
    fertig = false;
  const los = t => {
      if (fertig) return;
      fertig = true;
      try {
        navigator.vibrate && navigator.vibrate(15);
      } catch (_) {}
      f(t);
    },
    ende = () => clearTimeout(uhr);
  el.addEventListener("pointerdown", e => {
    const t = e.target.closest(sel);
    fertig = false;
    if (!t || e.button) return;
    von = e;
    clearTimeout(uhr);
    uhr = setTimeout(() => los(t), TAKT.lang);
  });
  el.addEventListener("pointermove", e => {
    if (von && Math.hypot(e.clientX - von.clientX, e.clientY - von.clientY) > WISCHEN.rollen) ende();
  });
  el.addEventListener("pointerup", ende);
  el.addEventListener("pointercancel", ende);
  el.addEventListener("contextmenu", e => {
    const t = e.target.closest(sel);
    if (!t) return;
    e.preventDefault();
    ende();
    los(t);
  });
  /* Nach dem langen Druck zählt das Loslassen nicht als Tipp */
  el.addEventListener(
    "click",
    e => {
      if (!fertig || !e.detail) return;
      fertig = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
}
/* Kleines Menü über der Eingabe. l = [{ic, t, f}], anker = woran es hängt */
let menueTun = [];
function menueZeigen(l, anker) {
  const m = $("men"),
    rand = $("men").parentNode.getBoundingClientRect();
  menueTun = l.map(x => x.f);
  m.innerHTML = l.map((x, n) => `<button role="menuitem" data-mn="${n}">${x.ic}${esc(x.t)}</button>`).join("");
  m.hidden = false;
  const a = anker.getBoundingClientRect(),
    links = Math.min(Math.max(a.left - rand.left, 14), rand.width - m.offsetWidth - 14);
  m.style.left = links + "px";
  m.style.bottom = rand.bottom - a.top + 8 + "px";
}
const menueZu = () => {
  $("men").hidden = true;
};
$("men").onclick = e => {
  const b = e.target.closest("button");
  if (!b) return;
  menueZu();
  menueTun[b.dataset.mn]();
};
addEventListener("pointerdown", e => {
  if (!e.target.closest("#men")) menueZu();
});
addEventListener("keydown", e => {
  if (e.key === "Escape") menueZu();
});
langDruecken($("sg"), "button", b => {
  const n = b.dataset.n || b.dataset.a;
  menueZeigen(
    [
      {
        ic: ICONS.del,
        t: "Nicht mehr vorschlagen",
        f() {
          vorschlagSperren(n);
          vorschlaegeZeigen();
          toast("„" + n + "“ wird nicht mehr vorgeschlagen", LANG, {
            t: "Rückgängig",
            f() {
              vorschlagErlauben(n);
              save(true);
              vorschlaegeZeigen();
            },
          });
        },
      },
    ],
    b,
  );
});
$("sg").onclick = e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.a) {
    add(b.dataset.a);
    vorschlaegeZeigen();
    return;
  }
  const v = $("in").value,
    i = letzterTeilAb(v),
    { q, o } = parse(v.slice(i));
  $("in").value =
    (i > 0 ? v.slice(0, i) + " " : "") + (q ? q + " " : "") + b.dataset.n + (o ? " (" + o + ")" : "") + ", ";
  $("in").focus();
  vorschlaegeZeigen();
};
const eintragen = () => {
  geschaeftsauswahl(false);
  const v = $("in").value;
  if (v.trim()) {
    const erstes = !hinweisGesehen("q");
    coachDone("q");
    add(v);
    /* Wer schon einiges eingetragen hat, erfährt einmal vom langen Druck */
    if (!erstes && $("cw").hidden && !hinweisGesehen("p") && inhalt.items.filter(i => !i.x && !i.d).length > 5)
      $("cp").hidden = false;
    $("in").value = "";
    $("in").focus();
    vorschlaegeZeigen();
  }
};
$("add").onclick = eintragen;
$("in").onkeydown = e => {
  if (e.key === "Enter") eintragen();
};
$("cl").onclick = () =>
  toast(
    NETZ_TEXT[netz],
    netz === "ok" ? MITTEL : LANG,
    netz === "ok"
      ? null
      : netz === "code"
        ? { t: "Code eingeben", f: () => codeSheet(() => (closeSheet(), sync())) }
        : { t: "Neu versuchen", f: sync },
  );
$("cok").onclick = () => coachDone("l");
$("cqk").onclick = () => coachDone("q");
$("cpk").onclick = () => coachDone("p");
$("cwk").onclick = () => coachDone("w");
/* Plus gedrückt halten: Vorlagen und Rezepte */
langDruecken(document.querySelector(".ir"), "#add", () => rezepteOeffnen());
