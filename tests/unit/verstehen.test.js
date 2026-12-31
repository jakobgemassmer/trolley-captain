const test = require("node:test"),
  assert = require("node:assert/strict"),
  vm = require("vm");
const { umgebung, read } = require("./umgebung");
const ctx = umgebung("js/kern.js", "js/katalog.js", "js/verstehen.js");
ctx.K = JSON.parse(read("daten/katalog.json"));
vm.runInContext(
  "var inhalt = { eigen: {}, hist: {}, nie: {}, items: [], sel: 'x' }, now = () => 1; katalogSetzen(K)",
  ctx,
);
const run = (code, ...a) => {
  ctx.a = a;
  return JSON.parse(JSON.stringify(vm.runInContext(code, ctx) ?? null));
};
/* „Menge Name (Notiz)“ je Produkt */
const lesen = t => run("eingabeLesen(a[0])", t).map(p => [p.q, p.n, p.o && `(${p.o})`].filter(Boolean).join(" "));

test("Gleiches Produkt trotz Mehrzahl, Akzenten und anderer Wörter", () => {
  const gleich = (a, b) => run("same(a[0], a[1])", a, b);
  for (const [a, b] of [
    ["Apfel", "äpfel"],
    ["Karotten", "Möhren"],
    ["Möhre", "Karotte"],
    ["Klopapier", "Toilettenpapier"],
    ["Crème fraîche", "Creme Fraiche"],
    ["Weißwein", "Weisswein"],
    ["Rote Zwiebel", "rote Zwiebeln"],
    ["Ei", "Eier"],
    ["Zaubernuss", "Zaubernüsse"],
  ])
    assert.ok(gleich(a, b), a + " = " + b);
  for (const [a, b] of [
    ["Kraut", "Kräuter"],
    ["Kohl", "Kohle"],
    ["Mohn", "Möhren"],
    ["Reis", "Eis"],
    ["Kresse", "Käse"],
    ["Zwiebeln", "Rote Zwiebeln"],
    ["Tomaten", "Tomaten (Dose)"],
    ["Milch 1,5%", "Milch 3,5%"],
    ["Müllbeutel 35 l", "Müllbeutel 50 l"],
    ["牛奶", "面包"],
  ])
    assert.ok(!gleich(a, b), a + " ≠ " + b);
  /* Im Katalog fällt nur zusammen, was dasselbe ist: Jede Gruppe steht in einem Gang */
  const gruppen = run(
    "Object.values(katalogIndex.namen.reduce((o, n) => ((o[schluessel(n)] ??= []).push(n), o), {})).filter(l => l.length > 1).map(l => l.map(n => [n, katalogGang(n)]))",
  );
  assert.deepEqual(
    gruppen.filter(l => new Set(l.map(x => x[1])).size > 1),
    [],
  );
});
test("Schreibweise: Mehrzahl ja, andere Wörter bleiben", () => {
  const faelle = {
    Apfel: "Äpfel",
    apfel: "Äpfel",
    Ei: "Eier",
    Gurke: "Gurken",
    Brezn: "Brezn",
    Erdäpfel: "Erdäpfel",
    Karotten: "Karotten",
    Salate: "Salate",
    Zaubernuss: "Zaubernuss",
    Kohle: "Kohle",
  };
  for (const n in faelle) assert.equal(run("schreiben(a[0])", n), faelle[n]);
});
test("Tippfehler: nur Eindeutiges, nie ein bekanntes oder alltägliches Wort", () => {
  const faelle = {
    Brokolli: "Brokkoli",
    Mozarella: "Mozzarella",
    Spagetti: "Spaghetti",
    Zwibeln: "Zwiebeln",
    Mlich: "Milch",
    Champinions: "Champignons",
  };
  for (const n in faelle) assert.equal(run("tippfehler(a[0])", n), faelle[n]);
  for (const n of [
    "Milch",
    "Mohn",
    "Möhre",
    "Maus",
    "Eimer",
    "Hammer",
    "Rasen",
    "Dosen",
    "Toner",
    "Zaubernuss",
    "Tee",
    "Taschenbücher",
  ])
    assert.equal(run("tippfehler(a[0])", n), "", n);
});
test("Vorschläge schon beim Tippen, auch mit Fehler", () => {
  for (const t of ["Brok", "Broko", "Brokol", "Brokoli", "brokk"])
    assert.equal(run("vorschlaege(a[0])[0]", t), "Brokkoli", t);
  assert.equal(run("vorschlaege('Apfel')[0]"), "Äpfel");
  assert.equal(run("vorschlaege('mohr')[0]"), "Möhren");
  assert.deepEqual(run("vorschlaege('klopa')"), ["Klopapier"]);
  assert.deepEqual(run("vorschlaege('xyz')"), []);
});
test("Ohne Komma trennen, wenn jeder Teil bekannt ist", () => {
  const faelle = {
    "Milch und Brot": ["Milch", "Brot"],
    "2 Milch und 3 Brote": ["2 Milch", "3 Brote"],
    "mehl milch 5 äpfel gurken": ["mehl", "milch", "5 äpfel", "gurken"],
    "Karotten 500g Brot 2": ["500 g Karotten", "2 Brot"],
    "rote Paprika gelbe Paprika": ["rote Paprika", "gelbe Paprika"],
    "Milch und Sahne für Kuchen": ["Milch", "Sahne (für Kuchen)"],
    "Milch und Brokolli": ["Milch", "Brokkoli"],
    "Milch 5 Äpfel Brokolli Brot": ["Milch", "5 Äpfel", "Brokkoli", "Brot"],
    "Butter Käse Wurst": ["Butter", "Käse", "Wurst"],
    "Milch 1 l und 2 l": ["3 l Milch"],
    /* bleibt zusammen */
    "Fisch und Chips": ["Fisch und Chips"],
    "Brot dunkel": ["Brot dunkel"],
    "kleine und große Tomaten": ["kleine und große Tomaten"],
    "Kräuter der Provence": ["Kräuter der Provence"],
    "Pizza mit Käse und Schinken": ["Pizza mit Käse und Schinken"],
    "Milch und Zaubernuss": ["Milch und Zaubernuss"],
    "Kartoffel Salat": ["Kartoffel Salat"],
    "Vanille Eis": ["Vanille Eis"],
    "Joghurt Erdbeere": ["Joghurt Erdbeere"],
    "Tomaten (rote und gelbe)": ["Tomaten (rote und gelbe)"],
  };
  for (const t in faelle) assert.deepEqual(lesen(t), faelle[t], t);
});
test("Zahlen, die zum Namen gehören", () => {
  const faelle = {
    "Müllbeutel 35l und 50l": ["Müllbeutel 35 l", "Müllbeutel 50 l"],
    "Müllbeutel 35 l, 50 l": ["Müllbeutel 35 l", "Müllbeutel 50 l"],
    "35l und 50l Müllbeutel": ["Müllbeutel 35 l", "Müllbeutel 50 l"],
    "2 Rollen Müllbeutel 35l": ["2 Rollen Müllbeutel 35 l"],
    "Müllbeutel 20": ["20 Müllbeutel"],
    "Ibuprofen 400": ["Ibuprofen 400"],
    "2 Ibuprofen 400 mg": ["2 Ibuprofen 400 mg"],
    "Rotwein 2019": ["Rotwein 2019"],
    "Wein 2": ["2 Wein"],
    "4 mal Joghurt": ["4 Joghurt"],
    "dreimal Milch": ["3 Milch"],
    "Milch 2 mal": ["2 Milch"],
    "Mehl, 500 g": ["500 g Mehl"],
  };
  for (const t in faelle) assert.deepEqual(lesen(t), faelle[t], t);
});
test("Marken und Regionales stehen im richtigen Gang", () => {
  const faelle = {
    mi: ["Alpro", "Oatly", "Schlagobers"],
    ko: ["Barilla", "Saure Gurken", "Kren"],
    tk: ["Iglo"],
    ha: ["Tempo", "Spüli"],
    br: ["Brezn", "Weckle"],
    fl: ["Buletten", "Faschiertes", "Fleischkäse"],
    gm: ["Erdäpfel", "Paradeiser", "Fisolen"],
    ge: ["Hefeweizen"],
  };
  for (const g in faelle) for (const n of faelle[g]) assert.equal(run("katalogGang(a[0])", n), g, n);
  assert.equal(run("katalogGang('Heringssalat')"), "mi");
});
