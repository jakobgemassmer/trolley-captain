const test = require("node:test"),
  assert = require("node:assert/strict"),
  vm = require("vm");
const { umgebung, read } = require("./umgebung");
const ctx = umgebung("js/kern.js", "js/katalog.js", "js/verstehen.js", "js/chat.js", "js/rezept.js");
ctx.K = JSON.parse(read("daten/katalog.json"));
vm.runInContext("katalogSetzen(K)", ctx);
const lesen = vm.runInContext("t => zeilen(t).map(p => ({ ...p, g: katalogGang(p.n) }))", ctx);
/* „Name|Menge|Notiz“ je Produkt, leere Teile am Ende fehlen */
const kurz = t => Array.from(lesen(t), p => [p.n, p.q, p.o].join("|").replace(/\|+$/, ""));
/* Erst mit mehreren Mengen und einer Kochmenge gilt ein Text als Rezept */
const KOPF = "1 EL Senf\n2 TL Paprikapulver\n3 EL Kapern\n";
const rezept = z => kurz(KOPF + z).slice(3);

test("Ein ganzes Rezept, erfunden", () => {
  assert.deepEqual(
    kurz(
      "3 Paprikaschoten\n\n5 EL Joghurt (griechischer oder fettarmer Naturjoghurt)\n2 EL Rapsöl\n1 TL Honig\n1 Prise Zimt\n2 EL Minze (frisch, TK oder gerebelt)",
    ),
    [
      "Paprikaschoten|3",
      "Joghurt|5 EL|griechischer oder fettarmer Naturjoghurt",
      "Rapsöl|2 EL",
      "Honig|1 TL",
      "Zimt|1 Prise",
      "Minze|2 EL|frisch, TK oder gerebelt",
    ],
  );
});
test("Zeilen aus Rezepten", async t => {
  const cases = {
    /* Brüche, Spannen, Größen, Mehrzahl in Klammern */
    "1 ½ TL Zimt": ["Zimt|1,5 TL"],
    "2-3 Karotten": ["Karotten|3"],
    "100g - 125g Gorgonzola": ["Gorgonzola|125 g"],
    "ca. 200 g Feta": ["Feta|200 g"],
    "2 große Zwiebeln": ["Zwiebeln|2|große"],
    "1 Zwiebel(n)": ["Zwiebel|1"],
    "1 kg Kartoffel(n)": ["Kartoffeln|1 kg"],
    "3 Zehe/n Knoblauch": ["Knoblauch|3 Zehen"],
    "1 gr. Dose/n Tomate(n)": ["Tomaten (Dose)|1 Dose|große"],
    "500 gr. Mehl": ["Mehl|500 g"],
    "2 KL Zimt": ["Zimt|2 TL"],
    "1 Eßlöffel Tomatenmark": ["Tomatenmark|1 EL"],
    "Prise Salz": ["Salz|1 Prise"],
    "eine reife Mango": ["Mango|1|reife"],
    "ein paar Trauben": ["Trauben||ein paar"],
    "einige Stiele Koriander": ["Koriander||einige Stiele"],
    /* Zubereitung ist Notiz, Haltbares gehört zum Namen */
    "500 g Garnelen, geschält": ["Garnelen|500 g|geschält"],
    "50 g kalte Butter": ["Butter|50 g|kalte"],
    "200 g Erbsen, TK": ["TK-Erbsen|200 g"],
    "1 TL Oregano, getrocknet": ["Oregano getrocknet|1 TL"],
    "1 TL gemahl. Koriander": ["Koriander gemahlen|1 TL"],
    "1 Dose Kokosmilch": ["Kokosmilch|1 Dose"],
    "300 g Mehl, Type 550": ["Mehl Typ 550|300 g"],
    "400 g Dinkelmehl, 630er": ["Dinkelmehl Typ 630|400 g"],
    /* Mehrere Produkte in einer Zeile */
    "Salz und Pfeffer": ["Salz", "Pfeffer"],
    "Salz, Muskat, Zucker": ["Salz", "Muskat", "Zucker"],
    "je 1 TL Kreuzkümmel und Kurkuma": ["Kreuzkümmel|1 TL", "Kurkuma|1 TL"],
    /* Zur Wahl: das erste Produkt, der Rest ist Notiz */
    "50 g Butter oder Margarine": ["Butter|50 g|oder Margarine"],
    "100 g Gouda, Emmentaler oder Parmesan": ["Gouda|100 g|Emmentaler oder Parmesan"],
    "1 große oder 2 kleine Auberginen": ["Auberginen|1|große oder 2 kleine"],
    "500 ml Hühner- oder Gemüsebrühe": ["Hühner- oder Gemüsebrühe|500 ml"],
    /* Zeilen ohne Produkt */
    "Für die Sauce:": [],
    "Für den Teig": [],
    "4 Portionen": [],
    "Nicht zu lange kochen, weil der Reis sonst matschig wird.": [],
    /* Unvollständige Klammern */
    "180 g Risottoreis (Arborio": ["Risottoreis|180 g|Arborio"],
  };
  for (const [z, soll] of Object.entries(cases)) await t.test(z, () => assert.deepEqual(rezept(z), soll));
});
test("Die genaue Sorte wird zum Namen, mehrere Sorten bleiben Notiz", async t => {
  const cases = {
    "200 g Käse, Gouda": ["Gouda|200 g"],
    "200 g Käse (Pecorino, gerieben)": ["Pecorino|200 g|gerieben"],
    "300 g Nudeln (Spaghetti)": ["Spaghetti|300 g"],
    "2 EL Öl (Sesamöl)": ["Sesamöl|2 EL"],
    "1 TL Gewürzmischung (Garam Masala)": ["Garam Masala|1 TL"],
    "200 g Käse (Gouda oder Emmentaler)": ["Käse|200 g|Gouda oder Emmentaler"],
    "500 g Hackfleisch, Rind": ["Hackfleisch|500 g|Rind"],
    "300 g Fleisch (Schulter)": ["Fleisch|300 g|Schulter"],
    "125 ml Wein, rot": ["Wein|125 ml|rot"],
  };
  for (const [z, soll] of Object.entries(cases)) await t.test(z, () => assert.deepEqual(rezept(z), soll));
});
test("Leitungswasser fehlt, gekauftes Wasser bleibt", () => {
  assert.deepEqual(rezept("250 ml Wasser, lauwarm\nSalzwasser\n500 ml Mineralwasser"), ["Mineralwasser|500 ml"]);
  assert.deepEqual(rezept("2 Flaschen Wasser"), ["Wasser|2 Flaschen"]);
  assert.deepEqual(kurz("6 Eier\n2 Butter\n1 Brot\nWasser"), ["Eier|6", "Butter|2", "Brot|1", "Wasser"]);
});
test("Eigelb und Eiweiß werden zu Eiern", () => {
  assert.deepEqual(rezept("2 Eigelb"), ["Eier|2|Eigelb"]);
  assert.deepEqual(rezept("1 Eiweiß"), ["Ei|1|Eiweiß"]);
  assert.deepEqual(rezept("3 Eier\n2 Eigelb"), ["Eier|5|davon 2 Eigelb"]);
  assert.deepEqual(rezept("4 Eigelb\n4 Eiweiß"), ["Eier|4|Eigelb, Eiweiß"]);
  assert.deepEqual(rezept("30 g Eiweiß"), ["Eiweiß|30 g"]);
});
test("Dieselbe Zutat mehrmals: ein Eintrag mit der Summe", () => {
  assert.deepEqual(rezept("1 Zwiebel\n2 Zwiebeln, gehackt"), ["Zwiebeln|3|gehackt"]);
  assert.deepEqual(rezept("100 g Butter\n2 EL Butter"), ["Butter|100 g + 2 EL"]);
});
test("Nur der Teil zwischen Zutaten und Zubereitung", () => {
  assert.deepEqual(
    kurz("Linsensuppe\nZutaten für 4 Personen\n250 g rote Linsen\n1 Zwiebel\n2 EL Öl\nZubereitung\nZwiebel schneiden"),
    ["rote Linsen|250 g", "Zwiebel|1", "Öl|2 EL"],
  );
});
test("Zutaten aus aller Welt landen im richtigen Gang", () => {
  const gaenge = {
    ko: "Garam Masala, Kokosmilch, Fischsauce, Sojasauce, Austernsauce, Hoisinsauce, Currypaste, Reisessig, Noriblätter, Misopaste, Glasnudeln, Basmatireis, Couscous, Bulgur, Tahin, Harissa, Sumach, Kichererbsen, Risottoreis, Polenta, Sambal Oelek, Kidneybohnen, Quinoa, Sauerkraut, Kreuzkümmel, Kurkuma, Lorbeerblätter, Wacholderbeeren",
    gm: "Pak Choi, Zitronengras, Galgant, Ingwer, Thai-Basilikum, Koriandergrün, Okraschoten, Süßkartoffeln, Rote Bete, Aubergine, Fenchel, Artischocken, Kürbisfleisch",
    fl: "Lammkeule, Lammhackfleisch, Hähnchenschenkel, Chorizo, Serranoschinken, Pancetta, Tintenfisch, Garnelen, Lachsfilet, Meeresfrüchte, Sucuk",
    mi: "Paneer, Ghee, Tofu, Feta, Halloumi, Mascarpone, Ricotta, Manchego, Mozzarella, Crème fraîche",
    ob: "Limette, Mango, Granatapfel, Avocado",
    ge: "Reiswein, Sake, Cognac, Portwein",
  };
  for (const [g, l] of Object.entries(gaenge)) for (const n of l.split(", ")) assert.equal(lesen("2 " + n)[0].g, g, n);
});
test("Nachrichten und Einkaufslisten bleiben, wie sie sind", () => {
  assert.deepEqual(kurz("6 Eier, Milch, Brot\nKäse, Wurst"), ["Eier|6", "Milch", "Brot", "Käse", "Wurst"]);
  assert.deepEqual(kurz("- [ ] Milch\n- [x] Brot\n• 2x Butter"), ["Milch", "Brot", "Butter|2"]);
  assert.deepEqual(kurz("milch, brot\neier"), ["milch", "brot", "eier"]);
});
test("Sehr lange Zeilen bremsen nicht", () => {
  const t = Date.now();
  for (const x of ["a ", "(", "frisch gehackt, ", "1/2 ", "A - ", "Salz ist ", "m.-große "])
    lesen(KOPF + x.repeat(50000));
  assert.ok(Date.now() - t < 3000);
});
