const fs = require("node:fs"),
  { test, expect } = require("./helfer");

const PASSWORT = "Apfel Birne 7";
async function sichern(p, info) {
  await p.$("#gear").click();
  await p.$("#mv").click();
  await expect(p.$("#msi")).toContainText("Noch nie gesichert");
  await p.$("#msi").click();
  await p.$("#spw").fill("kurz");
  await p.$("#sis").click();
  await expect(p.$("#ts")).toContainText("mindestens 8 Zeichen");
  await p.$("#spw").fill(PASSWORT);
  const [d] = await Promise.all([p.page.waitForEvent("download"), p.$("#sis").click()]);
  expect(d.suggestedFilename()).toBe("trolley-captain-sicherung.tcs");
  const pfad = info.outputPath("sicherung.tcs");
  await d.saveAs(pfad);
  await expect(p.$("#sst")).toHaveText("Zuletzt heute");
  /* Das Passwort bleibt nirgends stehen */
  await expect(p.$("#spw")).toHaveValue("");
  expect(await p.page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain(PASSWORT);
  await p.$("#zu").click();
  await p.closed();
  return pfad;
}
async function einlesen(p, knopf, pfad, passwort) {
  const [f] = await Promise.all([p.page.waitForEvent("filechooser"), p.$(knopf).click()]);
  /* Als Inhalt, denn der Pfad enthält den Namen des Tests, und Umlaute darin findet der Browser nicht überall */
  await f.setFiles({ name: "sicherung.tcs", mimeType: "application/octet-stream", buffer: fs.readFileSync(pfad) });
  if (!passwort) return;
  /* Das Fenster davor hat auch ein Feld für ein Passwort */
  await expect(p.$("#sio")).toBeVisible();
  await p.$("#spw").fill(passwort);
  await p.$("#sio").click();
}

test("Sicherung: Handy verloren, alles aus der Datei zurück, Gelöschtes bleibt weg", async ({
  phone,
  newPhone,
}, info) => {
  await phone.start(["REWE", "dm"]);
  await phone.page.evaluate(() => {
    meinName = "Jona";
    speicher.set("tc-me", "Jona");
    speicher.set("tc-farben", "dunkel");
    rezeptSpeichern({ id: "a1", n: "Suppe", p: 2, z: [{ n: "Kürbis" }] });
  });
  await phone.add("Milch, Brot");
  const anna = await newPhone();
  await phone.synced();
  await anna.open("#secret=" + (await phone.secret()));
  await anna.$("#nms").click();
  await anna.closed();
  await phone.page.evaluate(() => sync());
  await phone.synced();
  const pfad = await sichern(phone, info),
    text = fs.readFileSync(pfad, "utf8");
  /* Nichts steht lesbar darin */
  for (const x of ["Milch", "Jona", await phone.secret()]) expect(text).not.toContain(x);
  /* Danach ändert Anna etwas. So lange, dass der Server das Gelöschte schon vergessen hat. */
  await anna.page.evaluate(() => {
    alsGeloescht(inhalt.items.find(i => i.n === "Brot"));
    save();
  });
  await anna.add("Tee");
  await anna.synced();
  const neu = await newPhone();
  await neu.open();
  await einlesen(neu, "#sia", pfad, "falsches Passwort");
  await expect(neu.$("#ts")).toContainText("Passwort stimmt nicht");
  await neu.$("#spw").fill(PASSWORT);
  await neu.$("#sio").click();
  await neu.closed();
  await neu.has("Milch", "Tee");
  expect(await neu.page.evaluate(() => [meinName, sammlung()[0].n, farbenLesen(), inhalt.stores.length])).toEqual([
    "Jona",
    "Suppe",
    "dunkel",
    2,
  ]);
  await neu.synced();
  await anna.page.evaluate(() => sync());
  await anna.has("Milch", "Tee");
});

test("Sicherung: gleiche Listen bleiben, fremde Dateien lehnt die App ab, ohne Server kommt alles zurück", async ({
  phone,
  newPhone,
  server,
}, info) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  const pfad = await sichern(phone, info),
    fremd = info.outputPath("fremd.tcs");
  fs.writeFileSync(fremd, '{"app":"etwas anderes"}');
  await phone.add("Brot");
  await phone.$("#gear").click();
  await phone.$("#mv").click();
  await phone.$("#msi").click();
  await einlesen(phone, "#sil", fremd);
  await expect(phone.$("#ts")).toContainText("keine Sicherung");
  await einlesen(phone, "#sil", pfad, PASSWORT);
  await expect(phone.$("#ts")).toContainText("schon alle da");
  await phone.has("Milch", "Brot");
  /* Der Server kennt die Liste nicht mehr */
  await phone.synced();
  server.lists.clear();
  const neu = await newPhone();
  await neu.open();
  await einlesen(neu, "#sia", pfad, PASSWORT);
  await neu.has("Milch");
  await neu.synced();
  expect([...server.lists.values()][0].size).toBeGreaterThan(1);
});
