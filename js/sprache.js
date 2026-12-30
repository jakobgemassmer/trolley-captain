/* Aus einem gesprochenen Einkauf wird eine Liste. Das Aufnehmen macht die Tastatur des Handys, hier kommt nur der Text an.
   Die Wörter stehen in js/config/sprache.js. Geprüft in tests/unit/sprache.test.js.
   gesprochenLesen(text) → { l: [{n, q, o, s, alt, statt, neu}], weg: [{n, g}] }
     n Name, q Menge, o Notiz, s Name des Geschäfts, alt = vorher genannte Menge, statt = ersetzt dieses Produkt,
     neu = der App unbekannt; weg = Gestrichenes, g = warum */
const ZAHLWOERTER = (() => {
  const einer = "null ein zwei drei vier fünf sechs sieben acht neun".split(" "),
    z = { eins: 1, zwo: 2, zehn: 10, elf: 11, zwölf: 12, sechzehn: 16, siebzehn: 17, hundert: 100, einhundert: 100 };
  einer.forEach((w, i) => {
    if (i > 1) z[w] = i;
    if (i > 2 && !z[w + "zehn"]) z[w + "zehn"] = i + 10;
    if (i > 1) z[w + "hundert"] = i * 100;
  });
  Object.entries({ zwanzig: 20, dreißig: 30, vierzig: 40, fünfzig: 50 }).forEach(([w, n]) => {
    z[w] = n;
    einer.forEach((e, i) => i && (z[e + "und" + w] = n + i));
  });
  return z;
})();
const ANSAGE_MENGE =
    "(?:\\d+(?:[.,]\\d+)?|eine[nr]?|ein)(?: ?(?:kg|g|ml|l|liter|kilo|gramm|packung(?:en)?|dosen?|flaschen?|gläser|glas|gläschen|becher|beutel|tüten?|kisten?|kästen|kasten|stück|bund))?",
  ANSAGE_NUR_MENGE = new RegExp("^(?:nur )?(" + ANSAGE_MENGE + ")$", "i"),
  WORT_VORN = "(?<![a-zäöüß])",
  WORT_ENDE = "(?![a-zäöüß])",
  EIGENSCHAFTSWORT = /(?:frei|arm|ig|isch)e?[nrs]?$/i;
/* Kennt die App das Wort als Produkt? Auch „Aufbackbrötchen“, das nur an seinem Ende zu erkennen ist */
const ansageKennt = s =>
  kennt(s) || (/^[a-zäöüß]{5,}$/i.test(s) && !EIGENSCHAFTSWORT.test(s) && !!katalogGang(s)) || kauftSonst(s);
/* Schon einmal eingetragen, auch wenn es nicht im Katalog steht */
const kauftSonst = s => Object.values(inhalt.hist).some(h => same(h[0], s));
const ansageSchreiben = n => {
  let x = schreiben(n);
  /* „passierte tomaten“: Manche Tastaturen schreiben alles klein */
  if (!/\p{Lu}/u.test(x)) x = x.replace(/\S+$/, w => w.charAt(0).toUpperCase() + w.slice(1));
  return x.charAt(0).toUpperCase() + x.slice(1);
};
/* Sorten, die ohne eigenes Produkt gemeint sind: „Eis, Vanille und Schoko“ */
const ansageSorte = (davor, s) =>
  !!davor && /^(?:eis|pudding)$/i.test(davor.n) && /^(?:vanille|schoko|stracciatella|karamell)$/i.test(s);
/* „2 Butter, noch Butter“ sind 3, „1 l Milch, noch Milch“ bleibt 1 l */
const ansageDazu = (a, b) => {
  const eins = (x, y) => x || (/^\d+$/.test(y) ? "1" : "");
  return mengenAddieren(eins(a, b), eins(b, a));
};
/* Ein Geschäft aus der Liste oder aus dem Katalog, sonst "" */
function ansageLaden(n) {
  const eigen = inhalt.stores.find(s => vergleichsform(s.name) === vergleichsform(n)),
    k = eigen ? null : storeCat(n);
  return eigen ? eigen.name : k ? k[0] : "";
}
/* Ein Stück ohne Satzzeichen an bekannten Produkten trennen: „mehl milch 5 äpfel gurken“ */
function ansageStuecke(s) {
  if (ansageKennt(parse(s).n)) return [s];
  const w = s.replace(/\([^)]*\)/g, m => m.replace(/ /g, "\u0001")).split(" "),
    l = [];
  let vor = [];
  for (let i = 0; i < w.length;) {
    let n = Math.min(4, w.length - i);
    while (n && !ansageKennt(w.slice(i, i + n).join(" "))) n--;
    if (n) {
      l.push([...vor, ...w.slice(i, i + n)].join(" "));
      vor = [];
      i += n;
    } else if (w[i][0] === "(" && l.length && !vor.length) l[l.length - 1] += " " + w[i++];
    else vor.push(w[i++]);
  }
  const rest = vor.join(" ");
  if (rest && (!l.length || ANSAGE_NUR_MENGE.test(rest))) l.push(rest);
  else if (rest) l[l.length - 1] += " " + rest;
  return l.map(x => x.replace(/\u0001/g, " "));
}
/* Alle Muster aus den Wortlisten. Erst beim ersten Ansagen gebaut: Sehr alte Browser kennen (?<!…) nicht, der Rest der App läuft dort
   trotzdem. */
let ansageVorrat = null;
function ansageMuster() {
  if (ansageVorrat) return ansageVorrat;
  /* Wortliste als Muster, Längeres zuerst */
  const L = {};
  Object.keys(SPRACHE).forEach(k => {
    L[k] =
      "(?:" +
      [...SPRACHE[k]]
        .map(w => w.toLowerCase())
        .sort((a, b) => b.length - a.length)
        .map(w => w.replace(/ +/g, " +").replace(/ä/g, "(?:ä|ae)").replace(/ß/g, "(?:ß|ss)").replace(/['’]/g, "['’]?"))
        .join("|") +
      ")";
  });
  const wort = s => new RegExp(WORT_VORN + "(?:" + s + ")" + WORT_ENDE, "gi"),
    vorn = (s, ende = "(?=\\s|$)\\s*") => new RegExp("^" + s + ende, "i"),
    klein = "(?: +(?:noch|auch|mir|uns|mal|bitte|gerne?|dass))*",
    korrektur = `(?:${L.nein}|${L.lieber}|${L.doch})`,
    sorte = L.sorten + "(?:e[nrs]?)?",
    dahinter = "(?= und| dann| noch|\\s*[,.;!?]|\\s*$)";
  return (ansageVorrat = {
    vorn: vorn(`(?!aber (?:ohne|mit|de[nr]|die|das) )(?:${L.fuell}|${L.dazu}|der|die|das|den)`),
    dazu: vorn(`(?:dann|${L.dazu})`),
    nein: vorn(L.nein),
    lieber: vorn(`(?:doch )?${L.lieber}(?: doch)?`),
    doch: vorn(L.doch),
    kein: vorn(`(?:doch )?${L.kein}(?: mehr)?(?: (?:die|den|das))?`, " "),
    zusatz: new RegExp(
      `^(?:aber |und zwar )?(?:(?:de[nr]|die|das) ([a-zäöüß]+en)|(?:(?:de[nr]|die|das) )?${L.zusatz} .+)$`,
      "i",
    ),
    ladenVor: new RegExp(`^${L.laden} (\\S+)(?: (.+))?$`, "i"),
    ladenHinter: new RegExp(`^(.+) ${L.laden} (\\S+(?: \\S+)?)$`, "i"),
    wofuerVor: new RegExp(`^(${L.wofuer} (?:den |die |das )?\\S+) (.+)$`, "i"),
    wofuerHinter: new RegExp(`^(.+?) (${L.wofuer}(?: .+)?)$`, "i"),
    zahlen: wort(
      Object.keys(ZAHLWOERTER)
        .sort((a, b) => b.length - a.length)
        .map(z => z + "(?: ?mal)?")
        .join("|"),
    ),
    mal: wort("(\\d+) ?(?:mal|x)"),
    einmal: wort("einmal"),
    ne: /(^|[,.;]| und| noch| dann| brauchen?| auch) (?:'?ne|'?nen|'?n) (?=\S+ \S|[^\s,.;]{4,})(?!lieber|besser|doch|kein|ich mein|\d)/gi,
    nicht: wort(`(?:doch )?(?:ja )?${L.nicht}(?: genug| mehr)?`),
    phrasen: wort(`(?!${korrektur}${WORT_ENDE})${L.phrasen}${klein}(?! +(?:nicht|doch|schon|keine?n?)${WORT_ENDE})`),
    /* „aber keine Milch“, „Milch ist alle“: wird gebraucht */
    alle: wort(
      `(?:aber|(?:wir|ich) hab(?:en|e)?)(?: gar| fast| auch)? keine?n?(?= )|(?:ist|sind|wird|werden)(?: auch| fast| bald| schon| leider)* ${L.alle}`,
    ),
    haben: wort("(?:wir|ich) hab(?:en|e)? (?:noch|schon|ja noch)(?= [^\\s,.;])"),
    sorten: new RegExp(`([a-zäöüß]{3,}) (${sorte} (?:und|oder) ${sorte})${dahinter}`, "gi"),
    sorteEine: new RegExp(`([a-zäöüß]{3,}) (${sorte})(?=\\s*[,.;!?]|\\s*$)`, "gi"),
    ungefaehr: wort(`(?:eine?n? )?${L.ungefaehr}`),
    korrekturen: wort(`(?:(?:(?:ah|ach|äh|oh) )*${korrektur}(?: |(?![a-zäöüß])))+`),
    grenze: wort(`dann|${L.dazu}`),
    grenzeKein: wort(`(?:doch )?${L.kein}(?= )`),
    zusammen: new RegExp(`${WORT_VORN}(${korrektur}) ?\\s*, (?=(?:doch )?(?:${L.kein}|${L.lieber}) )`, "gi"),
  });
}
/* Text in Stücke mit höchstens einer Aussage. Zeichen als Merker: \u0002 = Komma in einer Zahl, \u0003 = davor streichen,
   \u0005 = danach streichen */
function ansageZerlegen(text, M) {
  return (
    (" " + text.replace(/\s+/g, " ").trim() + " ")
      .replace(/(\d),(\d)/g, "$1\u0002$2")
      .replace(M.zahlen, m => String(ZAHLWOERTER[m.toLowerCase().replace(/ ?mal$/, "")]))
      .replace(M.mal, "$1")
      .replace(M.einmal, "")
      .replace(M.ne, "$1 eine ")
      /* „Schwarzbrot nicht Weißbrot“ */
      .replace(/(^ |[,.;] ?)(?!doch |aber |ja |bitte )(\S+) nicht (\S+)(?=\s*(?:[,.;]|$))/gi, "$1$2, kein $3")
      /* „Eier haben wir noch“, „Eier brauchen wir nicht“: vor den Wendungen, weil sie sich überschneiden */
      .replace(M.nicht, "\u0003,")
      .replace(M.phrasen, ",")
      .replace(M.alle, ",")
      .replace(M.haben, ", \u0005")
      .replace(M.sorten, "$1 ($2)")
      .replace(M.sorteEine, "$1 ($2)")
      .replace(M.ungefaehr, "")
      /* Grenzen vor Wörtern, die etwas ändern oder aufzählen */
      .replace(M.korrekturen, m => " , " + m.trim() + " ")
      .replace(M.grenze, ", $&")
      .replace(M.grenzeKein, ", $&")
      .replace(M.zusammen, "$1 ")
      /* Sprachpausen stehen oft als Punkt, in „1.5“ nicht */
      .split(/[,;!?\n]|\.(?!\d)| und (?![^(]*\))/i)
      .map(s => s.replace(/\s+/g, " ").trim())
      .filter(Boolean)
  );
}
/* „bei dm Shampoo“ gilt auch für alles danach (vor), „Shampoo von dm“ nur hier (nur) */
function ansageOrt(s, M) {
  let m = M.ladenVor.exec(s);
  if (m) {
    const [zwei, ...rest] = (m[2] || "").split(" "),
      lang = zwei && ansageLaden(m[1] + " " + zwei),
      kurz = ansageLaden(m[1]);
    if (lang) return { s: rest.join(" "), vor: lang };
    if (kurz) return { s: m[2] || "", vor: kurz };
  }
  m = M.ladenHinter.exec(s);
  const nur = m && ansageLaden(m[2]);
  return nur ? { s: m[1], nur } : { s };
}
function gesprochenLesen(text) {
  const M = ansageMuster(),
    l = [],
    weg = [];
  /* Was für das nächste Produkt gilt, bis es kommt */
  let nein = false,
    lieber = false,
    doch = false,
    zuletzt = null /* zuletzt eingetragen, für „nein, drei“ und „lieber Margarine“ */,
    laden = "";
  const suche = n => l.findIndex(x => same(x.n, n)),
    fertig = () => {
      nein = lieber = doch = false;
    },
    istZusatz = s => {
      const m = M.zusatz.exec(s);
      return !!m && !(m[1] && ansageKennt(m[1]));
    },
    streichen = (n, g) => {
      const i = suche(n);
      weg.push({ n: i >= 0 ? l[i].n : ansageSchreiben(n), g });
      if (i >= 0) l.splice(i, 1);
      zuletzt = null;
    },
    mengeSetzen = (x, q) => {
      if (x.q === q) return;
      x.alt = x.q || "ohne Menge";
      x.q = q;
    };
  /* Nur eine Menge gehört zum Produkt davor: „Milch, zwei Liter“. „2 Liter, nein drei“ meint Liter. */
  const nurMenge = t => {
    if (!zuletzt) return;
    const q = parse(t.replace(/ stück$/i, "") + " Xyz").q || "1",
      e = /^\d+(?:[.,]\d+)? (.+)$/.exec(zuletzt.q),
      neu = /^\d+$/.test(q) && e ? q + " " + e[1] : q;
    if (zuletzt.q) mengeSetzen(zuletzt, neu);
    else zuletzt.q = neu;
  };
  const eintragen = (t, wofuer, ort, dazu, erstes) => {
    const m = M.wofuerHinter.exec(t) || (wofuer && [0, t, wofuer]),
      roh = (m ? m[1] : t).replace(/ (\d+) stück$/i, " $1"),
      ohneEin = roh.replace(/^(?:eine[nr]?|ein) (?!paar)(?=\S+$)/i, ""),
      p = parse(ohneEin),
      n = ansageSchreiben(p.n),
      o = notizen(p.o, m && m[2]),
      x = l[suche(n)];
    /* „eine Gurke“ steht als „Gurken“ da, dann muss die Eins dazu */
    if (ohneEin !== roh && !p.q && n.toLowerCase() !== p.n.toLowerCase()) p.q = "1";
    if (x) {
      if (dazu && !nein && !lieber && !doch) x.q = ansageDazu(x.q, p.q);
      else if (p.q) mengeSetzen(x, p.q);
      x.o = notizen(x.o, o);
      zuletzt = x;
      return;
    }
    const neu = { n, q: p.q, o, s: ort || laden, neu: !ansageKennt(p.n) && !katalogGang(p.n) };
    if ((nein || lieber) && zuletzt && erstes) {
      neu.statt = zuletzt.n;
      weg.push({ n: zuletzt.n, g: "ersetzt durch " + n });
      l.splice(l.indexOf(zuletzt), 1, neu);
    } else l.push(neu);
    zuletzt = neu;
  };
  for (let s of ansageZerlegen(text, M)) {
    let kein = s[0] === "\u0005",
      dazu = false;
    if (kein) s = s.slice(1).trim();
    /* Wörter am Anfang abarbeiten, bis das Produkt kommt */
    for (let davor; davor !== s;) {
      davor = s;
      if (M.kein.test(s)) {
        kein = true;
        s = s.replace(M.kein, "");
      } else if (M.nein.test(s)) {
        nein = true;
        s = s.replace(M.nein, "");
      } else if (M.lieber.test(s)) {
        lieber = true;
        s = s.replace(M.lieber, "");
      } else if (M.doch.test(s)) {
        doch = true;
        s = s.replace(M.doch, "");
      } else if (M.vorn.test(s) && !(zuletzt && istZusatz(s))) {
        if (M.dazu.test(s)) dazu = true;
        s = s.replace(M.vorn, "");
      }
    }
    s = s
      .replace(/ (?:noch|mehr|bitte|dazu|auch|halt|gerne?|lieber|ähm?|ja|und|die|der|das)$/i, "")
      .replace(/\u0002/g, ",")
      .trim();
    if (dazu && !lieber) nein = false;
    if (!s) continue;
    /* „statt Butter Margarine“ und „Margarine statt Butter“ */
    let m = /^(?:an)?statt(?: der| dem| den)? (\S+) (.+)$/i.exec(s);
    if (!m) {
      const x = /^(.+) (?:an)?statt(?: der| dem| den)? (.+)$/i.exec(s);
      if (x) m = [0, x[2], x[1]];
    }
    if (m) {
      streichen(parse(m[1]).n, "ersetzt durch " + ansageSchreiben(parse(m[2]).n));
      s = m[2];
    }
    const ort = ansageOrt(s, M);
    if (ort.vor) laden = ort.vor;
    const letztesWeg = ort.s.endsWith("\u0003");
    s = ort.s.replace(/\s*\u0003/g, "");
    if (!s) {
      if (letztesWeg && zuletzt) streichen(zuletzt.n, "doch nicht");
      continue;
    }
    /* „für die Lasagne Hackfleisch“ */
    m = M.wofuerVor.exec(s);
    const wofuer = m && !ansageKennt(m[1]) ? m[1].charAt(0).toLowerCase() + m[1].slice(1) : "";
    if (wofuer) s = m[2];
    /* „Trauben, die kernlosen“, „Saft, aber den ohne Fruchtfleisch“ */
    if (!kein && !letztesWeg && zuletzt && (istZusatz(s) || ansageSorte(zuletzt, s))) {
      zuletzt.o = notizen(zuletzt.o, s.replace(/^(?:aber |und zwar )?(?:(?:de[nr]|die|das) (?=ohne|mit|am))?/i, ""));
      continue;
    }
    ansageStuecke(s).forEach((t, nr, alle) => {
      const menge = ANSAGE_NUR_MENGE.exec(t);
      if (kein ? nr === 0 : letztesWeg && nr === alle.length - 1)
        streichen(parse(t).n, kein ? "doch nicht" : "haben wir noch");
      else if (menge) nurMenge(menge[1]);
      else eintragen(t, nr ? "" : wofuer, ort.nur, dazu, nr === 0);
      fertig();
    });
  }
  return { l, weg };
}
