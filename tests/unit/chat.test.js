const test = require("node:test"),
  assert = require("node:assert/strict"),
  vm = require("vm");
const { umgebung, read } = require("./umgebung");
const ctx = umgebung("js/kern.js", "js/katalog.js", "js/verstehen.js", "js/chat.js", "js/rezept.js");
ctx.K = JSON.parse(read("daten/katalog.json"));
vm.runInContext("katalogSetzen(K)", ctx);
const lesen = t => {
  ctx.t = t;
  return Array.from(vm.runInContext("zeilen(t)", ctx), p => [p.q, p.n].filter(Boolean).join(" "));
};
test("WhatsApp: Datum, Namen, Grüße und Gestrichenes fallen weg", () => {
  assert.deepEqual(
    lesen(
      "[24.12.26, 10:15:33] Anna: Hallo Schatz\n[24.12.26, 10:16:02] Anna: Kannst du bitte noch Milch, 6 Eier und Brot mitbringen?\n[24.12.26, 10:17:00] Ben: ok 👍\n[24.12.26, 10:18:00] Anna: ~Butter~ Margarine\n[24.12.26, 10:19:00] Anna: Danke 😘",
    ),
    ["Milch", "6 Eier", "Brot", "Margarine"],
  );
  assert.deepEqual(
    lesen(
      "24.12.26, 10:15 - Anna: Milch\n24.12.26, 10:15 - Anna: 500g Hackfleisch\n24.12.26, 10:16 - Ben: <Medien ausgeschlossen>\n24.12.26, 10:17 - Anna: Wann bist du ungefähr zu Hause?\n24.12.26, 10:18 - Anna: LG",
    ),
    ["Milch", "500 g Hackfleisch"],
  );
  assert.deepEqual(
    lesen("[10:15, 24.12.2026] Anna: Wir brauchen noch Klopapier und Spüli\n[10:16, 24.12.2026] Ben: Tee"),
    ["Klopapier", "Spüli", "Tee"],
  );
});
test("Andere Chats: Kopfzeile über der Nachricht oder nur der Text", () => {
  assert.deepEqual(lesen("Anna, [24.12.2026 10:15]\nMilch\nEier\n\nAnna, [24.12.2026 10:16]\nBrot"), [
    "Milch",
    "Eier",
    "Brot",
  ]);
  assert.deepEqual(lesen("Hi!\nBring bitte mit:\n- Milch\n- *Brot*\n- 2x Joghurt 🍓\nDanke"), [
    "Milch",
    "Brot",
    "2 Joghurt",
  ]);
});
test("Gewöhnliche Listen bleiben, wie sie sind", () => {
  assert.deepEqual(lesen("Milch\nZaubernuss\nBier 6x0,5 l\nTomaten: 500 g"), [
    "Milch",
    "Zaubernuss",
    "6 × 0,5 l Bier",
    "500 g Tomaten",
  ]);
});
