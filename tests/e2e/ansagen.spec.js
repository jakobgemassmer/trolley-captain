const { test, expect } = require("./helfer");

test("Einkauf ansagen: prüfen, abwählen, in die Geschäfte eintragen, rückgängig", async ({ phone }) => {
  await phone.start(["REWE", "dm"]);
  await phone.add("Eier 2");
  /* Das Mikrofon weicht beim Tippen */
  await expect(phone.$("#mic")).toBeVisible();
  await phone.$("#in").fill("Mi");
  await expect(phone.$("#mic")).toBeHidden();
  await phone.$("#in").fill("");
  await phone.$("#mic").click();
  await expect(phone.$("#anh")).toContainText("Mikrofon deiner Tastatur");
  await expect(phone.$("#ant")).toBeFocused();
  await phone.$("#anl").click();
  await expect(phone.$("#ts")).toContainText("erst etwas");
  await phone
    .$("#ant")
    .fill("2 Liter Milch, ah ne lieber 3 Liter, Eier, Mozzarella, lieber Feta, bei dm Shampoo und Zaubertrank");
  await phone.$("#anl").click();
  const zeile = n => phone.$("#sh .lr").filter({ hasText: n });
  await expect(zeile("Milch")).toContainText("vorher 2 l");
  await expect(zeile("Eier")).toContainText("steht schon auf der Liste");
  await expect(zeile("Feta").first()).toContainText("statt Mozzarella");
  await expect(zeile("Zaubertrank")).toContainText("dm · neu");
  await expect(phone.$("#sh .lr").last()).toHaveAttribute("aria-checked", "false");
  /* Zurück zum Text, er steht noch da */
  await phone.$("#zr").click();
  await expect(phone.$("#ant")).toHaveValue(/^2 Liter Milch/);
  await expect(phone.$("#anh")).toHaveCount(0);
  await phone.$("#anl").click();
  await zeile("Zaubertrank").click();
  await expect(phone.$("#ang")).toHaveText("4 Produkte auf die Liste");
  await phone.$("#ang").click();
  await phone.closed();
  await phone.has("Milch|3 l", "Eier|3", "Feta", "Shampoo");
  expect(await phone.page.evaluate(() => geschaeftMit(inhalt.items.find(i => i.n === "Shampoo").s).name)).toBe("dm");
  await phone.$("#ts button").click();
  await phone.has("Eier|2");
});

test("Ein einzelnes Produkt kommt gleich auf die Liste, der Hinweis nur einmal", async ({ phone }) => {
  await phone.start();
  await phone.gehe("./?start=ansagen");
  await expect(phone.$("#anh")).toBeVisible();
  await phone.$("#ant").fill("Ich brauche noch zwei Packungen Reis");
  await phone.$("#anl").click();
  await phone.closed();
  await phone.has("Reis|2 Pck.");
  await expect(phone.$("#ts")).toContainText("„Reis 2 Pck.“ eingetragen");
  await phone.$("#mic").click();
  await expect(phone.$("#ant")).toHaveValue("");
  await expect(phone.$("#anh")).toHaveCount(0);
  await phone.$("#ant").fill("Butter bei Aldi, nein doch nicht");
  await phone.$("#anl").click();
  await expect(phone.$("#ang")).toBeDisabled();
});

test("Passt ein Wort nicht zum Produkt, fragt die App nach", async ({ phone }) => {
  await phone.start();
  await phone.$("#mic").click();
  await phone.$("#ant").fill("Milch, ich schaue mal kurz nach, Rhodel Linsen und Fahrrad Butter");
  await phone.$("#anl").click();
  const frage = phone.$("#sh .asf");
  await expect(frage).toHaveCount(2);
  await expect(frage.first()).toContainText("„Rhodel“ passt nicht zu Linsen");
  await expect(frage.first().locator(".on")).toHaveText("Nur Linsen");
  await frage.first().getByRole("radio", { name: "Rote Linsen" }).click();
  await expect(frage.first().locator(".on")).toHaveText("Rote Linsen");
  /* Selbst schreiben */
  await frage.last().getByText("Etwas anderes").click();
  await phone.$("#asi").fill("2 Kräuterbutter");
  await phone.$("#asi").press("Enter");
  await expect(frage.last().locator(".on")).toHaveText("Kräuterbutter");
  await expect(phone.$("#ang")).toHaveText("3 Produkte auf die Liste");
  /* Die Überschrift klebt beim Scrollen ganz oben */
  const oben = await phone.page.evaluate(() => {
    $("sh").style.maxHeight = "300px";
    $("sh").scrollTop = 120;
    return document.querySelector(".ko").getBoundingClientRect().top - $("sh").getBoundingClientRect().top;
  });
  expect(Math.abs(oben)).toBeLessThan(1);
  await phone.$("#ang").click();
  await phone.closed();
  await phone.has("Milch", "Rote Linsen", "Kräuterbutter|2");
});
test("Eine einzelne Ansage mit Nachfrage kommt nicht ungefragt auf die Liste", async ({ phone }) => {
  await phone.start();
  await phone.$("#mic").click();
  await phone.$("#ant").fill("Rhodel Linsen");
  await phone.$("#anl").click();
  await expect(phone.$("#sh .asf")).toBeVisible();
  await phone.$("#ang").click();
  await phone.closed();
  await phone.has("Linsen");
});
test("Die App lernt aus Korrekturen, das bleibt auf dem Gerät", async ({ phone }) => {
  await phone.start();
  const sagen = async t => {
      await phone.$("#mic").click();
      await phone.$("#ant").fill(t);
      await phone.$("#anl").click();
    },
    frage = phone.$("#sh .asf"),
    an = frage.locator(".on"),
    wahl = name => frage.getByRole("radio", { name, exact: true }).click();
  await sagen("Tahin Silbermond");
  await expect(frage).toContainText("„Silbermond“ kennt die App nicht");
  await expect(an).toHaveText("Silbermond");
  await wahl("Gehört zu Tahin");
  await expect(phone.$("#sh .lr").last()).toContainText("Tahin Silbermond");
  await expect(phone.$("#ang")).toHaveText("1 Produkt auf die Liste");
  await wahl("Weglassen");
  await expect(an).toHaveText("Weglassen");
  await expect(phone.$("#sh .lr").last()).toHaveText("Tahin");
  await frage.getByText("Etwas anderes").click();
  await phone.$("#asi").fill("Sesampaste");
  await phone.$("#asi").press("Enter");
  await expect(an).toHaveText("Sesampaste");
  await phone.$("#ang").click();
  await phone.closed();
  await phone.has("Tahin", "Sesampaste");
  /* Nur im Speicher des Geräts, nicht in Liste, Umzug oder Sicherung */
  const wo = await phone.page.evaluate(async () => {
    save(true);
    const da = x => /silbermond/i.test(JSON.stringify(x)),
      p = await sicherungOeffnen(sicherungErkennen(await sicherungPacken("geheim-123")), "geheim-123");
    return {
      speicher: Object.keys(localStorage).filter(k => da(localStorage.getItem(k))),
      umzug: da(umzugPaket()),
      sicherung: !p || da(p),
    };
  });
  expect(wo).toEqual({ speicher: ["tc-verhoert"], umzug: false, sicherung: false });
  /* Beim nächsten Mal der erste Vorschlag */
  await sagen("Brot und Silbermond");
  await expect(frage.getByRole("radio").first()).toHaveText("Sesampaste");
  await wahl("Sesampaste");
  await phone.$("#ang").click();
  await phone.closed();
  /* Unbekanntes, das für sich steht, bietet die App nur leise an */
  await sagen("Milch, Lametta");
  await frage.getByText("Falsch verstanden?").click();
  await expect(an).toHaveText("Lametta");
  /* Mit der letzten Liste ist auch das Gelernte weg */
  await phone.page.evaluate(() => dropList(aktuell));
  expect(await phone.page.evaluate(() => localStorage.getItem("tc-verhoert"))).toBeNull();
});
