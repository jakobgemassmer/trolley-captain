const { test, expect } = require("./helfer"), { start } = require("../server"), fs = require("fs"), path = require("path");
const FILES = JSON.parse(fs.readFileSync(path.join(__dirname, "../../sw.js"), "utf8").match(/^const F=(.*);$/m)[1]);

test("Startet bei hängendem Netz sofort aus dem Speicher, neue Version gilt beim nächsten Start @chromium", async ({ newPhone }) => {
  const web = { version: "eins" }, server = await start(0, web), url = `http://localhost:${server.address().port}/`;
  try {
    const p = await newPhone({ baseURL: url, serviceWorkers: "allow" }); await p.start(); await p.add("Milch"); await p.synced();
    const caches_ = () => p.page.evaluate(async () => { const k = await caches.keys(); return [k, k.length ? (await (await caches.open(k[0])).keys()).length : 0] });
    await expect.poll(caches_).toEqual([["trolley-captain-eins"], FILES.length]);
    await expect.poll(() => p.page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    web.hang = true; const t = Date.now(); await p.page.reload({ waitUntil: "load" }); await p.has("Milch"); expect(Date.now() - t).toBeLessThan(3000);
    web.hang = false; web.version = "zwei"; await p.page.reload(); await expect.poll(async () => (await caches_())[0]).toEqual(["trolley-captain-zwei"]);
    web.hang = true; await p.page.reload({ waitUntil: "load" }); await p.has("Milch");
  } finally { server.closeAllConnections(); server.close() }
});

test("Antwortet der Server nicht, zeigt die Wolke das und versucht es erneut", async ({ phone, server }) => {
  await phone.page.addInitScript(() => { const t = AbortSignal.timeout.bind(AbortSignal); AbortSignal.timeout = ms => t(ms / 20) });
  await phone.start(); await phone.add("Milch"); await phone.synced(); await expect(phone.$("#cl svg")).toBeHidden();
  server.hang = true; await phone.add("Brot"); await expect(phone.$("#cl svg")).toBeVisible({ timeout: 5000 }); expect(await phone.page.evaluate(() => busy)).toBe(false);
  server.hang = false; await phone.page.evaluate(() => sync()); await phone.synced(); await expect(phone.$("#cl svg")).toBeHidden();
});

test("Nach mehr als 30 Tagen Pause taucht Gelöschtes nicht wieder auf, Eigenes bleibt", async ({ phone, newPhone, server }) => {
  await phone.start(["REWE", "dm"]); await phone.add("Milch, Brot"); await phone.synced(); const sec = await phone.secret();
  const anna = await newPhone(); await anna.open("#secret=" + sec); await anna.$("#nms").click(); await anna.closed(); await anna.has("Milch", "Brot"); await anna.synced();
  /* Anna trägt offline noch etwas ein und öffnet die App dann lange nicht */
  server.offline = true; await anna.add("Tee"); await anna.page.waitForTimeout(900);
  await anna.page.evaluate(() => { SY.cur = new Date(Date.now() - 40 * 864e5).toISOString(); saveSY({ L, SY }) }); await anna.page.goto("about:blank"); server.offline = false;
  await phone.page.evaluate(() => { kill(S.items.find(i => i.n === "Milch")); const s = S.stores[1]; S.gone[s.id] = newer(s.t); dropStore(s.id); save(); render() }); await phone.synced();
  const rows = server.rows(await phone.page.evaluate(() => L.id)); for (const [id, x] of rows) if (x.deleted) rows.delete(id);
  await anna.open("#secret=" + sec); await anna.has("Brot", "Tee"); await anna.synced(); expect(await anna.page.evaluate(() => S.stores.map(s => s.name))).toEqual(["REWE"]);
  await phone.page.evaluate(() => sync()); await phone.has("Brot", "Tee");
  /* Fehlt die Liste auf dem Server ganz, lädt das Gerät seinen Stand wieder hoch */
  rows.clear(); await anna.page.evaluate(() => { SY.cur = new Date(Date.now() - 40 * 864e5).toISOString(); return sync() }); await anna.synced(); await anna.has("Brot", "Tee"); expect(rows.size).toBeGreaterThan(3);
});

test("Geht die Uhr eines anderen Handys vor, geht keine Änderung verloren", async ({ phone, newPhone }) => {
  await phone.start(); await phone.synced(); const sec = await phone.secret();
  const anna = await newPhone(); await anna.page.addInitScript(() => { const n = Date.now; Date.now = () => n() + 6e5 }); await anna.open("#secret=" + sec); await anna.$("#nms").click(); await anna.closed(); await anna.add("Milch"); await anna.synced();
  await phone.page.evaluate(() => sync()); await phone.has("Milch"); await phone.add("Milch"); await phone.has("Milch|2"); await phone.synced();
  await anna.page.evaluate(() => sync()); await anna.has("Milch|2"); await phone.has("Milch|2");
});
