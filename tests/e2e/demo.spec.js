const { createHash } = require("node:crypto"),
  { test, expect } = require("./helfer");

/* Eigene Kette, damit das echte Geheimnis nirgends steht. Tag 0 war vor 100 Tagen. */
const TAG = 864e5,
  heute = Math.floor(Date.now() / TAG),
  kette = [Buffer.alloc(16)];
for (let n = 0; n < 200; n++) kette.unshift(createHash("sha256").update(kette[0]).digest().subarray(0, 16));
const glied = tage => "#" + kette[100 + tage].toString("base64url");
/* Zählt alles, was die Demo von anderen Adressen holen will */
async function vorbereiten(phone) {
  const fremd = [];
  phone.page.on("request", r => {
    if (!r.url().startsWith("http://localhost:") && !/^(data|blob):/.test(r.url())) fremd.push(r.url());
  });
  phone.page.on("websocket", w => fremd.push(w.url()));
  await phone.page.route("**/demo/js/config/demo.js", async r => {
    const text = await (await r.fetch()).text();
    await r.fulfill({
      contentType: "text/javascript",
      body: text
        .replace(/start: Date\.UTC\([^)]*\)/, "start: " + (heute - 100) * TAG)
        .replace(/anker: "[^"]*"/, `anker: "${kette[0].toString("base64url")}"`),
    });
  });
  return fremd;
}
const offen = phone => expect(phone.$("#dm")).toBeVisible();

test("Demo: ausprobieren, neu laden, alles bleibt hier und nichts geht an einen Server", async ({ phone }) => {
  const fremd = await vorbereiten(phone);
  await phone.page.goto("./demo/" + glied(89));
  await offen(phone);
  await expect(phone.$("#lnt")).toHaveText("🏠 Zuhause");
  await expect(phone.$("#list h2")).toHaveText([/REWE/, /dm/]);
  await expect(phone.$(".wd")).toContainText("Kaffee");
  await expect(phone.$("#cw")).toBeHidden();
  await phone.add("Pfeffer");
  await expect(phone.row("Pfeffer")).toBeVisible();
  await phone.row("Pfeffer").locator(".ck").click();
  await phone.page.waitForTimeout(1200);
  const vorher = await phone.items();
  expect(vorher).toContain("Pfeffer|x");
  await phone.page.reload();
  await offen(phone);
  await phone.has(...vorher);
  expect(await phone.page.evaluate(() => location.hash)).toBe(glied(89));
  /* Weitere Liste, ganz ohne Code */
  await phone.$("#ln").click();
  await expect(phone.$("#sc")).toHaveCount(0);
  await phone.$("#nl").click();
  await phone.$("#nln").fill("Urlaub");
  await phone.$("#nlk").click();
  await expect(phone.$("#lnt")).toContainText("Urlaub");
  await phone.closed();
  await expect(phone.$("#cl")).toBeHidden();
  expect(fremd).toEqual([]);
  expect(await phone.page.evaluate(() => Object.keys(localStorage).filter(k => !k.startsWith("tc-demo-")))).toEqual([]);
});
test("Demo: Teilen wird erklärt, Umzug und Installieren fehlen, Zurücksetzen beginnt von vorn", async ({ phone }) => {
  const fremd = await vorbereiten(phone);
  await phone.page.goto("./demo/" + glied(89));
  await offen(phone);
  await phone.$("#gear").click();
  for (const id of ["mv", "inst"]) await expect(phone.$("#" + id)).toHaveCount(0);
  await phone.$("#ab").click();
  await expect(phone.$("#sh")).not.toContainText("Supabase");
  await phone.$("#abd").click();
  await expect(phone.$("#sh")).toContainText("verlassen das Gerät nicht");
  await expect(phone.$("#sh")).not.toContainText("Supabase");
  await phone.$("#zu").click();
  await phone.closed();
  await phone.add("Pfeffer");
  await expect(phone.row("Pfeffer")).toBeVisible();
  await phone.$("#shr").click();
  await expect(phone.$("#sh")).toContainText("Das Teilen gehört nicht zur Demo");
  await expect(phone.$("#sh")).toContainText("Dieser Link gilt bis");
  await phone.$("#dmr").click();
  await expect(phone.$("#sh h2")).toHaveCount(0);
  await offen(phone);
  await expect(phone.row("Shampoo")).toBeVisible();
  await expect(phone.row("Pfeffer")).toHaveCount(0);
  expect(fremd).toEqual([]);
});
test("Demo: Ein abgelaufener oder unvollständiger Link öffnet nichts", async ({ phone }) => {
  await vorbereiten(phone);
  await phone.page.goto("./demo/" + glied(0));
  await offen(phone);
  /* Uhr zurückstellen hilft nicht, es zählt die Zeit des Webservers. Die Liste von vorhin ist weg. */
  await phone.page.evaluate(() => localStorage.setItem("tc-v1", "echt"));
  await phone.page.addInitScript(() => {
    const echt = Date.now;
    Date.now = () => echt() - 30 * 864e5;
  });
  await phone.page.goto("about:blank");
  await phone.page.goto("./demo/" + glied(-1));
  await expect(phone.$("#start h1")).toHaveText("Demo abgelaufen");
  for (const id of ["#list", "#dm", "#mk", "#opn"]) await expect(phone.$(id)).toBeHidden();
  expect(await phone.page.evaluate(() => Object.keys(localStorage))).toEqual(["tc-v1"]);
  await phone.page.goto("about:blank");
  await phone.page.goto("./demo/");
  await expect(phone.$("#start h1")).toHaveText("Demo");
  await expect(phone.$("#start")).toContainText("vollständigen Link");
});
