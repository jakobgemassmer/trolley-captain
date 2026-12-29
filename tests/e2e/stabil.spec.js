const { test, expect, langsameSchluessel } = require("./helfer"),
  { start, offlineDateien } = require("../server");

test("Startet bei hängendem Netz sofort aus dem Speicher, neue Version gilt beim nächsten Start @chromium", async ({
  newPhone,
}) => {
  const web = { version: "eins" },
    server = await start(0, web),
    url = `http://localhost:${server.address().port}/`;
  try {
    const p = await newPhone({ baseURL: url, serviceWorkers: "allow" });
    await p.start();
    await p.add("Milch");
    await p.synced();
    const caches_ = () =>
      p.page.evaluate(async () => {
        const k = await caches.keys();
        return [k, k.length ? (await (await caches.open(k[0])).keys()).length : 0];
      });
    await expect.poll(caches_).toEqual([["trolley-captain-eins"], offlineDateien().length]);
    await expect.poll(() => p.page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    web.hang = true;
    const t = Date.now();
    await p.page.reload({ waitUntil: "load" });
    await p.has("Milch");
    expect(Date.now() - t).toBeLessThan(3000);
    /* Speicher anderer Seiten unter derselben Adresse bleiben beim Update stehen */
    await p.page.evaluate(() => caches.open("andere-app"));
    web.hang = false;
    web.version = "zwei";
    await p.page.reload();
    await expect.poll(async () => (await caches_())[0].sort()).toEqual(["andere-app", "trolley-captain-zwei"]);
    web.hang = true;
    await p.page.reload({ waitUntil: "load" });
    await p.has("Milch");
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test("Antwortet der Server nicht, zeigt die Wolke das und versucht es erneut", async ({ phone, server }) => {
  await phone.page.addInitScript(() => {
    const t = AbortSignal.timeout.bind(AbortSignal);
    AbortSignal.timeout = ms => t(ms / 20);
  });
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  await expect(phone.$("#cl svg")).toBeHidden();
  server.hang = true;
  await phone.add("Brot");
  await expect(phone.$("#cl svg")).toBeVisible({ timeout: 5000 });
  expect(await phone.page.evaluate(() => laeuft)).toBe(false);
  server.hang = false;
  await phone.page.evaluate(() => sync());
  await phone.synced();
  await expect(phone.$("#cl svg")).toBeHidden();
});

test("Nach mehr als 30 Tagen Pause taucht Gelöschtes nicht wieder auf, Eigenes bleibt", async ({
  phone,
  newPhone,
  server,
}) => {
  await phone.start(["REWE", "dm"]);
  await phone.add("Milch, Brot");
  await phone.synced();
  const sec = await phone.secret();
  const anna = await newPhone();
  await anna.open("#secret=" + sec);
  await anna.$("#nms").click();
  await anna.closed();
  await anna.has("Milch", "Brot");
  await anna.synced();
  /* Anna trägt offline noch etwas ein und öffnet die App dann lange nicht */
  server.offline = true;
  await anna.add("Tee");
  await anna.cut();
  await anna.page.evaluate(() => {
    gedaechtnis.cur = new Date(Date.now() - 40 * 864e5).toISOString();
    saveSY({ liste, gedaechtnis });
  });
  await anna.page.goto("about:blank");
  server.offline = false;
  await phone.page.evaluate(() => {
    alsGeloescht(inhalt.items.find(i => i.n === "Milch"));
    const s = inhalt.stores[1];
    inhalt.gone[s.id] = newer(s.t);
    dropStore(s.id);
    save();
    render();
  });
  await phone.synced();
  const rows = server.rows(await phone.page.evaluate(() => liste.id));
  for (const [id, x] of rows) if (x.deleted) rows.delete(id);
  await anna.open("#secret=" + sec);
  await anna.has("Brot", "Tee");
  await anna.synced();
  expect(await anna.page.evaluate(() => inhalt.stores.map(s => s.name))).toEqual(["REWE"]);
  await phone.page.evaluate(() => sync());
  await phone.has("Brot", "Tee");
  /* Fehlt die Liste auf dem Server ganz, lädt das Gerät seinen Stand wieder hoch */
  rows.clear();
  await anna.page.evaluate(() => {
    gedaechtnis.cur = new Date(Date.now() - 40 * 864e5).toISOString();
    return sync();
  });
  await anna.synced();
  await anna.has("Brot", "Tee");
  expect(rows.size).toBeGreaterThan(3);
});

test("Geht die Uhr eines anderen Handys vor, geht keine Änderung verloren", async ({ phone, newPhone, server }) => {
  server.uhr = false; /* wie bei einer alten Version der App, die ihre Uhr nicht ausgleicht */
  await phone.start();
  await phone.synced();
  const sec = await phone.secret();
  const anna = await newPhone();
  await anna.page.addInitScript(() => {
    const n = Date.now;
    Date.now = () => n() + 6e5;
  });
  await anna.open("#secret=" + sec);
  await anna.$("#nms").click();
  await anna.closed();
  await anna.add("Milch");
  await anna.synced();
  await phone.page.evaluate(() => sync());
  await phone.has("Milch");
  await phone.add("Milch");
  await phone.has("Milch|2");
  await phone.synced();
  await anna.page.evaluate(() => sync());
  await anna.has("Milch|2");
  await phone.has("Milch|2");
});

test("Gelernter Gang gilt für alle, auch für gerade erst Dazugekommene", async ({ phone, newPhone }) => {
  await phone.start();
  await phone.page.evaluate(() => {
    const s = inhalt.stores[0];
    s.s = 1;
    s.aisles = standardGaenge();
    sorted(s);
    save();
    render();
  });
  await phone.synced();
  const anna = await newPhone();
  await anna.open("#secret=" + (await phone.secret()));
  await anna.$("#nms").click();
  await anna.closed();
  await phone.add("Dingsbums");
  await expect(phone.$("#sh")).toContainText("Wo findest du „Dingsbums“?");
  await phone.$('#sh [data-q="ko"]').click();
  await phone.closed();
  await phone.synced();
  await expect.poll(() => anna.page.evaluate(() => gangVermuten("dingsbums", inhalt.sel))).toBe("ko");
  /* Beide lernen gleichzeitig etwas anderes: nichts geht verloren */
  for (const [p, n, g] of [
    [phone, "Miso", "ko"],
    [anna, "Nori", "sn"],
  ])
    await p.page.evaluate(
      ([n, g]) => {
        gangLernen({ n, s: inhalt.sel }, g);
        save();
      },
      [n, g],
    );
  for (const p of [phone, anna, phone]) {
    await p.page.evaluate(() => sync());
    await p.synced();
  }
  for (const p of [phone, anna])
    await expect
      .poll(() => p.page.evaluate(() => ["Dingsbums", "Miso", "Nori"].map(n => gangVermuten(n, inhalt.sel))))
      .toEqual(["ko", "ko", "sn"]);
  const ben = await newPhone();
  await ben.open("#secret=" + (await phone.secret()));
  await ben.$("#nms").click();
  await expect.poll(() => ben.page.evaluate(() => gangVermuten("Nori", inhalt.sel))).toBe("sn");
});

test("Erledigtes räumt sich nach sieben Tagen auf und wird vorher wiederverwendet", async ({ phone, newPhone }) => {
  await phone.start();
  await phone.add("Milch 2, Brot, Tee");
  const age = (n, d) =>
    phone.page.evaluate(
      ([n, d]) => {
        const i = inhalt.items.find(x => x.n === n);
        i.d = true;
        i.t = Date.now() - d * 864e5;
        save();
        render();
      },
      [n, d],
    );
  await age("Milch", 3);
  await age("Brot", 8);
  await phone.page.evaluate(() => sync());
  await phone.has("Milch|2|x", "Tee");
  await phone.synced();
  await phone.add("Milch");
  await phone.has("Milch", "Tee");
  expect(await phone.page.evaluate(() => inhalt.items.filter(i => i.n === "Milch").length)).toBe(1);
  await phone.synced();
  const anna = await newPhone();
  await anna.open("#secret=" + (await phone.secret()));
  await anna.$("#nms").click();
  await anna.has("Milch", "Tee");
});

test("Volle Liste: klare Meldung statt „Keine Verbindung“, nichts geht verloren", async ({ phone, server }) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  server.max = server.rows(await phone.page.evaluate(() => liste.id)).size;
  await phone.add("Brot");
  await expect(phone.$("#cl svg")).toBeVisible();
  await expect(phone.$("#cl")).toHaveAccessibleName(/Die Liste ist voll/);
  await phone.has("Milch", "Brot");
  server.max = 0;
  await phone.page.evaluate(() => sync());
  await phone.synced();
  await expect(phone.$("#cl svg")).toBeHidden();
  /* Obergrenze auf dem Gerät: Neues wird abgelehnt, statt beim nächsten Öffnen zu verschwinden */
  await phone.page.evaluate(() => {
    const echt = inhalt.items;
    inhalt.items = Array.from({ length: GRENZEN.items }, (_, n) => ({ ...echt[0], id: "v" + n, n: "Voll " + n }));
    add("Tee");
    inhalt.items = echt;
  });
  await expect(phone.$("#ts")).toContainText("Die Liste ist voll");
  await phone.has("Milch", "Brot");
});

test("Steht die Echtzeit-Verbindung, fragt die App seltener nach. Meldungen vor dem Beitritt gehen nicht verloren", async ({
  phone,
  newPhone,
}) => {
  await phone.start();
  await phone.synced();
  await expect.poll(() => phone.page.evaluate(() => echtzeit.ok)).toBe(true);
  const anna = await newPhone();
  await anna.open("#secret=" + (await phone.secret()));
  await anna.$("#nms").click();
  await anna.closed();
  await anna.synced();
  await expect.poll(() => anna.page.evaluate(() => echtzeit.ok)).toBe(true);
  await anna.page.evaluate(() => {
    echtzeit.close();
    echtzeit.late = false;
    echtzeit.ping();
    inhalt.items.push({ id: uid(), n: "Tee", a: "", s: inhalt.sel, d: false, t: now() });
    save();
  });
  await anna.synced();
  await anna.page.evaluate(() => echtzeit.open());
  await phone.has("Tee");
  await phone.page.evaluate(() => {
    gedaechtnis.k.iweg = 1;
    return sync();
  });
  expect(await phone.page.evaluate(() => "iweg" in gedaechtnis.k)).toBe(false);
});

test("Nimmt der Server gerade keine neuen Listen an, bleibt alles auf dem Gerät und wird nachgereicht", async ({
  phone,
  server,
}) => {
  server.closed = true;
  await phone.start();
  await phone.add("Milch");
  await expect(phone.$("#sb2")).toContainText("Noch nicht gespeichert");
  await phone.has("Milch");
  await phone.$("#cl").click();
  await expect(phone.$("#ts")).toContainText("keine neuen Listen");
  server.closed = false;
  await phone.$("#ts button").click();
  await phone.synced();
  await expect(phone.$("#sb2")).toBeEmpty();
});

test("Ohne Netz abgehakt, danach ändert jemand die Menge: Haken und Menge bleiben auf beiden Handys", async ({
  phone,
  newPhone,
}) => {
  await phone.start();
  await phone.add("Milch, Brot, Eier");
  await phone.synced();
  const anna = await newPhone();
  await anna.open("#secret=" + (await phone.secret()));
  await anna.$("#nms").click();
  await anna.closed();
  await anna.has("Milch", "Brot", "Eier");
  await anna.synced();
  /* Nur das erste Handy verliert das Netz */
  const weg = r => r.abort();
  await phone.page.context().route(/supabase\.co/, weg);
  await phone.row("Milch").locator(".ck").click();
  await phone.row("Brot").locator(".qy, .mo").first().click();
  await phone.$("#xq").fill("2");
  await phone.$("#xq").press("Enter");
  await phone.$("#xf").click();
  await phone.cut();
  const menge = async (p, n, q) => {
    await p.row(n).locator(".mo").click();
    await p.$("#xq").fill(q);
    await p.$("#xq").press("Enter");
    await p.$("#xf").click();
  };
  await menge(anna, "Milch", "3");
  await anna.row("Brot").locator(".ck").click();
  await anna.row("Eier").locator(".ck").click();
  await anna.synced();
  await phone.page.context().unroute(/supabase\.co/, weg);
  await phone.page.evaluate(() => sync());
  const all = ["Milch|3|x", "Brot|2|x", "Eier|x"];
  await phone.has(...all);
  await phone.synced();
  await anna.page.evaluate(() => sync());
  await anna.has(...all);
  await anna.synced();
  /* Beide bleiben dabei, auch nach einem Neustart */
  await phone.page.reload();
  await phone.has(...all);
  await phone.synced();
  expect(await phone.page.evaluate(() => inhalt.items.map(i => i.t).sort())).toEqual(
    await anna.page.evaluate(() => inhalt.items.map(i => i.t).sort()),
  );
});

test("Eine ältere Version der App im selben Haushalt funktioniert weiter", async ({ phone, newPhone }) => {
  await phone.start();
  await phone.add("Milch");
  await phone.synced();
  const alt = await newPhone();
  await alt.open("#secret=" + (await phone.secret()));
  await alt.$("#nms").click();
  await alt.closed();
  await alt.has("Milch");
  await alt.synced();
  /* Schreibt wie früher nur t */
  await alt.page.evaluate(async () => {
    const i = inhalt.items[0],
      t = newer(i.t);
    await hochladen(liste, [["i" + i.id, { n: i.n, a: i.a, s: i.s, d: 1, x: 0, t, q: "2" }, t, false]]);
  });
  await phone.page.evaluate(() => sync());
  await phone.has("Milch|2|x");
  await phone.row("Milch").locator(".ck").click();
  await phone.synced();
  await alt.page.evaluate(() => sync());
  await alt.has("Milch|2");
});

test("Rückgängig lässt den Haken stehen, den inzwischen jemand anderes gesetzt hat", async ({ phone, newPhone }) => {
  await phone.start();
  await phone.add("Milch 2, Brot 3");
  await phone.synced();
  const anna = await newPhone();
  await anna.open("#secret=" + (await phone.secret()));
  await anna.$("#nms").click();
  await anna.closed();
  await anna.has("Milch|2", "Brot|3");
  await anna.synced();
  await expect(phone.$("#ts")).toContainText("jetzt dabei");
  await phone.page.evaluate(() => {
    toastOff = () => {};
  }); /* Hinweis stehen lassen */
  await phone.add("Milch");
  await phone.synced();
  await anna.page.evaluate(() => sync());
  await anna.has("Milch|3", "Brot|3");
  await anna.row("Milch").locator(".ck").click();
  await anna.synced();
  await phone.page.evaluate(() => sync());
  await phone.has("Milch|3|x", "Brot|3");
  await phone.$("#ts button").click();
  await phone.has("Milch|2|x", "Brot|3");
  await phone.synced();
  /* Löschen rückgängig: Die neue Menge der anderen bleibt */
  await phone.page.evaluate(() => {
    const i = inhalt.items.find(i => i.n === "Brot");
    window.zurueck = rueckgaengig([i], true);
    alsGeloescht(i);
    i.q = "5";
    edited(i);
    window.zurueck();
  });
  await phone.has("Milch|2|x", "Brot|5");
  await phone.synced();
  await anna.page.evaluate(() => sync());
  await anna.has("Milch|2|x", "Brot|5");
});

test("Offenes Fenster, während jemand anderes Gang oder Geschäft löscht", async ({ phone }) => {
  await phone.start(["REWE", "dm"]);
  await phone.add("Milch");
  await phone.synced();
  const r = await phone.page.evaluate(() => {
    const s0 = inhalt.stores[0],
      errs = [],
      out = [];
    s0.s = 1;
    s0.aisles = standardGaenge();
    save = () => {};
    const base = JSON.stringify(inhalt),
      id = s0.id;
    addEventListener("error", e => {
      errs.push(e.message);
      e.preventDefault();
    });
    const row = k => $("gl").children[3].querySelector(k),
      open = {
        Gänge: () => aisleSheet(id),
        Emojis: () => {
          aisleSheet(id);
          TIPP[".em"](0, row("[data-em]"));
        },
        Griff: () => {
          aisleSheet(id);
          TIPP[".h"](0, row("[data-h]"));
        },
        neu: () => {
          aisleSheet(id);
          newAisleSheet();
        },
        Geschäfte: geschaefteSheet,
      };
    const gone = {
      Gang: () => inhalt.stores[0].aisles.splice(3, 1),
      Geschäft: () => {
        inhalt.gone[id] = now();
        dropStore(id);
      },
    };
    /* Jeden Knopf und jedes Feld einmal bedienen */
    for (const o in open)
      for (const g in gone)
        for (let k = 0, n = 1; k < Math.min(n, 60); k++) {
          inhalt = aufbereiten(JSON.parse(base));
          emojisOffen = knoepfeOffen = null;
          neuesGeschaeftOffen = false;
          ziehEnde = 0;
          open[o]();
          gone[g]();
          const l = [...$("sh").querySelectorAll("button:not(:disabled),input")],
            e = l[k];
          n = l.length;
          errs.length = 0;
          if (e.tagName === "INPUT") {
            e.value = "Test";
            e.dispatchEvent(new Event("change", { bubbles: true }));
          } else e.click();
          if (errs.length) out.push([o, g, e.id || JSON.stringify(e.dataset), ...errs].join(" "));
          if (o === "Griff" && g === "Gang" && inhalt.stores[0].aisles.length < 11) out.push("falscher Gang gelöscht");
        }
    return out;
  });
  expect(r).toEqual([]);
});

test("Gang oder Geschäft gelöscht: Beide Handys zeigen dasselbe, neue Mengen bleiben", async ({ phone, newPhone }) => {
  await phone.start(["REWE", "dm"]);
  await phone.page.evaluate(() => {
    const s = inhalt.stores[0];
    s.s = 1;
    s.aisles = standardGaenge();
    sorted(s);
    inhalt.sel = inhalt.stores[1].id;
    save();
    render();
  });
  await phone.add("Seife");
  await phone.page.evaluate(() => {
    inhalt.sel = inhalt.stores[0].id;
    render();
  });
  await phone.add("Milch");
  await phone.synced();
  const anna = await newPhone();
  await anna.open("#secret=" + (await phone.secret()));
  await anna.$("#nms").click();
  await anna.closed();
  await anna.has("Seife", "Milch");
  await anna.synced();
  const gang = p =>
      p.page.evaluate(() => {
        const i = inhalt.items.find(i => i.n === "Milch");
        return [gangVon(i), i.a, i.t];
      }),
    da = await gang(phone);
  expect(da[0]).toBeTruthy();
  /* Gang weg und wieder da: überall wie vorher */
  await phone.page.evaluate(id => {
    const s = inhalt.stores[0];
    s.aisles = s.aisles.filter(a => a.id !== id);
    sorted(s);
    save();
    render();
  }, da[0]);
  await phone.synced();
  await anna.page.evaluate(() => sync());
  await expect.poll(async () => (await gang(anna))[0]).not.toBe(da[0]);
  expect(await gang(anna)).toEqual(await gang(phone));
  await phone.page.evaluate(() => {
    offenesGeschaeft = inhalt.stores[0].id;
    TIPP.nd();
    closeSheet();
  });
  await phone.synced();
  await anna.page.evaluate(() => sync());
  await expect.poll(() => gang(anna)).toEqual(da);
  expect(await gang(phone)).toEqual(da);
  /* Anna ist ohne Netz, während die Menge steigt und das Geschäft verschwindet */
  const weg = r => r.abort();
  await anna.page.context().route(/supabase\.co/, weg);
  await phone.page.evaluate(() => {
    const i = inhalt.items.find(i => i.n === "Seife"),
      s = inhalt.stores[1];
    i.q = "4";
    edited(i);
    inhalt.gone[s.id] = newer(s.t);
    dropStore(s.id);
    save();
    render();
  });
  await phone.synced();
  await anna.page.context().unroute(/supabase\.co/, weg);
  await anna.page.evaluate(() => sync());
  await anna.has("Seife|4", "Milch");
  await anna.synced();
  await phone.page.evaluate(() => sync());
  await phone.has("Seife|4", "Milch");
});

test("Neuer Gang bleibt, wenn gleichzeitig jemand ohne Netz umsortiert", async ({ phone, newPhone }) => {
  await phone.start(["REWE"]);
  await phone.page.evaluate(() => {
    const s = inhalt.stores[0];
    s.s = 1;
    s.aisles = standardGaenge();
    sorted(s);
    save();
    render();
  });
  await phone.add("Milch");
  await phone.synced();
  const anna = await newPhone();
  await anna.open("#secret=" + (await phone.secret()));
  await anna.$("#nms").click();
  await anna.closed();
  await anna.has("Milch");
  await anna.synced();
  const weg = r => r.abort(),
    gaenge = p => p.page.evaluate(() => inhalt.stores[0].aisles.map(a => a.name));
  await anna.page.context().route(/supabase\.co/, weg);
  await phone.page.evaluate(() => {
    const s = inhalt.stores[0],
      i = inhalt.items[0];
    s.aisles.push({ id: "grill", name: "Grillen" });
    sorted(s);
    i.a = "grill";
    edited(i);
    save();
    render();
  });
  await phone.synced();
  await anna.page.waitForTimeout(20);
  await anna.page.evaluate(() => {
    const s = inhalt.stores[0];
    s.aisles.reverse();
    sorted(s);
    save();
    render();
  });
  await anna.page.context().unroute(/supabase\.co/, weg);
  await anna.page.evaluate(() => sync());
  await expect.poll(() => gaenge(anna)).toContain("Grillen");
  await anna.synced();
  await phone.page.evaluate(() => sync());
  await expect.poll(() => gaenge(phone)).toEqual(await gaenge(anna));
});

test("Zwei Tabs mit derselben Liste: nichts wird überschrieben, beide zeigen dasselbe", async ({ phone, server }) => {
  await phone.start(["REWE", "dm"]);
  await phone.add("Milch");
  await phone.synced();
  const tab = await phone.page.context().newPage(),
    zwei = p =>
      p.evaluate(() =>
        inhalt.items
          .filter(i => !i.x)
          .map(i => i.n + (i.q ? "|" + i.q : "") + (i.d ? "|x" : ""))
          .sort(),
      );
  await tab.goto(phone.page.url());
  await expect.poll(() => zwei(tab)).toEqual(["Milch"]);
  await expect.poll(() => tab.evaluate(() => laeuft)).toBe(false);
  server.offline = true;
  await phone.add("Tee");
  await expect.poll(() => zwei(tab)).toEqual(["Milch", "Tee"]);
  /* Meldung kommt nicht an, etwa weil der Tab eingefroren war: Beim Speichern holt er den fremden Stand trotzdem */
  await tab.evaluate(() => {
    window.echt = tabHolen;
    window.tabHolen = () => null;
  });
  await Promise.all([
    phone.page.evaluate(() => {
      add("Honig");
      const i = inhalt.items.find(i => i.n === "Milch");
      i.q = "3";
      edited(i);
      save();
    }),
    tab.evaluate(() => {
      tick(inhalt.items.find(i => i.n === "Milch"));
      add("Kaffee");
    }),
  ]);
  const alle = ["Honig", "Kaffee", "Milch|3|x", "Tee"];
  await phone.has(...alle);
  await expect.poll(() => zwei(tab)).toEqual(alle);
  await tab.evaluate(() => {
    window.tabHolen = window.echt;
  });
  /* Geschäft in einem Tab gelöscht, danach Ruhe: Die Tabs schaukeln sich nicht gegenseitig hoch */
  await phone.page.evaluate(() => storeDel(inhalt.stores[1]));
  await phone.page.evaluate(() => closeSheet());
  await expect.poll(() => tab.evaluate(() => inhalt.stores.map(s => s.name))).toEqual(["REWE"]);
  await phone.page.waitForTimeout(300);
  const vorher = await phone.page.evaluate(() => speicher.get(speicherListe(aktuell)));
  await phone.page.waitForTimeout(500);
  expect(await phone.page.evaluate(() => speicher.get(speicherListe(aktuell)))).toBe(vorher);
  server.offline = false;
  await phone.page.evaluate(() => sync());
  await phone.synced();
  /* Liste in einem Tab verlassen: Der andere schließt sie auch und legt sie nicht wieder an, selbst wenn er sie gerade erst öffnet */
  await phone.page.addInitScript(langsameSchluessel);
  await phone.page.reload();
  await phone.has(...alle);
  await tab.evaluate(() => leaveList());
  await expect(phone.$("#mk")).toBeVisible();
  await phone.page.waitForTimeout(600);
  await expect(phone.$("#mk")).toBeVisible();
  expect(
    await phone.page.evaluate(() => [
      verzeichnis.l.length,
      Object.keys(localStorage).filter(k => /^tc-(v1|sy)/.test(k)),
    ]),
  ).toEqual([0, []]);
});

test("Abgleich ohne Neues lässt die Liste stehen und speichert nichts", async ({ phone, newPhone }) => {
  await phone.start();
  await phone.add("Milch, Omas Lieblingsdings");
  await phone.page.evaluate(() => closeSheet());
  await phone.synced();
  const ruhig = () =>
    phone.page.evaluate(async () => {
      const zeile = document.querySelector("#list .sw"),
        echt = Storage.prototype.setItem,
        geschrieben = [];
      Storage.prototype.setItem = function (k, v) {
        geschrieben.push(k);
        echt.call(this, k, v);
      };
      await sync();
      Storage.prototype.setItem = echt;
      return [document.contains(zeile), geschrieben];
    });
  await expect.poll(ruhig).toEqual([true, []]);
  /* Neues von anderen erscheint weiterhin sofort, auch nur ein neuer Name der Liste */
  const b = await newPhone();
  await b.open(new URL(await phone.page.url()).hash);
  await b.$("#nms").click();
  await b.add("Brot");
  await b.synced();
  await phone.page.evaluate(() => sync());
  await phone.has("Brot", "Milch", "Omas Lieblingsdings");
  await expect(phone.$("#list")).toContainText("Brot");
  await b.page.evaluate(() => {
    verzeichnisAendern(x => Object.assign(x.l[0], { n: "WG", nt: now() }));
    return sync();
  });
  await phone.page.evaluate(() => sync());
  await expect(phone.$("#lnt")).toHaveText("WG");
});

test("Zwei Tabs nach langer Pause: Der zweite bringt Gelöschtes nicht zurück", async ({ phone, server }) => {
  await phone.start(["REWE", "dm"]);
  await phone.add("Milch, Brot");
  await phone.synced();
  /* Beide Tabs kennen die Liste seit 40 Tagen, der Server hat Milch und dm inzwischen samt Löschvermerk vergessen */
  await phone.page.evaluate(() => {
    const alt = Date.now() - 40 * 864e5;
    for (const o of [...inhalt.items, ...inhalt.stores]) {
      o.t = alt;
      for (const k of ["ct", "dt", "nt", "at"]) if (k in o) o[k] = alt;
    }
    gedaechtnis.cur = new Date(alt).toISOString();
    save(true);
    saveSY({ liste, gedaechtnis });
  });
  const tab = await phone.page.context().newPage(),
    stand = p => p.evaluate(() => [...inhalt.items.map(i => i.n), ...inhalt.stores.map(s => s.name)].sort()),
    weg = r => r.abort();
  await phone.page.context().route(/supabase\.co/, weg);
  await tab.goto(phone.page.url());
  await expect.poll(() => stand(tab)).toEqual(["Brot", "Milch", "REWE", "dm"]);
  const rows = server.rows(await phone.page.evaluate(() => liste.id));
  for (const id of await phone.page.evaluate(() => [
    "i" + inhalt.items.find(i => i.n === "Milch").id,
    "s" + inhalt.stores[1].id,
  ]))
    rows.delete(id);
  /* Der zweite Tab hat außerdem etwas Neues, das noch niemand kennt */
  await tab.evaluate(() => add("Tee"));
  await phone.has("Brot", "Milch", "Tee");
  await phone.page.context().unroute(/supabase\.co/, weg);
  await phone.page.evaluate(() => sync());
  for (const p of [phone.page, tab]) await expect.poll(() => stand(p)).toEqual(["Brot", "REWE", "Tee"]);
  await tab.evaluate(() => sync());
  await phone.synced();
  expect(await stand(tab)).toEqual(["Brot", "REWE", "Tee"]);
  expect(await stand(phone.page)).toEqual(["Brot", "REWE", "Tee"]);
});

test("Uhr geht 30 Stunden vor oder nach: Die App rechnet mit der Zeit des Servers", async ({
  phone,
  newPhone,
  server,
}) => {
  await phone.start();
  await phone.add("Milch, Brot");
  await phone.synced();
  const sec = await phone.secret();
  for (const [h, name] of [
    [30, "Tee"],
    [-30, "Kaffee"],
  ]) {
    const p = await newPhone();
    await p.page.addInitScript(h => {
      const n = Date.now;
      Date.now = () => n() + h * 36e5;
    }, h);
    await p.open("#secret=" + sec);
    await p.$("#nms").click();
    await p.closed();
    await p.add(name);
    await p.synced();
    expect(Math.abs((await p.page.evaluate(() => now())) - Date.now())).toBeLessThan(5000);
    expect(await p.page.evaluate(() => Number.isInteger(now()))).toBe(true);
    await phone.page.evaluate(() => sync());
    await expect.poll(async () => (await phone.items()).includes(name)).toBe(true);
  }
  /* Ohne Netz gestartet: Die App kennt den Fehler noch vom letzten Mal. Weiß sie ihn nicht, berichtigt sie die falschen Zeiten vor
     dem Hochladen, auch in Listen, die nicht offen sind. */
  const anna = await newPhone();
  await anna.page.addInitScript(() => {
    const n = Date.now;
    Date.now = () => n() + 30 * 36e5;
  });
  await anna.open("#secret=" + sec);
  await anna.$("#nms").click();
  await anna.closed();
  await anna.synced();
  const weg = r => r.abort();
  const vor = n => anna.page.evaluate(n => inhalt.items.find(i => i.n === n).t, n).then(t => t - Date.now());
  await anna.page.context().route(/supabase\.co/, weg);
  await anna.page.reload();
  await expect(anna.$("#lnt")).toBeVisible();
  await anna.add("Honig 2");
  expect(Math.abs(await vor("Honig"))).toBeLessThan(5000);
  await anna.page.evaluate(() => {
    localStorage.removeItem("tc-uhr");
    uhrFehler = 0;
  });
  await anna.add("Zimt");
  expect(await vor("Zimt")).toBeGreaterThan(29 * 36e5);
  await anna.page.evaluate(() => openList(neuerSchluessel(), { inhalt: aufbereiten({}) }));
  await expect.poll(() => anna.items()).toEqual([]);
  await anna.page.context().unroute(/supabase\.co/, weg);
  await anna.page.evaluate(() => sync());
  await anna.synced();
  await anna.page.evaluate(s => openList(s), sec);
  await anna.has("Brot", "Honig|2", "Kaffee", "Milch", "Tee", "Zimt");
  expect(Math.abs(await vor("Zimt"))).toBeLessThan(5000);
  await anna.synced();
  /* Zeilen einer alten Version mit falscher Uhr sind trotzdem zu sehen */
  server.uhr = false;
  const alt = await newPhone();
  await alt.page.addInitScript(() => {
    const n = Date.now;
    Date.now = () => n() + 30 * 36e5;
  });
  await alt.open("#secret=" + sec);
  await alt.$("#nms").click();
  await alt.closed();
  await alt.add("Salz");
  await alt.synced();
  await phone.page.evaluate(() => sync());
  await phone.has("Brot", "Honig|2", "Kaffee", "Milch", "Salz", "Tee", "Zimt");
  await phone.row("Salz").locator(".ck").click();
  await phone.synced();
  await alt.page.evaluate(() => sync());
  await expect.poll(async () => (await alt.items()).includes("Salz|x")).toBe(true);
});

test("Geschäft gleichzeitig umbenannt und umsortiert: beides bleibt", async ({ phone, newPhone }) => {
  await phone.start(["REWE"]);
  await phone.page.evaluate(() => {
    const s = inhalt.stores[0];
    s.s = 1;
    s.aisles = standardGaenge();
    sorted(s);
    save();
    render();
  });
  await phone.synced();
  const anna = await newPhone();
  await anna.open("#secret=" + (await phone.secret()));
  await anna.$("#nms").click();
  await anna.closed();
  await expect.poll(() => anna.page.evaluate(() => inhalt.stores[0].aisles.length)).toBe(12);
  await anna.synced();
  const weg = r => r.abort(),
    stand = p => p.page.evaluate(() => [inhalt.stores[0].name, inhalt.stores[0].aisles[0].id]);
  await anna.page.context().route(/supabase\.co/, weg);
  await anna.page.evaluate(() => {
    offenesGeschaeft = inhalt.stores[0].id;
    aisleSheet(offenesGeschaeft);
    aisleMove("1", "ob");
    closeSheet();
  });
  await anna.page.waitForTimeout(20);
  await phone.$("#gear").click();
  await phone.$("#ms").click();
  await phone.$("#sh .sr input").fill("REWE Mitte");
  await phone.$("#sh .sr input").blur();
  await phone.$("#ok").click();
  await phone.closed();
  await phone.synced();
  await anna.page.context().unroute(/supabase\.co/, weg);
  await anna.page.evaluate(() => sync());
  await expect.poll(() => stand(anna)).toEqual(["REWE Mitte", "br"]);
  await anna.synced();
  await phone.page.evaluate(() => sync());
  await expect.poll(() => stand(phone)).toEqual(["REWE Mitte", "br"]);
});

test("Andere Listen gleichen genauso ab wie die geöffnete: Uhr, Haken und Mengen", async ({ phone, newPhone }) => {
  await phone.start();
  await phone.add("Milch, Brot");
  await phone.synced();
  const anna = await newPhone(),
    weg = r => r.abort();
  /* Annas Uhr geht 30 Stunden vor */
  await anna.page.addInitScript(() => {
    const n = Date.now;
    Date.now = () => n() + 30 * 36e5;
  });
  await anna.open("#secret=" + (await phone.secret()));
  await anna.$("#nms").click();
  await anna.closed();
  await anna.synced();
  const k = await anna.page.evaluate(() => aktuell);
  /* Ohne Netz gestartet kennt die App den Fehler noch nicht. Danach ist eine andere Liste offen. */
  await anna.page.context().route(/supabase\.co/, weg);
  await anna.page.reload();
  await anna.has("Milch", "Brot");
  await anna.page.evaluate(() => {
    const i = inhalt.items.find(i => i.n === "Milch");
    i.q = "3";
    edited(i);
    save();
    add("Tee");
    openList(neuerSchluessel(), { inhalt: aufbereiten({}), name: "Andere" });
  });
  await expect(anna.$("#lnt")).toHaveText("Andere");
  /* Inzwischen hakt jemand die Milch ab */
  await phone.row("Milch").locator(".ck").click();
  await phone.synced();
  await anna.page.context().unroute(/supabase\.co/, weg);
  await anna.page.evaluate(() => flushOthers());
  await phone.page.evaluate(() => sync());
  await phone.has("Milch|3|x", "Brot", "Tee");
  /* Beide Seiten stehen auch auf Annas Gerät, mit richtigen Zeiten */
  const dort = await anna.page.evaluate(k => load(k).items.map(i => [i.n, i.q || "", i.d, i.t]), k);
  expect(dort.map(x => x.slice(0, 3))).toEqual(
    expect.arrayContaining([
      ["Milch", "3", true],
      ["Tee", "", false],
    ]),
  );
  expect(Math.max(...dort.map(x => x[3])) - Date.now()).toBeLessThan(5000);
  /* „Meine Listen“ zeigt den neuen Stand, ohne die Liste zu öffnen */
  await phone.add("Salz");
  await phone.synced();
  await anna.$("#ln").click();
  await expect(anna.$(`#sh [data-lo="${k}"] small`)).toContainText("3 offen");
  await anna.$(`#sh [data-lo="${k}"]`).click();
  await anna.has("Milch|3|x", "Brot", "Tee", "Salz");
});

test("Passt der Stand nicht in den Speicher, fehlt nach dem Neustart trotzdem nichts", async ({ phone, newPhone }) => {
  await phone.start();
  await phone.synced();
  const b = await newPhone();
  await b.open("#secret=" + (await phone.secret()));
  await b.$("#nms").click();
  await b.closed();
  await b.synced();
  await phone.page.evaluate(() => {
    const echt = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (/^tc-v1/.test(k)) throw new DOMException("voll", "QuotaExceededError");
      return echt.call(this, k, v);
    };
  });
  await b.add("Milch");
  await b.synced();
  await phone.page.evaluate(() => sync());
  await phone.has("Milch");
  await phone.page.reload();
  await phone.has("Milch");
});

test("Neue Version übernimmt nach einer Pause von selbst, aber nie mitten in einer Eingabe @chromium", async ({
  newPhone,
}) => {
  const web = { version: "eins" },
    server = await start(0, web);
  try {
    const p = await newPhone({ baseURL: `http://localhost:${server.address().port}/`, serviceWorkers: "allow" });
    await p.start();
    await p.add("Milch");
    await p.synced();
    await expect.poll(() => p.page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await p.page.reload();
    await p.has("Milch");
    /* true = noch dieselbe Seite */
    const gleich = () => p.page.evaluate(() => !!window.alt).catch(() => true);
    const pause = async lang => {
      await p.page.evaluate(lang => {
        const zeigen = hidden => {
          Object.defineProperty(document, "hidden", { value: hidden, configurable: true });
          document.dispatchEvent(new Event("visibilitychange"));
        };
        const n = Date.now;
        zeigen(true);
        if (lang) Date.now = () => n() + 5 * 6e4;
        zeigen(false);
        Date.now = n;
      }, lang);
      await p.page.waitForTimeout(400);
    };
    await p.page.evaluate(() => {
      window.alt = true;
    });
    await pause(true);
    expect(await gleich(), "ohne neue Version").toBe(true);
    web.version = "zwei";
    await p.page.evaluate(async () => {
      const da = new Promise(f => navigator.serviceWorker.addEventListener("controllerchange", f, { once: true }));
      await (await navigator.serviceWorker.getRegistration()).update();
      await da;
    });
    await pause(false);
    expect(await gleich(), "nur kurz weg").toBe(true);
    await p.$("#in").fill("Halbfertig");
    await pause(true);
    expect(await gleich(), "Eingabe offen").toBe(true);
    await expect(p.$("#in")).toHaveValue("Halbfertig");
    await p.$("#in").fill("");
    await p.$("#in").blur();
    await p.$("#gear").click();
    await pause(true);
    expect(await gleich(), "Fenster offen").toBe(true);
    await p.page.keyboard.press("Escape");
    await p.closed();
    await pause(true);
    await expect.poll(gleich).toBe(false);
    await p.has("Milch");
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test("Räumt eine andere App unter derselben Adresse den Browserspeicher auf, startet die App weiter offline @chromium", async ({
  newPhone,
}) => {
  const web = { version: "eins" },
    server = await start(0, web);
  try {
    const p = await newPhone({ baseURL: `http://localhost:${server.address().port}/`, serviceWorkers: "allow" });
    await p.start();
    await p.add("Milch");
    await p.synced();
    const dateien = () =>
      p.page.evaluate(async () =>
        (await caches.has("trolley-captain-eins"))
          ? (await (await caches.open("trolley-captain-eins")).keys()).length
          : 0,
      );
    await expect.poll(dateien).toBe(offlineDateien().length);
    await expect.poll(() => p.page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    /* Daten einer anderen App. Sie löscht beim Update alle Offline-Speicher, wie es manche Service Worker tun. */
    await p.page.evaluate(async () => {
      localStorage.setItem("andere-app", "bleibt");
      await Promise.all((await caches.keys()).map(k => caches.delete(k)));
    });
    await p.page.reload();
    await p.has("Milch");
    await expect.poll(dateien).toBe(offlineDateien().length);
    web.hang = true;
    await p.page.reload({ waitUntil: "load" });
    await p.has("Milch");
    /* Umgekehrt fasst Trolley Captain nichts Fremdes an, auch nicht beim Verlassen der letzten Liste */
    await p.page.evaluate(() => leaveList());
    await expect(p.$("#mk")).toBeVisible();
    expect(await p.page.evaluate(() => localStorage.getItem("andere-app"))).toBe("bleibt");
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test("Fehlerprotokoll: ohne Eingaben, zum Kopieren und Leeren", async ({ newPhone, server }) => {
  const p = await newPhone();
  await p.start();
  await p.page.evaluate(() => {
    const kaputt = (wo, text) => {
      try {
        JSON.parse(text);
      } catch (e) {
        fehlerMerken(wo, e);
      }
    };
    kaputt("Lesen", '{"n":"Geheime Pralinen"');
    kaputt("Lesen", "Geheime Pralinen");
    fehlerMerken("Netz", new TypeError("Failed to fetch"));
    fehlerMerken("Link", new Error("https://x.de/#secret=" + liste.sec + " " + liste.sec));
    for (let n = 0; n < 40; n++) fehlerMerken("Nummer " + n, { status: 500 });
    fehlerMerken("Nummer 39", { status: 500 });
  });
  const l = await p.page.evaluate(() => [fehlerLesen(), localStorage.getItem("tc-log"), liste.sec]);
  expect(l[0]).toHaveLength(30);
  expect(l[0].at(-1)).toMatchObject({ n: 2, m: "Nummer 39 · Status 500" });
  expect(l[1]).not.toMatch(/Pralinen|fetch/);
  expect(l[1]).not.toContain(l[2]);
  /* Ein Fehler des Servers landet darin, fehlendes Netz nicht */
  await p.page.evaluate(() => speicher.del("tc-log"));
  server.offline = true;
  await p.page.evaluate(() => sync());
  expect(await p.page.evaluate(() => fehlerLesen())).toEqual([]);
  server.offline = false;
  server.closed = true;
  await p.page.evaluate(() => openList(neuerSchluessel(), { inhalt: aufbereiten({}), name: "Neu" }));
  await expect.poll(() => p.page.evaluate(() => fehlerLesen().map(x => x.m))).toEqual(["Abgleich · Status 400"]);
  await p.$("#gear").click();
  await p.$("#ab").click();
  await p.$("#abf").click();
  await expect(p.$("#sh")).toContainText("Abgleich · Status 400");
  await p.page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async t => void (window.kopiert = t) } });
  });
  await p.$("#fek").click();
  await expect(p.$("#ts")).toContainText("Kopiert");
  expect(await p.page.evaluate(() => window.kopiert)).toContain("Abgleich · Status 400");
  await p.$("#fel").click();
  await expect(p.$("#sh")).toContainText("Bisher ist nichts schiefgegangen.");
});
