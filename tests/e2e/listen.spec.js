const { test, expect } = require("./helfer");

test("Liste aus der alten Version bleibt vollständig erhalten @chromium", async ({ phone }) => {
  const sec = "Z".repeat(43),
    t = Date.now() - 864e5;
  await phone.page.addInitScript(
    ([k, s]) => {
      if (localStorage["tc-secret"]) return;
      localStorage["tc-secret"] = k;
      localStorage["tc-v1"] = s;
    },
    [
      sec,
      JSON.stringify({
        v: 4,
        stores: [
          { id: "abc1", name: "REWE", s: 0, aisles: [], t: 1 },
          { id: "abc2", name: "dm", s: 0, aisles: [], t: 1 },
        ],
        learn: {},
        hist: { milch: ["Milch", 3] },
        gone: {},
        sel: "abc1",
        view: "all",
        items: [
          { id: "i1", n: "Milch", a: "", s: "abc1", d: false, t: t + 5 },
          { id: "i2", n: "Brot", a: "", s: "abc1", d: true, t: t + 6 },
          { id: "i3", n: "Seife", a: "", s: "abc2", d: false, t: t + 7 },
        ],
      }),
    ],
  );
  await phone.open();
  await phone.has("Milch", "Brot|x", "Seife");
  expect(await phone.secret()).toBe(sec);
  await expect(phone.$("#lnt")).toHaveText("Einkaufsliste");
  await expect(phone.$("#coh")).toHaveText("Neu: mehrere Listen");
  await phone.$("#cok").click();
  await phone.page.reload();
  await phone.synced();
  await expect(phone.$("#co")).toBeHidden();
  await phone.has("Milch", "Brot|x", "Seife");
});

test("Listen anlegen, umbenennen und wechseln, ohne dass sich etwas vermischt", async ({ phone, server }) => {
  await phone.start();
  await phone.add("Milch, Brot 2");
  await phone.$("#ln").click();
  await phone.$(".lp").click();
  await phone.$("#rnn").fill("Zuhause");
  await phone.$('[data-le="🏠"]').click();
  await phone.$("#rnk").click();
  await expect(phone.$("#lnt")).toHaveText("🏠 Zuhause");
  await phone.$("#nl").click();
  await phone.$("#nln").fill("WG");
  await phone.$("#nlk").click();
  await expect(phone.$("#lnt")).toHaveText("🛒 WG");
  await phone.closed();
  await phone.has();
  expect(await phone.page.evaluate(() => inhalt.stores.map(s => s.name))).toEqual(["REWE"]);
  /* direkt nach dem Eintragen wechseln, bei langsamem Netz */
  server.delay = 250;
  await phone.add("Kaffee");
  await phone.switchTo("Zuhause");
  await phone.add("Käse");
  server.delay = 0;
  await phone.has("Milch", "Brot|2", "Käse");
  await phone.synced();
  await phone.switchTo("WG");
  await phone.has("Kaffee");
  await phone.synced();
  expect(server.lists.size).toBe(2);
  await phone.page.reload();
  await expect(phone.$("#lnt")).toHaveText("🛒 WG");
  await phone.has("Kaffee");
});

test("Link direkt beim Start geöffnet: Er gewinnt gegen die zuletzt benutzte Liste", async ({ phone, newPhone }) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  const b = await newPhone();
  await b.start();
  await b.add("Tee");
  await b.synced();
  /* Langsames Gerät: Der Start öffnet noch die alte Liste, wenn der Link kommt */
  await b.page.addInitScript(
    s => {
      const echt = crypto.subtle.importKey.bind(crypto.subtle);
      crypto.subtle.importKey = async (...a) => {
        await new Promise(f => setTimeout(f, 300));
        return echt(...a);
      };
      document.addEventListener("DOMContentLoaded", () => openLink("#secret=" + s));
    },
    await phone.secret(),
  );
  await b.page.reload();
  await b.$("#nms").click();
  await b.has("Milch");
});

test("Liste teilen: Name, Personen, Änderungen in Echtzeit", async ({ phone, newPhone, server }) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  await phone.$("#shr").click();
  await expect(phone.$("#sh")).toContainText("Wie heißt du?");
  await expect(phone.$("#sh")).not.toContainText("Vorname");
  await phone.name("Jona");
  await phone.$("#gqr").click();
  await expect(phone.$("#sh .qr")).toBeVisible();
  await expect(phone.$("#lks")).toBeVisible();

  const anna = await newPhone();
  await anna.start(["dm"]);
  await anna.add("Annas Tee");
  await anna.synced();
  await anna.open("#secret=" + (await phone.secret()));
  await anna.name("Anna");
  await anna.closed();
  await anna.has("Milch");
  expect(await anna.page.evaluate(() => verzeichnis.l.length), "eigene Liste bleibt").toBe(2);
  await expect(phone.$("#ts")).toHaveText("Anna ist jetzt dabei");
  await expect(phone.$("#sh")).toContainText("Anna");
  await phone.page.keyboard.press("Escape");
  await phone.closed();

  await anna.add("Eier 6");
  await phone.has("Milch", "Eier|6");
  await phone.row("Milch").locator(".ck").click();
  await anna.has("Milch|x", "Eier|6");

  /* Verlassen betrifft nur diese Liste und dieses Gerät */
  await anna.$("#shr").click();
  await anna.$("#gx").click();
  await anna.$("#lvk").click();
  await anna.has("Annas Tee");
  await expect.poll(() => phone.page.evaluate(() => others(inhalt, entry(aktuell)).length)).toBe(0);
  await phone.has("Milch|x", "Eier|6");

  /* Der Server sieht nur Verschlüsseltes und kann Listen nicht über Kennungen verbinden */
  const raw = [...server.lists.values()].map(m => [...m.values()]);
  expect(JSON.stringify(raw)).not.toMatch(/Milch|Anna|Jona|REWE/);
  const ids = raw.flatMap(r => r.map(x => x.id)).filter(i => !["mlist", "mname", "ssm"].includes(i));
  expect(new Set(ids).size).toBe(ids.length);
});

test("Offline eintragen, Liste wechseln, später nachreichen", async ({ phone, newPhone, server }) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  const sec = await phone.secret();
  await phone.$("#ln").click();
  await phone.$("#nl").click();
  await phone.$("#nln").fill("WG");
  await phone.$("#nlk").click();
  await phone.closed();
  await phone.synced();
  await phone.switchTo("Einkaufsliste");
  server.offline = true;
  await phone.add("Seife");
  await phone.switchTo("WG");
  server.offline = false;
  await phone.page.evaluate(() => dispatchEvent(new Event("online")));
  const anna = await newPhone();
  await anna.open("#secret=" + sec);
  await anna.$("#nms").click();
  await anna.has("Milch", "Seife");
});

test("Gleichzeitig dasselbe eingetragen ergibt einen Eintrag", async ({ phone, newPhone, server }) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  const anna = await newPhone();
  await anna.open("#secret=" + (await phone.secret()));
  await anna.$("#nms").click();
  await anna.closed();
  await anna.has("Milch");
  await anna.synced();
  await phone.synced();
  server.offline = true;
  await phone.add("Butter 2");
  await anna.add("Butter");
  await phone.cut();
  await anna.cut();
  server.offline = false;
  for (const p of [phone, anna, phone, anna]) {
    await p.page.evaluate(() => sync());
    await p.synced();
  }
  await phone.has("Milch", "Butter|2");
  await anna.has("Milch", "Butter|2");
});

test("Menge übersteht das Abhaken in einer alten App-Version", async ({ phone, newPhone }) => {
  await phone.start();
  await phone.add("Hack 500 g");
  await phone.synced();
  const anna = await newPhone();
  await anna.open("#secret=" + (await phone.secret()));
  await anna.$("#nms").click();
  await anna.has("Hack|500 g");
  await anna.synced();
  /* Die alte Version kennt keine Mengen und schreibt den Eintrag ohne das Feld zurück */
  await phone.page.evaluate(async () => {
    const i = inhalt.items[0],
      t = now() + 1,
      rid = "i" + i.id;
    await fetch(SERVER.url + "/rest/v1/items?on_conflict=list_id,id", {
      method: "POST",
      headers: kopfzeilen(true, liste),
      body: JSON.stringify([
        {
          list_id: liste.id,
          id: rid,
          data: await seal(rid, { n: i.n, a: i.a, s: i.s, d: 1, x: 0, t }, liste),
          deleted: false,
          t,
        },
      ]),
    });
    await sync();
  });
  await phone.has("Hack|500 g|x");
  await anna.page.evaluate(() => sync());
  await anna.has("Hack|500 g|x");
});
