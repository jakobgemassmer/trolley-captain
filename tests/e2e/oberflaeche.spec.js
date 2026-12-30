const { test, expect } = require("./helfer");

test("Zurück und Escape schließen Fenster, nicht die App", async ({ phone }) => {
  await phone.start();
  await phone.add("Milch");
  await phone.$("#gear").click();
  await phone.page.waitForTimeout(200);
  await phone.page.goBack();
  await phone.closed();
  await expect(phone.$("#lnt")).toBeVisible();
  await expect(phone.$("#sh")).toBeHidden();
  await phone.$("#gear").click();
  expect(await phone.$("#list").evaluate(e => e.inert)).toBe(true);
  await phone.page.keyboard.press("Escape");
  await phone.closed();
  await expect(phone.$("#gear")).toBeFocused();
  expect(new URL(phone.page.url()).hash).toBe("#secret=" + (await phone.secret()));
});

test("Unterseiten: Pfeil, Zurück-Geste und Escape gehen eine Ebene zurück, das x schließt alles", async ({ phone }) => {
  await phone.start();
  const titel = phone.$("#sh .ko h2"),
    tief = async () => {
      await phone.$("#gear").click();
      await phone.$("#ms").click();
      await phone.$(".lad").click();
      await phone.$("#na").click();
      await expect(titel).toHaveText("Neue Kategorie");
    };
  await tief();
  await phone.$("#zr").click();
  await expect(titel).toHaveText("Geschäft");
  await phone.page.waitForTimeout(150);
  /* Zweimal zurück, ohne dazwischen etwas anzutippen */
  await phone.page.goBack();
  await expect(titel).toHaveText("Geschäfte");
  await phone.page.goBack();
  await expect(titel).toHaveText("Einstellungen");
  await expect(phone.$("#zr")).toHaveCount(0);
  await phone.page.goBack();
  await phone.closed();
  await expect(phone.$("#lnt")).toBeVisible();
  await tief();
  await phone.page.keyboard.press("Escape");
  await expect(titel).toHaveText("Geschäft");
  await phone.$("#zu").click();
  await phone.closed();
  /* Danach ist auch der Verlauf wieder am Anfang */
  await phone.page.waitForTimeout(150);
  expect(await phone.page.evaluate(() => [eintraege, history.state && history.state.tc])).toEqual([0, null]);
  await tief();
});

test("Wolke zeigt den Abgleich, mit rotem X ohne Verbindung", async ({ phone, server }) => {
  await phone.start();
  const cloud = phone.$("#cl"),
    cross = phone.$("#cl svg");
  await expect(cloud).toBeVisible();
  await expect(cross).toBeHidden();
  await expect(phone.$("header")).not.toContainText("synchron");
  await cloud.click();
  await expect(phone.$("#ts")).toContainText("Alles gespeichert");
  server.offline = true;
  await phone.add("Milch");
  await expect(cross).toBeVisible();
  await expect(cloud).toHaveAccessibleName(/Keine Verbindung/);
  await cloud.click();
  server.offline = false;
  await phone.$("#ts").getByRole("button", { name: "Neu versuchen" }).click();
  await expect(cross).toBeHidden();
  await phone.synced();
  await phone.page.evaluate(() => dispatchEvent(new Event("offline")));
  await expect(cross).toBeVisible();
});

test("Geschäft löschen ist umkehrbar", async ({ phone }) => {
  await phone.start(["REWE", "dm"]);
  await phone.$("#gear").click();
  await phone.$("#ms").click();
  await phone.$(".gw .hd").nth(1).click();
  await phone.$('.gw [data-m="x"]').click();
  await expect(phone.$(".lad")).toHaveCount(1);
  await phone.$("#ts button").click();
  await expect(phone.$(".lad")).toHaveCount(2);
});

for (const [name, o] of [
  ["schmales Handy", { viewport: { width: 320, height: 640 } }],
  ["großer Bildschirm @chromium", { viewport: { width: 1100, height: 800 } }],
])
  test("Nichts läuft seitlich über: " + name, async ({ newPhone }) => {
    const p = await newPhone(o);
    await p.open();
    await p.$("#mk").click();
    await p.$('[data-ob="REWE"]').click();
    await p.$("#obk").click();
    await expect(p.$("#co")).toBeVisible();
    const fits = () =>
      p.page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth && $("sh").scrollWidth <= $("sh").clientWidth,
      );
    expect(await fits()).toBe(true);
    await p.$("#cok").click();
    await p.add("Tiefgekühlte Himbeer-Joghurt-Schnitten Familienpackung 2 Pck, Milch");
    await p.add("Milch");
    await expect(p.$("#ts")).toContainText("Neue Menge: 2");
    expect(await fits()).toBe(true);
    await p.row("Milch").locator(".mo").click();
    expect(await fits()).toBe(true);
    await p.$("#xf").click();
    await p.$("#shr").click();
    expect(await fits()).toBe(true);
    await p.page.keyboard.press("Escape");
    await p.closed();
    await p.$("#gear").click();
    expect(await fits()).toBe(true);
    await p.$("#ab").click();
    expect(await fits()).toBe(true);
    await p.$("#abd").click();
    expect(await fits()).toBe(true);
  });

test("Einstellungen: Geschäfte, Name und Datenschutz an einem Ort", async ({ phone }) => {
  await phone.start(["REWE", "dm"]);
  await phone.$("#gear").click();
  const sh = phone.$("#sh");
  await expect(sh.getByRole("heading")).toHaveText("Einstellungen");
  await expect(phone.$("#ms")).toContainText("REWE, dm");
  await phone.$("#me").click();
  await expect(phone.$("#mn")).toContainText("Noch kein Name");
  await phone.$("#mn").click();
  await phone.name("Jona");
  await expect(phone.$("#mn")).toContainText("Jona");
  await phone.$("#zr").click();
  await phone.$("#inst").click();
  await expect(sh.getByRole("heading")).toHaveText(/^(Als App installieren|So kommt die App auf dein iPhone)$/);
  await phone.page.keyboard.press("Escape");
  await phone.closed();
  await phone.$("#gear").click();
  await phone.$("#ms").click();
  await expect(phone.$(".lad")).toHaveCount(2);
  await phone.$("#zu").click();
  await phone.closed();
});

test("Über & Datenschutz ist auch ohne Liste erreichbar @chromium", async ({ phone }) => {
  await phone.open();
  await phone.$("#abs").click();
  const sh = phone.$("#sh"),
    mail = "mailto:gemassmer.apps@gmail.com";
  for (const t of [
    "Verschlüsselt",
    "Supabase in Irland",
    "IP-Adresse",
    "Wer dahintersteckt",
    "Open-Source-Projekt auf GitHub, Lizenz: AGPL-3.0",
  ])
    await expect(sh).toContainText(t);
  await expect(phone.$("#abm")).toHaveAttribute("href", mail);
  await expect(phone.$("#abg")).toHaveAttribute("href", "https://github.com/jakobgemassmer/trolley-captain");
  await expect(phone.$("#abg")).toHaveAttribute("rel", /noopener/);
  await phone.$("#abd").click();
  await expect(sh.getByRole("heading")).toContainText(["Datenschutzerklärung", "Verantwortlich"]);
  expect(await sh.evaluate(e => e.scrollTop)).toBe(0);
  await expect(sh).toContainText("„Liste für alle löschen“");
  await expect(sh).toContainText("Safari");
  expect(await phone.$("#sh a").evaluateAll(l => l.map(a => a.getAttribute("href")))).toEqual([mail]);
  await phone.$("#zr").click();
  await expect(sh.getByRole("heading")).toHaveText("Über & Datenschutz");
  await phone.$("#zu").click();
  await phone.closed();
  await expect(phone.$("#mk")).toBeVisible();
});

test("Installieren auf Android öffnet den echten Dialog @chromium", async ({ newPhone }) => {
  const p = await newPhone({
    userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36",
  });
  await p.start();
  await p.$("#ibi").click();
  await expect(p.$("#sh")).toContainText("App installieren");
  await p.$("#ok").click();
  await p.closed();
  await p.page.evaluate(() => {
    const e = new Event("beforeinstallprompt");
    e.prompt = () => {
      window.__asked = 1;
    };
    e.userChoice = Promise.resolve({ outcome: "accepted" });
    dispatchEvent(e);
  });
  await p.$("#ibi").click();
  expect(await p.page.evaluate(() => window.__asked)).toBe(1);
  await expect(p.$("#ib")).toBeHidden();
});

test("Installieren auf dem iPhone: Anleitung, Listen kommen mit @webkit", async ({ newPhone, server }) => {
  const ua = {
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  };
  const p = await newPhone(ua);
  await p.start();
  await p.$("#ln").click();
  await p.$("#nl").click();
  await p.$("#nln").fill("WG");
  await p.$("#nlk").click();
  await expect(p.$("#lnt")).toHaveText("🛒 WG");
  await p.closed();
  await expect(p.$("#ib")).toBeHidden();
  await p.$("#siki").click();
  await expect(p.$("#sh")).toContainText("Zum Home-Bildschirm");
  const hash = new URL(p.page.url()).hash;
  expect(hash).toContain("also=");
  /* Dazu ein Paket mit allem, was sonst nur in Safari liegt */
  await expect.poll(() => new URL(p.page.url()).hash).toContain("umzug=");
  const mitPaket = new URL(p.page.url()).hash;
  await p.$("#ok").click();
  await p.closed();
  expect(p.page.url()).not.toMatch(/also=|umzug=/);
  const app = await newPhone(ua);
  await app.page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  await app.open(mitPaket);
  await expect.poll(() => app.page.evaluate(() => verzeichnis.l.length)).toBe(2);
  /* Die Startadresse der App bleibt gleich: Beim nächsten Start übernimmt sie nichts noch einmal */
  await expect.poll(() => app.page.evaluate(() => speicher.get("tc-took"))).toBe(mitPaket);
  await app.synced();
  await app.page.evaluate(() => leaveList());
  await server.ruhig();
  await app.page.goto("about:blank");
  await app.open(mitPaket);
  expect(await app.page.evaluate(() => verzeichnis.l.length)).toBe(1);
  await expect(app.$("#ib")).toBeHidden();
  await expect(app.$("#sik")).toBeHidden();
});

test("Liste sichern: Karte nur auf dem iPhone ohne App, bis der Link verschickt ist", async ({ newPhone }) => {
  const p = await newPhone({
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    }),
    card = p.$("#sik");
  await p.page.addInitScript(() => {
    window.sent = [];
    navigator.share = async x => {
      if (window.abort) throw new DOMException("nein", "AbortError");
      window.sent.push(x.url);
    };
  });
  await p.start();
  await expect(card).toContainText("Safari kann sie löschen");
  /* Abgebrochenes Teilen zählt nicht */
  await p.page.evaluate(() => {
    window.abort = true;
  });
  await p.$("#sikl").click();
  await expect(card).toBeVisible();
  await p.page.evaluate(() => {
    window.abort = false;
  });
  await p.$("#sikl").click();
  await expect(card).toBeHidden();
  expect(await p.page.evaluate(() => window.sent)).toEqual([new URL(p.page.url()).href]);
  /* Eine neue Liste ist noch nicht gesichert. Das x hält sieben Tage. */
  await p.$("#ln").click();
  await p.$("#nl").click();
  await p.$("#nln").fill("WG");
  await p.$("#nlk").click();
  await expect(p.$("#lnt")).toHaveText("🛒 WG");
  await p.closed();
  await expect(card).toBeVisible();
  await p.$("#sikx").click();
  await expect(card).toBeHidden();
  await p.page.evaluate(() => {
    sicherungMerken({ t: Date.now() - 8 * 864e5 });
  });
  await expect(card).toBeVisible();
});

test("Geteilte Liste über eingefügten Link öffnen", async ({ phone, newPhone }) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  const b = await newPhone();
  await b.open();
  await b.$("#opn").click();
  await b.$("#lk").fill("https://example.org/quatsch");
  await b.$("#jn").click();
  await expect(b.$("#ts")).toContainText("kein gültiger Listen-Link");
  await b.$("#lk").fill(new URL(phone.page.url()).href);
  await b.$("#jn").click();
  await b.$("#nms").click();
  await b.has("Milch");
});

/* Die Kamera wird nachgestellt, erkannt wird der QR-Code wirklich (jsQR). WebKit kann im Test keinen Videostrom aus
   einem Bild erzeugen, deshalb gibt es zusätzlich eine Fassung, die nur die einzelnen Kamerabilder ersetzt.
   Viele Android-Handys haben einen eigenen Scanner (BarcodeDetector). Er wird hier nachgestellt, jsQR darf dann gar nicht erst laden. */
function camera(mode) {
  delete window.BarcodeDetector;
  if (mode === "eingebaut")
    window.BarcodeDetector = class {
      static async getSupportedFormats() {
        return ["ean_13", "qr_code"];
      }
      constructor({ formats }) {
        if (formats.join() !== "qr_code") throw new Error("Falsches Format");
      }
      async detect(v) {
        if (!(v instanceof HTMLVideoElement) || !v.videoWidth) throw new Error("Kein Bild");
        window.__blicke = (window.__blicke || 0) + 1;
        /* Erst nichts, dann ein fremder Code, dann der richtige */
        return [[], [{ rawValue: "https://example.org" }], [{ rawValue: window.__qr }]][
          Math.min(window.__blicke, 3) - 1
        ];
      }
    };
  const c = document.createElement("canvas"),
    g = c.getContext("2d"),
    draw = CanvasRenderingContext2D.prototype.drawImage;
  c.width = c.height = 480;
  const paint = () => {
    const m = qrMatrix(window.__qr),
      k = Math.floor(420 / m.length);
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 480, 480);
    g.fillStyle = "#000";
    m.forEach((r, y) =>
      r.forEach((v, x) => {
        if (v) g.fillRect(30 + x * k, 30 + y * k, k, k);
      }),
    );
  };
  const getUserMedia = async () => {
    paint();
    if (mode !== "bilder") {
      setInterval(paint, 50);
      return c.captureStream(20);
    }
    return new MediaStream();
  };
  if (mode === "bilder") {
    for (const p of ["videoWidth", "videoHeight"])
      Object.defineProperty(HTMLVideoElement.prototype, p, { get: () => 480 });
    CanvasRenderingContext2D.prototype.drawImage = function (src, ...a) {
      return draw.call(this, src instanceof HTMLVideoElement ? c : src, ...a);
    };
  }
  if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = getUserMedia;
  else Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia } });
}
for (const [title, mode] of [
  ["QR-Code scannen @webkit", "bilder"],
  ["QR-Code aus dem Kamera-Video scannen @chromium", "strom"],
  ["QR-Code mit dem eingebauten Scanner von Android scannen @chromium", "eingebaut"],
])
  test(title, async ({ phone, newPhone }) => {
    await phone.start();
    await phone.add("Milch");
    await phone.synced();
    const sec = await phone.secret();
    const b = await newPhone();
    await b.page.addInitScript(camera, mode);
    await b.open();
    await b.page.evaluate(s => {
      window.__qr = location.origin + location.pathname + "#secret=" + s;
    }, sec);
    await b.$("#opn").click();
    await expect(b.$("#nmi")).toBeVisible({ timeout: 15_000 });
    expect(await b.secret()).toBe(sec);
    expect(await b.page.evaluate(() => scanner.st)).toBe(null);
    expect(await b.page.evaluate(() => !!window.jsQR)).toBe(mode !== "eingebaut");
    await b.$("#nms").click();
    await b.has("Milch");
  });

test("Ohne Kamera-Erlaubnis bleibt das Einfügen des Links", async ({ phone }) => {
  await phone.page.addInitScript(() => {
    const getUserMedia = () => Promise.reject(new DOMException("nein", "NotAllowedError"));
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = getUserMedia;
    else Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia } });
  });
  await phone.open();
  await phone.$("#opn").click();
  await expect(phone.$("#scm")).toContainText("Füge stattdessen den Link ein");
  await expect(phone.$("#lk")).toBeVisible();
});

test("Kompakte Liste: viele Produkte im Bild, gut zu treffen, Kategorien ganz lesbar, kein Zoom auf dem iPhone", async ({
  newPhone,
}) => {
  const p = await newPhone({ viewport: { width: 390, height: 800 } });
  await p.start(["REWE", "dm"]);
  /* Auf dem iPhone steht dort die Karte „Liste sichern“ statt des Banners */
  await p.$("#ibx:visible, #sikx:visible").click();
  await p.add("Bananen, Äpfel, Trauben, Brot, Brötchen, Tomaten, Gurke, Paprika, Zwiebeln, Kartoffeln, Milch, Butter");
  await expect(p.$("#list .sw")).toHaveCount(12);
  await p.page.evaluate(() => scrollTo(0, 0));
  const visible = () =>
    p.page.evaluate(() => {
      const y = document.querySelector(".bar").getBoundingClientRect().top;
      return [...document.querySelectorAll("#list .sw")].filter(e => e.getBoundingClientRect().bottom <= y).length;
    });
  /* Mit den Namen der Kategorien passt etwas weniger ins Bild */
  await expect.poll(visible).toBeGreaterThanOrEqual(8);
  for (const s of ["#list .it", "#list .mo", "#gear", "#shr", "#add"])
    expect((await p.$(s).first().boundingBox()).height, s).toBeGreaterThanOrEqual(44);
  const inputs = () =>
    p.page.evaluate(() =>
      [...document.querySelectorAll("input")]
        .filter(e => parseFloat(getComputedStyle(e).fontSize) < 16)
        .map(e => e.id || e.className),
    );
  expect(await inputs()).toEqual([]);
  await p.row("Milch").locator(".mo").click();
  expect(await inputs()).toEqual([]);
  await p.$("#xf").click();
  await p.$("#gear").click();
  await p.$("#ms").click();
  expect(await inputs()).toEqual([]);
  await p.$(".lad").first().click();
  await expect(p.$(".gg input").first()).toBeVisible();
  expect(await inputs()).toEqual([]);
  expect(
    await p.$(".gg input").evaluateAll(l => l.filter(i => i.scrollWidth > i.clientWidth + 1).map(i => i.value)),
  ).toEqual([]);
  await p.$("#zr").click();
  await p.page.evaluate(() => {
    offenesGeschaeft = inhalt.stores[0].id;
    typSetzen("-");
  });
  await p.$("#zu").click();
  await p.closed();
  await p.page.evaluate(() => scrollTo(0, 0));
  await expect.poll(visible).toBeGreaterThanOrEqual(9);
});

test("Modus: folgt dem System, bis man Hell oder Dunkel wählt", async ({ newPhone }) => {
  const p = await newPhone({ colorScheme: "dark" });
  const zeigt = async (dunkel, farbe) => {
    await expect.poll(() => p.page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(farbe);
    expect(await p.page.evaluate(() => document.querySelector("meta[name=theme-color]").content)).toBe(
      dunkel ? "#0f1411" : "#f3f5f1",
    );
    expect(await p.page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe(
      dunkel ? "dark" : "light",
    );
  };
  const DUNKEL = "rgb(15, 20, 17)",
    HELL = "rgb(243, 245, 241)";
  await p.start();
  await zeigt(true, DUNKEL);
  await p.page.emulateMedia({ colorScheme: "light" });
  await zeigt(false, HELL);
  await p.$("#gear").click();
  await p.$("#me").click();
  const wahl = n => p.$("#sh").getByRole("radio", { name: n });
  await expect(wahl("System")).toBeChecked();
  await wahl("Dunkel").click();
  await expect(wahl("Dunkel")).toBeChecked();
  await expect(wahl("Dunkel")).toBeFocused();
  await zeigt(true, DUNKEL);
  await p.page.reload();
  await zeigt(true, DUNKEL);
  await p.$("#gear").click();
  await p.$("#me").click();
  await wahl("Hell").click();
  await p.page.emulateMedia({ colorScheme: "dark" });
  await zeigt(false, HELL);
  await wahl("System").click();
  await zeigt(true, DUNKEL);
});
test("Startbildschirm der installierten App: Beschreibung passend zum System @chromium", async ({ newPhone }) => {
  for (const [colorScheme, farbe] of [
    ["light", "#f3f5f1"],
    ["dark", "#0f1411"],
  ]) {
    const p = await newPhone({ colorScheme });
    await p.open();
    const m = await p.page.evaluate(async () =>
      (await fetch(document.querySelector("link[rel=manifest]").href)).json(),
    );
    expect([m.background_color, m.theme_color]).toEqual([farbe, farbe]);
  }
});

/* Automatische Prüfung mit axe: Kontrast, Beschriftung, Rollen, Reihenfolge der Überschriften */
const AXE = require("fs").readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
for (const scheme of ["light", "dark"])
  test(`Barrierefrei in allen Fenstern (${scheme}) @chromium`, async ({ newPhone }) => {
    const p = await newPhone({ colorScheme: scheme, reducedMotion: "reduce" }),
      bad = [];
    const check = async where => {
      await p.page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => {}))));
      for (const v of await p.page.evaluate(() =>
        axe
          .run(document, { resultTypes: ["violations"] })
          .then(r => r.violations.map(v => v.id + ": " + v.nodes.map(n => n.target).join(" "))),
      ))
        bad.push(where + " – " + v);
    };
    await p.open();
    await p.page.evaluate(AXE);
    await check("Start");
    await p.start(["REWE", "dm"]);
    await p.page.evaluate(AXE);
    await p.page.evaluate(() => {
      const s = inhalt.stores[0];
      s.s = 1;
      s.aisles = kategorienVon("supermarkt");
      sorted(s);
      save();
      render();
    });
    await p.add("Milch 2, Bananen, Brot viel");
    await p.row("Brot").locator(".ck").click();
    await check("Liste");
    await p.$("#tb").click();
    await p.page.evaluate(() => {
      $("sik").hidden = false;
    });
    await check("Geschäft und Karte");
    await p.$("#tb").click();
    await p.row("Milch").locator(".mo").click();
    await p.$("#xg2").click();
    await check("Produkt offen");
    await p.$("#xf").click();
    await p.page.evaluate(() => {
      inhalt.items.forEach(i => {
        i.d = true;
      });
      laufwegVon(inhalt.stores[0]).l = [
        ["mi", "ob"],
        ["mi", "ob"],
        ["mi", "ob"],
      ];
      render();
    });
    await check("Alles im Wagen");
    await p.page.evaluate(() => {
      for (const n of ["Tee", "Honig"])
        [21, 14, 7].forEach(t => kaufMerken(inhalt.kauf, n, inhalt.stores[0].id, now() - t * 864e5));
      inhalt.items.forEach(i => {
        i.dt = now() - 864e5;
      });
      render();
    });
    await expect(p.$(".wd div button")).toHaveCount(2);
    await check("Wieder einkaufen");
    for (const f of [
      "menuSheet()",
      "aboutSheet()",
      "privacySheet()",
      "geschaefteSheet()",
      "ladenSheet(inhalt.stores[0].id)",
      "TIPP.lnb()",
      "typSheet()",
      "neuesGeschaeftSheet()",
      "ladenSheet(inhalt.stores[0].id)",
      'TIPP[".em"](0,$("gl").querySelector("[data-em]"))',
      'TIPP[".h"](0,$("gl").querySelector("[data-h]"))',
      "newAisleSheet()",
      "listSheet()",
      "newListSheet()",
      "umbenennenSheet(aktuell)",
      "nameSheet(personenSheet)",
      "personenSheet()",
      "qrSheet()",
      "moveSheet()",
      "renewSheet()",
      "leaveSheet()",
      "deleteSheet()",
      "scanSheet()",
      "geschaefteFrageSheet()",
      'closeSheet(),speicher.set(SPEICHERNAMEN.gerettet,[{k:"x",n:"Alt",inhalt:{v:4,items:[{id:"i1",n:"Tee",q:"2",t:1}]}}]),restZeigen=true,restSheet()',
      'pasteSheet(zeilen("2 Eier\\nMilch"))',
    ]) {
      await p.page.evaluate(f + ";0");
      await expect(p.$("#sh h2")).toBeVisible();
      await check(f);
    }
    expect(bad).toEqual([]);
  });
