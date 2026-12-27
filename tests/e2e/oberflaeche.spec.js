const { test, expect } = require("./helfer");

test("Zurück und Escape schließen Fenster, nicht die App", async ({ phone }) => {
  await phone.start(); await phone.add("Milch");
  await phone.$("#gear").click(); await phone.page.waitForTimeout(200); await phone.page.goBack(); await phone.closed(); await expect(phone.$("#lnt")).toBeVisible();
  await expect(phone.$("#sh")).toBeHidden();
  await phone.$("#gear").click(); expect(await phone.$("#list").evaluate(e => e.inert)).toBe(true);
  await phone.page.keyboard.press("Escape"); await phone.closed(); await expect(phone.$("#gear")).toBeFocused();
  expect(new URL(phone.page.url()).hash).toBe("#secret=" + await phone.secret());
});

test("Wolke zeigt den Abgleich, mit rotem X ohne Verbindung", async ({ phone, server }) => {
  await phone.start(); const cloud = phone.$("#cl"), cross = phone.$("#cl svg");
  await expect(cloud).toBeVisible(); await expect(cross).toBeHidden(); await expect(phone.$("header")).not.toContainText("synchron");
  await cloud.click(); await expect(phone.$("#ts")).toContainText("Alles gespeichert");
  server.offline = true; await phone.add("Milch"); await expect(cross).toBeVisible(); await expect(cloud).toHaveAccessibleName(/Keine Verbindung/);
  await cloud.click(); server.offline = false; await phone.$("#ts").getByRole("button", { name: "Neu versuchen" }).click();
  await expect(cross).toBeHidden(); await phone.synced();
  await phone.page.evaluate(() => dispatchEvent(new Event("offline"))); await expect(cross).toBeVisible();
});

test("Geschäft löschen ist umkehrbar", async ({ phone }) => {
  await phone.start(["REWE", "dm"]); await phone.$("#gear").click(); await phone.$("#ms").click(); await phone.$('.sr [data-m="x"]').nth(1).click();
  await expect(phone.$(".sr")).toHaveCount(1); await phone.$("#ts button").click(); await expect(phone.$(".sr")).toHaveCount(2);
});

test("Gang-Namen sind beim Bearbeiten ganz lesbar", async ({ phone }) => {
  await phone.start(); await phone.$("#gear").click(); await phone.$("#ms").click(); await phone.$(".sr [data-g]").first().click(); await expect(phone.$(".gg input").first()).toBeVisible();
  expect(await phone.$(".gg input").evaluateAll(l => l.filter(i => i.scrollWidth > i.clientWidth + 1).map(i => i.value))).toEqual([]);
});

for (const [name, o] of [["schmales Handy", { viewport: { width: 320, height: 640 } }], ["Dunkelmodus", { colorScheme: "dark" }], ["großer Bildschirm", { viewport: { width: 1100, height: 800 } }]])
  test("Nichts läuft seitlich über, Hinweise in App-Grün: " + name, async ({ newPhone }) => {
    const p = await newPhone(o); await p.open(); await p.$("#mk").click(); await p.$('[data-ob="REWE"]').click(); await p.$("#obk").click(); await expect(p.$("#co")).toBeVisible();
    const fits = () => p.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && $("sh").scrollWidth <= $("sh").clientWidth);
    expect(await fits()).toBe(true); await p.$("#cok").click();
    await p.add("Tiefgekühlte Himbeer-Joghurt-Schnitten Familienpackung 2 Pck, Milch"); await p.add("Milch"); await expect(p.$("#ts")).toContainText("Neue Menge: 2"); expect(await fits()).toBe(true);
    const [green, toast, bubble] = await p.page.evaluate(() => ["#add", "#ts", "#co"].map(q => getComputedStyle(document.querySelector(q)).backgroundColor)); expect(toast).toBe(green); expect(bubble).toBe(green);
    await p.row("Milch").locator(".mo").click(); expect(await fits()).toBe(true); await p.$("#xf").click(); await p.$("#shr").click(); expect(await fits()).toBe(true);
    await p.page.keyboard.press("Escape"); await p.closed(); await p.$("#gear").click(); expect(await fits()).toBe(true); await p.$("#ab").click(); expect(await fits()).toBe(true); await p.$("#abd").click(); expect(await fits()).toBe(true);
  });

test("Einstellungen: Geschäfte, Name und Datenschutz an einem Ort", async ({ phone }) => {
  await phone.start(["REWE", "dm"]); await phone.$("#gear").click(); const sh = phone.$("#sh");
  await expect(sh.getByRole("heading")).toHaveText("Einstellungen"); await expect(phone.$("#ms")).toContainText("REWE, dm"); await expect(phone.$("#mn")).toContainText("Noch kein Name");
  await phone.$("#mn").click(); await phone.name("Jona"); await expect(phone.$("#mn")).toContainText("Jona");
  await phone.$("#inst").click(); await expect(sh.getByRole("heading")).toHaveText(/^(Als App installieren|So kommt die App auf dein iPhone)$/); await phone.page.keyboard.press("Escape"); await phone.closed();
  await phone.$("#gear").click(); await phone.$("#ms").click(); await expect(phone.$(".sr")).toHaveCount(2); await phone.$("#ok").click(); await phone.closed();
});

test("Über & Datenschutz ist auch ohne Liste erreichbar", async ({ phone }) => {
  await phone.open(); await phone.$("#abs").click(); const sh = phone.$("#sh"), mail = "mailto:gemassmer.apps@gmail.com";
  for (const t of ["Verschlüsselt", "Supabase in Irland", "IP-Adresse", "Wer dahintersteckt", "Open-Source-Projekt auf GitHub, Lizenz: AGPL-3.0"]) await expect(sh).toContainText(t);
  await expect(phone.$("#abm")).toHaveAttribute("href", mail); await expect(phone.$("#abg")).toHaveAttribute("href", "https://github.com/jakobgemassmer/trolley-captain"); await expect(phone.$("#abg")).toHaveAttribute("rel", /noopener/);
  await phone.$("#abd").click(); await expect(sh.locator("h3")).toHaveText(["Verantwortlich", "Kurz gesagt", "Auf deinem Gerät", "Abgleich", "Teilen", "Hosting", "Speicherdauer", "Rechtsgrundlage", "Deine Rechte"]);
  expect(await sh.evaluate(e => e.scrollTop)).toBe(0); await expect(phone.$("#abx")).toHaveCount(0);
  expect(await phone.$("#sh a").evaluateAll(l => l.map(a => a.getAttribute("href")))).toEqual([mail]);
  await phone.$("#abk").click(); await expect(sh.getByRole("heading")).toHaveText("Über & Datenschutz"); await phone.$("#ok").click(); await phone.closed(); await expect(phone.$("#mk")).toBeVisible();
});

test("Löschung per Mail nennt die Kennung der Liste, nie den Schlüssel", async ({ phone }) => {
  await phone.start(); await phone.add("Milch"); await phone.$("#gear").click(); await phone.$("#ab").click(); await phone.$("#abd").click();
  const [href, id, sec] = await phone.page.evaluate(() => [$("abx").href, L.id, L.sec]), url = new URL(href);
  expect(url.protocol + url.pathname).toBe("mailto:gemassmer.apps@gmail.com"); expect(url.searchParams.get("body")).toContain("Kennung: " + id);
  expect(decodeURIComponent(href)).not.toContain(sec); expect(href).not.toContain("secret");
});

test("Installieren auf Android öffnet den echten Dialog", async ({ newPhone }) => {
  const p = await newPhone({ userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36" }); await p.start();
  await p.$("#ibi").click(); await expect(p.$("#sh")).toContainText("App installieren"); await p.$("#ok").click(); await p.closed();
  await p.page.evaluate(() => { const e = new Event("beforeinstallprompt"); e.prompt = () => { window.__asked = 1 }; e.userChoice = Promise.resolve({ outcome: "accepted" }); dispatchEvent(e) });
  await p.$("#ibi").click(); expect(await p.page.evaluate(() => __asked)).toBe(1); await expect(p.$("#ib")).toBeHidden();
});

test("Installieren auf dem iPhone: Anleitung, Listen kommen mit", async ({ newPhone }) => {
  const ua = { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" };
  const p = await newPhone(ua); await p.start(); await p.$("#ln").click(); await p.$("#nl").click(); await p.$("#nln").fill("WG"); await p.$("#nlk").click(); await expect(p.$("#lnt")).toHaveText("🛒 WG"); await p.closed();
  await p.$("#ibi").click(); await expect(p.$("#sh")).toContainText("Zum Home-Bildschirm"); const hash = new URL(p.page.url()).hash; expect(hash).toContain("also=");
  await p.$("#ok").click(); await p.closed(); expect(p.page.url()).not.toContain("also=");
  const app = await newPhone(ua); await app.page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  await app.open(hash); expect(await app.page.evaluate(() => LX.l.length)).toBe(2); await expect(app.$("#ib")).toBeHidden();
});

test("Geteilte Liste über eingefügten Link öffnen", async ({ phone, newPhone }) => {
  await phone.start(); await phone.add("Milch"); await phone.synced();
  const b = await newPhone(); await b.open(); await b.$("#opn").click(); await b.$("#lk").fill("https://example.org/quatsch"); await b.$("#jn").click(); await expect(b.$("#ts")).toContainText("kein gültiger Listen-Link");
  await b.$("#lk").fill(new URL(phone.page.url()).href); await b.$("#jn").click(); await b.$("#nms").click(); await b.has("Milch");
});

/* Die Kamera wird nachgestellt, erkannt wird der QR-Code wirklich (jsQR). WebKit kann im Test keinen Videostrom aus
   einem Bild erzeugen, deshalb gibt es zusätzlich eine Fassung, die nur die einzelnen Kamerabilder ersetzt. */
function camera(mode) {
  delete window.BarcodeDetector;
  const c = document.createElement("canvas"), g = c.getContext("2d"), draw = CanvasRenderingContext2D.prototype.drawImage; c.width = c.height = 480;
  const paint = () => { const m = qrMatrix(window.__qr), k = Math.floor(420 / m.length); g.fillStyle = "#fff"; g.fillRect(0, 0, 480, 480); g.fillStyle = "#000"; m.forEach((r, y) => r.forEach((v, x) => { if (v) g.fillRect(30 + x * k, 30 + y * k, k, k) })) };
  const getUserMedia = async () => { paint(); if (mode === "strom") { setInterval(paint, 50); return c.captureStream(20) } return new MediaStream() };
  if (mode === "bilder") {
    for (const p of ["videoWidth", "videoHeight"]) Object.defineProperty(HTMLVideoElement.prototype, p, { get: () => 480 });
    CanvasRenderingContext2D.prototype.drawImage = function (src, ...a) { return draw.call(this, src instanceof HTMLVideoElement ? c : src, ...a) };
  }
  if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = getUserMedia; else Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia } });
}
for (const [title, mode] of [["QR-Code scannen", "bilder"], ["QR-Code aus dem Kamera-Video scannen @chromium", "strom"]])
  test(title, async ({ phone, newPhone }) => {
    await phone.start(); await phone.add("Milch"); await phone.synced(); const sec = await phone.secret();
    const b = await newPhone(); await b.page.addInitScript(camera, mode); await b.open(); await b.page.evaluate(s => { window.__qr = location.origin + location.pathname + "#secret=" + s }, sec);
    await b.$("#opn").click(); await expect(b.$("#nmi")).toBeVisible({ timeout: 15_000 });
    expect(await b.secret()).toBe(sec); expect(await b.page.evaluate(() => SC.st)).toBe(null); await b.$("#nms").click(); await b.has("Milch");
  });

test("Ohne Kamera-Erlaubnis bleibt das Einfügen des Links", async ({ phone }) => {
  await phone.page.addInitScript(() => { const getUserMedia = () => Promise.reject(new DOMException("nein", "NotAllowedError")); if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = getUserMedia; else Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia } }) });
  await phone.open(); await phone.$("#opn").click(); await expect(phone.$("#scm")).toContainText("Füge stattdessen den Link ein"); await expect(phone.$("#lk")).toBeVisible();
});

test("Kompakte Liste: viele Produkte im Bild, gut zu treffen, kein Zoom auf dem iPhone", async ({ newPhone }) => {
  const p = await newPhone({ viewport: { width: 390, height: 800 } }); await p.start(["REWE", "dm"]); await p.$("#ibx").click();
  await p.add("Bananen, Äpfel, Trauben, Brot, Brötchen, Tomaten, Gurke, Paprika, Zwiebeln, Kartoffeln, Milch, Butter"); await expect(p.$("#list .sw")).toHaveCount(12); await p.page.evaluate(() => scrollTo(0, 0));
  const visible = () => p.page.evaluate(() => { const y = document.querySelector(".bar").getBoundingClientRect().top; return [...document.querySelectorAll("#list .sw")].filter(e => e.getBoundingClientRect().bottom <= y).length });
  await expect.poll(visible).toBeGreaterThanOrEqual(9);
  for (const s of ["#list .it", "#list .mo", "#gear", "#shr", "#add"]) expect((await p.$(s).first().boundingBox()).height, s).toBeGreaterThanOrEqual(44);
  const inputs = () => p.page.evaluate(() => [...document.querySelectorAll("input")].filter(e => parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.id || e.className));
  expect(await inputs()).toEqual([]); await p.row("Milch").locator(".mo").click(); expect(await inputs()).toEqual([]); await p.$("#xf").click();
  await p.$("#gear").click(); await p.$("#ms").click(); expect(await inputs()).toEqual([]); await p.$(".sr [data-g]").first().click(); await expect(p.$(".gg input").first()).toBeVisible(); expect(await inputs()).toEqual([]);
});
