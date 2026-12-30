const { test, expect } = require("./helfer");

const LASAGNE = "Lasagne\n500 g Hackfleisch\n250 g Lasagneplatten\n2 Zwiebeln\n2 EL Olivenöl\nSalz";
const zweites = async (phone, newPhone) => {
  await phone.synced();
  const b = await newPhone();
  await b.open("#secret=" + (await phone.secret()));
  await b.$("#nms").click();
  await b.closed();
  return b;
};
/* Plus gedrückt halten */
async function lang(p) {
  await p.closed();
  const r = await p.$("#add").boundingBox();
  await p.page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await p.page.mouse.down();
  await expect(p.$("#rzn")).toBeVisible();
  await p.page.mouse.up();
  await p.page.waitForTimeout(400);
}
async function einfuegen(p, text) {
  await p.$("#rzn").click();
  await p.$("#rzt").fill(text);
  await p.$("#rzl").click();
}
const rezepte = p =>
  p.page.evaluate(() =>
    sammlung()
      .map(r => `${r.n}|${r.p || ""}|${r.z.length}`)
      .join(),
  );

test("Rezept einfügen, für mehr Personen auf die Liste, rückgängig", async ({ phone }) => {
  await phone.start();
  await phone.add("Zwiebeln 1");
  await lang(phone);
  /* Loslassen trägt nichts ein und schließt nichts */
  await expect(phone.$("#rzn")).toBeVisible();
  await einfuegen(phone, "Hallo zusammen");
  await expect(phone.$("#ts")).toContainText("keine Zutaten");
  await phone.$("#rzt").fill(LASAGNE);
  await phone.$("#rzl").click();
  await expect(phone.$("#sh h2")).toHaveText("Für wie viele Personen?");
  await phone.$("#rzw").click();
  await expect(phone.$("#ts")).toContainText("Für 4 Personen gespeichert");
  await expect(phone.$("#sh h2")).toHaveText("Lasagne");
  /* Vorrat ist abgewählt */
  await expect(phone.$("#rzg")).toHaveText("3 Produkte auf die Liste");
  await expect(phone.$('[data-ra="3"]')).toContainText("Hast du vermutlich noch");
  await expect(phone.$('[data-ra="2"]')).toContainText("steht schon auf der Liste");
  await phone.$('[data-rp="1"]').click();
  await phone.$('[data-rp="1"]').click();
  await expect(phone.$('[data-ra="0"]')).toContainText("750 g");
  await phone.$('[data-ra="1"]').click();
  await phone.$('[data-ra="4"]').click();
  await phone.$("#rzg").click();
  await phone.closed();
  await phone.has("Hackfleisch|750 g", "Zwiebeln|4", "Salz");
  await expect(phone.$("#ts")).toContainText("3 Produkte aus „Lasagne“ eingetragen");
  await phone.$("#ts button").click();
  await phone.has("Zwiebeln|1");
  /* Nach dem Neustart ist es noch da, auch über die Einstellungen */
  await phone.page.reload();
  await phone.$("#gear").click();
  await expect(phone.$("#mr")).toContainText("1 gespeichert");
  await phone.$("#mr").click();
  await expect(phone.$("[data-rez]")).toContainText("4 Personen, 5 Zutaten");
});

test("Rezept ohne Namen fragt danach, bekannte Angaben fragt die App nicht", async ({ phone }) => {
  await phone.start();
  await lang(phone);
  await einfuegen(phone, "Zutaten für 2 Personen\n200 g Nudeln\n1 Zwiebel");
  await expect(phone.$("#rzf")).toBeVisible();
  await expect(phone.$("#rzw")).toHaveCount(0);
  await phone.$("#rzf").fill("Nudeln mit Zwiebel");
  await phone.$("#rzs").click();
  await expect(phone.$("#sh h2")).toHaveText("Nudeln mit Zwiebel");
  /* Zurück führt in die Sammlung, nicht zum Einfügen */
  await phone.$("#zr").click();
  await einfuegen(phone, "Suppe für 3 Personen\n1 Hokkaido-Kürbis\n2 Zwiebeln");
  await expect(phone.$("#sh h2")).toHaveText("Suppe");
  expect(await rezepte(phone)).toBe("Nudeln mit Zwiebel|2|2,Suppe|3|2");
});

test("Rezept bearbeiten und löschen, das andere Handy sieht es", async ({ phone, newPhone }) => {
  await phone.start();
  await lang(phone);
  await einfuegen(phone, "Lasagne für 4 Personen\n" + LASAGNE.split("\n").slice(1).join("\n"));
  await phone.$("#rzb").click();
  await expect(phone.$("#rbz")).toHaveValue(/^500 g Hackfleisch\n250 g Lasagneplatten\n/);
  await phone.$("#rbz").fill("400 g Linsen\n250 g Lasagneplatten");
  await phone.$('[data-rf="-1"]').click();
  await expect(phone.$("#rbz")).toHaveValue("400 g Linsen\n250 g Lasagneplatten");
  await phone.$("#rbn").fill("Linsenlasagne");
  await phone.$("#rbs").click();
  await expect(phone.$("#sh h2")).toHaveText("Linsenlasagne");
  const b = await zweites(phone, newPhone);
  expect(await rezepte(b)).toBe("Linsenlasagne|3|2");
  await phone.page.evaluate(() => sync());
  await expect(phone.$("#ts")).toContainText("jetzt dabei");
  /* Offen auf dem einen, gelöscht auf dem anderen */
  await b.page.evaluate(() => rezepteOeffnen());
  await b.$("[data-rez]").click();
  await phone.$("#rzb").click();
  await phone.page.evaluate(() => {
    toastOff = () => {};
  }); /* Hinweis stehen lassen */
  await phone.$("#rbx").click();
  await expect(phone.$("[data-rez]")).toHaveCount(0);
  await phone.synced();
  await b.page.evaluate(() => sync());
  await b.$("#rzg").click();
  await expect(b.$("#rzn")).toBeVisible();
  await b.has();
  await phone.$("#ts button").click();
  await expect(phone.$("[data-rez]")).toHaveCount(1);
  await phone.synced();
  await b.page.evaluate(() => sync());
  expect(await rezepte(b)).toBe("Linsenlasagne|3|2");
});

test("Aktuelle Liste als Vorlage: jedes Produkt kommt wieder in sein Geschäft", async ({ phone }) => {
  await phone.start(["REWE", "dm"]);
  await phone.add("Milch 2 l, Brot");
  await phone.page.evaluate(() => addAll([parse("Seife")], inhalt.stores[1].id));
  await lang(phone);
  await phone.$("#rzv").click();
  await phone.$("#rbs").click();
  await expect(phone.$("#ts")).toContainText("Namen");
  await phone.$("#rbn").fill("Woche");
  await phone.$("#rbs").click();
  await expect(phone.$("[data-rez]")).toContainText("3 Produkte");
  /* Alles steht noch auf der Liste */
  await phone.$("[data-rez]").click();
  await expect(phone.$("#rzg")).toBeDisabled();
  await phone.page.evaluate(() => {
    closeSheet();
    inhalt.items.forEach(alsGeloescht);
    save();
    render();
    rezepteOeffnen();
  });
  await phone.$("[data-rez]").click();
  await phone.$("#rzg").click();
  await phone.has("Milch|2 l", "Brot", "Seife");
  expect(
    await phone.page.evaluate(() =>
      inhalt.items
        .filter(i => !i.x)
        .map(i => i.n + ":" + geschaeftMit(i.s).name)
        .sort()
        .join(),
    ),
  ).toBe("Brot:REWE,Milch:REWE,Seife:dm");
});

test("Vorlage selbst erstellen: ein Produkt je Zeile oder mit Komma, Geschäft beim Eintragen wählen", async ({
  phone,
}) => {
  await phone.start(["REWE", "dm"]);
  await lang(phone);
  await phone.$("#rze").click();
  await expect(phone.$("#sh h2")).toHaveText("Neue Vorlage");
  await phone.$("#rbn").fill("Frühstück");
  await phone.$("#rbs").click();
  await expect(phone.$("#ts")).toContainText("mindestens ein Produkt");
  await phone.$("#rbz").fill("milch 2 l\nBrot, 6 Eier");
  await phone.$("#rbs").click();
  await expect(phone.$("#sh h2")).toHaveText("Frühstück");
  await expect(phone.$("#rzg")).toHaveText("3 Produkte auf die Liste");
  await expect(phone.$('[data-ra="0"]')).toContainText("Milch");
  await phone.$("#sh [data-rs]").filter({ hasText: "dm" }).click();
  await expect(phone.$('[data-ra="1"]')).toContainText("dm");
  await phone.$("#rzg").click();
  await phone.has("Milch|2 l", "Brot", "Eier|6");
  expect(await phone.page.evaluate(() => inhalt.items.every(i => geschaeftMit(i.s).name === "dm"))).toBe(true);
  expect(await rezepte(phone)).toBe("Frühstück||3");
});

test("Vorlage: Eine geänderte Menge behält das Geschäft", async ({ phone }) => {
  await phone.start(["REWE", "dm"]);
  await phone.page.evaluate(() => {
    rezeptSpeichern({ id: "v1", n: "Bad", v: 1, z: [{ n: "Seife", q: "2", s: inhalt.stores[1].id }] });
    rezepteOeffnen();
  });
  await phone.$("[data-rez]").click();
  /* Jedes Produkt hat sein Geschäft, zu wählen gibt es nichts */
  await expect(phone.$("#sh [data-rs]")).toHaveCount(0);
  await phone.$("#rzb").click();
  await phone.$("#rbz").fill("3 Seife");
  await phone.$("#rbs").click();
  await expect(phone.$('[data-ra="0"]')).toContainText("dm");
  await expect(phone.$('[data-ra="0"]')).toContainText("3");
});

test("Rezepte überstehen eine ältere Version, einen neuen Zugang und viele Zutaten", async ({ phone, newPhone }) => {
  await phone.start();
  await phone.page.evaluate(() => {
    rezeptSpeichern({
      id: "a1",
      n: "Groß",
      p: 4,
      z: Array.from({ length: 60 }, (_, x) => ({ n: "Zutat mit langem Namen " + x, q: "500 g", o: "ä".repeat(60) })),
    });
    rezeptSpeichern({ id: "a2", n: "Klein", p: 2, z: [{ n: "Milch" }] });
  });
  await phone.synced();
  /* Jede Zeile bleibt klein: Von großen erlaubt die Datenbank nur 100 je Liste */
  const gross = await phone.page.evaluate(async () => {
    const r = await zeilenLaden(liste, "select=id,data&order=id.asc");
    return r.filter(x => x.id[0] === "r").map(x => x.data.length);
  });
  expect(gross).toHaveLength(2);
  expect(Math.max(...gross)).toBeLessThanOrEqual(4096);
  /* Eine ältere Version hat die Rezepte übergangen und wird dann aktualisiert */
  const b = await zweites(phone, newPhone);
  await b.synced();
  await b.page.evaluate(() => {
    const k = aktuell,
      y = speicher.json(speicherAbgleich(k)),
      j = speicher.json(speicherListe(k));
    delete j.rezepte;
    y.v = 2;
    Object.keys(y.k).forEach(x => x[0] === "r" && delete y.k[x]);
    save = () => {};
    speicher.set(speicherAbgleich(k), y);
    speicher.set(speicherListe(k), j);
  });
  await b.page.reload();
  await expect.poll(() => rezepte(b), { timeout: 10_000 }).toMatch(/^Groß\|4\|\d+,Klein\|2\|1$/);
  /* Neuer Zugang nimmt sie mit */
  await phone.page.evaluate(() => renew());
  expect(await rezepte(phone)).toMatch(/^Groß\|4\|\d+,Klein\|2\|1$/);
});

test("Hinweis auf den langen Druck kommt einmal", async ({ phone }) => {
  await phone.start();
  await phone.add("Milch");
  await phone.add("Brot, Eier, Käse, Butter, Salz, Mehl");
  await expect(phone.$("#cp")).toBeVisible();
  await phone.$("#cpk").click();
  await expect(phone.$("#cp")).toBeHidden();
  await phone.add("Reis");
  await expect(phone.$("#cp")).toBeHidden();
});
