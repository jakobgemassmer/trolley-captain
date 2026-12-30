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
  expect(JSON.stringify(c.rows)).not.toMatch(/Milch|Seife|Seife|REWE|Obst|Jona|Anna|Zuhause/);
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
  await expect(phone.$("#gqr")).toBeVisible();
  await phone.$("#zu").click();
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
  await anna.add("Seife");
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

const weg = r => r.abort();
/* Noch ein Handy, das der Liste von phone beigetreten ist */
const dabei = async (phone, newPhone) => {
  const p = await newPhone();
  await p.open("#secret=" + (await phone.secret()));
  await p.$("#nms").click();
  await p.closed();
  await p.has(...(await phone.items()));
  await p.synced();
  return p;
};
test("Ungesendetes geht nicht verloren, wenn der Zugang erneuert wird", async ({ phone, newPhone }) => {
  await phone.start(["REWE", "dm"]);
  await phone.add("Milch, Brot");
  await phone.synced();
  const anna = await dabei(phone, newPhone),
    ben = await dabei(phone, newPhone);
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
  await expect(anna.$("#sh h2")).toHaveText("Tee und Honig retten");
  await expect(anna.$("#sh")).toContainText("„Einkaufsliste“ hat einen neuen Zugang. Beides war noch nicht gesendet.");
  await expect(anna.$("#sh")).toContainText("Noch nicht neu eingeladen?");
  await expect(anna.$('#sh [role="radio"]')).toHaveText(["＋Neue Liste"]);
  /* „Später“: Beim nächsten Start fragt die App wieder */
  await anna.$("#rss").click();
  await anna.closed();
  await anna.page.waitForTimeout(700);
  expect(await anna.sheetOpen()).toBe(false);
  await anna.page.reload();
  await expect(anna.$("#rsk")).toBeVisible();
  await anna.$("#rss").click();
  await anna.closed();
  /* Ebenso, sobald man neu eingeladen ist. Die Liste mit demselben Namen ist dann schon gewählt. */
  await anna.page.evaluate(s => openLink("#secret=" + s), await phone.secret());
  await expect(anna.$("#rsk")).toBeVisible();
  await expect(anna.$('#sh [role="radio"]')).toHaveText(["🛒Einkaufsliste", "＋Neue Liste"]);
  await expect(anna.$('#sh [aria-checked="true"]')).toHaveText("🛒Einkaufsliste");
  await anna.synced();
  await anna.$("#rsk").click();
  await anna.has("Honig", "Tee|2", "Milch", "Brot");
  await expect(anna.$("#ts")).toContainText("2 Einträge übernommen");
  expect(
    await anna.page.evaluate(() => [
      lists().length,
      inhalt.items.find(i => i.n === "Honig").o,
      speicher.get(SPEICHERNAMEN.gerettet),
    ]),
  ).toEqual([1, "bio", null]);
  await anna.synced();
  await phone.has("Honig", "Tee|2", "Milch", "Brot");
});

test("Ungesendetes geht nicht verloren, wenn die Liste gelöscht wird", async ({ phone, newPhone }) => {
  await phone.start(["REWE", "dm"]);
  await phone.add("Milch, Brot");
  await phone.synced();
  const cleo = await dabei(phone, newPhone);
  /* Liste nicht geöffnet, während sie gelöscht wird. Verwerfen räumt alles weg. */
  const dora = await dabei(phone, newPhone);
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
  await expect(dora.$("#sh h2")).toHaveText("Salz retten");
  await expect(dora.$("#sh")).toContainText(
    "„Einkaufsliste“ gibt es nicht mehr. Dieser Eintrag war noch nicht gesendet.",
  );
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

test("Gerettetes in neue Liste, auch bei vollem Speicher. Bestehende Geschäfte zählen nach Namen", async ({
  phone,
  newPhone,
}) => {
  await phone.start(["REWE", "dm"]);
  await phone.add("Milch");
  await phone.synced();
  const anna = await newPhone();
  await anna.start(["dm", "Lidl"]);
  await anna.page.evaluate(() => {
    verzeichnisAendern(x => (x.l[0].n = "🏠 WG"));
  });
  const wg = await anna.page.evaluate(() => aktuell);
  for (const [ziel, name] of [
    ["", "Einkaufsliste"],
    [wg, "🏠 WG"],
  ]) {
    await anna.page.evaluate(s => openLink("#secret=" + s), await phone.secret());
    if (!ziel) await anna.$("#nms").click();
    await anna.closed();
    await anna.has("Milch");
    await anna.synced();
    await anna.page.context().route(/supabase\.co/, weg);
    await anna.add("Salz 2, Tee (bio)");
    await anna.page.evaluate(() => {
      inhalt.sel = inhalt.stores.find(s => s.name === "dm").id;
      add("Seife");
    });
    await anna.cut();
    await phone.page.evaluate(() => renew());
    await expect(phone.$("#ts")).toContainText("Zugang erneuert");
    await phone.synced();
    await anna.page.context().unroute(/supabase\.co/, weg);
    /* Kein Platz mehr, solange die alte Liste noch da ist */
    await anna.page.evaluate(() => {
      const echt = speicher.set;
      speicher.set = (k, v) =>
        k === SPEICHERNAMEN.gerettet && localStorage.getItem(speicherListe(window.voll)) !== null ? false : echt(k, v);
      window.voll = aktuell;
      sync();
    });
    await expect(anna.$("#sh h2")).toHaveText("Salz, Tee und Seife retten");
    await anna.$(`#sh [data-rz="${ziel}"]`).click();
    await anna.$("#rsk").click();
    await expect(anna.$("#lnt")).toHaveText(name);
    await anna.has("Salz|2", "Seife", "Tee");
    expect(
      await anna.page.evaluate(() =>
        inhalt.items
          .map(i => [i.n, i.o || "", geschaeftMit(geschaeftVon(i)).name])
          .sort((a, b) => (a[0] < b[0] ? -1 : 1)),
      ),
    ).toEqual([
      ["Salz", "", ziel ? "dm" : "REWE"],
      ["Seife", "", "dm"],
      ["Tee", "bio", ziel ? "dm" : "REWE"],
    ]);
    expect(await anna.page.evaluate(() => speicher.get(SPEICHERNAMEN.gerettet))).toBe(null);
    await anna.synced();
    await anna.page.reload();
  }
});
