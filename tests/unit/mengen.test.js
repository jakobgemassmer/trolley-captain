/* Eingaben, wie man sie in Deutschland wirklich tippt. Je Zeile: Eingabe | Name | Menge | Notiz. Ohne Name bleibt alles, wie getippt. */
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  path = require("path"),
  vm = require("vm");
const wurzel = path.join(__dirname, "../.."),
  ctx = vm.createContext({ TextEncoder });
for (const f of ["config.js", "kern.js", "katalog.js"])
  vm.runInContext(fs.readFileSync(path.join(wurzel, "js", f), "utf8"), ctx);
/* Mit dem echten Katalog, weil er entscheidet, welche Zahlen zu einem Namen gehören */
ctx.__k = JSON.parse(fs.readFileSync(path.join(wurzel, "daten/katalog.json"), "utf8"));
vm.runInContext("katalogSetzen(__k)", ctx);
const { parse, mengenAddieren, mengeSchritt, groessereMenge } = vm.runInContext(
  "({ parse, mengenAddieren, mengeSchritt, groessereMenge })",
  ctx,
);

const GRUPPEN = {
  "Sorten sind keine Mengen": `
    405er Mehl | Mehl Typ 405
    Mehl 405er | Mehl Typ 405
    Mehl 405 | Mehl Typ 405
    Mehl Typ 405 | Mehl Typ 405
    Mehl T405 | Mehl Typ 405
    Mehl (Type 405) | Mehl Typ 405
    Mehl 405? | Mehl Typ 405?
    550er Mehl | Mehl Typ 550
    Weizenmehl 550 | Weizenmehl Typ 550
    Dinkelmehl 630er | Dinkelmehl Typ 630
    Roggenmehl 1150 | Roggenmehl Typ 1150
    1 kg 405er Mehl | Mehl Typ 405 | 1 kg
    Mehl 550 2 kg | Mehl Typ 550 | 2 kg
    2 Mehl Typ 405 | Mehl Typ 405 | 2
    Mehl 2 | Mehl | 2
    405 g Mehl | Mehl | 405 g
    50er Sonnencreme | Sonnencreme LSF 50
    Sonnencreme 30 | Sonnencreme LSF 30
    Sonnencreme 50+ | Sonnencreme LSF 50
    Sonnenmilch LSF 30
    2 Sonnencreme | Sonnencreme | 2
    60er Glühbirne
    2 60er Glühbirnen | 60er Glühbirnen | 2
    80er Schleifpapier
    Schleifpapier 120
    20er Nägel
    3er BMW`,
  "10er nur bei Packungen": `
    10er Eier | Eier | 10
    Eier 10er | Eier | 10
    2 10er Eier | Eier | 20
    6er Bier | Bier | 6
    6er Träger Cola | Cola | 6
    6er-Pack Wasser | Wasser | 6
    4er Pack Batterien | Batterien | 4
    AA Batterien 4er | AA Batterien | 4
    100er Teelichter | Teelichter | 100
    Kinder Riegel 10er Pack | Kinder Riegel | 10
    4er`,
  Zahlwörter: `
    zwei Gurken | Gurken | 2
    Drei Zwiebeln | Zwiebeln | 3
    zwölf Brötchen | Brötchen | 12
    zwei Dosen Mais | Mais | 2 Dosen
    zwei Pfund Kartoffeln | Kartoffeln | 1 kg
    zweieinhalb Kilo Kartoffeln | Kartoffeln | 2,5 kg
    viertel Pfund Hack | Hack | 125 g
    ein viertel Pfund Mett | Mett | 125 g
    dreiviertel Liter Milch | Milch | 0,75 l
    anderthalb Pfund Hack | Hack | 750 g
    ein Brot
    eine Gurke
    Vierkornbrot
    Drei Wetter Taft
    Vier Käse Pizza`,
  Mehrfachpackungen: `
    6x1,5 l Wasser | Wasser | 6 × 1,5 l
    6 x 1,5l Wasser | Wasser | 6 × 1,5 l
    Cola 6x1,5 l | Cola | 6 × 1,5 l
    3 x 500 g Nudeln | Nudeln | 3 × 500 g
    2 x 3 Dosen Mais | Mais | 2 × 3 Dosen
    3x Milch | Milch | 3
    8x4 Deo`,
  "Gewicht, Volumen, Packungen": `
    500g Hackfleisch | Hackfleisch | 500 g
    Hackfleisch 500 g | Hackfleisch | 500 g
    250 g Butter | Butter | 250 g
    1.000 g Zucker | Zucker | 1000 g
    Äpfel 1,5kg | Äpfel | 1,5 kg
    1,5 l Apfelsaft | Apfelsaft | 1,5 l
    200 ml Sahne | Sahne | 200 ml
    1 l Milch 3,5 % | Milch 3,5 % | 1 l
    ½ Pfund Butter | Butter | 250 g
    1 1/2 Pfund Mett | Mett | 750 g
    2 1/2 l Milch | Milch | 2,5 l
    Pfund Kaffee | Kaffee | 500 g
    2 Dutzend Eier | Eier | 24
    Dutzend Eier | Eier | 12
    eine Kiste Bier | Bier | 1 Kiste
    1 Kasten Wasser | Wasser | 1 Kasten
    ein Bund Petersilie | Petersilie | 1 Bund
    Eine Tafel Schokolade | Schokolade | 1 Tafel
    3 Tafeln Schokolade | Schokolade | 3 Tafeln
    Käse 5 Scheiben | Käse | 5 Scheiben
    Klopapier 8 Rollen | Klopapier | 8 Rollen
    2 Becher Sahne | Sahne | 2 Becher
    3 Zehen Knoblauch | Knoblauch | 3 Zehen
    1 Kopf Salat | Salat | 1 Kopf
    1 Glas Gurken | Gurken | 1 Glas
    2 Päckchen Hefe | Hefe | 2 Pck.
    halbe Gurke | Gurke | 0,5
    1/2 Hähnchen | Hähnchen | 0,5
    6 Eier | Eier | 6
    Eier 10 | Eier | 10`,
  "Zahlen im Namen": `
    Milch 3,5%
    Batterien AA
    Vitamin D3
    Omega 3
    Q10 Creme
    WC-Papier 3-lagig
    Eier Größe M
    5 Minuten Terrine
    3 Glocken Nudeln
    7 Up
    4711
    WD-40
    halbfette Milch`,
  Notizen: `
    ein paar Äpfel | Äpfel | | ein paar
    Milch, aber laktosefrei | Milch | | aber laktosefrei
    Hafermilch (Barista) | Hafermilch | | Barista
    Nudeln für Sonntag | Nudeln | | für Sonntag
    zwei Gurken für Salat | Gurken | 2 | für Salat
    405er Mehl für Kuchen | Mehl Typ 405 | | für Kuchen`,
};
for (const [gruppe, text] of Object.entries(GRUPPEN))
  test(gruppe, async t => {
    for (const zeile of text.trim().split("\n")) {
      const [ein, n = ein, q = "", o = ""] = zeile.split("|").map(x => x.trim());
      await t.test(ein, () => assert.deepEqual({ ...parse(ein) }, { n, q, o }));
    }
  });
test("Mit Mehrfachpackungen rechnen", () => {
  assert.equal(mengenAddieren("6 × 1,5 l", "6 × 1,5 l"), "12 × 1,5 l");
  assert.equal(mengenAddieren("6 × 1,5 l", ""), "6 × 1,5 l");
  assert.equal(mengeSchritt("6 × 1,5 l", 1), "7 × 1,5 l");
  assert.equal(mengeSchritt("1 × 1,5 l", -1), "");
  assert.equal(groessereMenge("6 × 1,5 l", "12 × 1,5 l"), "12 × 1,5 l");
});
