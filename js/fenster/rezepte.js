/* Fenster: Vorlagen und Rezepte. Sie gehören zur Liste, alle können sie sehen und ändern.
   Vorlage = Einkauf, der sich wiederholt. Rezept = Zutaten für eine Zahl von Personen. */
const sammlung = () =>
    inhalt.rezepte.filter(r => !r.x).sort((a, b) => (b.v || 0) - (a.v || 0) || a.n.localeCompare(b.n, "de")),
  rezeptMit = id => inhalt.rezepte.find(r => r.id === id && !r.x),
  rezeptZahl = () => {
    const n = sammlung().length;
    return n ? n + " gespeichert" : "Für alles, was du öfter kaufst";
  };
/* offenesRezept = {id, p = Personen, ab = Nummern der abgewählten Zutaten, s = Geschäft}, entwurf = was gerade eingefügt oder bearbeitet wird,
   sammlungTiefe = so viele Fenster liegen unter der Sammlung */
let offenesRezept = null,
  entwurf = null,
  sammlungTiefe = 0;
function rezepteOeffnen() {
  if (!liste) return;
  coachDone("p");
  sammlungTiefe = 0;
  sammlungSheet();
}
function sammlungSheet() {
  const l = sammlung(),
    zeile = r =>
      `<button class="lr" data-rez="${esc(r.id)}"><span class="le" aria-hidden="true">${r.v ? "🧺" : "🍳"}</span><span class="lt"><b>${esc(r.n)}</b><small>${r.v ? r.z.length + (r.z.length === 1 ? " Produkt" : " Produkte") : `${r.p ? r.p + (r.p === 1 ? " Person, " : " Personen, ") : ""}${r.z.length} ${r.z.length === 1 ? "Zutat" : "Zutaten"}`}</small></span></button>`,
    teil = (titel, x) => (x.length ? `<p class="fl">${titel}</p>${x.map(zeile).join("")}` : "");
  sheet(
    `<h2>Vorlagen und Rezepte</h2><p class="hint">${l.length ? "Alle in dieser Liste sehen sie und können sie ändern." : "Speichere Rezepte und Einkäufe, die sich wiederholen. Alle in dieser Liste können sie benutzen."}</p>` +
      teil(
        "Vorlagen",
        l.filter(r => r.v),
      ) +
      teil(
        "Rezepte",
        l.filter(r => !r.v),
      ) +
      `<button class="add2" id="rze">+ Vorlage erstellen</button><button class="add2" id="rzn">+ Rezept einfügen</button>` +
      (sichtbare().some(i => !i.d)
        ? `<button class="add2" id="rzv">+ Aktuelle Liste als Vorlage speichern</button>`
        : ""),
  );
}
const steller = (id, p) =>
  `<div class="qr1"><span class="fl">Personen</span><div class="stp"><button data-${id}="-1" aria-label="Weniger"${p > 1 ? "" : " disabled"}>${ICONS.minus}</button><output>${p}</output><button class="xp" data-${id}="1" aria-label="Mehr"${p < GRENZEN.personen ? "" : " disabled"}>${ICONS.plus}</button></div></div>`;
const stehtDa = (n, s) => inhalt.items.some(i => !i.x && !i.d && geschaeftVon(i) === s && same(i.n, n));
/* Geschäft einer Zutat: aus der Vorlage, sonst das gewählte */
const zutatLaden = x => (x.s && geschaeftMit(x.s) ? x.s : offenesRezept.s);
function rezeptAuf(id) {
  const r = rezeptMit(id);
  if (!r) return;
  offenesRezept = { id, p: r.p || 4, s: inhalt.sel, ab: new Set() };
  r.z.forEach((x, n) => {
    if (r.v ? stehtDa(x.n, zutatLaden(x)) : hastDuNoch(x.n)) offenesRezept.ab.add(n);
  });
  weiter(rezeptSheet, sammlungSheet);
}
/* Ein Rezept oder eine Vorlage: auswählen, was auf die Liste soll */
function rezeptSheet() {
  const o = offenesRezept,
    r = rezeptMit(o.id);
  if (!r) return zurueck(); /* inzwischen von jemand anderem gelöscht */
  const f = r.v ? 1 : o.p / (r.p || 4),
    mehrere = inhalt.stores.length > 1,
    zutat = (x, n) => {
      const an = !o.ab.has(n),
        q = mengeMal(x.q || "", f),
        info = [
          x.o,
          r.v && mehrere && geschaeftMit(zutatLaden(x)).name,
          stehtDa(x.n, zutatLaden(x))
            ? "steht schon auf der Liste"
            : !an && !r.v && hastDuNoch(x.n) && "Hast du vermutlich noch",
        ].filter(Boolean);
      return `<button class="lr sel${an ? " on" : ""}" data-ra="${n}" role="checkbox" aria-checked="${an}"><span class="ck"></span><span class="lt"><b>${esc(x.n)}</b>${info.length ? `<small>${esc(info.join(" · "))}</small>` : ""}</span>${q ? `<span class="pq">${esc(q)}</span>` : ""}</button>`;
    },
    zahl = r.z.length - o.ab.size;
  sheet(
    `<h2>${esc(r.n)}</h2>` +
      (r.v ? "" : steller("rp", o.p)) +
      r.z.map(zutat).join("") +
      (mehrere && (!r.v || r.z.some(x => !geschaeftMit(x.s)))
        ? `<p class="fl rzg">Geschäft</p><div class="chips">${inhalt.stores.map(s => `<button class="chip${s.id === o.s ? " on" : ""}" data-rs="${esc(s.id)}" aria-pressed="${s.id === o.s}">${esc(s.name)}</button>`).join("")}</div>`
        : "") +
      `<button class="fin" id="rzg"${zahl > 0 ? "" : " disabled"}>${zahl > 0 ? zahl + (zahl === 1 ? " Produkt" : " Produkte") + " auf die Liste" : "Nichts ausgewählt"}</button><button class="skip" id="rzb">Bearbeiten</button>`,
  );
}
function rezeptEintragen() {
  const o = offenesRezept,
    r = rezeptMit(o.id);
  if (!r) return zurueck();
  const f = r.v ? 1 : o.p / (r.p || 4),
    l = r.z.filter((x, n) => !o.ab.has(n));
  closeSheet();
  inLaeden(
    l.map(x => ({ n: x.n, q: mengeMal(x.q || "", f), o: x.o || "", s: zutatLaden(x) })),
    `${l.length} ${l.length === 1 ? "Produkt" : "Produkte"} aus „${r.n}“ eingetragen`,
  );
}
/* Produkte in ihre Geschäfte eintragen. l = [{n, q, o, s}], meldung mit „Rückgängig“ für alles zusammen */
function inLaeden(l, meldung) {
  const zurueckAlle = [...new Set(l.map(x => x.s))].map(s =>
    addAll(
      l.filter(x => x.s === s).map(({ n, q, o }) => ({ n, q, o })),
      s,
      true,
    ),
  );
  toast(meldung, LANG, { t: "Rückgängig", f: () => zurueckAlle.forEach(z => z()) });
}
/* ---- Rezept einfügen ---- */
function einfuegenSheet() {
  sheet(
    `<h2>Rezept einfügen</h2><p class="hint">Kopiere den Text aus dem Browser oder einer Nachricht. Die App sucht Zutaten, Mengen und Personen heraus.</p><textarea class="fi" id="rzt" rows="9" aria-label="Text des Rezepts" placeholder="Lasagne für 4 Personen&#10;500 g Hackfleisch&#10;2 Dosen Tomaten&#10;…">${esc(entwurf.text || "")}</textarea><button class="fin" id="rzl">Weiter</button>`,
  );
}
function einfuegenLesen() {
  const text = $("rzt").value,
    r = rezeptLesen(text);
  if (!r.z.length) return toast(text.trim() ? "Darin habe ich keine Zutaten gefunden" : "Füge erst den Text ein");
  entwurf = { text, n: r.n, p: r.p, z: r.z, fragen: !r.n || !r.p, name: !r.n };
  if (!entwurf.fragen) return entwurfSpeichern();
  weiter(frageSheet, einfuegenSheet);
}
/* Was im Text fehlt: einmal nachfragen */
function frageSheet() {
  const e = entwurf,
    ohneP = !e.p || e.gefragt;
  e.gefragt = ohneP;
  e.p = e.p || 4;
  sheet(
    `<h2>${e.name ? "Fast fertig" : "Für wie viele Personen?"}</h2>` +
      (e.name
        ? `<label class="fl" for="rzf">Name</label><input class="fi" id="rzf" value="${esc(e.n)}" maxlength="${GRENZEN.lname}" placeholder="z. B. Lasagne" autocomplete="off" enterkeyhint="done">`
        : "") +
      (ohneP
        ? `<p class="hint">${e.name ? "Für wie viele Personen das Rezept ist, steht nicht dabei." : `Bei „${esc(e.n)}“ steht es nicht dabei.`} Damit rechnet die App die Mengen um.</p>${steller("rf", e.p)}`
        : "") +
      `<button class="fin" id="rzs">Speichern</button>` +
      (ohneP ? `<button class="skip" id="rzw">Weiß ich nicht</button>` : ""),
  );
}
const frageName = () => {
  if ($("rzf")) entwurf.n = alsText($("rzf").value, GRENZEN.lname);
};
function entwurfSpeichern(meldung = "Gespeichert") {
  const { n, p, z } = entwurf,
    id = rezeptSpeichern({ id: uid() + uid(), n: n || "Neues Rezept", p, z });
  if (!id) return;
  /* Von hier führt „Zurück“ in die Sammlung, nicht zum Einfügen */
  stapel.length = sammlungTiefe;
  rezeptAuf(id);
  toast(meldung, MITTEL);
}
/* Speichert eine neue Fassung. Zu Langes verliert erst seine Notizen, dann die letzten Zutaten. */
function rezeptSpeichern(neu) {
  const da = inhalt.rezepte.find(r => r.id === neu.id);
  if (!da && inhalt.rezepte.length >= GRENZEN.rezepte) {
    toast("Höchstens " + GRENZEN.rezepte + " Vorlagen und Rezepte");
    return "";
  }
  const r = rezept(neu.id, { ...neu, t: newer(da && da.t) }),
    lang = () => bytes(JSON.stringify(r)).length > SERVER.rezept;
  if (lang()) r.z.forEach(x => delete x.o);
  while (lang()) r.z.pop();
  rezeptMischen(inhalt.rezepte, r);
  save();
  return r.id;
}
/* ---- Bearbeiten, auch für eine neue Vorlage ---- */
function bearbeitenSheet() {
  const e = entwurf;
  sheet(
    `<h2>${e.id ? "Bearbeiten" : "Neue Vorlage"}</h2><label class="fl" for="rbn">Name</label><input class="fi" id="rbn" value="${esc(e.n)}" maxlength="${GRENZEN.lname}" placeholder="z. B. ${e.v ? "Wocheneinkauf" : "Lasagne"}" autocomplete="off" enterkeyhint="done">` +
      (e.v ? "" : steller("rf", e.p)) +
      `<label class="fl" for="rbz">${e.v ? "Produkte" : "Zutaten"}, je Zeile eins</label><textarea class="fi" id="rbz"${e.v && !e.zt ? ` placeholder="Milch 2 l&#10;Brot&#10;6 Eier&#10;…"` : ""} rows="${Math.min(Math.max(e.zt.split("\n").length + 1, 5), 12)}">${esc(e.zt)}</textarea><button class="fin" id="rbs">Speichern</button>` +
      (e.id ? `<button class="skip" id="rbx">Löschen</button>` : ""),
  );
}
const bearbeitenMerken = () => {
  if (!$("rbn")) return frageName();
  entwurf.n = $("rbn").value;
  entwurf.zt = $("rbz").value;
};
function bearbeitenFertig() {
  bearbeitenMerken();
  const e = entwurf,
    n = alsText(e.n, GRENZEN.lname),
    /* Unveränderte Zeilen behalten alles, auch ihr Geschäft */
    alt = new Map(e.z.map(x => [zutatZeile(x), x])),
    /* In einer Vorlage gilt dasselbe wie beim Eintragen: auch mit Komma oder hintereinander weg. Das Geschäft bleibt, wenn sich nur die
       Menge ändert. */
    neu = x =>
      e.v
        ? eingabeLesen(x).map(({ n, q, o }) => ({
            n: n[0].toUpperCase() + n.slice(1),
            q,
            o,
            s: (e.z.find(y => same(y.n, n)) || {}).s,
          }))
        : [parse(x)],
    z = e.zt
      .split("\n")
      .map(x => x.trim())
      .filter(Boolean)
      .flatMap(x => (alt.has(x) ? [alt.get(x)] : neu(x)));
  if (!n) {
    $("rbn").focus();
    return toast("Bitte einen Namen eingeben");
  }
  if (!z.length) return toast("Bitte mindestens ein Produkt eingeben");
  const id = rezeptSpeichern({ id: e.id || uid() + uid(), n, p: e.p, v: e.v, z });
  if (!id) return;
  stapel.length = sammlungTiefe;
  /* Selbst Getipptes gleich zeigen. Aus der aktuellen Liste steht ohnehin noch alles darauf. */
  if (e.id || !e.z.length) rezeptAuf(id);
  else sammlungSheet();
  toast(e.id ? "Geändert" : "Vorlage gespeichert");
}
function rezeptLoeschen() {
  const c = liste,
    r = rezeptMit(entwurf.id);
  stapel.length = sammlungTiefe;
  if (r) {
    rezeptMischen(inhalt.rezepte, { id: r.id, n: "x", z: [], x: 1, t: newer(r.t) });
    save();
    toast(`„${r.n}“ gelöscht`, 0, {
      t: "Rückgängig",
      f() {
        if (liste !== c) return;
        rezeptSpeichern(r);
        if ($("rzn")) sammlungSheet();
      },
    });
  }
  sammlungSheet();
}
Object.assign(TIPP, {
  mr() {
    coachDone("p");
    sammlungTiefe = 1;
    weiter(sammlungSheet, menuSheet);
  },
  ".rez": rezeptAuf,
  rzn() {
    entwurf = { text: "" };
    weiter(einfuegenSheet, sammlungSheet);
    $("rzt").focus();
  },
  rzl: einfuegenLesen,
  rze() {
    entwurf = { n: "", v: 1, z: [], zt: "" };
    weiter(bearbeitenSheet, sammlungSheet);
    $("rbn").focus();
  },
  rzv() {
    const z = sichtbare()
      .filter(i => !i.d)
      .map(({ n, q, o, s }) => ({ n, q, o, s }));
    entwurf = { n: "", v: 1, z, zt: z.map(zutatZeile).join("\n") };
    weiter(bearbeitenSheet, sammlungSheet);
    $("rbn").focus();
  },
  ".rp"(d) {
    offenesRezept.p += Number(d);
    rezeptSheet();
  },
  ".ra"(n) {
    const x = Number(n),
      y = $("sh").scrollTop;
    if (!offenesRezept.ab.delete(x)) offenesRezept.ab.add(x);
    rezeptSheet();
    $("sh").scrollTop = y;
    const b = $("sh").querySelector(`[data-ra="${x}"]`);
    if (b) b.focus({ preventScroll: true });
  },
  ".rs"(s) {
    offenesRezept.s = s;
    rezeptSheet();
  },
  rzg: rezeptEintragen,
  rzb() {
    const r = rezeptMit(offenesRezept.id);
    if (!r) return zurueck();
    entwurf = { ...r, p: r.p || 4, zt: r.z.map(zutatZeile).join("\n") };
    weiter(bearbeitenSheet, rezeptSheet);
  },
  /* Personen in der Nachfrage und beim Bearbeiten */
  ".rf"(d) {
    bearbeitenMerken();
    entwurf.p += Number(d);
    if ($("rbn")) bearbeitenSheet();
    else frageSheet();
  },
  rzs() {
    frageName();
    entwurfSpeichern();
  },
  rzw() {
    frageName();
    entwurf.p = 4;
    entwurfSpeichern("Für 4 Personen gespeichert. Das kannst du ändern.");
  },
  rbs: bearbeitenFertig,
  rbx: rezeptLoeschen,
});
Object.assign(EINGABE, { rzf: () => TIPP.rzs() });
