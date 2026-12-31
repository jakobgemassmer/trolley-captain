const { test, expect, CODE } = require("./helfer");

test("Neue Liste nur mit Zugangscode, danach dauerhaft ohne Nachfrage", async ({ phone, server }) => {
  phone.ohneCode = true;
  await phone.open();
  await phone.$("#mk").click();
  await expect(phone.$("#sh h2")).toHaveText("Zugangscode");
  await phone.$("#zck").click();
  await expect(phone.$("#ts")).toContainText("Gib deinen Zugangscode ein");
  await phone.$("#zc").fill("falsch-falsch");
  await phone.$("#zck").click();
  await expect(phone.$("#ts")).toContainText("gilt nicht");
  server.offline = true;
  await phone.$("#zc").fill(CODE);
  await phone.$("#zck").click();
  await expect(phone.$("#ts")).toContainText("Keine Verbindung");
  server.offline = false;
  await phone.$("#zc").fill(" testcode-2345 ");
  await phone.$("#zc").press("Enter");
  await phone.$('[data-ob="REWE"]').click();
  await phone.$("#obk").click();
  await phone.$("#cok").click();
  await phone.add("Milch");
  await phone.synced();
  await phone.$("#ln").click();
  await phone.$("#nl").click();
  await expect(phone.$("#nln")).toBeVisible();
});
test("Link mit Zugangscode schaltet frei, ein falscher nicht", async ({ phone, newPhone, server }) => {
  phone.ohneCode = true;
  await phone.open("#code=TEST-CODE-2345");
  await expect(phone.$("#ts")).toContainText("Zugang freigeschaltet");
  await phone.$("#mk").click();
  await expect(phone.$("#obk")).toBeVisible();
  await expect.poll(() => server.lists.size).toBe(1);
  const b = await newPhone();
  b.ohneCode = true;
  await b.open("#code=GIBT-ES-NICHT");
  await expect(b.$("#ts")).toContainText("gilt nicht");
  expect(await b.page.evaluate(() => location.hash)).toBe("");
});
test("Eingeladene brauchen keinen Code: mitmachen, erneuern, umziehen und eigene Listen anlegen", async ({
  phone,
  newPhone,
  server,
}) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  const gast = await newPhone();
  gast.ohneCode = true;
  await gast.open("#secret=" + (await phone.secret()));
  await gast.name("Ben");
  await gast.has("Milch");
  await gast.add("Brot");
  await phone.has("Milch", "Brot");
  expect(await gast.page.evaluate(() => umzugSenden())).not.toBe("");
  const alt = await gast.secret();
  await gast.page.evaluate(() => renew());
  await expect.poll(() => gast.secret()).not.toBe(alt);
  await gast.synced();
  await gast.has("Milch", "Brot");
  /* Eigene Liste, die wirklich auf dem Server ankommt und sich wieder teilen lässt */
  const vorher = server.lists.size;
  await gast.$("#ln").click();
  await gast.$("#nl").click();
  await gast.$("#nln").fill("WG");
  await gast.$("#nlk").click();
  await expect(gast.$("#lnt")).toContainText("WG");
  await gast.closed();
  await gast.add("Salz");
  await gast.synced();
  expect(server.lists.size).toBe(vorher + 1);
  const cleo = await newPhone();
  cleo.ohneCode = true;
  await cleo.open("#secret=" + (await gast.secret()));
  await cleo.name("Cleo");
  await cleo.has("Salz");
});
test("Ohne jede Liste braucht es wieder einen Code, und eine erfundene Liste zählt nicht", async ({
  phone,
  newPhone,
}) => {
  await phone.start();
  await phone.synced();
  const gast = await newPhone();
  gast.ohneCode = true;
  await gast.open("#secret=" + (await phone.secret()));
  await gast.name("Ben");
  await gast.synced();
  await gast.page.evaluate(() => leaveList());
  await gast.$("#mk").click();
  await expect(gast.$("#zc")).toBeVisible();
  const fremd = await newPhone();
  fremd.ohneCode = true;
  await fremd.open("#secret=" + "Q".repeat(43));
  await fremd.name("Eve");
  await expect(fremd.$("#sb2")).toContainText("Zugangscode fehlt");
  expect(await fremd.page.evaluate(() => darfAnlegen())).toBe(false);
});
test("Der Umzug nimmt den Zugangscode mit", async ({ phone, newPhone }) => {
  await phone.start();
  await phone.synced();
  const url = await phone.page.evaluate(async () => moveUrl(await umzugSenden())),
    neu = await newPhone();
  neu.ohneCode = true;
  await neu.open(new URL(url).hash);
  await expect.poll(() => neu.page.evaluate(() => zugangscode())).toBe(CODE);
});
test("Gesperrter Code: Die neue Liste bleibt auf dem Gerät, bis ein gültiger eingegeben ist", async ({
  phone,
  server,
}) => {
  server.code = "NEUERCODE234";
  await phone.start();
  await phone.add("Milch");
  await expect(phone.$("#sb2")).toContainText("Zugangscode fehlt");
  await phone.$("#cl").click();
  await phone.$("#ts button").click();
  await phone.$("#zc").fill("neuer-code-234");
  await phone.$("#zck").click();
  await phone.synced();
  await expect(phone.$("#sb2")).toBeEmpty();
  await phone.has("Milch");
});
