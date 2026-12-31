const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  path = require("path"),
  vm = require("vm"),
  { offlineDateien } = require("../server");
const { ROOT, read, skripte, umgebung } = require("./umgebung");
const K = JSON.parse(read("daten/katalog.json"));
const twice = l => {
  const n = l.map(x => x.toLowerCase());
  return n.filter((x, i) => n.indexOf(x) !== i);
};

test("Katalog: Gänge, Produkte und Geschäfte sind vollständig und eindeutig", () => {
  const ids = K.gaenge.map(g => g[0]);
  for (const [id, emoji, name, words] of K.gaenge)
    assert.ok(/^[a-z]{2}$/.test(id) && emoji && name && typeof words === "string", id);
  assert.deepEqual(
    K.produkte.filter(([n, g, x]) => !n || n.length > 60 || !ids.includes(g) || ![undefined, 1].includes(x)),
    [],
  );
  assert.deepEqual(
    Object.keys(K.stichwoerter).filter(g => !ids.includes(g)),
    [],
  );
  assert.deepEqual(twice([...K.produkte.map(p => p[0]), ...Object.values(K.stichwoerter).join(" ").split(" ")]), []);
  /* Jeder Vorschlag für einen Gang hat zwei Sets aus drei verschiedenen Emojis, und kein erstes Set gibt es zweimal */
  const sets = K.gangideen.map(([, , e]) => e.split(" "));
  assert.deepEqual(
    K.gangideen.filter(([n, w], x) => !n || !w || sets[x].length !== 6 || new Set(sets[x]).size !== 6),
    [],
  );
  assert.deepEqual(twice(K.gangideen.map(g => g[0])), []);
  assert.deepEqual(twice(sets.map(e => e.slice(0, 3).sort().join(" "))), []);
  for (const [id, emoji, name] of K.gaenge)
    if (id !== "so") assert.ok(sets[K.gangideen.findIndex(g => g[0] === name)].includes(emoji), name);
  assert.deepEqual(twice(K.geschaefte.map(g => g[0])), []);
  assert.ok(K.geschaefte.every(g => g[1]));
  assert.ok(K.emojis.every(([e, w]) => e && !/[<>&"'\s]/.test(e) && w));
  assert.deepEqual(twice(K.emojis.map(e => e[0])), []);
});
test("Offline-Speicher enthält alles, was die Startseite lädt", () => {
  const files = offlineDateien(),
    html = read("index.html");
  for (const f of files) assert.ok(f === "./" || fs.existsSync(path.join(ROOT, f)), f + " fehlt");
  for (const [, f] of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) assert.ok(files.includes(f), f + " fehlt in sw.js");
  assert.ok(files.includes("daten/katalog.json"));
  const walk = d =>
    fs
      .readdirSync(path.join(ROOT, d), { withFileTypes: true })
      .flatMap(e => (e.isDirectory() ? walk(d + "/" + e.name) : d + "/" + e.name));
  for (const f of walk("js")) assert.ok(html.includes(`src="${f}"`), f + " fehlt in index.html");
});
test("Emoji passend zum Namen einer Kategorie", () => {
  const ctx = umgebung("js/kern.js", "js/katalog.js");
  ctx.K = K;
  const run = (f, ...a) => {
    ctx.a = a;
    return JSON.parse(JSON.stringify(vm.runInContext(`${f}(...a)`, ctx) ?? null));
  };
  run("katalogSetzen", K);
  const erstes = n => run("emoPool", n)[0];
  assert.equal(erstes("Käsetheke"), "🧀");
  assert.equal(erstes("käsetheke "), "🧀");
  assert.equal(erstes("Kaffee & Kekse"), "☕");
  assert.match(erstes("Hundefutter"), /🐶/);
  assert.match(erstes("Wein"), /^🍷/);
  assert.match(erstes("Säfte"), /^🧃/);
  /* Die eigenen Bilder: gespeichert wird ein gültiges Emoji, gezeigt die Zeichnung */
  assert.deepEqual(run("splitName", "🍾\u200d💧 Wasser"), ["🍾\u200d💧", "Wasser"]);
  ctx.esc = x => x;
  assert.match(run("zeichenHtml", "🍾\u200d💧"), /<svg[^>]*aria-label="Wasserflasche"/);
  assert.match(run("zeichenHtml", "🍺"), />🍺<\/i>$/);
  /* Kurze Stichwörter dürfen nicht mitten im Wort treffen: „Eis“ steckt in „Fleisch“ */
  assert.doesNotMatch(run("emoPool", "Fleisch").join(), /🍦|🥚/);
  assert.deepEqual(run("emoPool", "Gang 7"), []);
  assert.deepEqual(run("emoPool", ""), []);
  /* Angezeigt wird das eigene, sonst ein passendes */
  assert.equal(run("zeichenVon", { id: "x1", name: "🐙 Käsetheke" }), "🐙");
  assert.equal(run("zeichenVon", { id: "x1", name: "Käsetheke" }), "🧀");
  /* Umbenennen: vorgeschlagene Emojis ziehen mit, selbst gewählte bleiben */
  const name = (a, n) => {
    ctx.b = a;
    vm.runInContext("renameAisle(b," + JSON.stringify(n) + ")", ctx);
    return a.name;
  };
  assert.equal(name({ id: "x", name: "🧀 Käsetheke" }, "Fischtheke"), "🐟 Fischtheke");
  assert.equal(name({ id: "x", name: "🐙 Käsetheke" }, "Fischtheke"), "🐙 Fischtheke");
});
test("Neue Kategorie: die des Geschäftstyps zuerst, vorhandene getrennt", () => {
  const ctx = umgebung("js/kern.js", "js/katalog.js", "js/verstehen.js", "js/kategorien.js");
  ctx.K = K;
  vm.runInContext("katalogSetzen(K)", ctx);
  const namen = (f, q, s) => {
    Object.assign(ctx, { q, s });
    return [...vm.runInContext(`${f}(q, ${s}).map(x => x.name || x[0])`, ctx)];
  };
  const leer = '{ name: "REWE", ty: "supermarkt", aisles: [] }',
    alle = '{ name: "REWE", ty: "supermarkt", aisles: kategorienVon("supermarkt") }';
  assert.deepEqual(namen("aisleIdeas", "Käse", leer), ["Käsetheke", "Milch, Käse & Eier"]);
  assert.deepEqual(namen("aisleIdeas", "Käse", alle), ["Käsetheke"]);
  assert.deepEqual(namen("aislesWith", "Käse", alle), ["🧀 Milch, Käse & Eier"]);
  assert.deepEqual(namen("aislesWith", "Wein", alle), ["🧃 Getränke"]);
  assert.deepEqual(namen("aislesWith", "", alle), []);
});
test("Standard-Gang: Zusammengesetztes landet richtig", () => {
  const ctx = umgebung("js/kern.js", "js/katalog.js");
  ctx.K = K;
  vm.runInContext("katalogSetzen(K)", ctx);
  const faelle = {
    Zitroneneis: "tk",
    Erdbeereis: "tk",
    Wassereis: "tk",
    Basmatireis: "ko",
    Wildreis: "ko",
    Milchreis: "mi",
    Rindfleisch: "fl",
    Teelichter: "ha",
    Grillkohle: "ha",
    Holzkohle: "ha",
    Blumenkohl: "gm",
    Rotkohl: "gm",
    Zitronen: "ob",
    "Grüner Tee": "ge",
    /* Kurze Wörter im Katalog dürfen Zusammengesetztes nicht an sich ziehen */
    Schweinekamm: "fl",
    Zuckerwatte: "sn",
    Mohnschnecken: "br",
    Karamellpudding: "mi",
    /* Aus Dose oder Glas: Konserven statt Frische, alles andere bleibt */
    "Birnen (Dose)": "ko",
    "Makrele (Dose)": "ko",
    "Pilze (Glas)": "ko",
    "Kirschen im Glas": "ko",
    "Bier (Dose)": "ge",
    "Honig (Glas)": "au",
    "Katzenfutter (Dose)": "ha",
    Thunfischfilet: "fl",
    /* Pflanzliches: ein Gang */
    Haferdrink: "mi",
    "Soja Drink": "mi",
    "Energy Drink": "ge",
    "Veganes Hack": "mi",
    "Vegetarische Bratwurst": "mi",
    "Vegane Nuggets": "tk",
    /* Marken nur als ganzes Wort */
    "Milka Daim": "sn",
    Marsala: "ge",
    Marsmond: "",
    "Nimm 2": "sn",
  };
  const gang = n => ((ctx.n = n), vm.runInContext("katalogGang(parse(n).n)", ctx));
  for (const n in faelle) assert.equal(gang(n), faelle[n], n);
  /* So getippt, wie es im Katalog steht, landet jedes Produkt in seinem Gang */
  assert.deepEqual(
    K.produkte.filter(([n, g]) => gang(n) !== g),
    [],
  );
  /* Marken und umständliche Namen kennt die App, schlägt sie aber nicht vor */
  const sug = vm.runInContext("katalogIndex.sug", ctx);
  for (const n of ["Milka", "Haarshampoo", "Kuchen (abgepackt)"]) assert.ok(gang(n) && !sug.includes(n), n);
  for (const n of ["Milch", "Zwetschgen"]) assert.ok(sug.includes(n), n);
  for (const n of ["tegut", "Globus", "Müller", "Mueller", "Marktkauf", "Action", "nahkauf", "Bäcker", "Asiamarkt"]) {
    ctx.n = n;
    assert.ok(vm.runInContext("storeCat(n)", ctx), n);
  }
});
/* Alle Apps unter derselben github.io-Adresse teilen sich im Browser einen Speicher */
test("Getrennt von anderen Apps: nur eigene Namen, nie alles löschen", () => {
  for (const n of Object.values(vm.runInContext("SPEICHERNAMEN", umgebung()))) assert.match(n, /^tc-/);
  for (const f of [...skripte, "sw.js"]) {
    const t = read(f);
    assert.doesNotMatch(t, /Storage\.clear\(|getRegistrations|deleteDatabase|document\.cookie|BroadcastChannel/, f);
    if (!["js/speicher.js", "js/farben.js"].includes(f)) assert.doesNotMatch(t, /localStorage|sessionStorage/, f);
  }
  const sw = read("sw.js");
  assert.match(sw, /const C = "trolley-captain-" \+ V/);
  assert.match(sw, /filter\(x => x\.startsWith\("trolley-captain-"\) && x !== C\)/);
  assert.match(sw, /startsWith\(self\.registration\.scope\)/);
});
