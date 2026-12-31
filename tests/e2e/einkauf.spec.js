const { test, expect } = require("./helfer");

/* Alle Kategorien in der üblichen Reihenfolge */
const aisles = p =>
  p.page.evaluate(() => {
    const s = inhalt.stores[0];
    s.s = 1;
    s.aisles = kategorienVon("supermarkt");
    sorted(s);
    save();
    render();
  });

test("Mehrere Zeilen einfügen: Vorschau, Vorhandenes abgewählt", async ({ phone }) => {
  await phone.start();
  await phone.add("Butter");
  await phone.$("#in").focus();
  const paste = t =>
    phone.page.evaluate(t => {
      const d = new DataTransfer();
      d.setData("text/plain", t);
      const e = new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true });
      if (!e.clipboardData) Object.defineProperty(e, "clipboardData", { value: d });
      return document.getElementById("in").dispatchEvent(e);
    }, t);
  expect(await paste("Milch"), "eine Zeile fügt der Browser selbst ein").toBe(true);
  expect(await phone.sheetOpen()).toBe(false);
  expect(await paste("Zutaten:\n500 g Hackfleisch\n4 Tomaten, reif\nButter\n2 Zwiebeln")).toBe(false);
  await expect(phone.$("#sh h2")).toHaveText("4 Produkte gefunden");
  await expect(phone.$("#sh").getByRole("checkbox", { name: /Butter/ })).not.toBeChecked();
  await expect(phone.$("#pgo")).toHaveText("3 Produkte übernehmen");
  await phone
    .$("#sh")
    .getByRole("checkbox", { name: /Zwiebeln/ })
    .click();
  await phone.$("#pgo").click();
  await phone.closed();
  await phone.has("Butter", "Hackfleisch|500 g", "Tomaten|4");
  await expect(phone.row("Tomaten").locator(".nt")).toHaveText("reif");
});

test("Alles abgehakt: Einkauf abschließen räumt auf, mit Rückgängig", async ({ phone }) => {
  await phone.start();
  await phone.add("Milch, Brot");
  for (const n of ["Milch", "Brot"]) await phone.row(n).locator(".ck").click();
  await expect(phone.$("#list .cd")).toContainText("2 Produkte im Wagen", { timeout: 6000 });
  await expect(phone.$("#clr")).toHaveCount(0);
  await phone.$("#fi").click();
  await phone.has();
  await expect(phone.$("#ts")).toContainText("Einkauf abgeschlossen");
  await phone.$("#ts button").click();
  await phone.has("Brot|x", "Milch|x");
});

test("Laufweg: nach drei Einkäufen ein Vorschlag, Nein gilt dauerhaft", async ({ phone }) => {
  await phone.start();
  await aisles(phone);
  const order = () => phone.page.evaluate(() => inhalt.stores[0].aisles.map(a => a.id)),
    before = await order();
  const shop = async () => {
    await phone.add("Milch, Bananen, Brot");
    await phone.page.evaluate(() => {
      for (const n of ["Milch", "Brot", "Bananen"]) tick(inhalt.items.find(i => i.n === n && !i.d && !i.x));
      clearTimeout(hakenTimer);
      settle();
    });
    await expect(phone.$("#fi")).toBeVisible();
    await phone.$("#fi").click();
    await phone.has();
  };
  await shop();
  await shop();
  await expect(phone.$("#wy")).toHaveCount(0);
  await shop();
  await expect(phone.$("#list .cd")).toContainText("Du holst „Brot & Backwaren“ meist vor „Obst“");
  await phone.neuLaden();
  await phone.$("#wy").click();
  /* Milch, Brot, Obst tauschen untereinander, alle anderen Kategorien bleiben an ihrem Platz */
  const after = await order(),
    moved = ["mi", "br", "ob"];
  expect(after.filter(x => moved.includes(x))).toEqual(moved);
  expect(after.map(x => (moved.includes(x) ? "" : x))).toEqual(before.map(x => (moved.includes(x) ? "" : x)));
  await phone.$("#ts button").click();
  expect(await order()).toEqual(before);
  await shop();
  await shop();
  await shop();
  await expect(phone.$("#wy")).toHaveCount(0);
});

test("Ohne Netz steht im Klartext, wie viele Änderungen warten", async ({ phone, server }) => {
  await phone.start();
  await phone.synced();
  await expect(phone.$("#sub")).toContainText("Bereit zum Planen");
  server.offline = true;
  await phone.add("Milch, Brot, Tee");
  await expect(phone.$("#sub")).toContainText("Kein Netz, 3 Änderungen warten");
  server.offline = false;
  await phone.page.evaluate(() => sync());
  await expect(phone.$("#sub")).toContainText("0 von 3 im Wagen");
  await expect(phone.$("#sub")).not.toContainText("warten");
});

/* Dinge, die nur auf dem Gerät liegen: so, als wäre schon oft eingekauft worden */
const gelernt = p =>
  p.page.evaluate(() => {
    const s = inhalt.stores[0].id,
      t = Date.now() - 20 * 864e5;
    inhalt.way[s] = { c: [], ct: t, l: [["mi", "ob", "br"]], no: "" };
    inhalt.kauf.honig = ["Honig", s, t, t + 7 * 864e5];
    merken(inhalt.hist, "Lieblingskekse", s, now(), 9);
    save();
  });
const mitgenommen = p =>
  p.page.evaluate(() => [
    oftGekauft()[0],
    Object.values(inhalt.way).map(w => w.l.length),
    Object.keys(inhalt.kauf),
    meinName,
    farbenLesen(),
  ]);
const MITGENOMMEN = ["Lieblingskekse", [1], ["honig"], "Jona", "dunkel"];

test("Umzug auf ein neues Handy: alle Listen, oft Gekauftes, Laufweg und Name kommen mit", async ({
  phone,
  newPhone,
  server,
}) => {
  await phone.start();
  await phone.add("Milch");
  await phone.page.evaluate(() => speicher.set("tc-farben", "dunkel"));
  await phone.$("#gear").click();
  await phone.$("#me").click();
  await phone.$("#mn").click();
  await phone.name("Jona");
  await phone.$("#zu").click();
  await phone.closed();
  await gelernt(phone);
  await phone.synced();
  for (const n of ["WG", "Urlaub"]) {
    await phone.$("#ln").click();
    await phone.$("#nl").click();
    await phone.$("#nln").fill(n);
    await phone.$("#nlk").click();
    await expect(phone.$("#lnt")).toContainText(n);
    await phone.closed();
    await phone.add(n + "-Milch");
    await phone.synced();
  }
  await phone.$("#gear").click();
  await expect(phone.$("#mv")).toContainText("Umziehen und sichern");
  await phone.$("#mv").click();
  await expect(phone.$("#sh .qr")).toBeVisible();
  await expect(phone.$("#sh")).toContainText("deinen Laufweg");
  const link = await phone.page.evaluate(() => moveUrl(umzugCode)),
    code = await phone.page.evaluate(() => umzugCode),
    paket = server.rows((await phone.page.evaluate(s => derive(s), code)).id);
  /* Das Paket ist verschlüsselt und trägt von Anfang an den Löschvermerk */
  expect(paket.size).toBeGreaterThan(0);
  expect([...paket.values()].every(x => x.deleted && !/Kekse|Milch|secret/i.test(x.data))).toBe(true);

  const b = await newPhone();
  await b.open(new URL(link).hash);
  await b.has("Urlaub-Milch");
  await expect(b.$("#ts")).toContainText("3 Listen übernommen");
  expect(b.page.url()).not.toMatch(/also=|umzug=/);
  await expect(b.page.locator("html")).toHaveAttribute("data-dunkel", "");
  await b.$("#ln").click();
  await expect(b.$("#sh .lb")).toHaveCount(3);
  await expect(b.$("#sh")).toContainText("WG");
  await b.$("#sh .lb").filter({ hasText: "WG" }).click();
  await b.has("WG-Milch");
  await b.closed();
  await b.switchTo("Einkaufsliste");
  await b.has("Milch");
  expect(await mitgenommen(b)).toEqual(MITGENOMMEN);
  /* Nach dem Abholen ist das Paket leer. Derselbe Link bringt noch die Listen, aber nicht mehr den Rest. */
  await expect.poll(() => [...paket.values()].every(x => x.data.length < 100)).toBe(true);
  const c = await newPhone();
  await c.open(new URL(link).hash);
  await c.has("Urlaub-Milch");
  await expect(c.$("#ts")).toContainText("kamen nicht mit");
});

test("Umzug mit vielen Listen: Der QR-Code reicht immer, auch auf ein Handy, das schon Listen hat", async ({
  phone,
  newPhone,
  server,
}) => {
  await phone.start();
  await phone.add("Milch");
  await gelernt(phone);
  await phone.synced();
  const erste = await phone.secret(),
    b = await newPhone();
  await b.open("#secret=" + erste);
  await b.name("Kim");
  await b.has("Milch");
  await phone.page.evaluate(async () => {
    for (let n = 0; n < 24; n++) await openList(neuerSchluessel(), { inhalt: aufbereiten({}), name: "Liste " + n });
  });
  await phone.synced();
  await phone.$("#gear").click();
  await phone.$("#mv").click();
  await expect(phone.$("#sh .qr")).toBeVisible();
  expect(await phone.page.evaluate(() => qrBild(moveUrl(umzugCode)))).toBe("");
  const umzug = "#umzug=" + (await phone.page.evaluate(() => umzugCode));
  /* Ohne Netz bleibt der Code gültig */
  server.offline = true;
  await b.page.evaluate(h => (location.hash = h), umzug);
  await expect(b.$("#ts")).toContainText("Keine Verbindung");
  server.offline = false;
  await b.page.evaluate(h => (location.hash = h), umzug);
  await expect(b.$("#ts")).toContainText("24 Listen übernommen");
  await b.page.evaluate(s => openList(s), erste);
  await b.has("Milch");
  /* Der eigene Name bleibt, Gelerntes kommt dazu */
  expect(await mitgenommen(b)).toEqual(["Lieblingskekse", [1], ["honig"], "Kim", "system"]);
  /* Zweites Mal: Der Code ist verbraucht */
  await b.page.evaluate(h => (location.hash = h), umzug);
  await expect(b.$("#ts")).toContainText("schon benutzt");
  /* Ohne Netz auf dem alten Handy: Der Link nimmt wenigstens die Listen mit */
  await phone.$("#zu").click();
  await phone.closed();
  server.offline = true;
  await phone.$("#gear").click();
  await phone.$("#mv").click();
  await expect(phone.$("#sh")).toContainText("Oft Gekauftes und Laufweg kommen gerade nicht mit");
  await expect(phone.$("#mvl")).toBeVisible();
});

test("Zugang erneuern: Inhalt bleibt, der alte Schlüssel ist wertlos", async ({ phone, newPhone, server }) => {
  await phone.start(["REWE", "dm"]);
  await phone.$("#shr").click();
  await phone.name("Jona");
  await phone.$("#zu").click();
  await phone.closed();
  await phone.add("Milch 2, Brot");
  await phone.synced();
  const old = await phone.secret();
  const anna = await newPhone();
  await anna.open("#secret=" + old);
  await anna.name("Anna");
  await anna.closed();
  await anna.has("Milch|2", "Brot");
  await anna.synced();
  await expect.poll(() => phone.page.evaluate(() => others(inhalt, entry(aktuell)).length)).toBe(1);
  await phone.$("#shr").click();
  await phone.$("#rnw").click();
  await expect(phone.$("#sh")).toContainText("Anna braucht eine neue Einladung");
  /* Ohne Netz ändert sich nichts */
  server.offline = true;
  await phone.$("#rnz").click();
  await expect(phone.$("#ts")).toContainText("Der Zugang ist noch der alte");
  expect(await phone.secret()).toBe(old);
  server.offline = false;
  await phone.$("#shr").click();
  await phone.$("#rnw").click();
  await phone.$("#rnz").click();
  await expect(phone.$("#ts")).toContainText("Zugang erneuert", { timeout: 10_000 });
  expect(await phone.secret()).not.toBe(old);
  await phone.has("Milch|2", "Brot");
  expect(await phone.page.evaluate(() => [verzeichnis.l.length, inhalt.stores.map(s => s.name)])).toEqual([
    1,
    ["REWE", "dm"],
  ]);
  await phone.synced();
  await expect(anna.$("#mk")).toBeVisible();
  const ben = await newPhone();
  await ben.page.goto("./#secret=" + old);
  await expect(ben.$("#ts")).toContainText("hat einen neuen Zugang. Lass dich neu einladen.");
  /* Der Server kann alte und neue Liste nicht verknüpfen */
  const ids = [...server.lists.values()].flatMap(m => [...m.keys()]).filter(i => !["mlist", "mname"].includes(i));
  expect(new Set(ids).size).toBe(ids.length);
});

test("Bricht das Erneuern ab, wird der alte Zugang später gesperrt", async ({ phone, server }) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  const old = await phone.page.evaluate(() => liste.id);
  /* Netz fällt aus, sobald die neue Liste angelegt ist */
  const rows = server.rows(old);
  await phone.page
    .evaluate(() => {
      const f = window.retire;
      window.retire = async e => {
        window.retire = f;
        window.__off();
        return f(e);
      };
    })
    .catch(() => {});
  await phone.page.exposeFunction("__off", () => {
    server.offline = true;
  });
  await phone.$("#shr").click();
  if (await phone.$("#nms").isVisible()) await phone.$("#nms").click();
  await phone.$("#rnw").click();
  await phone.$("#rnz").click();
  await expect(phone.$("#ts")).toContainText("sobald du wieder Netz hast", { timeout: 10_000 });
  await phone.has("Milch");
  await phone.$("#ln").click();
  await expect(phone.$("#sh .lb")).toHaveCount(1);
  await phone.$("#zu").click();
  await phone.closed();
  server.offline = false;
  await phone.page.evaluate(() => dispatchEvent(new Event("online")));
  await expect.poll(() => phone.page.evaluate(() => verzeichnis.l.length)).toBe(1);
  expect([...rows.values()].filter(r => r.id !== "mlist" && !r.deleted)).toEqual([]);
});

const names = p => p.page.evaluate(() => inhalt.stores[0].aisles.map(a => splitName(a.name)[1])),
  openAisles = async p => {
    await p.$("#gear").click();
    await p.$("#ms").click();
    await p.$(".lad").first().click();
    await expect(p.$(".gg").first()).toBeVisible();
  };
const gang = (p, n) =>
  p.page.locator(".gw").filter({ has: p.page.getByRole("button", { name: `Emoji von ${n} ändern` }) });

test("Geschäfte und Kategorien: anlegen, umbenennen, verschieben ohne Ziehen, neue Kategorie mit Vorschlag, nachfragen", async ({
  phone,
}) => {
  await phone.start();
  await phone.add("Milch, Bananen");
  await openAisles(phone);
  const [a, b] = await names(phone);
  /* Tipp auf den Griff zeigt Knöpfe, der Fokus bleibt bei der Zeile */
  await gang(phone, a).locator("[data-h]").click();
  await phone.$("#sh").getByRole("button", { name: "Nach unten" }).click();
  expect((await names(phone)).slice(0, 2)).toEqual([b, a]);
  await phone.$("#sh").getByRole("button", { name: "Nach oben" }).click();
  expect((await names(phone)).slice(0, 2)).toEqual([a, b]);
  await gang(phone, a).locator("[data-h]").focus();
  await phone.page.keyboard.press("ArrowDown");
  await phone.page.keyboard.press("ArrowDown");
  expect((await names(phone))[2]).toBe(a);
  await phone.page.keyboard.press("ArrowUp");
  await phone.page.keyboard.press("ArrowUp");
  expect((await names(phone))[0]).toBe(a);
  const first = phone.$(".gw input").first();
  await first.fill("Früchte");
  await first.press("Tab");
  expect((await names(phone))[0]).toBe("Früchte");
  await expect(phone.$(".gw .em").first()).toHaveText("🍎");
  /* Zwei Buchstaben, ein Tipp */
  await phone.$("#na").click();
  await phone.$("#ann").fill("zeit");
  await phone.$("#ans").getByRole("button", { name: "Zeitschriften & Bücher" }).click();
  expect((await names(phone)).at(-1)).toBe("Zeitschriften & Bücher");
  await expect(phone.$(".gw .em").last()).toHaveText("📰");
  /* Eigener Name bekommt ein passendes Emoji, doppelte Namen gibt es nicht */
  await phone.$("#na").click();
  await phone.$("#ann").fill("Kaffee & Kekse");
  await expect(phone.$("#ans")).toContainText("☕");
  await phone.$("#ann").press("Enter");
  expect((await names(phone)).at(-1)).toBe("Kaffee & Kekse");
  await phone.$("#na").click();
  await phone.$("#ann").fill("kaffee & kekse");
  await phone.$("#ann").press("Enter");
  await expect(phone.$("#ts")).toContainText("gibt es schon");
  /* Vorhandene Kategorien stehen oben, ein Tipp führt hin */
  await phone.$("#ann").fill("Käse");
  await expect(phone.$("#ans .lt b")).toHaveText(["Milch, Käse & Eier", "Käsetheke", "„Käse“ hinzufügen"]);
  await expect(phone.$("#ans .lt small")).toHaveText(["Gibt es bei REWE schon"]);
  await phone.$("#ans .lr").first().click();
  await expect(gang(phone, "Milch, Käse & Eier").getByRole("button", { name: "Nach oben" })).toBeInViewport();
  await gang(phone, "Kaffee & Kekse").locator("[data-h]").click();
  await phone.$("#sh").getByRole("button", { name: "Kategorie löschen" }).click();
  expect((await names(phone)).at(-1)).toBe("Zeitschriften & Bücher");
  await phone.$("#zr").click();
  /* Neues Geschäft */
  await phone.$("#ns").click();
  await phone.$("#nsn").fill("Hofladen");
  await phone.$("#nsa").click();
  await expect(phone.$(".lad")).toHaveCount(2);
  await phone.$(".lad").last().click();
  await phone.$("#lnb").click();
  await phone.$("#lnn").fill("Hofladen Müller");
  await phone.$("#lno").click();
  await expect(phone.$("#lnb")).toHaveText("Hofladen Müller");
  await phone.$("#zu").click();
  await phone.closed();
  await expect(phone.$("#tabs")).toContainText("Hofladen Müller");
  await expect(phone.$("#list .gn").first()).toHaveText("🍎Früchte");
  /* Unbekanntes Produkt: kein Fenster, sondern eine Auswahl in der Zeile. Danach weiß die App Bescheid. */
  await phone.add("Kicker");
  expect(await phone.sheetOpen()).toBe(false);
  await phone.row("Kicker").locator(".kw").click();
  const c = phone.$("#list .chip").filter({ hasText: "Zeitschriften" });
  await expect(c).toHaveText("📰Zeitschriften & Bücher");
  await c.click();
  await phone.page.evaluate(() => loeschen(inhalt.items.filter(i => i.n === "Kicker")));
  await phone.add("Kicker");
  await expect(
    phone.$("#list .gp").filter({ has: phone.page.getByRole("heading", { name: "Zeitschriften & Bücher" }) }),
  ).toContainText("Kicker");
  expect(await phone.sheetOpen()).toBe(false);
});

test("Emoji einer Kategorie wählen, bei allen gleich", async ({ phone, newPhone }) => {
  await phone.start();
  await phone.add("Milch");
  await openAisles(phone);
  const w = await phone
    .$(".gg button.ez")
    .first()
    .evaluate(e => e.getBoundingClientRect().width);
  expect(w).toBeGreaterThanOrEqual(44);
  await gang(phone, "Obst").locator("[data-em]").click();
  await phone.$('#sh [data-pe="🍋"]').click();
  await expect(gang(phone, "Obst").locator(".gg .em")).toHaveText("🍋");
  await phone.page.evaluate(() => closeSheet());
  await phone.closed();
  await phone.synced();
  const b = await newPhone();
  await b.open("#secret=" + (await phone.secret()));
  await b.$("#nms").click();
  await b.has("Milch");
  expect(await b.page.evaluate(() => inhalt.stores[0].aisles[0])).toEqual({ id: "ob", name: "🍋 Obst" });
});

test("Kategorie am Griff ziehen, auch über den Rand des Fensters hinaus", async ({ phone }) => {
  await phone.start();
  await openAisles(phone);
  const before = await names(phone);
  const drag = async (n, to) => {
    const h = gang(phone, n).locator("[data-h]");
    await h.scrollIntoViewIfNeeded();
    const r = await h.boundingBox(),
      x = r.x + r.width / 2;
    await phone.page.mouse.move(x, r.y + r.height / 2);
    await phone.page.mouse.down();
    await phone.page.mouse.move(x, r.y + r.height / 2 + 12);
    await to(x, r.y + r.height / 2);
    await phone.page.mouse.up();
  };
  await drag(before[0], (x, y) => phone.page.mouse.move(x, y + 125, { steps: 6 }));
  expect((await names(phone)).slice(0, 4)).toEqual([before[1], before[2], before[0], before[3]]);
  /* Ziehen öffnet die Knöpfe nicht, und der Stand wird übertragen */
  await expect(phone.$("#sh .gt")).toHaveCount(0);
  await phone.synced();
  const end = phone.page.viewportSize().height - 5;
  await drag(before[1], async x => {
    await phone.page.mouse.move(x, end, { steps: 6 });
    await expect
      .poll(() => phone.page.evaluate(() => $("gl").lastElementChild.classList.contains("dr")), { timeout: 8000 })
      .toBe(true);
  });
  expect((await names(phone)).at(-1)).toBe(before[1]);
  expect([...(await names(phone))].sort()).toEqual([...before].sort());
});

test("Geschäft im Eingabefeld wählen", async ({ phone }) => {
  await phone.start(["REWE", "dm"]);
  await expect(phone.$("#tg")).toBeHidden();
  await expect(phone.$("#tb")).toHaveAccessibleName("Geschäft: REWE. Ändern");
  await phone.add("Milch");
  await phone.$("#in").focus();
  await phone.$("#tb").click();
  await expect(phone.$("#in")).toBeFocused();
  await phone.$("#tg [data-t]").filter({ hasText: "dm" }).click();
  await expect(phone.$("#tg")).toBeHidden();
  await expect(phone.$("#tb")).toHaveText("dm");
  await phone.add("Seife");
  expect(await phone.page.evaluate(() => inhalt.items.map(i => i.n + "|" + geschaeftMit(i.s).name))).toEqual([
    "Milch|REWE",
    "Seife|dm",
  ]);
  /* Ein Tipp daneben schließt die Auswahl, der Reiter oben wählt mit */
  await phone.$("#tb").click();
  await expect(phone.$("#tg")).toBeVisible();
  await phone.$("#prog").evaluate(e => e.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
  await expect(phone.$("#tg")).toBeHidden();
  await phone.$("#tabs .tab").filter({ hasText: "REWE" }).click();
  await expect(phone.$("#tb")).toHaveText("REWE");
});

test("Link senden: Teilen-Menü des Handys, sonst Zwischenablage", async ({ phone }) => {
  await phone.page.addInitScript(() => {
    window.sent = [];
    navigator.share = async x => {
      sent.push(x);
    };
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async x => {
          sent.push(x);
        },
      },
    });
  });
  await phone.start();
  await phone.$("#shr").click();
  await phone.$("#nms").click();
  await phone.$("#gqr").click();
  await phone.$('[data-ga="0"]').click();
  await phone.$("#lks").click();
  const sent = () => phone.page.evaluate(() => window.sent),
    url = phone.page.url();
  await expect.poll(async () => (await sent()).length).toBe(1);
  expect((await sent())[0].url).toBe(url);
  await phone.page.evaluate(() => {
    navigator.share = undefined;
  });
  await phone.$("#lks").click();
  await expect(phone.$("#ts")).toContainText("Link kopiert");
  expect((await sent())[1]).toBe(url);
});

test("Kategorien mit Emoji und Namen, ohne Kategorien eine schlichte Liste mit Neuem oben", async ({ phone }) => {
  await phone.start();
  for (const n of ["Milch", "Bananen", "Äpfel", "Käse"]) await phone.add(n);
  await expect(phone.$("#list .gn")).toHaveText(["🍎Obst", "🧀Milch, Käse & Eier"]);
  await phone.$("#gear").click();
  await phone.$("#ms").click();
  await phone.$(".lad").click();
  await phone.$("#tya").click();
  await phone.$(".tyo").click();
  await expect(phone.$(".lty")).toContainText("Typ: Ohne Kategorien");
  await expect(phone.$("#ts")).toContainText("schlichte Liste");
  await phone.$("#zu").click();
  await phone.closed();
  await expect(phone.$("#list .gn")).toHaveCount(0);
  await expect(phone.$("#list .ck")).toHaveCount(4);
  expect(await phone.$("#list .ck").evaluateAll(l => l.map(e => e.getAttribute("aria-label")))).toEqual([
    "Käse",
    "Äpfel",
    "Bananen",
    "Milch",
  ]);
  await phone.synced();
});

test("Neues Geschäft: Vorschlag ab drei Buchstaben, auch vertippt, sein Typ springt nach vorn", async ({ phone }) => {
  await phone.start();
  await phone.$("#gear").click();
  await phone.$("#ms").click();
  await phone.$("#ns").click();
  await phone.$("#nsn").fill("Dekat");
  await phone.$("#nss").getByRole("button", { name: "Decathlon" }).click();
  await expect(phone.$("#nsn")).toHaveValue("Decathlon");
  await expect(phone.$(".tyg button").first()).toHaveText("👟Sportgeschäft");
  await expect(phone.$(".tyg button").first()).toHaveAttribute("aria-pressed", "true");
  /* Vier Felder in einer Zeile */
  const oben = await phone
    .$(".tyg button")
    .evaluateAll(l => l.slice(0, 5).map(e => Math.round(e.getBoundingClientRect().top)));
  expect(new Set(oben.slice(0, 4)).size).toBe(1);
  expect(oben[4]).toBeGreaterThan(oben[3]);
  await phone.$("#nsa").click();
  await expect(phone.$(".lad")).toHaveCount(2);
  await phone.$("#ns").click();
  await phone.$("#nsn").fill("Omas Kiste");
  await phone.$(".tyo").click();
  await phone.$("#nsa").click();
  expect(await phone.page.evaluate(() => inhalt.stores.map(s => [s.name, s.ty, s.s, s.aisles.length > 0]))).toEqual([
    ["REWE", "supermarkt", 1, true],
    ["Decathlon", "sport", 1, true],
    ["Omas Kiste", "-", 0, false],
  ]);
});

test("Geschäfte am Griff sortieren: Reihenfolge und Typ gelten für alle", async ({ phone, newPhone }) => {
  await phone.start(["REWE", "dm", "Lidl"]);
  await phone.synced();
  const b = await newPhone();
  await b.open("#secret=" + (await phone.secret()));
  await b.$("#nms").click();
  await b.closed();
  const namen = p => p.page.evaluate(() => inhalt.stores.map(s => s.name));
  await expect.poll(() => namen(b)).toHaveLength(3);
  await phone.$("#gear").click();
  await phone.$("#ms").click();
  const h = await phone.$(".gw .hd").first().boundingBox(),
    x = h.x + h.width / 2,
    y = h.y + h.height / 2;
  await phone.page.mouse.move(x, y);
  await phone.page.mouse.down();
  await phone.page.mouse.move(x, y + 12);
  await phone.page.mouse.move(x, y + 150, { steps: 8 });
  await phone.page.mouse.up();
  expect(await namen(phone)).toEqual(["dm", "Lidl", "REWE"]);
  await expect(phone.$("#tabs .tab")).toHaveText(["Alle", "dm", "Lidl", "REWE"]);
  /* Löschen steckt hinter dem Griff */
  await expect(phone.$('#gl [data-m="x"]')).toHaveCount(0);
  await phone.page.waitForTimeout(500); /* kurz nach dem Ziehen zählt ein Tipp nicht */
  await phone.$(".gw .hd").nth(1).click();
  await phone.$('#gl [data-m="x"]').click();
  expect(await namen(phone)).toEqual(["dm", "REWE"]);
  await phone.synced();
  await b.page.evaluate(() => sync());
  await expect.poll(() => namen(b)).toEqual(["dm", "REWE"]);
  expect(await b.page.evaluate(() => inhalt.stores.map(s => s.ty))).toEqual(["drogerie", "supermarkt"]);
});

test("Wieder einkaufen: Die App erkennt den Rhythmus, auch wenn andere einkaufen", async ({
  phone,
  newPhone,
  server,
}) => {
  server.uhr = false; /* Der Test stellt die Uhren vor */
  await phone.start(["REWE", "dm"]);
  await phone.add("Nudeln, Milch, Eier, Honig");
  await phone.synced();
  const b = await newPhone();
  await b.open("#secret=" + (await phone.secret()));
  await b.$("#nms").click();
  await b.closed();
  await b.has("Nudeln", "Milch", "Eier", "Honig");
  await b.synced();
  /* Vier Wochen lang jeden Samstag: Das andere Handy hakt ab und räumt auf, dieses gleicht nur ab */
  const spaeter = (p, tage) =>
    p.page.evaluate(t => {
      const n = (window.echteZeit = window.echteZeit || Date.now);
      Date.now = () => n() + t * 864e5;
    }, tage);
  for (const woche of [0, 1, 2, 3]) {
    for (const p of [phone, b]) await spaeter(p, woche * 7);
    await b.page.evaluate(w => {
      if (w) add("Milch, Eier");
      inhalt.items.filter(i => !i.x && !i.d && ["Milch", "Eier"].includes(i.n)).forEach(tick);
      geradeAbgehakt.clear();
      loeschen(imWagen());
    }, woche);
    await b.synced();
    await phone.page.evaluate(() => sync());
    await phone.has("Nudeln", "Honig");
    await expect(phone.$(".wd")).toHaveCount(0);
  }
  await phone.synced();
  await spaeter(phone, 4 * 7);
  await phone.page.evaluate(() => render());
  await expect(phone.$(".wd")).toContainText("Kaufst du etwa jede Woche.");
  await expect(phone.$(".wd div button")).toHaveText(["+ Eier", "+ Milch"], { useInnerText: true });
  /* Antippen trägt ins gewohnte Geschäft ein, auch wenn gerade ein anderes gewählt ist */
  await phone.$("#tb").click();
  await phone.$("#tg button").last().click();
  await phone.$(".wd").getByRole("button", { name: "Milch" }).click();
  await phone.has("Nudeln", "Honig", "Milch");
  expect(await phone.page.evaluate(() => geschaeftMit(inhalt.items.find(i => i.n === "Milch" && !i.x).s).name)).toBe(
    "REWE",
  );
  await expect(phone.$(".wd div button")).toHaveText(["+ Eier"]);
  /* Heute nicht: bleibt auch nach dem Neuladen weg */
  await phone.$("#wdx").click();
  await expect(phone.$(".wd")).toHaveCount(0);
  /* Der Rhythmus bleibt auf dem Gerät */
  expect(
    await phone.page.evaluate(() =>
      outbox({ liste, inhalt, gedaechtnis: newSY() }).some(x => JSON.stringify(x).includes("kauf")),
    ),
  ).toBe(false);
  /* Versehentlich abgehakt und gleich zurückgenommen zählt nicht */
  const zahl = () => phone.page.evaluate(() => (inhalt.kauf.nudeln || []).length);
  await phone.row("Nudeln").locator(".ck").click();
  expect(await zahl()).toBe(3);
  await phone.row("Nudeln").locator(".ck").click();
  expect(await zahl()).toBe(0);
});

test("Gleich nach dem Start eingetragen: Erst mit dem Katalog steht fest, was unbekannt ist", async ({ phone }) => {
  await phone.start();
  await phone.closed();
  await phone.synced();
  let los;
  const warten = new Promise(f => (los = f));
  await phone.page.route("**/katalog.json", async r => {
    await warten;
    await r.continue();
  });
  await phone.neuLaden();
  await expect(phone.$("#lnt")).toBeVisible();
  await phone.add("Tee, Dingsbums");
  await phone.has("Tee", "Dingsbums");
  await expect(phone.$(".kw")).toHaveCount(0);
  los();
  await expect(phone.row("Dingsbums").locator(".kw")).toBeVisible();
  await expect(phone.$(".kw")).toHaveCount(1);
});
test("Verstehen: Tippfehler, Doppeltes und Produkte ohne Komma, jeweils mit Rückgängig", async ({ phone }) => {
  await phone.start();
  const namen = () => phone.page.evaluate(() => inhalt.items.filter(i => !i.x).map(i => [i.n, i.q || ""].join("|")));
  await phone.add("Brokolli");
  await expect(phone.$("#ts")).toContainText("„Brokolli“ als „Brokkoli“ eingetragen");
  expect(await namen()).toEqual(["Brokkoli|"]);
  await phone.$("#ts button").click();
  expect(await namen()).toEqual(["Brokolli|"]);
  /* Einmal zurückgenommen, bleibt es so, wie es getippt ist */
  await phone.add("Brokolli");
  expect(await namen()).toEqual(["Brokolli|2"]);
  /* Karotten sind Möhren, egal wie die Menge geschrieben ist */
  await phone.page.evaluate(() => loeschen(inhalt.items.slice()));
  await phone.add("Möhren 500 g");
  await phone.add("Karotten 500g");
  await expect(phone.$("#ts")).toContainText("„Möhren“ steht schon da. Neue Menge: 1 kg");
  await phone.add("Karotten");
  expect(await namen()).toEqual(["Möhren|1 kg + 1"]);
  /* Zwei Produkte trennt die App gleich */
  await phone.page.evaluate(() => loeschen(inhalt.items.slice()));
  await phone.add("Milch und Brot");
  await expect(phone.$("#ts")).toContainText("2 Produkte eingetragen");
  expect(await namen()).toEqual(["Milch|", "Brot|"]);
  await phone.$("#ts button").click();
  expect(await namen()).toEqual(["Milch und Brot|"]);
  /* Ab drei zeigt sie erst, was sie verstanden hat */
  await phone.page.evaluate(() => loeschen(inhalt.items.slice()));
  await phone.add("Milch 5 Äpfel Brot");
  await expect(phone.$("#sh h2")).toHaveText("3 Produkte erkannt");
  await phone.$("#pgo").click();
  await phone.closed();
  expect(await namen()).toEqual(["Milch|", "Äpfel|5", "Brot|"]);
  await phone.add("Butter Käse Wurst");
  await phone.$("#pwg").click();
  await phone.closed();
  expect((await namen()).at(-1)).toBe("Butter Käse Wurst|");
});
