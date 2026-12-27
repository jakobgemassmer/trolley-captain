const { test, expect } = require("./helfer");

const del = async p => { await p.$("#shr").click(); if (await p.$("#nms").isVisible()) await p.$("#nms").click(); await p.$("#dl").click() };
/* Entschlüsselter Inhalt aller Zeilen auf dem Server, ohne den Vermerk */
const content = async (p, server, sec) => {
  const id = await p.page.evaluate(async s => (await derive(s)).id, sec), rows = [...server.rows(id).values()];
  const open = await p.page.evaluate(async ([s, rows]) => { const l = await derive(s); return Promise.all(rows.map(async r => ({ id: r.id, deleted: r.deleted, ...(await unseal(r.id, r.data, l)) }))) }, [sec, rows]);
  return { id, note: open.find(r => r.id === "mlist"), rows: open.filter(r => r.id !== "mlist") };
};
const empty = c => { expect(c.note.x).toBe(2); expect(c.rows.length).toBeGreaterThan(0); expect(c.rows.filter(r => !r.deleted)).toEqual([]); expect(JSON.stringify(c.rows)).not.toMatch(/Milch|Seife|Schwamm|REWE|Obst|Jona|Anna|Zuhause/) };

test("Liste für alle löschen: Rückfrage, danach überall weg, andere Listen bleiben", async ({ phone, newPhone, server }) => {
  await phone.start(); await phone.add("Milch, Seife"); await phone.$("#ln").click(); await phone.$(".lp").click(); await phone.$("#rnn").fill("Zuhause"); await phone.$("#rnk").click(); await phone.page.keyboard.press("Escape"); await phone.closed();
  await phone.$("#shr").click(); await phone.name("Jona"); await phone.page.keyboard.press("Escape"); await phone.closed(); await phone.synced(); const sec = await phone.secret();
  await phone.row("Seife").locator(".mo").click(); await phone.$("#xd").click(); await phone.synced();
  const anna = await newPhone(); await anna.start(["dm"]); await anna.add("Annas Tee"); await anna.synced();
  await anna.open("#secret=" + sec); await anna.name("Anna"); await anna.closed(); await anna.has("Milch"); await anna.synced(); await expect.poll(() => phone.page.evaluate(() => others(S, entry(CK)).length)).toBe(1);

  /* Abbrechen ändert nichts */
  await phone.$("#shr").click(); await phone.$("#dl").click(); await expect(phone.$("#sh")).toContainText("Bist du sicher?"); await expect(phone.$("#sh")).toContainText("auch bei Anna");
  await phone.$("#qok").click(); await phone.closed(); await phone.has("Milch");

  await phone.$("#shr").click(); await phone.$("#dl").click(); await phone.$("#dlk").click();
  await expect(phone.$("#mk")).toBeVisible(); await expect(phone.$("#ts")).toContainText("Zuhause“ ist für alle gelöscht");
  expect(await phone.page.evaluate(() => [LX.l.length, Object.keys(localStorage).some(k => /Seife|Zuhause/.test(localStorage[k]))])).toEqual([0, false]); expect(phone.page.url()).not.toContain("secret");

  /* Bei Anna verschwindet sie von selbst, ihre eigene Liste bleibt */
  await anna.has("Annas Tee"); await expect(anna.$("#ts")).toContainText("wurde für alle gelöscht"); expect(await anna.page.evaluate(() => LX.l.length)).toBe(1);
  empty(await content(anna, server, sec));

  /* Ein alter Link öffnet sie nicht mehr */
  const ben = await newPhone(); await ben.page.goto("./#secret=" + sec); await expect(ben.$("#ts")).toContainText("wurde für alle gelöscht"); await expect(ben.$("#mk")).toBeVisible();
  empty(await content(ben, server, sec));
});

test("Ein Gerät mit nicht gesendeten Änderungen belebt eine gelöschte Liste nicht wieder", async ({ phone, newPhone, server }) => {
  await phone.start(); await phone.add("Milch"); await phone.synced(); const sec = await phone.secret();
  const anna = await newPhone(); await anna.start(["dm"]); await anna.synced(); await anna.open("#secret=" + sec); await anna.$("#nms").click(); await anna.closed(); await anna.has("Milch"); await anna.synced();
  await anna.page.context().setOffline(true); await anna.page.evaluate(() => { window.__f = fetch; window.fetch = () => Promise.reject(new TypeError("offline")); RT.close() });
  await anna.add("Schwamm"); await anna.$("#ln").click(); await anna.$("#sh .lb").last().click(); await anna.closed(); await anna.$("#ln").click(); await anna.$("#sh .lb").first().click(); await anna.closed();
  await del(phone); await phone.$("#dlk").click(); await expect(phone.$("#mk")).toBeVisible();
  await anna.page.context().setOffline(false); await anna.page.evaluate(() => { window.fetch = window.__f; dispatchEvent(new Event("online")) });
  await expect.poll(() => anna.page.evaluate(() => LX.l.length)).toBe(1); empty(await content(anna, server, sec));
});

test("Ohne Netz wird nichts gelöscht", async ({ phone, server }) => {
  await phone.start(); await phone.add("Milch"); await phone.synced(); await del(phone); server.offline = true; await phone.$("#dlk").click();
  await expect(phone.$("#ts")).toContainText("Die Liste wurde nicht gelöscht"); await phone.has("Milch");
  server.offline = false; await phone.page.evaluate(() => sync()); await phone.synced(); const c = await content(phone, server, await phone.secret()); expect(c.note.x).toBeFalsy(); await phone.has("Milch");
});

test("Bricht das Löschen mittendrin ab, wird es später beendet", async ({ phone, server }) => {
  await phone.start(); await phone.add("Milch"); await phone.synced(); const sec = await phone.secret(); await del(phone); await phone.synced();
  const rows = server.rows(await phone.page.evaluate(() => L.id)), set = rows.set.bind(rows); rows.set = (id, x) => { set(id, x); if (id === "mlist") server.offline = true; return rows };
  await phone.$("#dlk").click(); await expect(phone.$("#ts")).toContainText("sobald du wieder Netz hast"); rows.set = set;
  server.offline = false; await phone.page.evaluate(() => dispatchEvent(new Event("online"))); await expect(phone.$("#mk")).toBeVisible(); empty(await content(phone, server, sec));
});

test("Leere Einträge einer gelöschten Liste verschwinden nach 30 Tagen, der Vermerk bleibt", async ({ phone, server }) => {
  await phone.start(); await phone.add("Milch"); await phone.synced(); const id = await phone.page.evaluate(() => L.id); await del(phone); await phone.$("#dlk").click(); await expect(phone.$("#mk")).toBeVisible();
  const old = new Date(Date.now() - 40 * 864e5).toISOString(); for (const x of server.rows(id).values()) x.updated_at = old;
  await phone.page.evaluate(() => sweep()); expect(server.rows(id).size).toBeGreaterThan(1);
  await phone.page.evaluate(() => { const d = sweepList(); d[0].t -= 40 * 864e5; localStorage["tc-del"] = JSON.stringify(d); return sweep() });
  expect([...server.rows(id).keys()]).toEqual(["mlist"]); expect(await phone.page.evaluate(() => sweepList())).toEqual([]);
});
