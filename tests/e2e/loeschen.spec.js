const { test, expect } = require("./helfer");

const del = async p => {
  await p.$("#shr").click();
  if (await p.$("#nms").isVisible()) await p.$("#nms").click();
  await p.$("#dl").click();
};
/* Entschlüsselter Inhalt aller Zeilen auf dem Server, ohne den Vermerk */
const content = async (p, server, sec) => {
  const id = await p.page.evaluate(async s => (await derive(s)).id, sec),
    rows = [...server.rows(id).values()];
  const open = await p.page.evaluate(
    async ([s, rows]) => {
      const l = await derive(s);
      return Promise.all(rows.map(async r => ({ id: r.id, deleted: r.deleted, ...(await unseal(r.id, r.data, l)) })));
    },
    [sec, rows],
  );
  return { id, note: open.find(r => r.id === "mlist"), rows: open.filter(r => r.id !== "mlist") };
};
const empty = c => {
  expect(c.note.x).toBe(2);
  expect(c.rows.length).toBeGreaterThan(0);
  expect(c.rows.filter(r => !r.deleted)).toEqual([]);
  expect(JSON.stringify(c.rows)).not.toMatch(/Milch|Seife|Schwamm|REWE|Obst|Jona|Anna|Zuhause/);
};

test("Liste für alle löschen: Rückfrage, danach überall weg, andere Listen bleiben", async ({
  phone,
  newPhone,
  server,
}) => {
  await phone.start();
  await phone.add("Milch, Seife");
  await phone.$("#ln").click();
  await phone.$(".lp").click();
  await phone.$("#rnn").fill("Zuhause");
  await phone.$("#rnk").click();
  await phone.page.keyboard.press("Escape");
  await phone.closed();
  await phone.$("#shr").click();
  await phone.name("Jona");
  await phone.page.keyboard.press("Escape");
  await phone.closed();
  await phone.synced();
  const sec = await phone.secret();
  await phone.row("Seife").locator(".mo").click();
  await phone.$("#xd").click();
  await phone.synced();
  const anna = await newPhone();
  await anna.start(["dm"]);
  await anna.add("Annas Tee");
  await anna.synced();
  await anna.open("#secret=" + sec);
  await anna.name("Anna");
  await anna.closed();
  await anna.has("Milch");
  await anna.synced();
  await expect.poll(() => phone.page.evaluate(() => others(inhalt, entry(aktuell)).length)).toBe(1);

  /* Abbrechen ändert nichts */
  await phone.$("#shr").click();
  await phone.$("#dl").click();
  await expect(phone.$("#sh")).toContainText("Bist du sicher?");
  await expect(phone.$("#sh")).toContainText("auch bei Anna");
  await phone.$("#qok").click();
  await phone.closed();
  await phone.has("Milch");

  await phone.$("#shr").click();
  await phone.$("#dl").click();
  await phone.$("#dlk").click();
  await expect(phone.$("#mk")).toBeVisible();
  await expect(phone.$("#ts")).toContainText("Zuhause“ ist für alle gelöscht");
  expect(
    await phone.page.evaluate(() => [
      verzeichnis.l.length,
      Object.keys(localStorage).some(k => /Seife|Zuhause/.test(localStorage[k])),
    ]),
  ).toEqual([0, false]);
  expect(phone.page.url()).not.toContain("secret");

  /* Bei Anna verschwindet sie von selbst, ihre eigene Liste bleibt */
  await anna.has("Annas Tee");
  await expect(anna.$("#ts")).toContainText("wurde für alle gelöscht");
  expect(await anna.page.evaluate(() => verzeichnis.l.length)).toBe(1);
  empty(await content(anna, server, sec));

  /* Ein alter Link öffnet sie nicht mehr */
  const ben = await newPhone();
  await ben.page.goto("./#secret=" + sec);
  await expect(ben.$("#ts")).toContainText("wurde für alle gelöscht");
  await expect(ben.$("#mk")).toBeVisible();
  empty(await content(ben, server, sec));
});

test("Ein Gerät mit nicht gesendeten Änderungen belebt eine gelöschte Liste nicht wieder", async ({
  phone,
  newPhone,
  server,
}) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  const sec = await phone.secret();
  const anna = await newPhone();
  await anna.start(["dm"]);
  await anna.synced();
  await anna.open("#secret=" + sec);
  await anna.$("#nms").click();
  await anna.closed();
  await anna.has("Milch");
  await anna.synced();
  await anna.page.context().setOffline(true);
  await anna.page.evaluate(() => {
    window.__f = fetch;
    window.fetch = () => Promise.reject(new TypeError("offline"));
    echtzeit.close();
  });
  await anna.add("Schwamm");
  await anna.$("#ln").click();
  await anna.$("#sh .lb").last().click();
  await anna.closed();
  await anna.$("#ln").click();
  await anna.$("#sh .lb").first().click();
  await anna.closed();
  await del(phone);
  await phone.$("#dlk").click();
  await expect(phone.$("#mk")).toBeVisible();
  await anna.page.context().setOffline(false);
  await anna.page.evaluate(() => {
    window.fetch = window.__f;
    dispatchEvent(new Event("online"));
  });
  await expect.poll(() => anna.page.evaluate(() => verzeichnis.l.length)).toBe(1);
  empty(await content(anna, server, sec));
});

test("Ohne Netz wird nichts gelöscht", async ({ phone, server }) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  await del(phone);
  server.offline = true;
  await phone.$("#dlk").click();
  await expect(phone.$("#ts")).toContainText("Die Liste wurde nicht gelöscht");
  await phone.has("Milch");
  server.offline = false;
  await phone.page.evaluate(() => sync());
  await phone.synced();
  const c = await content(phone, server, await phone.secret());
  expect(c.note.x).toBeFalsy();
  await phone.has("Milch");
});

test("Bricht das Löschen mittendrin ab, wird es später beendet", async ({ phone, server }) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  const sec = await phone.secret();
  await del(phone);
  await phone.synced();
  const rows = server.rows(await phone.page.evaluate(() => liste.id)),
    set = rows.set.bind(rows);
  rows.set = (id, x) => {
    set(id, x);
    if (id === "mlist") server.offline = true;
    return rows;
  };
  await phone.$("#dlk").click();
  await expect(phone.$("#ts")).toContainText("sobald du wieder Netz hast");
  rows.set = set;
  server.offline = false;
  await phone.page.evaluate(() => dispatchEvent(new Event("online")));
  await expect(phone.$("#mk")).toBeVisible();
  empty(await content(phone, server, sec));
});

test("Ungesendetes geht nicht verloren, wenn der Zugang erneuert oder die Liste gelöscht wird", async ({
  phone,
  newPhone,
}) => {
  await phone.start(["REWE", "dm"]);
  await phone.add("Milch, Brot");
  await phone.synced();
  const weg = r => r.abort();
  const dabei = async () => {
    const p = await newPhone();
    await p.open("#secret=" + (await phone.secret()));
    await p.$("#nms").click();
    await p.closed();
    await p.has("Milch", "Brot");
    await p.synced();
    return p;
  };
  const anna = await dabei(),
    ben = await dabei(),
    cleo = await dabei();
  await anna.page.context().route(/supabase\.co/, weg);
  await anna.add("Tee 2, Honig (bio)");
  await anna.row("Brot").locator(".ck").click();
  await anna.cut();
  await phone.page.evaluate(() => renew());
  await expect(phone.$("#ts")).toContainText("Zugang erneuert");
  await phone.synced();
  /* Wer nichts Ungesendetes hat, sieht nur den Hinweis */
  await ben.page.evaluate(() => sync());
  await expect(ben.$("#mk")).toBeVisible();
  await expect(ben.$("#ts")).toContainText("hat einen neuen Zugang");
  expect(await ben.sheetOpen()).toBe(false);
  await anna.page.context().unroute(/supabase\.co/, weg);
  await anna.page.evaluate(() => sync());
  await expect(anna.$("#sh h2")).toHaveText("„Einkaufsliste“ hat einen neuen Zugang");
  await expect(anna.$("#sh")).toContainText("2 Einträge hattest du noch nicht gesendet");
  await expect(anna.$("#sh .lr b")).toHaveText(["Tee", "Honig"]);
  /* Nur geschlossen: Beim nächsten Start fragt die App wieder */
  await anna.page.keyboard.press("Escape");
  await anna.closed();
  await anna.page.waitForTimeout(500);
  expect(await anna.sheetOpen()).toBe(false);
  await anna.page.reload();
  await expect(anna.$("#rsk")).toBeVisible();
  await anna.$("#rsk").click();
  await anna.has("Honig", "Tee|2");
  await expect(anna.$("#lnt")).toHaveText("Einkaufsliste (gerettet)");
  expect(
    await anna.page.evaluate(() => [
      inhalt.stores.map(s => s.name),
      inhalt.items.find(i => i.n === "Honig").o,
      speicher.get(SPEICHERNAMEN.gerettet),
    ]),
  ).toEqual([["REWE", "dm"], "bio", null]);
  await anna.synced();
  /* Liste nicht geöffnet, während sie gelöscht wird. Verwerfen räumt alles weg. */
  const dora = await dabei();
  await dora.page.context().route(/supabase\.co/, weg);
  await dora.add("Salz");
  await dora.cut();
  await dora.page.evaluate(() => openList(neuerSchluessel(), { inhalt: aufbereiten({}), name: "Andere" }));
  await phone.$("#shr").click();
  if (await phone.$("#nms").isVisible()) await phone.$("#nms").click();
  await phone.$("#dl").click();
  await phone.$("#dlk").click();
  await expect(phone.$("#ts")).toContainText("ist für alle gelöscht");
  await dora.page.context().unroute(/supabase\.co/, weg);
  await dora.page.evaluate(() => flushOthers());
  await expect(dora.$("#sh h2")).toHaveText("„Einkaufsliste“ gibt es nicht mehr");
  await expect(dora.$("#sh")).toContainText("Einen Eintrag hattest du noch nicht gesendet");
  await expect(dora.$("#lnt")).toHaveText("Andere");
  await dora.$("#rsx").click();
  await dora.closed();
  await dora.page.waitForTimeout(500);
  expect(
    await dora.page.evaluate(() => [
      verzeichnis.l.length,
      speicher.get(SPEICHERNAMEN.gerettet),
      document.body.classList.contains("so"),
    ]),
  ).toEqual([1, null, false]);
  await cleo.page.evaluate(() => sync());
  await expect(cleo.$("#mk")).toBeVisible();
});
