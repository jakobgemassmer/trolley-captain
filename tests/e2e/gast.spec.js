const { test, expect } = require("./helfer");

/* Gast-Link wie in der App erzeugen: Teilen-Symbol, „Person einladen“, „Gast“ */
async function gastLink(p) {
  await p.page.evaluate(() => {
    window.geteilt = "";
    navigator.share = async o => {
      window.geteilt = o.url;
    };
  });
  await p.$("#shr").click();
  if (await p.$("#nmi").isVisible()) await p.name("Anna");
  await p.$("#gqr").click();
  await expect(p.$('[data-ga="0"]')).toHaveAttribute("aria-checked", "true");
  await p.$('[data-ga="1"]').click();
  await expect(p.$('[data-ga="1"]')).toHaveAttribute("aria-checked", "true");
  await expect(p.$("#sh .qrbox svg")).toBeVisible();
  await expect(p.$("#sh")).toContainText("Gäste können eintragen und abhaken");
  await p.$("#lks").click();
  await expect.poll(() => p.page.evaluate(() => window.geteilt)).toContain("#secret=~");
  const url = await p.page.evaluate(() => window.geteilt);
  await p.$("#zu").click();
  await p.closed();
  return new URL(url).hash;
}
async function gastOeffnen(newPhone, hash, name) {
  const g = await newPhone();
  g.ohneCode = true;
  await g.open(hash);
  await g.name(name);
  await g.synced();
  return g;
}

test("Ein Gast-Link für mehrere: gemeinsam einkaufen, aber nichts Eigenes und keine Einladungen", async ({
  phone,
  newPhone,
  server,
}) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  const hash = await gastLink(phone),
    ben = await gastOeffnen(newPhone, hash, "Ben"),
    cleo = await gastOeffnen(newPhone, hash, "Cleo");
  await ben.add("Brot");
  await cleo.row("Milch").locator(".ck").click();
  for (const p of [phone, ben, cleo]) await p.has("Milch|x", "Brot");
  /* Kein Einladen, Erneuern, Löschen für alle, keine neue Liste */
  await ben.$("#shr").click();
  await expect(ben.$("#sh")).toContainText("Du bist hier Gast");
  for (const id of ["gqr", "rnw", "dl"]) await expect(ben.$("#" + id)).toHaveCount(0);
  await expect(ben.$("#gx")).toBeVisible();
  await ben.$("#zu").click();
  await ben.closed();
  await ben.$("#ln").click();
  await expect(ben.$("#sh .lb")).toHaveCount(1);
  await expect(ben.$("#nl")).toHaveCount(0);
  await ben.$("#zu").click();
  await ben.closed();
  /* Die anderen sehen, wer Gast ist */
  await phone.$("#shr").click();
  await expect(phone.$("#sh .lr").filter({ hasText: "Ben" })).toContainText("Gast, heute aktiv");
  await phone.$("#zu").click();
  await phone.closed();
  /* Auch an der App vorbei nimmt der Server nichts Neues an */
  const vorher = [...server.lists.values()].filter(r => r.size).length;
  const abgelehnt = await ben.page.evaluate(async () =>
    hochladen(await derive(neuerSchluessel()), [["mlist", { v: 1, t: 0 }, 0, false]]).then(
      () => false,
      e => e.code,
    ),
  );
  expect(abgelehnt).toBe(true);
  expect([...server.lists.values()].filter(r => r.size).length).toBe(vorher);
});
test("Zugang erneuern sperrt alle Gäste aus, das Mitglied legt weiter Listen ohne Code an", async ({
  phone,
  newPhone,
}) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  const anna = await newPhone();
  anna.ohneCode = true;
  await anna.open("#secret=" + (await phone.secret()));
  await anna.name("Anna");
  await anna.synced();
  const hash = await gastLink(anna),
    ben = await gastOeffnen(newPhone, hash, "Ben");
  await ben.has("Milch");
  /* Anna hat keinen Code, ihre Liste hat jetzt einen Gast-Link. Als Mitglied darf sie trotzdem. */
  await anna.$("#ln").click();
  await anna.$("#nl").click();
  await anna.$("#nln").fill("WG");
  await anna.$("#nlk").click();
  await expect(anna.$("#lnt")).toContainText("WG");
  await anna.closed();
  await anna.synced();
  expect(await anna.page.evaluate(() => netz)).toBe("ok");
  await phone.page.evaluate(() => renew());
  await expect(ben.$("#mk")).toBeVisible({ timeout: 20_000 });
  await expect(ben.$("#ts")).toContainText("neuen Zugang");
  await phone.add("Geheim");
  await phone.synced();
  await ben.page.goto("about:blank");
  await ben.page.goto("./" + hash);
  await expect.poll(() => ben.page.evaluate(() => document.body.classList.contains("st"))).toBe(true);
  expect(await ben.page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain("Geheim");
});
test("Dieselbe Liste als Gast und als Mitglied bleibt eine, und die vollen Rechte gewinnen", async ({
  phone,
  newPhone,
}) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  const sec = await phone.secret(),
    hash = await gastLink(phone),
    zahl = p => p.page.evaluate(() => lists().length);
  /* Das Mitglied öffnet den eigenen Gast-Link */
  await phone.page.evaluate(h => openLink(h), hash);
  expect([await zahl(phone), await phone.secret()]).toEqual([1, sec]);
  /* Ein Gast wird später richtig eingeladen */
  const ben = await gastOeffnen(newPhone, hash, "Ben");
  await ben.add("Brot");
  await ben.synced();
  await ben.page.evaluate(s => openLink("#secret=" + s), sec);
  await expect.poll(() => ben.secret()).toBe(sec);
  expect(await zahl(ben)).toBe(1);
  await ben.has("Milch", "Brot");
  await ben.$("#shr").click();
  await expect(ben.$("#gqr")).toBeVisible();
});
test("Ohne Netz gibt es keinen Gast-Link, und ein Gast nimmt seine Liste auf ein neues Handy mit", async ({
  phone,
  newPhone,
  server,
}) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  const ben = await gastOeffnen(newPhone, await gastLink(phone), "Ben");
  server.offline = true;
  await phone.$("#shr").click();
  await phone.$("#gqr").click();
  await phone.$('[data-ga="1"]').click();
  await expect(phone.$("#ts")).toContainText("nur mit Netz");
  await expect(phone.$('[data-ga="0"]')).toHaveAttribute("aria-checked", "true");
  server.offline = false;
  await ben.$("#gear").click();
  await ben.$("#mv").click();
  await expect(ben.$("#mvl")).toBeVisible();
  await expect(ben.$("#sh")).not.toContainText("Keine Verbindung");
  const url = await ben.page.evaluate(() => moveUrl()),
    neu = await newPhone();
  neu.ohneCode = true;
  await neu.open(new URL(url).hash);
  await neu.has("Milch");
  expect(await neu.page.evaluate(() => nurGast())).toBe(true);
});
