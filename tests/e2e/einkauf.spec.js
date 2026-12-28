const { test, expect } = require("./helfer");

/* Geschäft nach Gängen sortieren, wie mit dem Kompass-Schalter */
const aisles = p => p.page.evaluate(() => { const s = S.stores[0]; s.s = 1; s.aisles = defA(); touch(s); save(); render() });

test("Mehrere Zeilen einfügen: Vorschau, Vorhandenes abgewählt", async ({ phone }) => {
  await phone.start(); await phone.add("Butter"); await phone.$("#in").focus();
  const paste = t => phone.page.evaluate(t => { const d = new DataTransfer(); d.setData("text/plain", t); const e = new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true }); if (!e.clipboardData) Object.defineProperty(e, "clipboardData", { value: d }); return document.getElementById("in").dispatchEvent(e) }, t);
  expect(await paste("Milch"), "eine Zeile fügt der Browser selbst ein").toBe(true); expect(await phone.sheetOpen()).toBe(false);
  expect(await paste("Zutaten:\n500 g Hackfleisch\n4 Tomaten, reif\nButter\n2 Zwiebeln")).toBe(false);
  await expect(phone.$("#sh h2")).toHaveText("4 Produkte gefunden"); await expect(phone.$("#sh").getByRole("checkbox", { name: /Butter/ })).not.toBeChecked(); await expect(phone.$("#pgo")).toHaveText("3 Produkte übernehmen");
  await phone.$("#sh").getByRole("checkbox", { name: /Zwiebeln/ }).click(); await phone.$("#pgo").click(); await phone.closed();
  await phone.has("Butter", "Hackfleisch|500 g", "Tomaten|4"); await expect(phone.row("Tomaten").locator(".nt")).toHaveText("reif");
});

test("Alles abgehakt: Einkauf abschließen räumt auf, mit Rückgängig", async ({ phone }) => {
  await phone.start(); await phone.add("Milch, Brot"); for (const n of ["Milch", "Brot"]) await phone.row(n).locator(".ck").click();
  await expect(phone.$(".cd")).toContainText("2 Produkte im Wagen", { timeout: 6000 }); await expect(phone.$("#clr")).toHaveCount(0);
  await phone.$("#fi").click(); await phone.has(); await expect(phone.$("#ts")).toContainText("Einkauf abgeschlossen"); await phone.$("#ts button").click(); await phone.has("Brot|x", "Milch|x");
});

test("Laufweg: nach drei Einkäufen ein Vorschlag, Nein gilt dauerhaft", async ({ phone }) => {
  await phone.start(); await aisles(phone); const order = () => phone.page.evaluate(() => S.stores[0].aisles.map(a => a.id)), before = await order();
  const shop = async () => { await phone.add("Milch, Bananen, Brot"); await phone.page.evaluate(() => { for (const n of ["Milch", "Brot", "Bananen"]) tick(S.items.find(i => i.n === n && !i.d && !i.x)); clearTimeout(ht); settle() }); await expect(phone.$("#fi")).toBeVisible(); await phone.$("#fi").click(); await phone.has() };
  await shop(); await shop(); await expect(phone.$("#wy")).toHaveCount(0); await shop();
  await expect(phone.$(".cd")).toContainText("Du holst „Brot & Backwaren“ meist vor „Obst“"); await phone.page.reload(); await phone.$("#wy").click();
  /* Milch, Brot, Obst tauschen untereinander, alle anderen Gänge bleiben an ihrem Platz */
  const after = await order(), moved = ["mi", "br", "ob"]; expect(after.filter(x => moved.includes(x))).toEqual(moved); expect(after.map(x => moved.includes(x) ? "" : x)).toEqual(before.map(x => moved.includes(x) ? "" : x));
  await phone.$("#ts button").click(); expect(await order()).toEqual(before);
  await shop(); await shop(); await shop(); await expect(phone.$("#wy")).toHaveCount(0);
});

test("Ohne Netz steht im Klartext, wie viele Änderungen warten", async ({ phone, server }) => {
  await phone.start(); await phone.synced(); await expect(phone.$("#sub")).toContainText("Bereit zum Planen"); server.offline = true; await phone.add("Milch, Brot, Tee");
  await expect(phone.$("#sub")).toContainText("Kein Netz, 3 Änderungen warten"); server.offline = false; await phone.page.evaluate(() => sync()); await expect(phone.$("#sub")).toContainText("0 von 3 im Wagen"); await expect(phone.$("#sub")).not.toContainText("warten");
});

test("Alle Listen auf ein neues Handy mitnehmen", async ({ phone, newPhone }) => {
  await phone.start(); await phone.add("Milch"); await phone.synced();
  for (const n of ["WG", "Urlaub"]) { await phone.$("#ln").click(); await phone.$("#nl").click(); await phone.$("#nln").fill(n); await phone.$("#nlk").click(); await expect(phone.$("#lnt")).toContainText(n); await phone.closed(); await phone.add(n + "-Sachen"); await phone.synced() }
  await phone.$("#gear").click(); await expect(phone.$("#mv")).toContainText("Alle 3 Listen"); await phone.$("#mv").click(); await expect(phone.$("#sh .qr")).toBeVisible();
  const url = await phone.page.evaluate(() => moveUrl()), b = await newPhone(); await b.open(new URL(url).hash); await b.has("Urlaub-Sachen"); await expect(b.$("#ts")).toContainText("3 Listen übernommen"); expect(b.page.url()).not.toContain("also=");
  await b.$("#ln").click(); await expect(b.$("#sh .lb")).toHaveCount(3); await expect(b.$("#sh")).toContainText("WG"); await b.$("#sh .lb").filter({ hasText: "WG" }).click(); await b.has("WG-Sachen");
});

test("Zugang erneuern: Inhalt bleibt, der alte Schlüssel ist wertlos", async ({ phone, newPhone, server }) => {
  await phone.start(["REWE", "dm"]); await phone.$("#shr").click(); await phone.name("Jona"); await phone.page.keyboard.press("Escape"); await phone.closed(); await phone.add("Milch 2, Brot"); await phone.synced(); const old = await phone.secret();
  const anna = await newPhone(); await anna.open("#secret=" + old); await anna.name("Anna"); await anna.closed(); await anna.has("Milch|2", "Brot"); await anna.synced(); await expect.poll(() => phone.page.evaluate(() => others(S, entry(CK)).length)).toBe(1);
  await phone.$("#shr").click(); await phone.$("#rnw").click(); await expect(phone.$("#sh")).toContainText("Anna braucht eine neue Einladung");
  /* Ohne Netz ändert sich nichts */
  server.offline = true; await phone.$("#rnz").click(); await expect(phone.$("#ts")).toContainText("Der Zugang ist noch der alte"); expect(await phone.secret()).toBe(old); server.offline = false;
  await phone.$("#shr").click(); await phone.$("#rnw").click(); await phone.$("#rnz").click(); await expect(phone.$("#ts")).toContainText("Zugang erneuert", { timeout: 10_000 });
  expect(await phone.secret()).not.toBe(old); await phone.has("Milch|2", "Brot"); expect(await phone.page.evaluate(() => [LX.l.length, S.stores.map(s => s.name)])).toEqual([1, ["REWE", "dm"]]); await phone.synced();
  await expect(anna.$("#mk")).toBeVisible(); const ben = await newPhone(); await ben.page.goto("./#secret=" + old); await expect(ben.$("#ts")).toContainText("wurde für alle gelöscht");
  /* Der Server kann alte und neue Liste nicht verknüpfen */
  const ids = [...server.lists.values()].flatMap(m => [...m.keys()]).filter(i => !["mlist", "mname"].includes(i)); expect(new Set(ids).size).toBe(ids.length);
});

test("Bricht das Erneuern ab, wird der alte Zugang später gesperrt", async ({ phone, server }) => {
  await phone.start(); await phone.add("Milch"); await phone.synced(); const old = await phone.page.evaluate(() => L.id);
  /* Netz fällt aus, sobald die neue Liste angelegt ist */
  const rows = server.rows(old); await phone.page.evaluate(() => { const f = window.retire; window.retire = async e => { window.retire = f; window.__off(); return f(e) } }).catch(() => {});
  await phone.page.exposeFunction("__off", () => { server.offline = true });
  await phone.$("#shr").click(); if (await phone.$("#nms").isVisible()) await phone.$("#nms").click(); await phone.$("#rnw").click(); await phone.$("#rnz").click();
  await expect(phone.$("#ts")).toContainText("sobald du wieder Netz hast", { timeout: 10_000 }); await phone.has("Milch"); await phone.$("#ln").click(); await expect(phone.$("#sh .lb")).toHaveCount(1); await phone.page.keyboard.press("Escape"); await phone.closed();
  server.offline = false; await phone.page.evaluate(() => dispatchEvent(new Event("online"))); await expect.poll(() => phone.page.evaluate(() => LX.l.length)).toBe(1); expect([...rows.values()].filter(r => r.id !== "mlist" && !r.deleted)).toEqual([]);
});
