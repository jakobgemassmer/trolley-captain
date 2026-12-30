const { test, expect } = require("./helfer");

/* Eine Zeile mit der Maus zur Seite ziehen */
async function wischen(p, name, weite) {
  await p.page.waitForTimeout(400); /* direkt nach dem letzten Wischen zählt nichts */
  const r = await p.row(name).locator(".it").boundingBox(),
    x = r.x + r.width / 2,
    y = r.y + r.height / 2;
  await p.page.mouse.move(x, y);
  await p.page.mouse.down();
  await p.page.mouse.move(x + weite, y, { steps: 8 });
  await p.page.mouse.up();
}
const zweites = async (phone, newPhone, name) => {
  await phone.synced();
  const b = await newPhone();
  await b.open("#secret=" + (await phone.secret()));
  if (name) await b.name(name);
  else await b.$("#nms").click();
  await b.closed();
  return b;
};

test("Gab es nicht: nach rechts wischen, alle sehen es, nach dem Einkauf ist die Markierung weg", async ({
  phone,
  newPhone,
}) => {
  await phone.start();
  await phone.add("Milch, Brot");
  const b = await zweites(phone, newPhone);
  await wischen(phone, "Milch", 200);
  await expect(phone.row("Milch")).toContainText("Gab es nicht");
  await expect(phone.$("#ts")).toContainText("bleibt auf der Liste");
  await phone.synced();
  await b.page.evaluate(() => sync());
  await expect(b.row("Milch").locator(".gn0")).toBeVisible();
  /* Kurz gewischt passiert nichts, noch einmal nimmt es zurück */
  await wischen(phone, "Brot", 60);
  await expect(phone.row("Brot").locator(".gn0")).toHaveCount(0);
  await wischen(phone, "Milch", 200);
  await expect(phone.row("Milch").locator(".gn0")).toHaveCount(0);
  /* Ohne Wischen geht es im aufgeklappten Produkt */
  await phone.page.waitForTimeout(400);
  await phone.row("Milch").locator(".mo").click();
  await phone.$("#xa").click();
  await expect(phone.row("Milch").locator(".gn0")).toBeVisible();
  /* Der Rest ist im Wagen: Der Einkauf lässt sich abschließen, die Milch bleibt offen */
  await phone.row("Brot").locator(".ck").click();
  await expect(phone.$("#list .cd")).toContainText("1 Produkt im Wagen, 1 gab es nicht", { timeout: 6000 });
  await phone.$("#fi").click();
  await phone.has("Milch");
  await expect(phone.row("Milch").locator(".gn0")).toHaveCount(0);
  await phone.$("#ts button").click();
  await phone.has("Milch", "Brot|x");
  await expect(phone.row("Milch").locator(".gn0")).toBeVisible();
  await phone.$("#fi").click();
  await phone.synced();
  await b.page.evaluate(() => sync());
  await b.has("Milch");
  await expect(b.row("Milch").locator(".gn0")).toHaveCount(0);
  /* Nach links wischen löscht weiterhin */
  await wischen(phone, "Milch", -200);
  await phone.has();
});

test("Gab es nicht: am nächsten Tag und nach neuem Eintragen wieder normal", async ({ phone }) => {
  await phone.start(["REWE", "dm"]);
  await phone.add("Milch, Seife");
  await phone.page.evaluate(() => {
    gabEsNicht(inhalt.items[0]);
    gabEsNicht(inhalt.items[1]);
  });
  await expect(phone.$("#list .gn0")).toHaveCount(2);
  await phone.add("Milch");
  await expect(phone.row("Milch").locator(".gn0")).toHaveCount(0);
  await phone.page.evaluate(() => {
    inhalt.items[1].ft -= 864e5;
    render();
  });
  await expect(phone.$("#list .gn0")).toHaveCount(0);
});

test("Einkaufsmodus: groß, ohne Eingabe und Ändern, endet mit dem Einkauf", async ({ phone }) => {
  await phone.start();
  await phone.add("Milch 2 l, Brot (Dinkel)");
  await phone.$("#wg").click();
  await expect(phone.$("#wg")).toHaveAttribute("aria-pressed", "true");
  await expect(phone.$("#ts")).toContainText("nach rechts wischen");
  await expect(phone.$(".bar")).toBeHidden();
  await expect(phone.$("#list .mo, #list button.qy")).toHaveCount(0);
  await expect(phone.row("Milch")).toContainText("2 l");
  await expect(phone.row("Brot")).toContainText("Dinkel");
  const groesse = () =>
    phone
      .$("#list .nm")
      .first()
      .evaluate(e => parseFloat(getComputedStyle(e).fontSize));
  expect(await groesse()).toBeGreaterThan(20);
  /* Bleibt nach dem Neuladen, Tippen hakt ab, auch auf der Menge */
  await phone.page.reload();
  await expect(phone.$("body.ek")).toBeVisible();
  await phone.row("Milch").locator(".qy").click();
  await phone.has("Milch|2 l|x", "Brot");
  await phone.row("Brot").locator(".nm").click();
  await phone.$("#fi").click({ timeout: 6000 });
  await expect(phone.$("body.ek")).toHaveCount(0);
  await expect(phone.$(".bar")).toBeVisible();
  await phone.has();
  /* Dauerhaft groß: ohne Einkaufsmodus, alles bleibt änderbar */
  await phone.add("Tee");
  await phone.$("#gear").click();
  await phone.$('[data-gross="1"]').click();
  await phone.$("#zu").click();
  await phone.closed();
  expect(await groesse()).toBeGreaterThan(20);
  await expect(phone.$("#wg")).toHaveAttribute("aria-pressed", "false");
  await expect(phone.$("#list .mo")).toHaveCount(1);
  await expect(phone.$(".bar")).toBeVisible();
});

test("Wer etwas eingetragen hat, steht in einer Karte, bis man sie schließt", async ({ phone, newPhone }) => {
  await phone.start();
  await phone.add("Milch");
  const mia = await zweites(phone, newPhone, "Mia"),
    karte = phone.$("#list .wer");
  /* Was schon da war, ist nicht neu, Eigenes auch nicht */
  await expect(mia.$("#list .wer")).toHaveCount(0);
  await mia.add("Brot");
  await mia.synced();
  await phone.page.evaluate(() => sync());
  await expect(karte).toContainText("Mia hat „Brot“ eingetragen");
  await mia.add("Tee 2, Eier 6");
  await mia.synced();
  await phone.page.evaluate(() => sync());
  await expect(karte).toHaveText(/Mia hat 3 Produkte eingetragen$/);
  await phone.$("#wra").click();
  await expect(karte).toContainText("Tee 2");
  await expect(karte).toContainText("Eier 6");
  /* Geänderte Mengen zählen nicht als neu, die Karte bleibt zu */
  await phone.$("#wrx").click();
  await expect(karte).toHaveCount(0);
  await mia.page.evaluate(() =>
    mengeAendern(
      inhalt.items.find(i => i.n === "Tee"),
      1,
    ),
  );
  await mia.synced();
  await phone.page.evaluate(() => sync());
  await phone.has("Milch", "Brot", "Tee|3", "Eier|6");
  await phone.page.reload();
  await phone.synced();
  await expect(karte).toHaveCount(0);
  await expect(mia.$("#list .wer")).toHaveCount(0);
});

test("Schnellstart über das Symbol der App", async ({ phone }) => {
  await phone.start();
  await phone.add("Milch");
  await phone.page.goto("./?start=einkaufen");
  await expect(phone.$("body.ek")).toBeVisible();
  await phone.has("Milch");
  expect(new URL(phone.page.url()).search).toBe("");
  await phone.page.goto("./?start=neu");
  await expect(phone.$("#in")).toBeFocused();
  await expect(phone.$("body.ek")).toHaveCount(0);
  /* Noch keine Liste: ganz normal anfangen */
  await phone.page.evaluate(() => localStorage.clear());
  await phone.page.goto("./?start=neu");
  await expect(phone.$("#mk")).toBeVisible();
});
