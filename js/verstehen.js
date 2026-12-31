/* Produkte verstehen: Gleiches trotz Mehrzahl und anderer Wörter erkennen, Tippfehler berichtigen, „Milch und Brot“ trennen.
   Geprüft in tests/unit/verstehen.test.js */
/* ---- Vergleichen ----
   Diese Wörter sähen ohne Endung und Umlaut aus wie ein anderes Produkt: Kräuter und Kraut, Kohle und Kohl */
const EIGENES_WORT = new Set(["kräuter", "kohle", "körner", "eisen", "butt", "rose"]);
let verstehenVorrat = {};
/* Aus dem Katalog: form = Schreibweise je Grundform, gleich = Grundform eines anderen Worts für dasselbe, namen = alle zum Vergleichen */
function woerterbuch() {
  if (verstehenVorrat.von === katalogIndex) return verstehenVorrat;
  const form = new Map(),
    gleich = new Map(),
    v = (verstehenVorrat = {
      von: katalogIndex,
      form,
      gleich,
      namen: [],
      schluessel: new Map(),
      tippfehler: new Map(),
    });
  katalogIndex.namen.forEach(n => {
    const g = grundform(n);
    if (!form.has(g)) form.set(g, n);
  });
  katalogIndex.gleich.forEach(l => l.forEach(n => gleich.set(grundform(n), grundform(l[0]))));
  /* Marken und Seltenes sind kein Ziel einer Berichtigung */
  v.namen = katalogIndex.sug.map(n => [buchstaben(n), n]).filter(x => x[0].length > 3);
  return v;
}
/* Kleine Buchstaben und Ziffern ohne Akzente: „Crème fraîche“ und „Creme Fraiche“ sind gleich */
const buchstaben = t =>
  t
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]|[^\p{L}\p{N},%]/gu, "");
/* Ohne Mehrzahl-Endung. „Schokoeis“ ist keine Mehrzahl, sonst würden daraus Schokoeier. */
function grundform(n) {
  const k = clean(n).toLowerCase();
  return EIGENES_WORT.has(k) ? "=" + k : buchstaben(/(?:ss|eis)$/.test(k) ? k : stem(k)) || k || n;
}
/* Zwei Namen mit demselben Schlüssel sind dasselbe Produkt: Apfel und Äpfel, Möhren und Karotten */
function schluessel(n) {
  const { schluessel: s, gleich } = woerterbuch();
  if (!s.has(n)) {
    const g = grundform(n);
    s.set(n, gleich.get(g) || g);
  }
  return s.get(n);
}
const same = (a, b) => schluessel(a) === schluessel(b);
/* Übliche Schreibweise: „Apfel“ wird zu „Äpfel“, „weisswein“ zu „Weißwein“. „Brezn“ bleibt „Brezn“, und aus „Salate“ wird nicht „Salat“. */
function schreiben(n) {
  if (/^ei$/i.test(clean(n))) return "Eier";
  const e = woerterbuch().form.get(grundform(n));
  if (!e || e.toLowerCase() === n.toLowerCase() || e.length < clean(n).length) return n;
  return n.replace(clean(n), () => e);
}
/* ---- Tippfehler ----
   Abstand zweier Wörter. Ein Buchstabe zu viel, zu wenig oder vertauscht zählt 1, ein falscher 1,5. Liegt er auf der Tastatur daneben
   oder klingt er ähnlich, zählt er in längeren Wörtern auch nur 1. anfang = b darf länger sein, weil noch getippt wird. */
const TASTEN = ["qwertzuiop", "asdfghjkl", "yxcvbnm"],
  KLINGT = new Set("fv vf wv vw dt td gk kg bp pb ck kc zs sz iy yi cz zc ae ea".split(" "));
const ort = c => {
  const z = TASTEN.findIndex(r => r.includes(c));
  return z < 0 ? null : [z, TASTEN[z].indexOf(c) + z / 2];
};
const aehnlich = (a, b) => {
  const x = ort(a),
    y = ort(b);
  return KLINGT.has(a + b) || (!!x && !!y && Math.abs(x[0] - y[0]) < 2 && Math.abs(x[1] - y[1]) <= 1);
};
function abstand(a, b, hoechstens, anfang) {
  if (a[0] !== b[0] && !(a[0] === b[1] && a[1] === b[0])) return 9;
  if (a.length - b.length > hoechstens || (!anfang && b.length - a.length > hoechstens)) return 9;
  const n = Math.min(b.length, a.length + hoechstens);
  let vorletzte = [],
    letzte = Array.from({ length: n + 1 }, (_, x) => x);
  for (let i = 1; i <= a.length; i++) {
    const zeile = [i];
    for (let j = 1; j <= n; j++) {
      const p = a[i - 1],
        q = b[j - 1];
      zeile[j] = Math.min(
        letzte[j] + 1,
        zeile[j - 1] + 1,
        letzte[j - 1] + (p === q ? 0 : a.length > 5 && aehnlich(p, q) ? 1 : 1.5),
        i > 1 && j > 1 && p === b[j - 2] && a[i - 2] === q ? vorletzte[j - 2] + 1 : 9,
      );
    }
    if (Math.min(...zeile) > hoechstens) return 9;
    vorletzte = letzte;
    letzte = zeile;
  }
  return anfang ? Math.min(...letzte) : letzte[n];
}
/* Dinge, die ähnlich heißen wie ein Produkt, aber etwas anderes sind */
const ALLTAG = new Set(
  (
    "eimer tube salbe säge matte spritze schlitten schminke nieten niete taschenbücher tropfen latte pins kombi rahmen hammer hefte " +
    "säcke shake radierer schnitzer biber rolladen mäuschen ranken schnitte schmelz geräte puppe kissen lampe pinsel schere spaten decke leiter maus karte karten tasche taschen kasse"
  ).split(" "),
);
const fehlerErlaubt = k => (k.length < 4 ? 0 : k.length < 8 ? 1 : 2);
/* Ähnliche Namen aus dem Katalog, die ähnlichsten zuerst: [Abstand, Name] */
function aehnliche(t, anfang) {
  const k = buchstaben(t),
    e = fehlerErlaubt(k);
  if (!e) return [];
  return woerterbuch()
    .namen.map(([b, n]) => [abstand(k, b, e, anfang), n])
    .filter(x => x[0] <= e)
    .sort((a, b) => a[0] - b[0]);
}
/* „Brokolli“ → „Brokkoli“. Nur wenn die App das Wort gar nicht einordnen kann und genau ein Produkt am ähnlichsten ist, sonst "" */
function tippfehler(n) {
  const v = woerterbuch(),
    k = clean(n);
  if (!v.tippfehler.has(k)) {
    const [a, b] =
      v.form.has(grundform(k)) || v.gleich.has(grundform(k)) || katalogGang(k) || ALLTAG.has(k.toLowerCase())
        ? []
        : aehnliche(k);
    v.tippfehler.set(k, a && !(b && b[0] === a[0] && !same(a[1], b[1])) ? a[1] : "");
  }
  return v.tippfehler.get(k);
}
/* ---- Trennen ohne Komma ---- */
/* Allgemeine Wörter, die nicht im Katalog stehen */
const ALLGEMEINES = new Set(
  "wurst fleisch fisch saft kräuter pasta gewürze snacks süßigkeiten getränke beeren suppe soße".split(" "),
);
const kennt = n =>
  ALLGEMEINES.has(clean(n).toLowerCase()) ||
  woerterbuch().form.has(grundform(n)) ||
  woerterbuch().gleich.has(grundform(n));
/* „Zitronen Tee“ und „Vanille Eis“ sind ein Produkt: erst der Geschmack, dann was es ist */
const GRUNDWORT =
    /^(?:eis|chips|tee|saft|suppe|sauce|soße|joghurt|quark|pudding|sirup|schokolade|öl|essig|ketchup|pesto|kuchen|creme|limo|limonade|pulver|salz|salat|riegel|bonbons|milch|wasser|butter|nudeln|püree|mehl|brühe|marmelade|likör|schnaps|kekse|cracker|mark)$/i,
  GESCHMACK =
    /^(?:vanille|schoko(?:lade)?|knoblauch|kräuter|honig|kokos|curry|zimt|pfeffer|salz|kaffee|karamell|sesam)$/i,
  /* Mit diesen Wörtern gehört das Folgende zum Produkt davor: „Pizza mit Käse und Schinken“ */
  BINDEWORT = /(?:^|\s)(?:mit|ohne|oder|bzw\.?|aus|von|vom|der|die|das|des|den|dem|im|in|auf|nach|à|statt)(?=\s|$)/i,
  UND = /\s+(?:und|u\.|sowie|&|\+)\s+/i;
const einProdukt = (a, b) =>
  kennt(a + b) ||
  PAARE.test(a + " " + b) ||
  PAARE.test(b + " " + a) ||
  (SORTE_DAHINTER.test(a) && (GESCHMACK.test(b) || schreiben(b).toLowerCase() !== b.toLowerCase())) ||
  (GRUNDWORT.test(b) &&
    (GESCHMACK.test(a) ||
      (["ob", "gm"].includes(katalogGang(a)) && !/beeren$/i.test(a)) ||
      /* „Kartoffel Suppe“: allein stünde da „Kartoffeln“ */
      schreiben(a).toLowerCase() !== a.toLowerCase()));
/* Wörter vor einem Produkt, die dazugehören: Mengen und „rote“, „frisches“ */
const mengeVorn = t => !!mengeLesen(t) || !!mengeLesen(mengenwoerter(t + " x").replace(/ x$/, "")),
  EIGENSCHAFT = /^\p{Ll}{2,}e[rsnm]?$/u,
  /* Umgekehrt geschrieben: „Chips Paprika“, „Joghurt Erdbeere“ */
  SORTE_DAHINTER = /^(?:eis|chips|tee|saft|joghurt|quark|pudding|sirup|schokolade|riegel|bonbons|limo|kekse)$/i,
  PAARE =
    /^(?:pizza (?:salami|schinken|thunfisch|spinat|käse|tonno)|chips (?:paprika|salz|essig)|wasser sprudel|brot (?:dinkel|roggen|körner|kümmel)|milch hafer|nudeln (?:dinkel|vollkorn))$/i;
/* Wörter ohne Satzzeichen an bekannten Produkten teilen: „Mehl Milch 5 Äpfel“. [] = etwas ist unbekannt, dann bleibt alles zusammen.
   auchFehler = Wörter mit Tippfehler zählen als bekannt */
function teileFinden(s, auchFehler) {
  const kenne = n => kennt(n) || (auchFehler && !n.includes(" ") && !!tippfehler(n));
  if (kenne(parse(s).n)) return [s];
  const w = s.split(" "),
    mengeHinten = !/^\d/.test(s) && /\d\S*(?: \p{L}+)?$/u.test(s) && !kenne(w.at(-1)),
    l = [];
  let vor = [];
  for (let i = 0; i < w.length;) {
    let n = Math.min(4, w.length - i);
    while (n && !kenne(w.slice(i, i + n).join(" "))) n--;
    if (!n) {
      vor.push(w[i++]);
      continue;
    }
    if (n === 1 && w[i + 1] && einProdukt(w[i], w[i + 1])) n = 2;
    const menge = vor.join(" ");
    if (mengeHinten && l.length && mengeVorn(menge)) {
      l[l.length - 1] += " " + menge;
      vor = [];
    }
    l.push([...vor, ...w.slice(i, i + n)].join(" "));
    vor = [];
    i += n;
  }
  if (vor.length) {
    if (!l.length || !mengeVorn(vor.join(" "))) return [];
    l[l.length - 1] += " " + vor.join(" ");
  }
  const passt = t => {
    const x = parse(t).n.split(" ");
    while (x.length > 1 && !kenne(x.join(" ")) && !einProdukt(x[0], x[1]))
      if (!EIGENSCHAFT.test(x.shift())) return false;
    return kenne(x.join(" ")) || (x.length === 2 && einProdukt(...x));
  };
  return l.every(passt) ? l : [];
}
/* „Müllbeutel 35l und 50l“ sind zwei Sorten, „Milch 1 l und 2 l“ ist eine Menge */
function mengenAufteilen(l) {
  const [erstes, ...rest] = l,
    letztes = l.at(-1);
  if (rest.length && rest.every(x => mengeLesen(x))) {
    const m = NAME_MIT_LITER.exec(erstes);
    if (!m) return [erstes + " + " + rest.join(" + ")];
    return [erstes, ...rest.map(x => m[1] + " " + x)];
  }
  const m = l.length > 1 && l.slice(0, -1).every(x => mengeLesen(x)) && LITER_VOR_NAME.exec(letztes);
  return m ? l.map(x => (x === letztes ? x : x + " " + m[2])) : null;
}
const FESTE_PAARE = /^(?:fisch|fish) (?:und|&|and) chips$|^(?:mac|macaroni) (?:and|&) cheese$/i;
/* Ein Stück der Eingabe in seine Produkte trennen. Nur wenn die App jeden Teil kennt, sonst bleibt es, wie es ist. */
function trennen(s) {
  s = s.trim().replace(/\s+/g, " ");
  if (!/\s/.test(s) || /[()]/.test(s) || kennt(s) || FESTE_PAARE.test(s)) return [s];
  const l = s.split(UND),
    mengen = l.length > 1 && mengenAufteilen(l);
  if (mengen) return mengen;
  const { n, o } = notizTrennen(s);
  if (BINDEWORT.test(n) || /-(?:\s|$)/.test(n)) return [s];
  /* Am Anfang steht jedes Wort groß, auch „Frische Milch“ */
  const klein = n.replace(/^\p{Lu}\p{Ll}+e[rsnm]?(?= )/u, w => (kennt(w) || katalogGang(w) ? w : w.toLowerCase()));
  const teile = klein.split(UND).map(x => {
    let f = teileFinden(x);
    if (!f.length) {
      const g = teileFinden(x, true);
      if (g.length > 2 || (g.length && l.length > 1)) f = g;
    }
    /* „2 Dinkelstangen und 3 Wuppis“: Eine Menge vor jedem Teil zeigt es auch ohne Katalog */
    return f.length || l.length < 2 || !l.every(y => /^\d/.test(y) && parse(y).q) ? f : [x];
  });
  if (teile.some(x => !x.length)) return [s];
  const alle = teile.flat();
  if (alle.length < 2) return [s];
  if (o) alle.push(`${alle.pop()} (${o})`);
  return alle;
}
/* Namen schreiben wie im Katalog und Tippfehler berichtigen. tipp = so stand es da, wenn die App berichtigt hat */
function verstehen(p) {
  if (p.roh) return p;
  const n = schreiben(p.n),
    besser = Object.hasOwn(inhalt.eigen, clean(p.n).toLowerCase()) ? "" : tippfehler(n);
  return besser ? { ...p, n: besser, tipp: p.n } : { ...p, n };
}
/* Getippten Text in Produkte zerlegen: [{n, q, o, tipp, roh, teile}], roh = so getippt, teile = in so viele Produkte getrennt */
function eingabeLesen(text) {
  const stuecke = aufteilen(text);
  /* „Müllbeutel 35 l, 50 l“ und „Mehl, 500 g“ */
  for (let x = 1; x < stuecke.length; x++)
    if (mengeLesen(stuecke[x])) {
      const m = NAME_MIT_LITER.exec(stuecke[x - 1]);
      if (m) stuecke[x] = m[1] + " " + stuecke[x];
      else if (!parse(stuecke[x - 1]).q) stuecke.splice(--x, 2, stuecke[x] + " " + stuecke[x + 1]);
    }
  return stuecke.flatMap(roh => {
    const teile = Object.hasOwn(inhalt.eigen, clean(roh).toLowerCase()) ? [roh] : trennen(roh);
    return teile.map(t => ({ ...verstehen(alsKonserve(parse(t))), roh, teile: teile.length }));
  });
}
