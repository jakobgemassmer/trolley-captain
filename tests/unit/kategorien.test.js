const test = require("node:test"),
  assert = require("node:assert/strict"),
  vm = require("vm"),
  { read, umgebung } = require("./umgebung");
const ctx = umgebung("js/kern.js", "js/katalog.js", "js/verstehen.js", "js/kategorien.js"),
  K = JSON.parse(read("daten/katalog.json"));
ctx.K = K;
vm.runInContext("katalogSetzen(K)", ctx);
const run = (f, ...a) => {
    ctx.a = a;
    return JSON.parse(JSON.stringify(vm.runInContext(`${f}(...a)`, ctx) ?? null));
  },
  /* Wie run, aber a wird verändert zurückgegeben */
  an = (f, s) => {
    ctx.x = s;
    const r = vm.runInContext(`${f}(x)`, ctx);
    return [r, JSON.parse(JSON.stringify(s))];
  },
  nurNamen = s => s.aisles.map(a => a.name.replace(/^\S+ /, "")),
  alte = [...vm.runInContext("ALTE_GAENGE", ctx)].map(([id, n]) => ({ id, name: "🛒 " + n })),
  laden = (o = {}) => ({
    id: "s1",
    name: "REWE",
    s: 1,
    aisles: alte.map(a => ({ ...a })),
    t: 50,
    nt: 50,
    at: 50,
    ...o,
  });

test("Geschäftstypen: vollständig, jede Kategorie einmal und mit eigenem Emoji", () => {
  const ids = K.typen.map(t => t[0]);
  assert.equal(new Set(ids).size, ids.length);
  for (const [id, n, e, kat] of K.typen) {
    assert.ok(n && e, id);
    for (const x of [0, 1, 2]) assert.equal(new Set(kat.map(k => k[x])).size, kat.length, id + " Spalte " + x);
    for (const k of kat) {
      assert.match(k[0], /^[a-z0-9-]{1,40}$/);
      assert.deepEqual(run("gang", k[0], k[2] + " " + k[1]), { id: k[0], name: k[2] + " " + k[1] });
      assert.deepEqual(run("splitName", k[2] + " " + k[1]), [k[2], k[1]]);
    }
  }
  for (const s of K.geschaefte || K.s || []) {
    const t = run("typVermuten", s[0]);
    assert.ok(!t || ids.includes(t), s[0]);
  }
});
test("Die Beispiele jeder Kategorie landen auch dort", () => {
  for (const [id, , , kat] of K.typen)
    for (const [k, n, , bsp] of kat)
      if (k !== "so" && !k.endsWith("-so"))
        for (const b of bsp.split(", ")) assert.equal(run("kategorienFuer", id, b)[0], k, `${id}: ${b} gehört zu ${n}`);
});
test("Typ eines Geschäfts am Namen erkennen", () => {
  const faelle = {
    REWE: "supermarkt",
    dm: "drogerie",
    IKEA: "moebel",
    OBI: "baumarkt",
    Decathlon: "sport",
    "Bäckerei Müller": "baeckerei",
    "Hofladen Meier": "markt",
    "Metzgerei Huber": "metzgerei",
    Omas: "",
  };
  for (const n in faelle) assert.equal(run("typVermuten", n), faelle[n], n);
});
test("Alte Geschäfte umstellen: neue Kategorien, Eigenes bleibt, jedes Handy rechnet dasselbe", () => {
  const [ja, s] = an("umstellen", laden());
  assert.equal(ja, true);
  assert.deepEqual(s.aisles, run("kategorienVon", "supermarkt"));
  assert.deepEqual([s.ty, s.at, s.t, s.nt], ["supermarkt", 51, 51, 50]);
  assert.deepEqual(an("umstellen", laden())[1], s);
  /* Nur einmal */
  assert.equal(an("umstellen", { ...s })[0], false);
  /* Umbenanntes und selbst Angelegtes bleibt, Gelöschtes kommt nicht wieder */
  const eigen = laden();
  eigen.aisles.find(a => a.id === "mi").name = "🐄 Kühlregal";
  eigen.aisles.push({ id: "xy", name: "🔪 Käsetheke" });
  eigen.aisles = eigen.aisles.filter(a => a.id !== "tk");
  const n = nurNamen(an("umstellen", eigen)[1]);
  assert.ok(n.includes("Kühlregal") && n.includes("Käsetheke") && n.at(-1) === "Sonstiges", n.join());
  assert.ok(!n.includes("Tiefkühl") && !n.includes("Milch, Käse & Eier"), n.join());
  /* Eigener Laufweg bleibt, Neues steht hinter dem, woraus es entstanden ist */
  const weg = laden();
  weg.aisles.reverse();
  const w = an("umstellen", weg)[1].aisles.map(a => a.id);
  assert.deepEqual(
    w.filter(id => alte.some(a => a.id === id)),
    alte.map(a => a.id).reverse(),
  );
  assert.equal(w[w.indexOf("fl") + 1], "fi");
  assert.equal(w[w.indexOf("ha") + 1], "dr");
});
test("Geschäfte ohne Kategorien: bekannte bekommen welche, unbekannte und absichtlich schlichte nicht", () => {
  const obi = an("umstellen", laden({ name: "OBI", s: 0, aisles: [] }));
  assert.equal(obi[0], true);
  assert.deepEqual(obi[1].aisles, run("kategorienVon", "baumarkt"));
  assert.equal(an("umstellen", laden({ name: "Omas", s: 0, aisles: [] }))[0], false);
  assert.equal(an("umstellen", laden({ name: "OBI", s: 0, aisles: [], ty: "-" }))[0], false);
  assert.equal(an("umstellen", laden({ s: 0 }))[0], false, "Kompass war aus");
});
test("Anderer Typ: seine Kategorien, Selbstgemachtes bleibt", () => {
  ctx.y = laden({ ty: "supermarkt", aisles: [...run("kategorienVon", "supermarkt"), { id: "xy", name: "🔪 Theke" }] });
  vm.runInContext('kategorienTauschen(y, "drogerie")', ctx);
  assert.deepEqual(
    ctx.y.aisles.filter(a => a.id !== "xy").map(a => a.name),
    run("kategorienVon", "drogerie").map(a => a.name),
  );
  assert.ok(ctx.y.aisles.some(a => a.id === "xy"));
  vm.runInContext('kategorienTauschen(y, "-")', ctx);
});
test("Produkte landen je nach Geschäft anders", () => {
  const in_ = (typ, n) =>
    run("kategorieVermuten", { id: "s", name: "x", ty: typ, aisles: run("kategorienVon", typ) }, n);
  assert.equal(in_("supermarkt", "Shampoo"), "dr");
  assert.equal(in_("drogerie", "Shampoo"), "dro-haare");
  for (const [n, g] of [
    ["Schokocreme", "au"],
    ["Orangensaft", "ge"],
    ["Kaffee", "kt"],
    ["Lachs", "fi"],
    ["Mehl", "bg"],
    ["Klopapier", "ha"],
    ["Eier", "mi"],
  ])
    assert.equal(in_("supermarkt", n), g, n);
});
