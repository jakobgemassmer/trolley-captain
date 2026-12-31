const test = require("node:test"),
  assert = require("node:assert/strict"),
  vm = require("vm");
const ctx = require("./umgebung").umgebung(
  "js/kern.js",
  "js/katalog.js",
  "js/verstehen.js",
  "js/chat.js",
  "js/rezept.js",
  "js/qr.js",
);
const K = vm.runInContext(
  "({mengeTrennen,parse,clean,mengeLesen,mengenAddieren,groessereMenge,mengeSchritt,mengeTeilSetzen,aufteilen,letzterTeilAb,parseSecret,parseSecrets,zeilen,laufweg,kaufMerken,rhythmus,rhythmusText,splitName,alsKennung,alsText,alsZeit,isObj,gang,produkt,geschaeft,produktMischen,geschaeftMischen,fehltHeute,rezept,rezeptMischen,zeit,qrMatrix,qrSvg})",
  ctx,
);
const known = names => {
  ctx.__n = names;
  vm.runInContext("bekannteNamen=new Map(__n.map(n=>[n,'x']))", ctx);
};
/* Objekte aus der anderen Umgebung haben einen anderen Prototyp */
const same = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m);

test("Menge aus dem Text lesen", async t => {
  const cases = {
    "Hackfleisch 500 g": ["Hackfleisch", "500 g"],
    "500g Hackfleisch": ["Hackfleisch", "500 g"],
    "6 Eier": ["Eier", "6"],
    "Eier 6": ["Eier", "6"],
    "1,5 l Apfelsaft": ["Apfelsaft", "1,5 l"],
    "1.5 Liter Apfelsaft": ["Apfelsaft", "1,5 l"],
    "2x Joghurt": ["Joghurt", "2"],
    "Wasser 6x": ["Wasser", "6"],
    "3 Dosen Mais": ["Mais", "3 Dosen"],
    "1 Dose Mais": ["Mais", "1 Dose"],
    "Cola Zero 2 Flaschen": ["Cola Zero", "2 Flaschen"],
    "½ Brot": ["Brot", "0,5"],
    "1.000 g Mehl": ["Mehl", "1000 g"],
    "Reis 1kg": ["Reis", "1 kg"],
    "  Milch   2 ": ["Milch", "2"],
  };
  for (const [text, [n, q]] of Object.entries(cases)) await t.test(text, () => same(K.mengeTrennen(text), { n, q }));
});
test("Deutsche Mengen: Pfund, Dutzend, 10er, Brüche", async t => {
  const cases = {
    "1 Pfund Hackfleisch": ["Hackfleisch", "500 g"],
    "Pfund Hackfleisch": ["Hackfleisch", "500 g"],
    "ein halbes Pfund Butter": ["Butter", "250 g"],
    "2 Pfund Kartoffeln": ["Kartoffeln", "1 kg"],
    "Kartoffeln 3 Pfund": ["Kartoffeln", "1,5 kg"],
    "1/2 Pfund Mett": ["Mett", "250 g"],
    "1 Pfd. Mett": ["Mett", "500 g"],
    "1 Dutzend Eier": ["Eier", "12"],
    "ein Dutzend Eier": ["Eier", "12"],
    "halbes Dutzend Eier": ["Eier", "6"],
    "10er Eier": ["Eier", "10"],
    "10er Pack Eier": ["Eier", "10"],
    "Eier 10er": ["Eier", "10"],
    "6er-Pack Wasser": ["Wasser", "6"],
    "6er Träger Cola": ["Cola", "6"],
    "halbes Brot": ["Brot", "0,5"],
    "1/2 Brot": ["Brot", "0,5"],
    "ein halbes Brot": ["Brot", "0,5"],
    "Brot 1/2": ["Brot", "0,5"],
    "1/4 Melone": ["Melone", "0,25"],
    "1 1/2 kg Mehl": ["Mehl", "1,5 kg"],
    "1/2 l Sahne": ["Sahne", "0,5 l"],
    "halber Liter Milch": ["Milch", "0,5 l"],
    "anderthalb Kilo Mehl": ["Mehl", "1,5 kg"],
    "ein Glas Honig": ["Honig", "1 Glas"],
    "eine Dose Mais": ["Mais", "1 Dose"],
  };
  for (const [text, [n, q]] of Object.entries(cases)) await t.test(text, () => same(K.mengeTrennen(text), { n, q }));
  for (const text of [
    "Halbfettmargarine",
    "Pfundskerl",
    "Einwegbecher",
    "Eine Tafel",
    "Pfund",
    "7/8 Hose",
    "Halbe",
    "4er",
    "ein Brot",
  ])
    await t.test(text, () => same(K.mengeTrennen(text), { n: text, q: "" }));
  same(K.mengeLesen("1 Pfund"), { v: 500, u: "g" });
  same(K.mengeLesen("1/2"), { v: 0.5, u: "" });
  same(K.mengeLesen("halbes Pfund"), { v: 250, u: "g" });
});
test("Zahlen, die zum Namen gehören, bleiben im Namen", async t => {
  for (const text of [
    "Milch",
    "Mehl Typ 405",
    "Milch 1,5%",
    "7 Up",
    "Vitamin B12",
    "Sonnencreme LSF 50",
    "100 % Saft",
    "H-Milch",
    "42",
  ])
    await t.test(text, () => same(K.mengeTrennen(text), { n: text, q: "" }));
  await t.test("Produkt aus dem Katalog", () => {
    known(["duplo 10"]);
    same(K.mengeTrennen("Duplo 10"), { n: "Duplo 10", q: "" });
    known([]);
    same(K.mengeTrennen("Duplo 10"), { n: "Duplo", q: "10" });
  });
});
test("Zusätze werden zur Notiz", async t => {
  const cases = {
    "Brot viel": ["Brot", "", "viel"],
    "viel Brot": ["Brot", "", "viel"],
    "Brot viel?": ["Brot", "", "viel?"],
    "ganz viel Brot": ["Brot", "", "ganz viel"],
    "ein paar Äpfel": ["Äpfel", "", "ein paar"],
    "Brot 2 viel": ["Brot", "2", "viel"],
    "Brot viel 2": ["Brot", "2", "viel"],
    "Hackfleisch 500 g für Bolognese": ["Hackfleisch", "500 g", "für Bolognese"],
    "6 Eier für Kuchen": ["Eier", "6", "für Kuchen"],
    "Sahne für 4 Personen": ["Sahne", "", "für 4 Personen"],
    "Reis oder Nudeln": ["Reis", "", "oder Nudeln"],
    "Butter falls im Angebot": ["Butter", "", "falls im Angebot"],
    "Butter im Angebot": ["Butter", "", "im Angebot"],
    "Milch (laktosefrei)": ["Milch", "", "laktosefrei"],
    "Zahnpasta groß": ["Zahnpasta", "", "groß"],
    "Kaffee dringend!": ["Kaffee", "", "dringend!"],
    "Brot vielleicht": ["Brot", "", "vielleicht"],
    "Brot evtl.": ["Brot", "", "evtl."],
    "Milch 2?": ["Milch?", "2", ""],
    "Brot?": ["Brot?", "", ""],
  };
  for (const [text, [n, q, o]] of Object.entries(cases)) await t.test(text, () => same(K.parse(text), { n, q, o }));
});
test("Was zum Produkt gehört, wird keine Notiz", async t => {
  known(["erbsen (dose)", "pesto frisch"]);
  for (const text of [
    "Erbsen (Dose)",
    "Erbsen (Dose)?",
    "Ananas (Dose)",
    "Kirschen (Glas)",
    "Pesto frisch",
    "Wasser ohne Kohlensäure",
    "Joghurt mit Erdbeeren",
    "Milch laktosefrei",
    "Käse gerieben",
    "große Tomaten",
    "Lachs im Ganzen",
    "Eis am Stiel",
    "Kräuter der Provence",
    "Mehrkornbrot",
    "Mehl Typ 405",
    "Viel",
    "für Kuchen",
    "Milch für",
    "?",
  ])
    await t.test(text, () => same(K.parse(text), { n: text, q: "", o: "" }));
  known([]);
});
test("Gemerkt wird ohne Sonderzeichen am Rand", () => {
  for (const [a, b] of [
    ["Brot?", "Brot"],
    ["Brot ?!", "Brot"],
    ["Milch!!!", "Milch"],
    ["„Käse“", "Käse"],
    ["Brot 🍞", "Brot"],
    ["Brot :)", "Brot"],
    ["- Eier", "Eier"],
    ["Erbsen (Dose)?", "Erbsen (Dose)"],
    ["Milch 1,5%", "Milch 1,5%"],
    ["H-Milch", "H-Milch"],
    ["Crème fraîche", "Crème fraîche"],
    ["???", ""],
    ["", ""],
  ])
    assert.equal(K.clean(a), b, a);
});
test("Gleiches Produkt: Mengen zusammenzählen", () => {
  for (const [a, b, r] of [
    ["", "", "2"],
    ["2", "3", "5"],
    ["500 g", "700 g", "1,2 kg"],
    ["800 ml", "200 ml", "1 l"],
    ["1 kg", "500 g", "1,5 kg"],
    ["500 ml", "1 l", "1,5 l"],
    ["500 g", "", "500 g + 1"],
    ["500 g + 1", "", "500 g + 2"],
    ["500 g + 1", "0,5 kg", "1 kg + 1"],
    ["1 l + 2", "3", "1 l + 5"],
    ["1 l", "2 + 1 l", "2 l + 2"],
    ["viel", "2", "viel"],
    ["", "500 g", "500 g"],
    ["2", "500 g", "2 + 500 g"],
    ["1 Dose", "2 Dosen", "3 Dosen"],
  ])
    assert.equal(K.mengenAddieren(a, b), r, `${a || "–"} und ${b || "–"}`);
});
test("Gleichzeitig eingetragen: größere Menge gewinnt, unabhängig von der Reihenfolge", () => {
  for (const [a, b, r] of [
    ["", "2", "2"],
    ["2", "3", "3"],
    ["1 kg", "500 g", "1 kg"],
    ["900 g", "1 kg", "1 kg"],
    ["1 l + 2", "500 ml + 3", "1 l + 3"],
  ]) {
    assert.equal(K.groessereMenge(a, b), r);
    assert.equal(K.groessereMenge(b, a), r);
  }
});
test("Plus und Minus in passenden Schritten", () => {
  for (const [q, d, r] of [
    ["", 1, "2"],
    ["2", -1, ""],
    ["", -1, ""],
    ["500 g", 1, "600 g"],
    ["100 g", -1, "50 g"],
    ["50 g", -1, ""],
    ["1 l", 1, "1,5 l"],
    ["3 Dosen", -1, "2 Dosen"],
    ["2 Dosen", -1, "1 Dose"],
    ["900 g", 1, "1 kg"],
    ["1 kg", -1, "0,5 kg"],
    ["0,5 kg", -1, "400 g"],
    ["nach Gefühl", 1, "nach Gefühl"],
  ])
    assert.equal(K.mengeSchritt(q, d), r, `${q || "–"} ${d > 0 ? "+" : "−"}`);
});
test("Menge aus zwei Teilen: jeder Teil hat eigene Knöpfe", () => {
  assert.equal(K.mengeSchritt("1 l + 2", 1), "1,5 l + 2");
  assert.equal(K.mengeSchritt("1 l + 2", 1, 1), "1 l + 3");
  assert.equal(K.mengeSchritt("1 l + 1", -1, 1), "1 l");
  assert.equal(K.mengeSchritt("50 ml + 2", -1), "2");
  assert.equal(K.mengeSchritt("50 ml + 1", -1), "");
  assert.equal(K.mengeTeilSetzen("1 l + 2", 1, "4"), "1 l + 4");
  assert.equal(K.mengeTeilSetzen("1 l + 2", 1, "500ml"), "1,5 l");
  assert.equal(K.mengeTeilSetzen("1 l + 2", 0, ""), "2");
  assert.equal(K.mengeTeilSetzen("", 0, "2l"), "2 l");
  assert.equal(K.mengeTeilSetzen("3", 0, "1"), "");
  assert.equal(K.mengeTeilSetzen("3", 0, "viel"), "viel");
  assert.equal(K.mengeTeilSetzen("3", 0, "1 l + 2"), "1 l + 2");
});
test("Eingabe an Kommas trennen, Dezimalkomma bleibt", () => {
  same(K.aufteilen("Milch, 1,5 l Apfelsaft; Eier\nBrot,,"), ["Milch", "1,5 l Apfelsaft", "Eier", "Brot"]);
  same(K.aufteilen("  ,; "), []);
  assert.equal("Milch, 1,5 l Ap".slice(K.letzterTeilAb("Milch, 1,5 l Ap")), " 1,5 l Ap");
  assert.equal(K.letzterTeilAb("Milch"), 0);
});
test("Schlüssel nur in gültiger Form annehmen", () => {
  const s = "A".repeat(43);
  assert.equal(K.parseSecret(s), s);
  assert.equal(K.parseSecret(" https://example.org/app/#secret=" + s + " "), s);
  assert.equal(K.parseSecret("#secret=" + s + "&also=" + "B".repeat(43)), s);
  for (const x of ["", null, "https://example.org", "#secret=kurz", "A".repeat(129), "<script>" + s])
    assert.equal(K.parseSecret(x), "", String(x));
});
test("Emoji vom Namen trennen", () => {
  same(K.splitName("🏠 Zuhause"), ["🏠", "Zuhause"]);
  same(K.splitName("🛋️ WG"), ["🛋️", "WG"]);
  same(K.splitName("Urlaub"), ["", "Urlaub"]);
  same(K.splitName(""), ["", ""]);
});
test("Fremde Daten säubern", () => {
  assert.equal(K.alsKennung("abc-1_Z"), "abc-1_Z");
  for (const x of ["", "a b", "<b>", "x".repeat(24)]) assert.equal(K.alsKennung(x), "");
  assert.equal(K.alsText(" a\u0000b\n ", 10), "a b");
  assert.equal(K.alsText("abcdef", 3), "abc");
  assert.equal(K.alsText({}, 3), "");
  assert.equal(K.alsZeit(-1), 0);
  assert.equal(K.alsZeit("x"), 0);
  assert.equal(K.alsZeit(5.9), 5);
  assert.ok(K.alsZeit(9e15) <= Date.now() + 366 * 864e5, "Zeitstempel aus der fernen Zukunft werden begrenzt");
  assert.equal(K.isObj([]), false);
  assert.equal(K.isObj(null), false);
  assert.equal(K.isObj({}), true);
});
test("Kategorie aus fremden Daten: nur Kennung und Name", () => {
  same(K.gang("a1", "🧀 Käse"), { id: "a1", name: "🧀 Käse" });
  for (const [id, n] of [
    ["", "Käse"],
    ["a b", "Käse"],
    ["a1", " "],
    ["a1", 7],
  ])
    assert.equal(K.gang(id, n), null);
});
const item = o => ({ n: "Milch", a: "", s: "r", d: false, t: 5, ct: 5, dt: 5, ...o });
test("Haken und Angaben gelten getrennt", () => {
  const mixed = (o, r) => {
    o = item(o);
    K.produktMischen(o, item(r));
    return o;
  };
  /* Offline abgehakt, danach ändert jemand die Menge: beides bleibt, und t rückt vor, damit der Server es bekommt */
  same(mixed({ d: true, t: 10, dt: 10 }, { q: "3", t: 20, ct: 20 }), item({ d: true, q: "3", t: 21, ct: 20, dt: 10 }));
  same(mixed({ q: "3", t: 10, ct: 10 }, { d: true, t: 20, dt: 20 }), item({ d: true, q: "3", t: 21, ct: 10, dt: 20 }));
  /* Eigenes ist noch nicht gesendet und neuer: Fremde Angaben kommen trotzdem dazu */
  same(mixed({ d: true, t: 30, dt: 30 }, { q: "3", t: 20, ct: 20 }), item({ d: true, q: "3", t: 31, ct: 20, dt: 30 }));
  /* Nichts Eigenes: Stand des Servers ohne neues Hochladen. Gleicher Stand ändert nichts. */
  same(mixed({}, { d: true, q: "3", t: 20, ct: 15, dt: 20 }), item({ d: true, q: "3", t: 20, ct: 15, dt: 20 }));
  same(mixed({}, {}), item({}));
  /* Abgehakt und wieder geöffnet: Das Neuere gilt. Gelöscht wird nach der Zeit der Zeile. */
  assert.equal(mixed({ d: true, t: 10, dt: 10 }, { t: 20, dt: 20 }).d, false);
  assert.equal(mixed({ d: true, t: 10, dt: 10 }, { x: 1, t: 20 }).x, 1);
  assert.equal(mixed({ x: 1, t: 30 }, { d: true, t: 20, dt: 20 }).x, 1);
  /* Alte Version: nur t, also gilt es für beides. Ohne Mengen geschrieben: eigene Menge bleibt. */
  assert.equal(K.zeit(undefined, 9), 9);
  assert.equal(K.zeit(4, 9), 4);
  assert.equal(K.zeit(50, 9), 9);
  assert.equal(K.zeit("x", 9), 0);
  assert.equal(mixed({ q: "3" }, { t: 20, ct: 20, dt: 20, v: true }).q, "3");
  assert.equal(mixed({ q: "3" }, { t: 20, ct: 20, dt: 20, v: true }).t, 21);
});
test("Geschäfte: Name und Gänge gelten getrennt", () => {
  const laden = o => ({ name: "REWE", s: 1, aisles: [{ id: "a", name: "A" }], t: 5, nt: 5, at: 5, ...o }),
    b = [
      { id: "b", name: "B" },
      { id: "a", name: "A" },
    ],
    mixed = (o, r) => {
      o = laden(o);
      K.geschaeftMischen(o, laden(r));
      return o;
    };
  same(
    mixed({ name: "Rewe Mitte", t: 10, nt: 10 }, { aisles: b, t: 20, at: 20 }),
    laden({ name: "Rewe Mitte", aisles: b, t: 21, nt: 10, at: 20 }),
  );
  same(
    mixed({ aisles: b, t: 20, at: 20 }, { name: "Rewe Mitte", t: 10, nt: 10 }),
    laden({ name: "Rewe Mitte", aisles: b, t: 21, nt: 10, at: 20 }),
  );
  same(
    mixed({}, { name: "Rewe Mitte", s: 0, aisles: b, t: 20, nt: 20, at: 20 }),
    laden({ name: "Rewe Mitte", s: 0, aisles: b, t: 20, nt: 20, at: 20 }),
  );
  same(mixed({}, {}), laden({}));
});
test("Produkt und Geschäft prüfen: aus dem Speicher und vom Server dieselbe Regel", () => {
  same(K.produkt("p1", { n: " Milch ", a: "<b>", s: "r", d: 1, t: 9, ct: 4, q: "2", o: "" }), {
    id: "p1",
    n: "Milch",
    a: "",
    s: "r",
    d: true,
    t: 9,
    ct: 4,
    dt: 9,
    q: "2",
  });
  assert.equal(K.produkt("p 1", { n: "Milch" }), null);
  assert.equal(K.produkt("p1", { n: "" }), null);
  assert.equal(K.geschaeft("g1", { name: 5 }), null);
  same(
    K.geschaeft("g1", {
      name: "REWE",
      s: 1,
      t: 9,
      nt: 50,
      aisles: [{ id: "a", name: "A" }, { id: "a", name: "doppelt" }, null, 7, { id: "b", name: "" }],
    }),
    { id: "g1", name: "REWE", s: 1, aisles: [{ id: "a", name: "A" }], t: 9, nt: 9, at: 9 },
  );
});
test("Vier Geräte ändern durcheinander, teils ohne Netz: am Ende überall dasselbe, und nichts geht verloren", () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 8) & 0xffff,
    pick = n => rnd() % n;
  for (let run = 0; run < 400; run++) {
    const dev = [0, 1, 2, 3].map(() => ({ i: item({ q: "0" }), sent: 5 }));
    let row = item({ q: "0" }),
      clock = 100,
      tick = [5, false],
      weg = [0, undefined],
      menge = [5, "0"];
    const pull = x => {
      K.produktMischen(x.i, { ...row });
      x.sent = Math.max(x.sent, row.t);
    };
    /* Wie items_guard(): Ein älterer Stand wird still verworfen, das Gerät hält ihn trotzdem für gesendet */
    const push = x => {
      if (x.i.t <= x.sent) return;
      if (x.i.t >= row.t) row = { ...x.i };
      x.sent = x.i.t;
    };
    for (let n = 0; n < 30; n++) {
      const x = dev[pick(4)],
        i = x.i,
        t = Math.max(++clock, i.t + 1);
      if (pick(3) === 0) {
        i.d = !i.d;
        i.t = i.dt = t;
        if (t > tick[0]) tick = [t, i.d];
      } else if (pick(4) === 0) {
        i.f = i.f ? 0 : 1;
        i.t = i.ft = t;
        if (t > weg[0]) weg = [t, i.f];
      } else if (pick(2)) {
        i.q = String(n + 1);
        i.t = i.ct = t;
        if (t > menge[0]) menge = [t, i.q];
      } else if (pick(2)) pull(x);
      else push(x);
      clock = Math.max(clock, t);
    }
    let rounds = 0;
    for (let before; before !== JSON.stringify([row, dev]) && rounds < 20; rounds++) {
      before = JSON.stringify([row, dev]);
      dev.forEach(x => {
        pull(x);
        push(x);
      });
    }
    assert.ok(rounds < 20, "kommt nicht zur Ruhe");
    for (const x of dev) same([x.i.d, x.i.q, x.i.f, x.i.t], [tick[1], menge[1], weg[1], row.t]);
  }
});
test("Gab es nicht: gilt für alle, nur am selben Tag, und ältere Versionen löschen es nicht", () => {
  const mittag = new Date(2026, 5, 10, 12).getTime(),
    i = K.produkt("p1", { n: "Milch", t: mittag, f: 1, ft: mittag });
  same([i.f, i.ft], [1, mittag]);
  assert.equal(K.fehltHeute(i, mittag + 36e5), true);
  assert.equal(K.fehltHeute(i, mittag + 13 * 36e5), false);
  assert.equal(K.fehltHeute({ ...i, d: true }, mittag), false);
  assert.equal(K.fehltHeute({ ...i, f: 0 }, mittag), false);
  /* Eine ältere Version ändert die Menge und schickt f nicht mit: bleibt, und dieses Gerät lädt es wieder hoch */
  const alt = K.produkt("p1", { n: "Milch", t: mittag + 5, q: "2" });
  K.produktMischen(i, alt);
  same([i.f, i.q, i.t], [1, "2", mittag + 6]);
});
test("QR-Code lässt sich wieder lesen", () => {
  const jsQR = require("../../vendor/jsQR.js"),
    scale = 4,
    quiet = 4;
  for (const len of [43, 128]) {
    const text = "https://example.org/trolley-captain/#secret=" + "aB3_-xYz".repeat(16).slice(0, len),
      m = K.qrMatrix(text),
      size = (m.length + 2 * quiet) * scale,
      px = new Uint8ClampedArray(size * size * 4);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const r = Math.floor(y / scale) - quiet,
          c = Math.floor(x / scale) - quiet,
          v = m[r] && m[r][c] ? 0 : 255;
        px.set([v, v, v, 255], (y * size + x) * 4);
      }
    assert.equal(jsQR(px, size, size)?.data, text);
  }
  assert.throws(() => K.qrMatrix("x".repeat(300)), /zu lang/);
  assert.match(K.qrSvg("Test"), /^<svg class="qr"/);
});

test("Mehrere Zeilen: Zutaten und Nachrichten lesen", () => {
  const show = t => K.zeilen(t).map(p => [p.n, p.q, p.o].join("|"));
  same(
    show(
      "Zutaten:\n500 g Tomaten, gehackt\n- 2 EL Olivenöl\n• 1 Zwiebel\n2 Zehen Knoblauch\n\nhttps://rezept.example/1",
    ),
    ["Tomaten|500 g|gehackt", "Olivenöl|2 EL|", "Zwiebel|1|", "Knoblauch|2 Zehen|"],
  );
  same(show("milch, brot\r\n[ ] Eier 6\n1. Butter\n2 Gurken\n---"), [
    "milch||",
    "brot||",
    "Eier|6|",
    "Butter||",
    "Gurken|2|",
  ]);
  assert.equal(
    K.zeilen(
      Array.from(
        { length: 500 },
        (_, x) => "Produkt " + "abcdefghij"[x % 10] + "abcdefghijklmnopqrst"[x % 20] + "x".repeat(x % 7),
      ).join("\n"),
    ).length,
    60,
  );
  same(K.zeilen(""), []);
});
test("Laufweg: Vorschlag erst nach drei eindeutigen Einkäufen", () => {
  const order = ["ob", "br", "ge", "mi"],
    tour = ["ob", "ge", "br"];
  assert.equal(K.laufweg(order, [tour, tour]), null);
  same(K.laufweg(order, [tour, tour, tour]), { neu: ["ob", "ge", "br", "mi"], erst: "ge", dann: "br" });
  assert.equal(K.laufweg(order, [tour, tour, tour, order, order]), null, "zu uneindeutig");
  assert.equal(K.laufweg(order, [order, order, order]), null);
  /* Ein Kreis aus Vorlieben darf weder hängen noch Gänge verlieren */
  const r = K.laufweg(
    ["a", "b", "c"],
    [
      ["b", "a"],
      ["b", "a"],
      ["b", "a"],
      ["c", "b"],
      ["c", "b"],
      ["c", "b"],
      ["a", "c"],
      ["a", "c"],
      ["a", "c"],
    ],
  );
  if (r) same([...r.neu].sort(), ["a", "b", "c"]);
});
test("Link mit mehreren Listen lesen", () => {
  const [a, b, c] = ["A", "B", "C"].map(x => x.repeat(43));
  same(K.parseSecrets(`https://x.example/#secret=${a}&also=${b}.${c}.kurz.${b}`), [a, b, c]);
  same(K.parseSecrets(a), [a]);
  same(K.parseSecrets("#also=" + b), []);
});

test("Wieder einkaufen: Rhythmus aus den letzten Einkäufen", () => {
  const T = 864e5,
    tage = (...l) => l.map(x => x * T);
  for (const [z, jetzt, r] of [
    [tage(0, 7, 14), 21, 7],
    [tage(0, 7, 14), 20, 7],
    [[3, 7 * T + 5, 14 * T + 9], 21, 7] /* ganze Tage */,
    [tage(0, 7, 14), 17, 0] /* noch nicht fällig */,
    [tage(0, 7, 14), 40, 0] /* zu lange her, wird wohl nicht mehr gekauft */,
    [tage(0, 7), 14, 0] /* zu wenige Einkäufe */,
    [tage(0, 6, 14, 20, 28), 35, 8],
    [tage(0, 7, 60, 67, 74), 81, 7] /* einmal Urlaub */,
    [tage(0, 1, 40, 43, 90), 120, 0] /* unregelmäßig */,
    [tage(0, 1, 2, 3), 4, 0] /* täglich braucht keine Erinnerung */,
    [tage(0, 60, 120), 180, 0],
  ])
    assert.equal(K.rhythmus(z, jetzt * T), r, z.map(x => x / T) + " am Tag " + jetzt);
  assert.equal(K.rhythmusText(7), "etwa jede Woche");
  assert.equal(K.rhythmusText(14), "etwa alle zwei Wochen");
  const kauf = {};
  for (const [n, t] of [
    ["Milch?", 1],
    ["milch", 1.2],
    ["Milch", 8],
    ["Milch", 3],
    ["???", 1],
    ["constructor", 1],
  ])
    K.kaufMerken(kauf, n, "s1", t * T);
  same(kauf, { milch: ["Milch", "s1", T, 8 * T] }, "zwölf Stunden zählen einmal, Älteres nicht nachträglich");
  for (let n = 9; n < 20; n++) K.kaufMerken(kauf, "Milch", "s2", n * T);
  assert.equal(kauf.milch.length, 8);
  for (let n = 0; n < 400; n++) K.kaufMerken(kauf, "Produkt " + n, "s1", (30 + n) * T);
  assert.equal(Object.keys(kauf).length, 300);
  assert.ok(!kauf.milch && kauf["produkt 399"], "das am längsten nicht Gekaufte fällt weg");
});
