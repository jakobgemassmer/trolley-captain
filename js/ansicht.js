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
  full: "Die Liste ist voll. Leere erledigte Produkte, dann geht es weiter.",
  ok: "Alles gespeichert und für alle aktuell",
  off: "Keine Verbindung. Deine Änderungen werden automatisch nachgereicht.",
  deny: "Der Zugriff auf diese Liste wurde abgelehnt",
  bad: "Der Abgleich hat nicht geklappt. Deine Änderungen bleiben auf diesem Gerät gespeichert.",
};
const NETZ_KURZ = {
  neu: "Noch nicht gespeichert",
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
      ? outbox({ liste, inhalt, gedaechtnis }).filter(x => /^(i|s|mname)/.test(x[0])).length
      : 0;
  $("sb1").textContent = w ? "" : v.length ? d + " von " + v.length + " im Wagen" : "Bereit zum Planen";
  $("sb2").textContent = w ? NETZ_KURZ[netz] + ", " + w + (w === 1 ? " Änderung wartet" : " Änderungen warten") : "";
  $("wk").hidden = !bildschirm.s;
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
  grip: svg('<path d="M5 9h14M5 15h14"/>'),
  cmp: svg('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'),
  shop: svg('<path d="M4 10l1.5-5h13L20 10M5 10v9h14v-9M9 19v-5h6v5"/>'),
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
/* aufgeklappt = aufgeklapptes Produkt, gangWahl = Gang-Auswahl darin offen, geradeAbgehakt = gerade abgehakt (bleibt noch kurz stehen), hervorgehoben = kurz hervorheben */
let aufgeklappt = null,
  gangWahl = false,
  hervorgehoben = null,
  zeichnenFaellig = false;
const geradeAbgehakt = new Set();
const zeileHtml = i =>
  `<div class="sw" data-id="${esc(i.id)}"><div class="swb" aria-hidden="true">Löschen</div><div class="it${i.d ? " d" : ""}${hervorgehoben === i.id ? " hi" : ""}"><button class="ck" role="checkbox" aria-checked="${i.d ? "true" : "false"}" aria-label="${esc(i.n)}"></button><span class="nm">${esc(i.n)}${i.d && inhalt.view === "all" && !geradeAbgehakt.has(i.id) ? `<small> · ${esc(geschaeftMit(geschaeftVon(i)).name)}</small>` : ""}${i.o ? `<small class="nt">${esc(i.o)}</small>` : ""}</span>${i.q ? `<button class="qy" aria-label="Menge ${esc(i.q)} ändern">${esc(i.q)}</button>` : ""}<button class="mo" aria-label="${esc(i.n)} bearbeiten" aria-expanded="${aufgeklappt === i.id}">${ICONS.more}</button></div>${aufgeklappt === i.id ? produktHtml(i) : ""}</div>`;
function produktHtml(i) {
  const s = geschaeftMit(geschaeftVon(i)),
    g = gangVon(i),
    a = s.aisles.find(x => x.id === g);
  return (
    `<div class="ex"><label class="fl" for="xn">Produkt</label><input class="fi" id="xn" value="${esc(i.n)}" maxlength="${GRENZEN.name}" autocomplete="off" enterkeyhint="done">` +
    `<div class="qr1"><label class="fl" for="xq">Menge</label><div class="stp"><button id="xm" aria-label="Weniger"${i.q ? "" : " disabled"}>${ICONS.minus}</button><input id="xq" value="${esc(i.q || "1")}" maxlength="${GRENZEN.q}" autocomplete="off" enterkeyhint="done"><button id="xp" aria-label="Mehr">${ICONS.plus}</button></div></div>` +
    `<label class="fl" for="xo">Notiz</label><input class="fi" id="xo" value="${esc(i.o || "")}" maxlength="${GRENZEN.note}" placeholder="z. B. laktosefrei" autocomplete="off" enterkeyhint="done">` +
    (inhalt.stores.length > 1
      ? `<p class="fl">Geschäft</p><div class="chips">${inhalt.stores.map(x => `<button class="chip${x.id === s.id ? " on" : ""}" data-s="${esc(x.id)}">${esc(x.name)}</button>`).join("")}</div>`
      : "") +
    (s.s
      ? `<p class="fl">Gang in ${esc(s.name)}</p><div class="chips">${gangWahl ? s.aisles.map(x => `<button class="chip${x.id === g ? " on" : ""}" data-a="${esc(x.id)}">${aisleHtml(x)}</button>`).join("") : `<button class="chip on" id="xg">${aisleHtml(a || { id: "so", name: CFG.texte.rest })}</button><button class="chip" id="xg2">Ändern</button>`}</div>`
      : "") +
    `<div class="exb"><button class="del" id="xd">Löschen</button><button class="fin" id="xf">Fertig</button></div></div>`
  );
}
const anzahlOffen = l => l.filter(i => !i.d).length;
/* Gruppe mit den Emojis des Gangs links, bei sortierten Geschäften (named) mit seinem Namen darüber. Ein Tipp auf die Emojis nennt ihn. */
function gruppeHtml(id, name, l, e, named) {
  const n = esc(splitName(name)[1] || name);
  return `<div class="gp"><h3><button class="gs" data-gn="${n}" aria-label="${n}">${signHtml(aisleSign(id, name, e))}</button></h3><div>${named ? `<p class="gn" aria-hidden="true">${n}</p>` : ""}${l.map(zeileHtml).join("")}</div></div>`;
}
function gruppenHtml(s, l) {
  let h = "";
  if (s.s) {
    const g = new Map(l.map(i => [i, gangVon(i)]));
    s.aisles.forEach(a => {
      const x = l.filter(i => g.get(i) === a.id);
      if (x.length) h += gruppeHtml(a.id, a.name, x, a.e, true);
    });
    const r = l.filter(i => !g.get(i));
    if (r.length) h += gruppeHtml("so", CFG.texte.rest, r, "", true);
    return h;
  }
  /* Ohne Sortierung bleibt die Reihenfolge. Nur was ohnehin untereinander steht und zusammengehört, teilt sich ein Zeichen. */
  for (let x = 0; x < l.length;) {
    const g = i => katalogGang(clean(i.n)) || "so",
      id = g(l[x]),
      d = katalog.a.find(y => y[0] === id);
    let y = x + 1;
    while (y < l.length && g(l[y]) === id) y++;
    h += gruppeHtml(id, d ? d[1] + " " + d[2] : CFG.texte.rest, l.slice(x, y));
    x = y;
  }
  return h;
}
/* Karten über der Liste, sobald nichts mehr offen ist */
function kartenHtml(done) {
  const s = inhalt.stores.find(x => (inhalt.view === "all" || inhalt.view === x.id) && laufwegVorschlag(x)),
    nm = id => {
      const [e, n] = splitName(s.aisles.find(a => a.id === id).name);
      return esc(n || e);
    };
  let h = "";
  if (s) {
    const r = laufwegVorschlag(s);
    h += `<section class="cd"><h3>Laufweg bei ${esc(s.name)} anpassen?</h3><p>Du holst „${nm(r.erst)}“ meist vor „${nm(r.dann)}“. Soll die Liste so sortiert werden?</p><div><button class="no" id="wn">Nein</button><button id="wy">Anpassen</button></div></section>`;
  }
  if (done)
    h += `<section class="cd"><h3>Alles eingekauft 🎉</h3><p>${done} ${done === 1 ? "Produkt" : "Produkte"} im Wagen</p><div><button id="fi">Einkauf abschließen</button></div></section>`;
  return h;
}
function render() {
  const v = sichtbare(),
    open = v.filter(i => !i.d || geradeAbgehakt.has(i.id)),
    done = v.filter(i => i.d && !geradeAbgehakt.has(i.id));
  kopfZeichnen();
  standZeigen();
  $("prog").style.width = (v.length ? (v.filter(i => i.d).length / v.length) * 100 : 0) + "%";
  const cnt = id => inhalt.items.filter(i => !i.x && !i.d && (id === "all" || geschaeftVon(i) === id)).length;
  $("tabs").innerHTML = [["all", "Alle"], ...inhalt.stores.map(s => [s.id, s.name])]
    .map(
      ([id, n]) =>
        `<button class="tab${inhalt.view === id ? " on" : ""}" data-v="${esc(id)}"${inhalt.view === id ? ' aria-current="true"' : ""}>${esc(n)}<i>${cnt(id) || ""}</i></button>`,
    )
    .join("");
  const ts = geschaeftMit(inhalt.sel);
  $("tb").hidden = inhalt.stores.length < 2;
  $("tbn").textContent = ts ? ts.name : "";
  $("tb").setAttribute("aria-label", "Geschäft: " + (ts ? ts.name : "") + ". Ändern");
  $("tg").innerHTML =
    "<em>Eintragen für</em>" +
    inhalt.stores
      .map(
        s =>
          `<button data-t="${esc(s.id)}" class="${inhalt.sel === s.id ? "on" : ""}" aria-pressed="${inhalt.sel === s.id}">${esc(s.name)}</button>`,
      )
      .join("");
  /* Während in der Liste getippt oder gewischt wird, bleibt sie stehen und wird danach neu gezeichnet */
  const f = document.activeElement,
    inL = f && $("list").contains(f);
  if ((inL && f.tagName === "INPUT") || (wischen && wischen.on)) {
    zeichnenFaellig = true;
    return;
  }
  zeichnenFaellig = false;
  let h = "";
  inhalt.stores.forEach(s => {
    const l = open.filter(i => geschaeftVon(i) === s.id);
    if (l.length)
      h += `<section>${inhalt.view === "all" ? `<h2>${esc(s.name)}${anzahlOffen(l) ? `<span>${anzahlOffen(l)}</span>` : ""}</h2>` : ""}${gruppenHtml(s, l)}</section>`;
  });
  if (!open.length) h = kartenHtml(done.length);
  if (done.length)
    h += `<section><h3>✓ Im Wagen<span>${done.length}</span>${open.length ? `<button id="clr">Leeren</button>` : ""}</h3>${done.map(zeileHtml).join("")}</section>`;
  if (!v.length)
    h += `<div class="empty"><b>🛒</b>Noch nichts auf der Liste.<br>${inhalt.stores.length > 1 ? "Wähle unten das Geschäft und tippe" : "Tippe unten"} ein Produkt ein, gern mit Menge. Mehrere trennst du mit Komma.</div>`;
  const fk = inL ? f.id || (f.classList.contains("ck") ? "ck" : f.classList.contains("mo") ? "mo" : "") : "",
    fr = inL && f.closest(".sw");
  $("list").innerHTML = h;
  wischen = null; /* begonnenes Wischen gehört zu einer Zeile, die es nicht mehr gibt */
  if (fk) {
    const r = fr && rowEl(fr.dataset.id),
      n = r && (fk === "ck" || fk === "mo" ? r.querySelector("." + fk) : $(fk));
    if (n && n.focus) n.focus({ preventScroll: true });
  }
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
  $(k === "l" ? "co" : "cq").hidden = true;
}
function coachOff() {
  $("co").hidden = true;
}
function coachList() {
  if (!(NEWVER || CNEW) || !liste || hinweisGesehen("l") || inhalt.ob || document.body.classList.contains("so")) return;
  $("coh").textContent = NEWVER ? "Neu: mehrere Listen" : "Das ist deine erste Liste";
  $("cot").textContent =
    "Tippe auf den Namen, um ihn zu ändern oder weitere Listen anzulegen, zum Beispiel für die WG. Jede Liste kannst du mit anderen Personen teilen.";
  $("co").hidden = false;
}
function coachQty() {
  if (liste && !hinweisGesehen("q")) $("cq").hidden = false;
}
const produktAus = t => {
  const r = t.closest(".sw");
  return r ? inhalt.items.find(x => x.id === r.dataset.id && !x.x) : null;
};
const aufklappen = id => {
  aufgeklappt = aufgeklappt === id ? null : id;
  gangWahl = false;
  if (document.activeElement && $("list").contains(document.activeElement)) document.activeElement.blur();
  render();
  const r = aufgeklappt && rowEl(aufgeklappt);
  if (!r) return;
  r.lastElementChild.classList.add("neu"); /* nur beim Öffnen einblenden, nicht bei jedem Neuzeichnen */
  const q = r.getBoundingClientRect(),
    u = document.querySelector(".bar").getBoundingClientRect().top - 10;
  if (q.bottom > u) scrollBy({ top: Math.min(q.bottom - u, q.top - 10), behavior: "smooth" });
};
$("list").onclick = e => {
  if (dauer() - wischEnde < 350) return;
  if (e.target.id === "clr" || e.target.id === "fi") {
    loeschen(
      sichtbare().filter(i => i.d && !geradeAbgehakt.has(i.id)),
      e.target.id === "fi" ? "Einkauf abgeschlossen" : "",
    );
    return;
  }
  const gs = e.target.closest(".gs");
  if (gs) {
    toast(gs.dataset.gn);
    return;
  }
  if (e.target.id === "wy" || e.target.id === "wn") {
    laufwegAntwort(e.target.id === "wy");
    return;
  }
  const i = produktAus(e.target);
  if (!i) return;
  if (e.target.closest(".ex")) {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.id === "xf") {
      aufklappen(i.id);
      return;
    }
    if (b.id === "xd") {
      loeschen([i]);
      return;
    }
    if (b.id === "xg" || b.id === "xg2") {
      gangWahl = true;
      render();
      return;
    }
    if (b.id === "xm" || b.id === "xp") {
      const q = mengeSchritt(i.q || "", b.id === "xp" ? 1 : -1);
      if (q) i.q = q;
      else delete i.q;
    } else if (b.dataset.s) {
      i.s = b.dataset.s;
      i.a = gangVermuten(i.n, i.s);
      gangWahl = false;
    } else if (b.dataset.a) {
      i.a = b.dataset.a;
      gangWahl = false;
      gangLernen(i, b.dataset.a);
    } else return;
    edited(i);
    save();
    render();
    return;
  }
  if (e.target.closest(".mo") || e.target.closest(".qy")) {
    aufklappen(i.id);
    return;
  }
  tick(i);
};
$("list").onchange = e => {
  const i = produktAus(e.target),
    v = e.target.value;
  if (!i) return;
  if (e.target.id === "xn") {
    const p = i.q ? { n: v, q: "" } : mengeTrennen(v),
      n = alsText(p.n, GRENZEN.name);
    if (!n || (n === i.n && !p.q)) return;
    if (n !== i.n) {
      i.n = n;
      merken(inhalt.hist, n);
      const a = gangVermuten(n, geschaeftVon(i));
      if (a) i.a = a;
    }
    if (p.q) i.q = p.q;
  } else if (e.target.id === "xq") {
    const p = mengeLesen(v),
      q = p ? mengeSchreiben(p.v, p.u) : alsText(v, GRENZEN.q);
    if (q && q !== "1") i.q = q;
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
  if (e.target.id === "xq") e.target.select();
});
$("list").addEventListener("focusout", spaeterZeichnen);
$("list").onkeydown = e => {
  if (e.key === "Enter" && e.target.tagName === "INPUT") {
    e.preventDefault();
    e.target.blur();
  }
};
/* Wischen nach links löscht */
let wischen = null,
  wischEnde = -1000;
$("list").addEventListener("pointerdown", e => {
  const t = e.target.closest(".it");
  wischen =
    t && !e.button ? { t, w: t.closest(".sw"), x: e.clientX, y: e.clientY, id: e.pointerId, on: false, dx: 0 } : null;
});
$("list").addEventListener("pointermove", e => {
  if (!wischen || e.pointerId !== wischen.id) return;
  const dx = e.clientX - wischen.x,
    dy = e.clientY - wischen.y;
  if (!wischen.on) {
    if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
      wischen = null;
      return;
    }
    if (dx > -12 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    wischen.on = true;
    wischen.w.classList.add("mv");
    try {
      wischen.t.setPointerCapture(e.pointerId);
    } catch (_) {}
  }
  wischen.dx = Math.min(0, dx);
  wischen.t.style.transform = "translateX(" + wischen.dx + "px)";
  wischen.w.classList.toggle("rdy", -wischen.dx > wischen.w.offsetWidth * 0.35);
});
const wischenFertig = e => {
  const s = wischen;
  if (!s || e.pointerId !== s.id) return;
  wischen = null;
  if (!s.on) return;
  wischEnde = dauer();
  const i = produktAus(s.t),
    ok = e.type === "pointerup" && s.w.isConnected && s.dx < -100 && s.w.classList.contains("rdy") && i;
  s.w.classList.remove("mv");
  s.t.style.transform = ok ? "translateX(-105%)" : "";
  setTimeout(() => {
    if (ok && !i.x) loeschen([i]);
    else {
      s.w.classList.remove("rdy");
      if (zeichnenFaellig) render();
    }
  }, 190);
};
$("list").addEventListener("pointerup", wischenFertig);
$("list").addEventListener("pointercancel", wischenFertig);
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
  ["sg", "cq", "tb", "tg"].forEach(k => $(k).addEventListener(t, e => e.preventDefault())),
);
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
    coachDone("q");
    add(v);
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
  toast(NETZ_TEXT[netz], netz === "ok" ? MITTEL : LANG, netz === "ok" ? null : { t: "Neu versuchen", f: sync });
$("wk").onclick = () => toast("Der Bildschirm bleibt beim Einkaufen an", MITTEL);
$("cok").onclick = () => coachDone("l");
$("cqk").onclick = () => coachDone("q");
