const base = require("@playwright/test");
const { expect } = base;

/* Ersatz für Supabase mit denselben Regeln wie die echte Datenbank: Kennung im Kopf, nur neuere Stände
   überschreiben, updated_at als Zeiger, Echtzeit-Nachrichten. Kein Test spricht mit der echten Datenbank. */
const CODE = "TESTCODE2345";
class Server {
  constructor() {
    this.lists = new Map();
    this.offline = false;
    this.offen = 0;
    this.hang = false;
    this.delay = 0;
    this.clock = Date.now() - 1000;
    this.sockets = new Set();
    this.bad = [];
    this.uhr = true;
    this.code = CODE;
    this.gastlisten = new Map();
  }
  rows(id) {
    if (!this.lists.has(id)) this.lists.set(id, new Map());
    return this.lists.get(id);
  }
  async attach(context) {
    await context.route(/supabase\.co/, async r => {
      this.offen++;
      await this.http(r).finally(() => this.offen--);
    });
    await context.routeWebSocket(/supabase\.co/, ws => {
      const me = { ws, topic: "" };
      this.sockets.add(me);
      ws.onClose(() => this.sockets.delete(me));
      ws.onMessage(raw => {
        const m = JSON.parse(raw);
        if (m.event === "phx_join") {
          me.topic = m.topic;
          if (m.payload.access_token) this.bad.push("Echtzeit mit Token");
        }
        if (m.event === "phx_join" || m.event === "heartbeat")
          ws.send(
            JSON.stringify({ topic: m.topic, event: "phx_reply", ref: m.ref, payload: { status: "ok", response: {} } }),
          );
        if (m.event === "broadcast" && !this.offline)
          for (const s of this.sockets) if (s !== me && s.topic === m.topic) s.ws.send(raw);
      });
    });
  }
  /* Warten, bis keine Anfrage mehr läuft. Safari meldet Anfragen, die ein Seitenwechsel abbricht, als Fehler der Seite. */
  async ruhig() {
    for (let n = 0; n < 5; n = this.offen ? 0 : n + 1) await new Promise(f => setTimeout(f, 60));
  }
  async http(route) {
    const req = route.request(),
      url = new URL(req.url()),
      list = req.headers()["x-list-id"],
      headers = {
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "*",
        "access-control-allow-methods": "*",
        ...(this.uhr ? { "access-control-expose-headers": "Date", date: new Date().toUTCString() } : {}),
      };
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (this.offline) return route.abort();
    /* Der neue Schlüssel ist kein JWT und darf nur im Kopf apikey stehen. Löschen darf auf dem Server nur die Datenbank selbst. */
    if (!/^sb_publishable_/.test(req.headers().apikey || "") || req.headers().authorization)
      this.bad.push("Schlüssel falsch gesendet");
    if (!["GET", "POST"].includes(req.method())) {
      this.bad.push(req.method());
      return route.fulfill({ status: 401, headers, json: {} });
    }
    if (this.hang) return; /* keine Antwort, wie bei einem Balken Empfang */
    if (this.delay) await new Promise(f => setTimeout(f, this.delay));
    const table = url.pathname.split("/").pop();
    if (table === "code_gueltig")
      return route.fulfill({ headers, json: JSON.parse(req.postData()).code === this.code });
    if (table === "gast_freigeben") {
      const { liste, mitglied } = JSON.parse(req.postData()),
        da = !!this.lists.get(liste)?.size;
      if (da && !this.gastlisten.has(liste)) this.gastlisten.set(liste, mitglied);
      return route.fulfill({ headers, json: da && this.gastlisten.get(liste) === mitglied });
    }
    if (table !== "items" || !list) return route.fulfill({ status: 404, headers, json: {} });
    const rows = this.rows(list);
    if (req.method() === "POST") {
      const body = JSON.parse(req.postData());
      const h = req.headers(),
        b = h["x-beleg"],
        darf =
          h["x-code"] === this.code ||
          (this.lists.get(b)?.size && (!this.gastlisten.has(b) || this.gastlisten.get(b) === h["x-mitglied"]));
      if (!rows.size && !darf) return route.fulfill({ status: 400, headers, json: { message: "Zugangscode fehlt" } });
      if (this.closed && !rows.size)
        return route.fulfill({ status: 400, headers, json: { message: "Gerade keine neuen Listen moeglich" } });
      if (this.max && body.some(x => !rows.has(x.id)) && rows.size + body.length > this.max)
        return route.fulfill({ status: 400, headers, json: { message: "Liste ist voll" } });
      if (
        body.some(
          x => x.list_id !== list || !/^[A-Za-z0-9_-]{1,24}$/.test(x.id) || x.data.length < 32 || x.data.length > 16384,
        )
      )
        return route.fulfill({ status: 400, headers, json: {} });
      for (const x of body) {
        const o = rows.get(x.id);
        if (o && x.t < o.t) continue;
        this.clock = Math.max(this.clock + 1, Date.now());
        rows.set(x.id, { ...x, updated_at: new Date(this.clock).toISOString() });
      }
      return route.fulfill({ status: 201, headers, body: "" });
    }
    const since = url.searchParams.get("updated_at"),
      like = url.searchParams.get("id"),
      or = url.searchParams.get("or");
    if (or && or !== "(id.like.i*,id.eq.mname)") return route.fulfill({ status: 400, headers, json: {} });
    const out = [...rows.values()].filter(
      x =>
        (!since || Date.parse(x.updated_at) > Date.parse(since.replace(/^gte?\./, ""))) &&
        (!or || x.id[0] === "i" || x.id === "mname") &&
        (!/^eq\./.test(like || "") || x.id === like.slice(3)),
    );
    return route.fulfill({ json: out.sort((a, b) => (a.updated_at < b.updated_at ? -1 : 1)), headers });
  }
}
/* Ein Handy mit eigenem Speicher. Fehler in der App lassen den Test scheitern. */
class Phone {
  constructor(page, server) {
    this.page = page;
    this.server = server;
    this.errors = [];
    page.on("pageerror", e => this.errors.push(e.message));
    page.on("console", m => {
      if (/Content Security Policy|Uncaught/.test(m.text())) this.errors.push(m.text());
    });
  }
  $(s) {
    return this.page.locator(s);
  }
  async open(hash = "") {
    /* Wer keinen Zugangscode haben soll, setzt ohneCode */
    if (!this.ohneCode)
      await this.page.addInitScript(c => {
        try {
          localStorage.setItem("tc-code", c);
        } catch (e) {}
      }, CODE);
    /* Der Tipp zum Wagen verdeckt den Anfang der Liste. Er hat einen eigenen Test. */
    if (!this.mitTipp)
      await this.page.addInitScript(() => {
        try {
          localStorage.setItem("tc-h-w", "1");
        } catch (e) {}
      });
    await this.page.goto("./" + hash);
    await expect(this.$("body.st #mk, #lnt:visible").first()).toBeVisible();
  }
  /* Erste Liste anlegen, Erklärung schließen */
  async start(stores = ["REWE"]) {
    await this.open();
    await this.$("#mk").click();
    for (const s of stores) await this.$(`[data-ob="${s}"]`).click();
    await this.$("#obk").click();
    await this.$("#cok").click();
  }
  async add(text) {
    await this.$("#in").fill(text);
    await this.$("#add").click();
  }
  row(name) {
    return this.page
      .locator("#list .sw")
      .filter({ has: this.page.getByRole("checkbox", { name, exact: true, includeHidden: true }) });
  }
  /* Offene und erledigte Produkte als Text, zum Beispiel „Eier|6“ oder „Milch|x“ */
  items() {
    return this.page.evaluate(() =>
      inhalt.items
        .filter(i => !i.x)
        .map(i => i.n + (i.q ? "|" + i.q : "") + (i.d ? "|x" : ""))
        .sort(),
    );
  }
  async has(...list) {
    await expect.poll(() => this.items(), { timeout: 10_000 }).toEqual([...list].sort());
  }
  /* Warten, bis die App gemerkt hat, dass das Netz weg ist */
  async cut() {
    await expect.poll(() => this.page.evaluate(() => netz), { timeout: 10_000 }).toBe("off");
  }
  secret() {
    return this.page.evaluate(() => liste.sec);
  }
  sheetOpen() {
    return this.page.evaluate(() => document.body.classList.contains("so"));
  }
  async closed() {
    await expect.poll(() => this.sheetOpen()).toBe(false);
    await this.page.waitForTimeout(150);
  }
  /* Nach dem Schließen geht die App im Verlauf zurück. Das bräche ein Neuladen gleich danach ab. */
  async verlauf() {
    await expect.poll(() => this.page.evaluate(() => !eigenes && eintraege <= ebenen())).toBe(true);
  }
  async neuLaden() {
    await this.still();
    await this.page.reload();
  }
  async gehe(url) {
    await this.still();
    await this.page.goto(url);
  }
  /* Vor einem Seitenwechsel: erst alles fertig senden lassen, dann keine neue Anfrage mehr zulassen. Sonst startet der regelmäßige
     Abgleich womöglich genau dazwischen. */
  async still() {
    await this.verlauf();
    await this.server.ruhig();
    await this.page.evaluate(() => {
      window.fetch = () => new Promise(() => {});
    });
    await this.server.ruhig();
  }
  /* Warten, bis dieses Handy ein neues bemerkt hat. Die Meldung käme sonst irgendwann später und schlösse das Fenster mit dem QR-Code. */
  async bemerkt(neues) {
    await neues.synced();
    await this.page.evaluate(() => sync());
    await expect(this.$("#ts")).toContainText("jetzt dabei");
  }
  async name(n) {
    await this.$("#nmi").fill(n);
    await this.$("#nmk").click();
  }
  async switchTo(title) {
    await this.$("#ln").click();
    await this.$("#sh .lb").filter({ hasText: title }).click();
    await expect(this.$("#lnt")).toContainText(title);
    await this.closed();
  }
  async synced() {
    await expect
      .poll(() => this.page.evaluate(() => !!liste && !laeuft && !outbox({ liste, inhalt, gedaechtnis }).length), {
        timeout: 10_000,
      })
      .toBe(true);
  }
}
const test = base.test.extend({
  server: async ({}, use) => {
    await use(new Server());
  },
  /* Weitere Handys: const b = await newPhone() */
  newPhone: async ({ browser, server, contextOptions, baseURL }, use, info) => {
    const all = [],
      u = info.project.use,
      dev = {};
    for (const k of ["userAgent", "viewport", "deviceScaleFactor", "isMobile", "hasTouch"])
      if (u[k] !== undefined) dev[k] = u[k];
    await use(async (o = {}) => {
      const c = await browser.newContext({
        ...contextOptions,
        ...dev,
        baseURL,
        locale: "de-DE",
        serviceWorkers: "block",
        ...o,
      });
      await server.attach(c);
      const p = new Phone(await c.newPage(), server);
      all.push([c, p]);
      return p;
    });
    for (const [c, p] of all) {
      expect(p.errors, "Fehler in der App").toEqual([]);
      expect(server.bad, "Unerlaubte Anfragen").toEqual([]);
      await c.close();
    }
  },
  phone: async ({ newPhone }, use) => {
    await use(await newPhone());
  },
});
/* Für addInitScript: ein langsames Gerät, das zum Öffnen einer Liste einen Moment braucht */
const langsameSchluessel = () => {
  const echt = crypto.subtle.importKey.bind(crypto.subtle);
  crypto.subtle.importKey = async (...a) => {
    await new Promise(f => setTimeout(f, 400));
    return echt(...a);
  };
};
module.exports = { CODE, test, expect, langsameSchluessel };
