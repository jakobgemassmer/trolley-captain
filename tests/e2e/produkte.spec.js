const { test, expect } = require("./helfer");

test("Mengen beim Eintragen, Hinweis nur beim ersten Mal", async ({ phone }) => {
  await phone.start();
  await phone.$("#in").click();
  await expect(phone.$("#cq")).toContainText("Hackfleisch 500 g");
  await phone.$("#cqk").click();
  await expect(phone.$("#in")).toBeFocused();
  await phone.add("1,5 l Apfelsaft, Eier 6, 2x Joghurt; Mehl Typ 405");
  await phone.has("Apfelsaft|1,5 l", "Eier|6", "Joghurt|2", "Mehl Typ 405");
  await phone.neuLaden();
  await phone.$("#in").click();
  await expect(phone.$("#cq")).toBeHidden();
});

test("Vorschläge: Oft Gekauftes und Ergänzen behält die Menge", async ({ phone }) => {
  await phone.start();
  await phone.add("Milch");
  await phone.$("#in").click();
  await expect(phone.$("#sg")).toContainText("Oft");
  await expect(phone.$('#sg [data-a="Milch"]')).toHaveCount(0);
  await phone.$('#sg [data-a="Butter"]').click();
  await phone.has("Milch", "Butter");
  await phone.$("#in").fill("500 g Hack");
  await phone.$('#sg [data-n="Hackfleisch"]').click();
  await expect(phone.$("#in")).toHaveValue("500 g Hackfleisch, ");
  await phone.$("#add").click();
  await phone.has("Milch", "Butter", "Hackfleisch|500 g");
});

test("Sonderzeichen bleiben auf der Liste, werden aber nicht gemerkt", async ({ phone }) => {
  await phone.start();
  await phone.add("Quark?, Milch!!");
  await phone.has("Quark?", "Milch!!");
  await phone.synced();
  await phone.$("#in").click();
  await expect(phone.$('#sg [data-a="Milch"]')).toHaveCount(0);
  await phone.$("#in").fill("Qua");
  await expect(phone.$('#sg [data-n="Quark"]')).toBeVisible();
  await expect(phone.$("#sg")).not.toContainText("?");
  await phone.$("#in").fill("");
  await phone.add("Quark");
  await expect(phone.$("#ts")).toContainText("Neue Menge: 2");
  await phone.has("Quark?|2", "Milch!!");
  /* Früher so Gemerktes wird beim Laden aufgeräumt und zusammengezählt */
  const n = await phone.page.evaluate(() => {
    const h = aufbereiten({ hist: { "brot?": ["Brot?", 3], brot: ["Brot", 2], "!": ["!", 1] } }).hist;
    return [Object.keys(h), h.brot.slice(0, 2)];
  });
  expect(n).toEqual([["brot"], ["Brot", 5]]);
});

test("Zusätze landen in der Notiz und werden nicht gemerkt", async ({ phone, newPhone }) => {
  await phone.start();
  await phone.$("#in").fill("Brot viel");
  await expect(phone.$("#sg")).toContainText("Notiz: viel");
  await phone.$("#add").click();
  await phone.add("Hackfleisch 500 g für Bolognese");
  await phone.has("Brot", "Hackfleisch|500 g");
  await expect(phone.row("Brot").locator(".nt")).toHaveText("viel");
  await expect(phone.row("Hackfleisch").locator(".nt")).toHaveText("für Bolognese");
  expect(
    await phone.page.evaluate(() =>
      Object.values(inhalt.hist)
        .map(x => x[0])
        .sort(),
    ),
  ).toEqual(["Brot", "Hackfleisch"]);
  /* Schon vorhanden: Notiz kommt dazu, Menge bleibt, Rückgängig nimmt nur das zurück */
  await phone.add("Brot für Samstag");
  await expect(phone.$("#ts")).toContainText("Notiz: viel, für Samstag");
  await phone.has("Brot", "Hackfleisch|500 g");
  await expect(phone.row("Brot").locator(".nt")).toHaveText("viel, für Samstag");
  await phone.$("#ts button").click();
  await expect(phone.row("Brot").locator(".nt")).toHaveText("viel");
  /* Ein Vorschlag behält Menge und Notiz */
  await phone.$("#in").fill("2 Butt für Kuchen");
  await phone.$('#sg [data-n="Butter"]').click();
  await phone.$("#add").click();
  await phone.has("Brot", "Hackfleisch|500 g", "Butter|2");
  await expect(phone.row("Butter").locator(".nt")).toHaveText("für Kuchen");
  await phone.synced();
  const anna = await newPhone();
  await anna.open("#secret=" + (await phone.secret()));
  await anna.$("#nms").click();
  await anna.has("Brot", "Hackfleisch|500 g", "Butter|2");
  await expect(anna.row("Brot").locator(".nt")).toHaveText("viel");
});

test("Doppeltes Produkt erhöht die Menge, Rückgängig nimmt nur das zurück", async ({ phone }) => {
  await phone.start();
  await phone.add("Milch");
  await phone.add("milch");
  await expect(phone.$("#ts")).toContainText("Produkt war schon vorhanden. Neue Menge: 2");
  await phone.has("Milch|2");
  await phone.$("#ts").getByRole("button", { name: "Rückgängig" }).click();
  await phone.has("Milch");
});

test("Tipp auf die Menge klappt auf: Menge, Name und Notiz ändern", async ({ phone }) => {
  await phone.start();
  await phone.add("Hackfleisch 500 g");
  await phone.row("Hackfleisch").locator(".qy").click();
  await phone.$("#xp").click();
  await phone.has("Hackfleisch|600 g");
  await phone.$("#xm").click();
  await phone.$("#xm").click();
  await phone.has("Hackfleisch|400 g");
  await phone.$("#xq").fill("1,2 kg");
  await phone.$("#xo").fill("vom Metzger");
  await phone.$("#xn").fill("Rinderhack");
  await phone.$("#xf").click();
  await phone.has("Rinderhack|1,2 kg");
  await expect(phone.row("Rinderhack")).toContainText("vom Metzger");
  await expect(phone.$(".ex")).toHaveCount(0);
});

test("Abhaken: bleibt kurz stehen, rutscht dann in den Wagen, Leeren ist umkehrbar", async ({ phone }) => {
  await phone.start();
  await phone.add("Milch, Brot");
  const ck = phone.page.getByRole("checkbox", { name: "Milch", exact: true });
  await ck.click();
  await expect(ck).toBeChecked();
  await expect(phone.$("#clr")).toHaveCount(0);
  await expect(phone.$("#clr")).toBeVisible({ timeout: 6000 });
  await phone.$("#clr").click();
  await phone.has("Brot");
  await phone.$("#ts button").click();
  await phone.has("Brot", "Milch|x");
});

test("Bildschirm bleibt an, bis alles abgehakt ist", async ({ phone }) => {
  await phone.page.addInitScript(() => {
    window.__locks = 0;
    Object.defineProperty(navigator, "wakeLock", {
      value: {
        request: async () => {
          window.__locks++;
          const l = new EventTarget();
          l.release = async () => {
            window.__locks--;
            l.dispatchEvent(new Event("release"));
          };
          return l;
        },
      },
    });
  });
  await phone.start();
  await phone.add("Milch, Brot");
  const an = () => phone.page.evaluate(() => window.__locks);
  expect(await an()).toBe(0);
  await phone.row("Milch").locator(".ck").click();
  await expect.poll(an).toBe(1);
  await phone.row("Brot").locator(".ck").click();
  await expect.poll(an, { timeout: 6000 }).toBe(0);
  /* Im Einkaufsmodus von Anfang an, bis er aus ist */
  await phone.$("#wg").click();
  await expect.poll(an).toBe(1);
  await phone.$("#wg").click();
  await expect.poll(an).toBe(0);
});

/* Echte Berührungen kann im Test nur Chromium auslösen */
async function finger(page) {
  const c = await page.context().newCDPSession(page),
    send = (type, p) => c.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [p] : [] });
  return async (x, y, dx, dy, during) => {
    await send("touchStart", { x, y });
    if (during) await during();
    for (let i = 1; i <= 8; i++) {
      await send("touchMove", { x: x + (dx * i) / 8, y: y + (dy * i) / 8 });
    }
    await send("touchEnd");
    await page.waitForTimeout(350);
  };
}
test("Wischen löscht mit Rückgängig, kurzes Wischen und Scrollen nicht @chromium", async ({ phone }) => {
  await phone.start();
  await phone.add("Milch, Brot, Butter");
  await phone.page.evaluate(() => {
    document.activeElement.blur();
    coachDone("q");
  });
  const move = await finger(phone.page),
    at = async () => {
      const b = await phone.row("Brot").boundingBox();
      return [b.x + b.width - 70, b.y + 30];
    };
  await move(...(await at()), -60, 2);
  await move(...(await at()), -10, -120);
  await move(...(await at()), 120, 0);
  await phone.has("Milch", "Brot", "Butter");
  /* Kommt eine Änderung von einem anderen Handy, während der Finger schon aufliegt, zählt das Wischen trotzdem */
  await move(...(await at()), -200, 0, () => phone.page.evaluate(() => render()));
  await phone.has("Milch", "Butter");
  await phone.$("#ts button").click();
  await phone.has("Milch", "Brot", "Butter");
  await phone.page.waitForTimeout(400);
  await move(...(await at()), -200, 0);
  await phone.has("Milch", "Butter");
  await phone.$("#ts button").click();
  await phone.has("Milch", "Brot", "Butter");
});
test("Fenster am Griff herunterziehen schließt es @chromium", async ({ phone }) => {
  await phone.start();
  await phone.$("#gear").click();
  await phone.page.waitForTimeout(350);
  const b = await phone.$(".grab").boundingBox();
  await (
    await finger(phone.page)
  )(b.x + 10, b.y + 2, 0, 180);
  await phone.closed();
});

test("Zwei Mengen, die sich nicht zusammenzählen lassen: jede mit eigenen Knöpfen", async ({ phone }) => {
  await phone.start();
  await phone.add("Milch 800 ml");
  await phone.add("Milch 2");
  await phone.add("Milch 200ml");
  await phone.has("Milch|1 l + 2");
  await phone.row("Milch").locator(".qy").click();
  await phone.$("#xp1").click();
  await phone.has("Milch|1 l + 3");
  await phone.$("#xp").click();
  await phone.has("Milch|1,5 l + 3");
  await phone.$("#xq1").fill("5");
  await phone.$("#xq1").press("Enter");
  await phone.has("Milch|1,5 l + 5");
  await expect(phone.$("#xq1")).toHaveValue("5");
  await phone.$("#xq1").fill("");
  await phone.$("#xq1").press("Enter");
  await phone.has("Milch|1,5 l");
  await expect(phone.$("#xq1")).toHaveCount(0);
});

test("Vorschläge: Genaues zuerst, lange drücken blendet aus, nach einem Monat nur in diesem Geschäft weg", async ({
  phone,
}) => {
  await phone.start(["REWE", "dm"]);
  const erster = phone.$("#sg button").first();
  await phone.$("#in").fill("milch");
  await expect(erster).toHaveText("Milch");
  await erster.click({ delay: 700 });
  await expect(phone.$("#men button")).toHaveText("Nicht mehr vorschlagen");
  await phone.$("#men button").click();
  await expect(erster).not.toHaveText("Milch");
  await expect(phone.$("#in")).toHaveValue("milch");
  await phone.$("#ts button").click();
  await expect(erster).toHaveText("Milch");
  /* Eigene Produkte: nur dort, wo man sie im letzten Monat gekauft hat */
  await phone.add("Zimtkringel");
  const [rewe, dm] = await phone.page.evaluate(() => inhalt.stores.map(s => s.id)),
    dabei = s =>
      phone.page.evaluate(s => {
        inhalt.sel = s;
        return oftGekauft().includes("Zimtkringel");
      }, s);
  await phone.page.evaluate(() => (inhalt.items.find(i => i.n === "Zimtkringel").x = 1));
  expect(await dabei(rewe)).toBe(true);
  expect(await dabei(dm)).toBe(false);
  await phone.page.evaluate(s => (inhalt.hist.zimtkringel[2][s] -= 31 * 864e5), rewe);
  expect(await dabei(rewe)).toBe(false);
  /* Ganze Sätze merkt sich die App nicht */
  await phone.add("Für den Brezelteig nehmen wir lauwarmes Wasser aus der Leitung");
  expect(await phone.page.evaluate(() => Object.keys(inhalt.hist).filter(k => k.length > 30))).toEqual([]);
});
