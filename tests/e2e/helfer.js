const base = require("@playwright/test");
const { expect } = base;

/* Ersatz für Supabase mit denselben Regeln wie die echte Datenbank: Kennung im Kopf, nur neuere Stände
   überschreiben, updated_at als Zeiger, Echtzeit-Nachrichten. Kein Test spricht mit der echten Datenbank. */
class Server {
  constructor() { this.lists = new Map(); this.offline = false; this.hang = false; this.delay = 0; this.clock = Date.now() - 1000; this.sockets = new Set() }
  rows(id) { if (!this.lists.has(id)) this.lists.set(id, new Map()); return this.lists.get(id) }
  async attach(context) {
    await context.route(/supabase\.co/, r => this.http(r));
    await context.routeWebSocket(/supabase\.co/, ws => {
      const me = { ws, topic: "" }; this.sockets.add(me); ws.onClose(() => this.sockets.delete(me));
      ws.onMessage(raw => {
        const m = JSON.parse(raw); if (m.event === "phx_join") me.topic = m.topic;
        if (m.event === "broadcast" && !this.offline) for (const s of this.sockets) if (s !== me && s.topic === m.topic) s.ws.send(raw);
      });
    });
  }
  async http(route) {
    const req = route.request(), url = new URL(req.url()), list = req.headers()["x-list-id"], headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (this.offline) return route.abort();
    if (this.hang) return; /* keine Antwort, wie bei einem Balken Empfang */
    if (this.delay) await new Promise(f => setTimeout(f, this.delay));
    const table = url.pathname.split("/").pop();
    if (CATALOG[table]) return route.fulfill({ json: CATALOG[table], headers });
    if (table !== "items" || !list) return route.fulfill({ status: 404, headers, json: {} });
    const rows = this.rows(list);
    if (req.method() === "POST") {
      const body = JSON.parse(req.postData());
      if (body.some(x => x.list_id !== list || !/^[A-Za-z0-9_-]{1,24}$/.test(x.id) || x.data.length < 32 || x.data.length > 16384)) return route.fulfill({ status: 400, headers, json: {} });
      for (const x of body) { const o = rows.get(x.id); if (o && x.t < o.t) continue; this.clock = Math.max(this.clock + 1, Date.now()); rows.set(x.id, { ...x, updated_at: new Date(this.clock).toISOString() }) }
      return route.fulfill({ status: 201, headers, body: "" });
    }
    if (req.method() === "DELETE") { const lim = Math.min(Date.now() - 30 * 864e5, Date.parse(url.searchParams.get("updated_at").slice(3))); for (const [id, x] of rows) if (x.deleted && Date.parse(x.updated_at) < lim) rows.delete(id) }
    if (req.method() !== "GET") return route.fulfill({ status: 204, headers });
    const since = url.searchParams.get("updated_at"), like = url.searchParams.get("id");
    const out = [...rows.values()].filter(x => (!since || Date.parse(x.updated_at) > Date.parse(since.replace(/^gte?\./, ""))) && (like !== "like.i*" || x.id[0] === "i") && (!/^eq\./.test(like || "") || x.id === like.slice(3)));
    return route.fulfill({ json: out.sort((a, b) => a.updated_at < b.updated_at ? -1 : 1), headers });
  }
}
const AISLES = [["ob", "🍎", "Obst", "obst"], ["br", "🥖", "Brot & Backwaren", "brot back"], ["gm", "🥦", "Gemüse", "gemüse"], ["fl", "🥩", "Fleisch & Fisch", "fleisch"], ["mi", "🧀", "Milch & Käse", "milch käse"], ["ko", "🥫", "Konserven & Nudeln", "konserv nudel"], ["ge", "🥤", "Getränke", "getränk"], ["ha", "🧻", "Haushalt & Drogerie", "haushalt drogerie"]];
const PRODUCTS = [["Käse", "mi"], ["Milch", "mi"], ["Butter", "mi"], ["Eier", "mi"], ["Brot", "br"], ["Joghurt", "mi"], ["Kartoffeln", "gm"], ["Äpfel", "ob"], ["Nudeln", "ko"], ["Kaffee", "ge"], ["Apfelsaft", "ge"], ["Hackfleisch", "fl"]];
const CATALOG = {
  product_catalog: PRODUCTS.map(([term, aisle], rank) => ({ term, aisle, suggest: true, rank })),
  store_catalog: [["EDEKA", "Supermärkte und Biomärkte"], ["REWE", "Supermärkte und Biomärkte"], ["dm", "Drogerien"]].map(([name, category], rank) => ({ name, aliases: [], rank, category })),
  default_aisles: AISLES.map(([id, emoji, name, keywords]) => ({ id, emoji, name, keywords })),
  emoji_choices: [{ emoji: "🍎", keywords: "obst" }],
};

/* Ein Handy mit eigenem Speicher. Fehler in der App lassen den Test scheitern. */
class Phone {
  constructor(page) { this.page = page; this.errors = []; page.on("pageerror", e => this.errors.push(e.message)); page.on("console", m => { if (/Content Security Policy|Uncaught/.test(m.text())) this.errors.push(m.text()) }) }
  $(s) { return this.page.locator(s) }
  async open(hash = "") { await this.page.goto("./" + hash); await expect(this.$("body.st #mk, #lnt:visible").first()).toBeVisible() }
  /* Erste Liste anlegen, Erklärung schließen */
  async start(stores = ["REWE"]) {
    await this.open(); await this.$("#mk").click();
    for (const s of stores) await this.$(`[data-ob="${s}"]`).click();
    await this.$("#obk").click(); await this.$("#cok").click();
  }
  async add(text) { await this.$("#in").fill(text); await this.$("#add").click() }
  row(name) { return this.page.locator("#list .sw").filter({ has: this.page.getByRole("checkbox", { name, exact: true, includeHidden: true }) }) }
  /* Offene und erledigte Produkte als Text, zum Beispiel „Eier|6“ oder „Milch|x“ */
  items() { return this.page.evaluate(() => S.items.filter(i => !i.x).map(i => i.n + (i.q ? "|" + i.q : "") + (i.d ? "|x" : "")).sort()) }
  async has(...list) { await expect.poll(() => this.items(), { timeout: 10_000 }).toEqual([...list].sort()) }
  secret() { return this.page.evaluate(() => L.sec) }
  sheetOpen() { return this.page.evaluate(() => document.body.classList.contains("so")) }
  async closed() { await expect.poll(() => this.sheetOpen()).toBe(false); await this.page.waitForTimeout(150) }
  async name(n) { await this.$("#nmi").fill(n); await this.$("#nmk").click() }
  async switchTo(title) { await this.$("#ln").click(); await this.$("#sh .lb").filter({ hasText: title }).click(); await expect(this.$("#lnt")).toContainText(title); await this.closed() }
  async synced() { await expect.poll(() => this.page.evaluate(() => !busy && !outbox({ L, S, SY }).length), { timeout: 10_000 }).toBe(true) }
}
const test = base.test.extend({
  server: async ({}, use) => { await use(new Server()) },
  /* Weitere Handys: const b = await newPhone() */
  newPhone: async ({ browser, server, contextOptions, baseURL }, use, info) => {
    const all = [], u = info.project.use, dev = {};
    for (const k of ["userAgent", "viewport", "deviceScaleFactor", "isMobile", "hasTouch"]) if (u[k] !== undefined) dev[k] = u[k];
    await use(async (o = {}) => { const c = await browser.newContext({ ...contextOptions, ...dev, baseURL, locale: "de-DE", serviceWorkers: "block", ...o }); await server.attach(c); const p = new Phone(await c.newPage()); all.push([c, p]); return p });
    for (const [c, p] of all) { expect(p.errors, "Fehler in der App").toEqual([]); await c.close() }
  },
  phone: async ({ newPhone }, use) => { await use(await newPhone()) },
});
module.exports = { test, expect };
