/* Geschäftstypen und ihre Kategorien aus daten/katalog.json. Welche Kategorie zu einem Produkt passt, hängt vom Typ ab:
   Shampoo steht in der Drogerie bei „Haare“, im Supermarkt bei „Drogerie“. Geprüft in tests/unit/kategorien.test.js */
/* Typ „-“: absichtlich ohne Kategorien, eine schlichte Liste */
const OHNE_KATEGORIEN = "-";
let feinVorrat = new Map(),
  feinVon = null;
const typMit = id => katalogIndex.typen.find(t => t.id === id) || null;
/* Unbekannte Geschäfte am Namen erkennen: „Bäckerei Müller“ */
const TYP_IM_NAMEN = [
  [/bäck|backstube|brot|konditor|café|cafe/, "baeckerei"],
  [/metzg|fleischer|schlacht/, "metzgerei"],
  [/wochenmarkt|markthalle|hofladen|\bhof\b|bauernmarkt|gemüseladen/, "markt"],
  [/asia|orient|china|thai|korea|japan|vietnam/, "asia"],
  [/bio(?!log)|reform|naturkost|unverpackt/, "biomarkt"],
  [/apothek/, "apotheke"],
  [/drogerie/, "drogerie"],
  [/parfüm/, "parfuemerie"],
  [/getränk|weinhand|\bwein/, "getraenke"],
  [/baumarkt|baustoff|eisenwaren|gartencenter|gärtner|raiffeisen/, "baumarkt"],
  [/möbel|einrichtung/, "moebel"],
  [/schuh/, "schuhe"],
  [/sport/, "sport"],
  [/mode|kleidung|textil/, "kleidung"],
  [/buch|bücher/, "buch"],
  [/elektro|technik|computer/, "technik"],
  [/tier|zoo/, "tier"],
  [/kiosk|späti|trinkhalle|tankstelle|büdchen|aral|shell|\bjet\b/, "kiosk"],
  [/online|internet|versand/, "online"],
  [/kaffee|rösterei/, "kaffee"],
  [/supermarkt|discount/, "supermarkt"],
];
/* Typ eines Geschäfts laut Katalog oder Name, sonst "" */
function typVermuten(name) {
  const e = storeCat(name),
    t = e && katalogIndex.typVon.get(e[0]);
  if (t) return t;
  const k = name.toLowerCase(),
    m = TYP_IM_NAMEN.find(x => x[0].test(k));
  return m && typMit(m[1]) ? m[1] : "";
}
const typVon = s => s.ty || typVermuten(s.name) || "supermarkt";
/* Kategorien eines Typs als Gänge zum Speichern */
const kategorienVon = id => {
  const t = typMit(id);
  return t ? t.kat.map(k => ({ id: k.id, name: k.e + " " + k.n })) : [];
};
/* Passende Kategorien eines Typs, die beste zuerst. grob = Gang laut katalogGang(). Sie entscheidet, wenn kein Stichwort passt. */
function kategorienFuer(id, n) {
  if (feinVon !== katalogIndex) {
    feinVon = katalogIndex;
    feinVorrat = new Map();
  }
  const key = id + "|" + n.toLowerCase();
  if (feinVorrat.has(key)) return feinVorrat.get(key);
  const t = typMit(id),
    grob = katalogGang(n),
    s = schluessel(n),
    ws = words(n.replace(/\([^)]*\)/g, " "));
  if (t) t.kat.forEach(k => (k.bs ??= k.b.split(", ").map(schluessel)));
  const punkte = k => {
    if (k.bs.includes(s) && (!k.nur.length || k.nur.includes(grob))) return 1000;
    let p = k.grob.includes(grob) && grob ? 1 : 0;
    if (!k.nur.length || k.nur.includes(grob) || !grob)
      k.w.forEach(w =>
        ws.forEach(x => {
          const l = w.length;
          if (x === w || stem(x) === stem(w)) p = Math.max(p, 3 * l + 1);
          else if (x.endsWith(w) || (stem(w).length > 3 && stem(x).endsWith(stem(w)))) p = Math.max(p, 2 * l + 1);
          else if (l > 3 && x.startsWith(w)) p = Math.max(p, l);
        }),
      );
    return p;
  };
  const l = t
    ? t.kat
        .filter(k => k.id !== "so")
        .map(k => [punkte(k), k.id])
        .filter(x => x[0])
        .sort((a, b) => b[0] - a[0])
        .map(x => x[1])
    : [];
  feinVorrat.set(key, l);
  return l;
}
/* Kategorie eines Produkts in diesem Geschäft. "" = passt nirgends */
const kategorieVermuten = (s, n) =>
  kategorienFuer(typVon(s), n).find(id => hatGang(s, id)) || gangZuordnen(s, katalogGang(n));
/* Kategorien für einen anderen Typ: seine eigenen, dazu alles, was jemand selbst angelegt oder umbenannt hat */
function kategorienTauschen(s, typ) {
  const alt = kategorienVon(typVon(s)),
    eigene = s.aisles.filter(a => !alt.some(k => k.id === a.id && k.name === a.name)),
    l = kategorienVon(typ).filter(k => !eigene.some(a => a.id === k.id));
  vorSonstiges(l, eigene);
  s.aisles = l.slice(0, GRENZEN.aisles);
}
const vorSonstiges = (l, eigene) => {
  const x = l.findIndex(k => k.id === "so");
  l.splice(x < 0 ? l.length : x, 0, ...eigene);
};
/* ---- Geschäfte aus älteren Versionen umstellen ----
   Früher hatte jedes Geschäft dieselben zwölf Gänge. Wer sie nicht angefasst hat, bekommt die Kategorien seines Geschäftstyps.
   Eigene und umbenannte bleiben, ebenso eine eigene Reihenfolge und was jemand gelöscht hat. Jedes Handy rechnet dasselbe Ergebnis
   aus: at rückt nur um eins vor, damit spätere Änderungen anderer gewinnen. */
const ALTE_GAENGE = [
  ["ob", "Obst"],
  ["br", "Brot & Backwaren"],
  ["gm", "Gemüse"],
  ["au", "Aufstrich & Müsli"],
  ["ko", "Konserven & Nudeln"],
  ["sn", "Süßes & Snacks"],
  ["ge", "Getränke"],
  ["fl", "Fleisch & Fisch"],
  ["mi", "Milch & Käse"],
  ["ha", "Haushalt & Drogerie"],
  ["tk", "Tiefkühl"],
  ["so", "Sonstiges"],
];
/* Neue Kategorien stehen hinter der, aus der sie entstanden sind */
const ENTSTANDEN = { kt: "au", bg: "ko", fi: "fl", dr: "ha", pf: "mi" };
const alterPlatz = a => ALTE_GAENGE.findIndex(([id, n]) => id === a.id && splitName(a.name)[1] === n);
function umstellen(s) {
  if (!s.t || s.ty === OHNE_KATEGORIEN || !katalogIndex.typen.length) return false;
  const typ = s.ty || typVermuten(s.name),
    kat = kategorienVon(typ || "supermarkt"),
    da = id => s.aisles.some(a => a.id === id),
    alt = new Set(ALTE_GAENGE.map(x => x[0]));
  if (!s.aisles.length) {
    /* Bisher ohne Gänge, weil die App den Typ nicht kannte */
    if (s.ty || !typ) return false;
  } else {
    const veraltet = a =>
      alterPlatz(a) >= 0 && !kat.some(k => k.id === a.id && splitName(k.name)[1] === splitName(a.name)[1]);
    /* Abgeschaltete bleiben eine schlichte Liste, schon umgestellte unberührt */
    if (!s.s || !s.aisles.some(veraltet) || kat.some(k => !alt.has(k.id) && da(k.id))) return false;
  }
  const eigene = s.aisles.filter(a => alterPlatz(a) < 0),
    folge = s.aisles.map(alterPlatz).filter(x => x >= 0);
  let l = kat.filter(k => !eigene.some(a => a.id === k.id) && (!s.aisles.length || !alt.has(k.id) || da(k.id)));
  if (kat.some(k => k.id === "gm") && folge.some((x, i) => i && x < folge[i - 1])) {
    /* Eigener Laufweg: Was es schon gab, bleibt an seinem Platz */
    const neu = s.aisles.map(a => (alterPlatz(a) < 0 ? a : l.find(k => k.id === a.id))).filter(Boolean);
    l.filter(k => !neu.includes(k)).forEach(k => {
      const x = neu.findIndex(a => a.id === ENTSTANDEN[k.id]);
      neu.splice(x < 0 ? neu.length : x + 1, 0, k);
    });
    l = neu;
  } else vorSonstiges(l, eigene);
  s.aisles = l.slice(0, GRENZEN.aisles);
  s.ty = typ || "supermarkt";
  s.s = 1;
  s.at++;
  s.t = Math.max(s.t + 1, s.at);
  return true;
}
/* Alle Geschäfte einer Liste umstellen. Gibt zurück, ob sich etwas geändert hat. */
const alleUmstellen = j => j.stores.map(umstellen).includes(true);
