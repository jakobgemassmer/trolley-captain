const test = require("node:test"),
  assert = require("node:assert/strict"),
  vm = require("vm"),
  { read, umgebung } = require("./umgebung");
const ctx = umgebung("js/kern.js", "js/katalog.js", "js/verstehen.js", "js/chat.js", "js/rezept.js");
ctx.K = JSON.parse(read("daten/katalog.json"));
vm.runInContext("katalogSetzen(K)", ctx);
const run = (f, ...a) => {
  ctx.a = a;
  return JSON.parse(JSON.stringify(vm.runInContext(`${f}(...a)`, ctx) ?? null));
};
const lesen = t => {
  const r = run("rezeptLesen", t);
  return [r.n, r.p, r.z.map(x => [x.n, x.q, x.o].filter(Boolean).join("|")).join(", ")];
};
test("Rezept aus kopiertem Text: Name, Personen und Zutaten", () => {
  assert.deepEqual(
    lesen(
      "Kürbissuppe für 4 Personen\n1 Hokkaido-Kürbis\n2 Zwiebeln\n1 Dose Kokosmilch\nSalz\nZubereitung\nKürbis würfeln und kochen.",
    ),
    ["Kürbissuppe", 4, "Hokkaido-Kürbis|1, Zwiebeln|2, Kokosmilch|1 Dose, Salz"],
  );
  assert.deepEqual(lesen("Pfannkuchen\n250 g Mehl\n500 ml Milch\n3 Eier"), [
    "Pfannkuchen",
    0,
    "Mehl|250 g, Milch|500 ml, Eier|3",
  ]);
  assert.deepEqual(
    lesen("Omas Lasagne\nhttps://beispiel.de/x\n\nZutaten für 6 Personen:\n500 g Hackfleisch\n2 Zwiebeln"),
    ["Omas Lasagne", 6, "Hackfleisch|500 g, Zwiebeln|2"],
  );
  /* Ohne Namen */
  assert.deepEqual(lesen("500 g Hackfleisch\n2 Zwiebeln\n1 Dose Tomaten").slice(0, 2), ["", 0]);
  assert.deepEqual(lesen("Zutaten für 2 Portionen\n200 g Nudeln\n1 Zwiebel").slice(0, 2), ["", 2]);
  assert.deepEqual(lesen("Milch\nBrot\nEier"), ["", 0, "Milch, Brot, Eier"]);
  assert.deepEqual(lesen(""), ["", 0, ""]);
});
test("Personenzahl in verschiedenen Schreibweisen", () => {
  const faelle = {
    "4 Portionen": 4,
    "Für 2 Personen": 2,
    "für zwei Personen": 2,
    "4-6 Personen": 4,
    "Portionen: 8": 8,
    "Zutaten für 4": 4,
    "Zutaten (4 Pers.)": 4,
    "500 g Mehl": 0,
    "12 Stück": 0,
    "Persönlicher Tipp 3": 0,
  };
  for (const t in faelle) assert.equal(run("personenLesen", t), faelle[t], t);
});
test("Mengen umrechnen und auf Kaufbares aufrunden", () => {
  for (const [q, f, soll] of [
    ["500 g", 1.5, "750 g"],
    ["125 g", 1.5, "190 g"],
    ["800 g", 2, "1,6 kg"],
    ["1 Dose", 1.5, "2 Dosen"],
    ["3", 1.5, "5"],
    ["3", 2, "6"],
    ["2 EL", 1.25, "2,5 EL"],
    ["1", 0.25, "1"],
    ["500 ml", 0.5, "250 ml"],
    ["7 g", 0.5, "4 g"],
    ["1 l + 2", 2, "2 l + 4"],
    ["", 2, ""],
    ["0,5 Bund", 1, "0,5 Bund"],
  ])
    assert.equal(run("mengeMal", q, f), soll, `${q} × ${f}`);
});
test("Vorrat: nur Salz, Pfeffer, Öl, Mehl und Zucker", () => {
  for (const n of ["Salz", "Olivenöl", "Mehl", "Mehl Typ 405", "Zucker", "Pfeffer", "Meersalz"])
    assert.equal(run("hastDuNoch", n), true, n);
  for (const n of ["Zuckerschoten", "Ölsardinen", "Puderzucker", "Pfefferminztee", "Salzstangen", "Milch"])
    assert.equal(run("hastDuNoch", n), false, n);
});
test("Zutaten als Zeile zum Bearbeiten lassen sich wieder genauso lesen", () => {
  for (const x of [
    { n: "Hackfleisch", q: "500 g", o: "" },
    { n: "Milch", q: "1 l + 2", o: "" },
    { n: "Mehl Typ 405", q: "250 g", o: "" },
    { n: "Tomaten", q: "2 Dosen", o: "stückig" },
    { n: "Brot", q: "", o: "" },
  ]) {
    const p = run("parse", run("zutatZeile", x));
    assert.deepEqual([p.n, p.q, p.o], [x.n, x.q, x.o]);
  }
});
test("Rezept prüfen und mischen: Unsinn fällt weg, die neuere Fassung gewinnt", () => {
  assert.deepEqual(
    run("rezept", "r1", {
      n: " Lasagne ",
      p: "4",
      t: 9,
      z: [{ n: "Nudeln", q: "1 Pck.", s: "s 1" }, { n: "" }, 5, { n: "Käse", o: "gerieben", s: "s1" }],
      y: 1,
    }),
    {
      id: "r1",
      n: "Lasagne",
      z: [
        { n: "Nudeln", q: "1 Pck." },
        { n: "Käse", o: "gerieben", s: "s1" },
      ],
      t: 9,
      p: 4,
    },
  );
  assert.equal(run("rezept", "r 1", { n: "x" }), null);
  assert.equal(run("rezept", "r1", { n: "" }), null);
  ctx.l = [{ id: "r1", n: "Alt", t: 5 }];
  assert.equal(vm.runInContext('rezeptMischen(l, {id:"r1",n:"Älter",t:4})', ctx), false);
  assert.equal(vm.runInContext('rezeptMischen(l, {id:"r1",n:"Neu",t:6})', ctx), true);
  assert.equal(vm.runInContext('rezeptMischen(l, {id:"r2",n:"Zwei",t:1})', ctx), true);
  assert.equal([...ctx.l].map(r => r.n).join(), "Neu,Zwei");
});
