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
