/* Ansagen: gesprochene Sätze, wie sie die Tastatur des Handys schreibt. Die Sätze stehen in sprache.json. */
const test = require("node:test"),
  assert = require("node:assert/strict"),
  vm = require("vm"),
  { read, umgebung } = require("./umgebung");
const ctx = umgebung(
  "js/kern.js",
  "js/katalog.js",
  "js/verstehen.js",
  "js/kategorien.js",
  "js/chat.js",
  "js/rezept.js",
  "js/sprache.js",
);
ctx.K = JSON.parse(read("daten/katalog.json"));
ctx.inhalt = { stores: [{ id: "s1", name: "Hofladen Müller" }], hist: { x: ["Wunderkraut", 2, {}] }, eigen: {} };
vm.runInContext("katalogSetzen(K)", ctx);
const lesen = t => {
    ctx.t = t;
    return JSON.parse(vm.runInContext("JSON.stringify(gesprochenLesen(t))", ctx));
  },
  text = x =>
    x.l.map(p => [p.q, p.n, p.o && `(${p.o})`, p.s && "@" + p.s].filter(Boolean).join(" ")).join(" · ") || "nichts";

test("Gesprochene Sätze werden zur Liste", () => {
  const falsch = JSON.parse(read("tests/unit/sprache.json"))
    .map(({ satz, soll }) => ({ satz, soll, ist: text(lesen(satz)) }))
    .filter(x => x.ist !== x.soll);
  assert.deepEqual(falsch, []);
});
test("Was sich geändert hat, steht für die Prüfliste dabei", () => {
  const x = lesen("Milch 2 Liter, nein drei, Mozzarella, lieber Feta, Brot, doch kein Brot, Wunderkraut, Zaubertrank");
  assert.deepEqual(
    x.l.map(p => [p.n, p.q, p.alt || "", p.statt || "", p.neu]),
    [
      ["Milch", "3 l", "2 l", "", false],
      ["Feta", "", "", "Mozzarella", false],
      ["Wunderkraut", "", "", "", false],
      ["Zaubertrank", "", "", "", true],
    ],
  );
  assert.deepEqual(x.weg, [
    { n: "Mozzarella", g: "ersetzt durch Feta" },
    { n: "Brot", g: "doch nicht" },
  ]);
});
test("Was nicht zum Produkt passt, wird nachgefragt", () => {
  const frage = t =>
    lesen(t).l.map(p => [p.n, p.q, p.frage && p.frage.w, p.frage && p.frage.l[0], p.frage && p.frage.roh]);
  assert.deepEqual(frage("2 Packungen Rhodel Linsen"), [
    ["Linsen", "2 Pck.", "Rhodel", "Rote Linsen", "Rhodel Linsen"],
  ]);
  assert.deepEqual(frage("Rodel-Linsen"), [["Linsen", "", "Rodel", "Rote Linsen", "Rodel-Linsen"]]);
  assert.deepEqual(frage("rhodellinsen")[0].slice(0, 4), ["Linsen", "", "rhodel", "Rote Linsen"]);
  assert.deepEqual(frage("Kokus Milch")[0].slice(0, 4), ["Milch", "", "Kokus", "Kokosmilch"]);
  assert.deepEqual(frage("Zwibeln")[0].slice(0, 4), ["Zwibeln", "", "Zwibeln", "Zwiebeln"]);
  /* Unbekanntes hinter einem Produkt ist etwas Eigenes. Klingt nichts ähnlich, rät die App nicht. */
  for (const [t, zu, leise] of [
    ["Tahin Silbermond", "Tahin", false],
    ["Tahin und Silbermond", undefined, true],
  ]) {
    const [a, b] = lesen(t).l;
    assert.deepEqual(
      [a.n, a.frage, b.n, b.frage.l.length, b.frage.zu, b.frage.leise],
      ["Tahin", undefined, "Silbermond", 0, zu, leise],
    );
  }
  for (const t of [
    "Joghurt Natur",
    "Eier Größe L",
    "Shampoo gegen Schuppen",
    "Pizza Hawaii",
    "Tahin und Sesampaste",
    "Wochen Mehl",
  ])
    assert.ok(!lesen(t).l.some(x => x.frage), t);
  /* Sagt man es danach richtig, erledigt sich die Frage */
  assert.deepEqual(
    frage("Rhodel Linsen, Milch, nein rote Linsen").map(x => [x[0], !!x[2]]),
    [
      ["Rote Linsen", false],
      ["Milch", false],
    ],
  );
});
test("Jedes Produkt aus dem Katalog kommt ohne Nachfrage durch", () => {
  const falsch = ctx.K.produkte
    .map(p => p[0])
    .filter(n => !/\d|\./.test(n))
    .filter(n => {
      const x = lesen(n);
      return x.l.length !== 1 || x.l[0].frage || x.weg.length;
    });
  assert.deepEqual(falsch, []);
});
test("Lange und unsinnige Texte bringen die App nicht aus dem Tritt", () => {
  for (const t of [
    "",
    " , . ; ",
    "nein nein nein",
    "statt",
    "bei",
    "(",
    "lieber",
    "kein",
    "2",
    "\u0003",
    "ab ".repeat(700),
  ])
    assert.ok(Array.isArray(lesen(t).l), t);
  const t0 = Date.now();
  lesen("also wir brauchen 2 liter milch ah ne lieber 3 liter milch noch ein paar zitronen ".repeat(25));
  assert.ok(Date.now() - t0 < 3000);
});
