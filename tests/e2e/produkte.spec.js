const { test, expect } = require("./helfer");

test("Mengen beim Eintragen, Hinweis nur beim ersten Mal", async ({ phone }) => {
  await phone.start(); await phone.$("#in").click();
  await expect(phone.$("#cq")).toContainText("Hackfleisch 500 g"); await phone.$("#cqk").click(); await expect(phone.$("#in")).toBeFocused();
  await phone.add("1,5 l Apfelsaft, Eier 6, 2x Joghurt; Mehl Typ 405"); await phone.has("Apfelsaft|1,5 l", "Eier|6", "Joghurt|2", "Mehl Typ 405");
  await phone.page.reload(); await phone.$("#in").click(); await expect(phone.$("#cq")).toBeHidden();
});

test("Vorschläge: Oft Gekauftes und Ergänzen behält die Menge", async ({ phone }) => {
  await phone.start(); await phone.add("Milch"); await phone.$("#in").click();
  await expect(phone.$("#sg")).toContainText("Oft"); await expect(phone.$('#sg [data-a="Milch"]')).toHaveCount(0);
  await phone.$('#sg [data-a="Butter"]').click(); await phone.has("Milch", "Butter");
  await phone.$("#in").fill("500 g Hack"); await phone.$('#sg [data-n="Hackfleisch"]').click();
  await expect(phone.$("#in")).toHaveValue("500 g Hackfleisch, "); await phone.$("#add").click(); await phone.has("Milch", "Butter", "Hackfleisch|500 g");
});

test("Doppeltes Produkt erhöht die Menge, Rückgängig nimmt nur das zurück", async ({ phone }) => {
  await phone.start(); await phone.add("Milch"); await phone.add("milch");
  await expect(phone.$("#ts")).toContainText("Produkt war schon vorhanden. Neue Menge: 2"); await phone.has("Milch|2");
  await phone.$("#ts").getByRole("button", { name: "Rückgängig" }).click(); await phone.has("Milch");
});

test("Tipp auf die Menge klappt auf: Menge, Name und Notiz ändern", async ({ phone }) => {
  await phone.start(); await phone.add("Hackfleisch 500 g");
  await phone.row("Hackfleisch").locator(".qy").click(); await phone.$("#xp").click(); await phone.has("Hackfleisch|600 g");
  await phone.$("#xm").click(); await phone.$("#xm").click(); await phone.has("Hackfleisch|400 g");
  await phone.$("#xq").fill("1,2 kg"); await phone.$("#xo").fill("vom Metzger"); await phone.$("#xn").fill("Rinderhack"); await phone.$("#xf").click();
  await phone.has("Rinderhack|1,2 kg"); await expect(phone.row("Rinderhack")).toContainText("vom Metzger"); await expect(phone.$(".ex")).toHaveCount(0);
});

test("Abhaken: bleibt kurz stehen, rutscht dann in den Wagen, Leeren ist umkehrbar", async ({ phone }) => {
  await phone.start(); await phone.add("Milch, Brot");
  const ck = phone.page.getByRole("checkbox", { name: "Milch", exact: true }); await ck.click(); await expect(ck).toBeChecked();
  await expect(phone.$("#clr")).toHaveCount(0); await expect(phone.$("#clr")).toBeVisible({ timeout: 6000 });
  await phone.$("#clr").click(); await phone.has("Brot"); await phone.$("#ts button").click(); await phone.has("Brot", "Milch|x");
});

test("Bildschirm bleibt an, bis alles abgehakt ist", async ({ phone }) => {
  await phone.page.addInitScript(() => { window.__locks = 0; Object.defineProperty(navigator, "wakeLock", { value: { request: async () => { __locks++; const l = new EventTarget(); l.release = async () => { __locks--; l.dispatchEvent(new Event("release")) }; return l } } }) });
  await phone.start(); await phone.add("Milch, Brot"); await expect(phone.$("#wk")).toBeHidden();
  await phone.row("Milch").locator(".ck").click(); await expect(phone.$("#wk")).toBeVisible(); expect(await phone.page.evaluate(() => __locks)).toBe(1);
  await phone.$("#wk").click(); await expect(phone.$("#ts")).toHaveText("Der Bildschirm bleibt beim Einkaufen an");
  await phone.row("Brot").locator(".ck").click(); await expect(phone.$("#wk")).toBeHidden({ timeout: 6000 }); expect(await phone.page.evaluate(() => __locks)).toBe(0);
});

/* Echte Berührungen kann im Test nur Chromium auslösen */
async function finger(page) {
  const c = await page.context().newCDPSession(page), send = (type, p) => c.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [p] : [] });
  return async (x, y, dx, dy, during) => { await send("touchStart", { x, y }); if (during) await during(); for (let i = 1; i <= 8; i++) { await send("touchMove", { x: x + dx * i / 8, y: y + dy * i / 8 }); } await send("touchEnd"); await page.waitForTimeout(350) };
}
test("Wischen löscht mit Rückgängig, kurzes Wischen und Scrollen nicht @chromium", async ({ phone }) => {
  await phone.start(); await phone.add("Milch, Brot, Butter"); await phone.page.evaluate(() => { document.activeElement.blur(); coachDone("q") });
  const move = await finger(phone.page), at = async () => { const b = await phone.row("Brot").boundingBox(); return [b.x + b.width - 70, b.y + 30] };
  await move(...await at(), -60, 2); await move(...await at(), -10, -120); await move(...await at(), 120, 0); await phone.has("Milch", "Brot", "Butter");
  /* Die Liste wird neu gezeichnet, während der Finger schon aufliegt (Änderung von einem anderen Handy) */
  await move(...await at(), -200, 0, () => phone.page.evaluate(() => render())); await phone.has("Milch", "Brot", "Butter");
  await phone.page.waitForTimeout(400); await move(...await at(), -200, 0); await phone.has("Milch", "Butter");
  await phone.$("#ts button").click(); await phone.has("Milch", "Brot", "Butter");
});
test("Fenster am Griff herunterziehen schließt es @chromium", async ({ phone }) => {
  await phone.start(); await phone.$("#gear").click(); await phone.page.waitForTimeout(350);
  const b = await phone.$(".grab").boundingBox(); await (await finger(phone.page))(b.x + 10, b.y + 2, 0, 180); await phone.closed();
});
