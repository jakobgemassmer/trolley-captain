/* Aus einem gesprochenen Einkauf wird eine Liste. Das Aufnehmen macht die Tastatur des Handys, hier kommt nur der Text an.
   Die Wörter stehen in js/config/sprache.js. Geprüft in tests/unit/sprache.test.js.
   gesprochenLesen(text) → { l: [{n, q, o, s, alt, statt, neu}], weg: [{n, g}] }
     n Name, q Menge, o Notiz, s Name des Geschäfts, alt = vorher genannte Menge, statt = ersetzt dieses Produkt,
     neu = der App unbekannt, frage = unklar: { w: das Wort, l: Vorschläge, roh: so gesagt, zu: Produkt davor,
   leise: steht für sich, nur anbieten statt fragen }; weg = Gestrichenes, g = warum */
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
/* Was beim Sprechen zwischen den Wörtern steht: „wir haben jetzt leider auch keine Milch“ */
const NEBENBEI =
  "(?: (?:gar|fast|auch|bald|schon|leider|jetzt|mal|kurz|eben|grad|gerade|schnell|noch|nochmal|ja|glaube ich|übrigens|inzwischen|überhaupt|eigentlich|wohl|wieder|uns|mir|mich|da|ich|wir))*";
const ANSAGE_MENGE =
    "(?:\\d+(?:[.,]\\d+)?|eine[nr]?|ein)(?: ?(?:kg|g|ml|l|liter|kilo|gramm|packung(?:en)?|dosen?|flaschen?|gläser|glas|gläschen|becher|beutel|tüten?|kisten?|kästen|kasten|stück|bund))?",
  ANSAGE_NUR_MENGE = new RegExp("^(?:nur )?(" + ANSAGE_MENGE + ")$", "i"),
  WORT_VORN = "(?<![a-zäöüß])",
  WORT_ENDE = "(?![a-zäöüß])",
  EIGENSCHAFTSWORT = /(?:frei|arm|ig|isch)e?[nrs]?$/i;
/* Kennt die App das Wort als Produkt? Auch „Aufbackbrötchen“, das nur an seinem Ende zu erkennen ist */
const ansageKennt = s =>
  kennt(s) || (/^[a-zäöüß]{5,}$/i.test(s) && !EIGENSCHAFTSWORT.test(s) && !!katalogGang(s)) || kauftSonst(s);
/* Schon eingetragen, auch wenn es nicht im Katalog steht. Erst beim zweiten Mal, sonst gälte jedes falsch Verstandene als bekannt. */
const kauftSonst = s =>
  Object.values(inhalt.hist).some(h => h[1] > 1 && same(h[0], s)) &&
  !s.split(" ").some(w => ansageWissen().leer.has(ansageWort(w)) || ANSAGE_EINHEIT.test(w));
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
/* ---- Was gehört zum Produkt? ----
   Vor und hinter einem Produkt steht beim Sprechen vieles, was keins ist. Die Wortlisten als Mengen, dazu alle Wörter aus dem Katalog. */
let ansageWoerter = null;
function ansageWissen() {
  if (ansageWoerter && ansageWoerter.von === katalogIndex) return ansageWoerter;
  const teile = new Set(),
    namen = [...katalogIndex.namen, ...SPRACHE.arten];
  namen.forEach(n =>
    n
      .toLowerCase()
      .split(/[^a-zäöüßé]+/)
      .forEach(w => w.length > 2 && teile.add(w)),
  );
  return (ansageWoerter = {
    von: katalogIndex,
    teile,
    namen,
    satz: new Set(SPRACHE.satz),
    leer: new Set([...SPRACHE.fuell, ...SPRACHE.vorwort, ...SPRACHE.satz]),
    fuell: new Set([...SPRACHE.fuell, ...SPRACHE.satz]),
    marken: new Set(SPRACHE.marken),
    sorten: new Set(SPRACHE.sortennamen),
    vorsilben: new Set(SPRACHE.vorsilben),
    paare: new Set(SPRACHE.paare),
    eigenschaft: new RegExp(`^(?:${SPRACHE.eigenschaften.join("|")})(?:e[nrsm]?)?$`, "i"),
  });
}
const ansageWort = w => w.toLowerCase().replace(/['’]/g, ""),
  ANSAGE_EINHEIT =
    /^(?:kilo|kg|liter|l|pfund|packung|päckchen|dose|flasche|glas|gläschen|becher|beutel|tüte|kiste|kasten|bund|netz|tafel|rolle|tube|schale|karton|sack|stange|scheibe|stück)$/i,
  ANSAGE_ARTIKEL = /^(?:'?ne[nrm]?|'?n|eine?[nmrs]?|ein)$/i;
/* Wörter vor dem Produkt: Mengen und Beschreibungen bleiben. „eine 2 Kilo“ wird „2 Kilo“, „Kilo“ allein „1 Kilo“. */
function ansageVorn(w) {
  const { leer } = ansageWissen();
  return (
    w
      /* „Kinder Zahnpasta“, aber nicht „die Kinder wollen Eis“ */
      .filter(
        (x, i) =>
          !leer.has(ansageWort(x)) || (x === "Kinder" && i === w.length - 1 && !leer.has(ansageWort(w[i - 1] || ""))),
      )
      .filter((x, i, l) => !(ANSAGE_ARTIKEL.test(x) && /^\d/.test(l[i + 1] || "")))
      .flatMap((x, i, l) =>
        ANSAGE_EINHEIT.test(x) && !/^[\d½¼¾]|^halbe/.test(l[i - 1] || "") && !ANSAGE_ARTIKEL.test(l[i - 1] || "")
          ? ["1", x]
          : [ANSAGE_ARTIKEL.test(x) && ANSAGE_EINHEIT.test(l[i + 1] || "") ? "1" : x],
      )
  );
}
/* Wörter ohne bekanntes Produkt: vorn und hinten weg, was nichts bedeutet. "" = es war gar kein Produkt gemeint */
function ansageRest(w, hinten) {
  const { leer, fuell, satz } = ansageWissen(),
    s = w.findIndex(x => satz.has(ansageWort(x)));
  /* „Brot das wir neulich hatten“: ab dem Satz ist es keine Beschreibung mehr */
  if (hinten && s >= 0) w = w.slice(0, s);
  let a = 0,
    b = w.length;
  while (a < b && (hinten ? fuell : leer).has(ansageWort(w[a]))) a++;
  while (b > a && leer.has(ansageWort(w[b - 1]))) b--;
  return w.slice(a, b);
}
/* Passt das Wort vor ein Produkt? „rote“, „Bio“, „Barilla“, „Nürnberger“ ja, „Rhodel“ nein */
function ansagePasst(w) {
  const { teile, marken, sorten, eigenschaft } = ansageWissen(),
    k = ansageWort(w).replace(/[^\p{L}\p{N}%-]/gu, "");
  return (
    !k ||
    /[\d%½¼¾]/.test(k) ||
    marken.has(k) ||
    sorten.has(k) ||
    /* „unbehandelte“, „essreife“ */
    /^\p{Ll}{4,}e[nrsm]?$/u.test(w) ||
    marken.has(w.toLowerCase()) ||
    eigenschaft.test(k) ||
    /(?:frei|arm|reich|ig|isch|lich|bar|iert|haltig)(?:e[nrsm]?)?$/.test(k) ||
    /^ge.+(?:t|en)(?:e[nrsm]?)?$/.test(k) ||
    /^\p{Lu}\p{L}{3,}er$/u.test(w) ||
    teile.has(k) ||
    (k.length > 4 && [...teile].some(t => t.startsWith(k))) ||
    (k.length > 3 && teile.has(k.replace(/e?[nrsm]?$/, "")))
  );
}
/* So klingt ein Wort, ganz grob: „Rhodel“ und „rote“ fangen gleich an. Selbstlaute zählen nicht. */
const ansageKlang = w =>
  buchstaben(w)
    .replace(/sch/g, "8")
    .replace(/ph|[fvw]/g, "3")
    .replace(/[aeiouyjh]/g, "")
    .replace(/[bp]/g, "1")
    .replace(/[dt]/g, "2")
    .replace(/[gkqxc]/g, "4")
    .replace(/[mn]/g, "6")
    .replace(/[szß]/g, "8")
    .replace(/(.)\1+/g, "$1");
/* Wie ähnlich zwei Wörter anfangen, ab 2 ist es kein Zufall mehr */
function ansageNah(a, b) {
  const x = ansageKlang(a),
    y = ansageKlang(b);
  let i = 0;
  while (i < x.length && x[i] === y[i]) i++;
  return i ? 2 * i - Math.abs(x.length - y.length) / 2 : -1;
}
/* Sorten eines Produkts, die ähnlich klingenden zuerst: Linsen und „Rhodel“ → Rote Linsen, Grüne Linsen, Gelbe Linsen */
function ansageSorten(kern, wort) {
  const k = kern.toLowerCase(),
    g = grundform(kern),
    gang = katalogGang(kern);
  return [
    ...new Map(
      ansageWissen()
        .namen.map(n => {
          const l = n.split(" "),
            vorn =
              l.length === 2 && grundform(l[1]) === g
                ? l[0]
                : l.length === 1 && n.length > k.length + 2 && n.toLowerCase().endsWith(k)
                  ? n.slice(0, -k.length)
                  : "";
          const x = vorn && ansageNah(vorn, wort);
          return vorn && (x > 2 || katalogGang(n) === gang) && [schluessel(n), [x, n]];
        })
        .filter(Boolean)
        .reverse(),
    ).values(),
  ]
    .reverse()
    .sort((a, b) => b[0] - a[0])
    .slice(0, 3)
    .map(x => x[1]);
}
/* Für ein unbekanntes Wort: nur was fast gleich geschrieben wird oder gleich klingt. Raten wäre schlechter als fragen. */
function ansageAehnlich(n) {
  const k = ansageKlang(n),
    l = [tippfehler(n), ...(k.length > 3 ? katalogIndex.sug.filter(x => ansageKlang(x) === k) : [])];
  return [...new Set(l.filter(Boolean))].slice(0, 2);
}
/* Name mit Wörtern davor prüfen: { n, frage }. frage = { w: das unklare Wort, l: Vorschläge, roh: so gesagt } */
function ansagePruefen(n, kern) {
  const roh = n;
  /* „Rodel-Linsen“ */
  if (!kern) {
    /* „Rhodellinsen“ */
    if (/^\p{L}{8,}$/u.test(n) && !ansageWissen().teile.has(n.toLowerCase())) {
      const ende = [...katalogIndex.ex.keys()]
          .filter(x => x.length > 3 && n.toLowerCase().endsWith(x))
          .sort((a, b) => b.length - a.length)[0],
        wort = ende && n.slice(0, -ende.length),
        k = ende && ende.charAt(0).toUpperCase() + ende.slice(1),
        l = wort && wort.length > 2 && !ansagePasst(wort) ? ansageSorten(k, wort) : [];
      return l.length && ansageNah(l[0], wort) > 2 ? { n: k, frage: { w: wort, l, roh } } : { n };
    }
    const m = /^(\p{L}{3,})-(\p{L}{3,})$/u.exec(n);
    if (!m || kennt(n) || !kennt(m[2]) || ansagePasst(m[1])) return { n };
    n = m[1] + " " + m[2];
    kern = m[2];
  }
  if (n.length <= kern.length || !n.toLowerCase().endsWith(kern.toLowerCase())) return { n };
  const davor = n.slice(0, -kern.length).trim().split(" "),
    fremd = davor.filter(w => !ansagePasst(w)),
    rest = [...davor.filter(w => ansagePasst(w)), kern].join(" ");
  if (!fremd.length) return { n };
  /* Ein, zwei Wörter können falsch verstanden sein. Mehr gehörten zu einem Satz. */
  return fremd.length > 2
    ? { n: rest }
    : { n: rest, frage: { w: fremd.join(" "), l: ansageSorten(kern, fremd.join(" ")), roh } };
}
const ANSAGE_BINDET = /^(?:für|fürs|zum|zur|mit|ohne|gegen|aus|von|vom|am|im|in)$/i;
/* Ein Stück ohne Satzzeichen an bekannten Produkten trennen: „mehl milch 5 äpfel gurken“. [{t, k}], k = Produkt ohne das davor,
   unklar = vielleicht gar kein Produkt, dahinter = Unbekanntes hinter einem Produkt */
function ansageStuecke(s) {
  if (ansageKennt(parse(s).n)) return [{ t: s, k: "" }];
  const { marken, satz } = ansageWissen(),
    { ex } = katalogIndex,
    w = s.replace(/\([^)]*\)/g, m => m.replace(/ /g, "\u0001")).split(" "),
    istMarke = x => marken.has(x.toLowerCase()) || marken.has(ansageWort(x)),
    laenge = i => {
      let n = Math.min(4, w.length - i);
      while (n && !ansageKennt(w.slice(i, i + n).join(" "))) n--;
      /* „butter milch“ sind zwei, „Kinder Riegel“ ist eins */
      if (
        n === 2 &&
        !ex.has(
          w
            .slice(i, i + 2)
            .join(" ")
            .toLowerCase(),
        ) &&
        [w[i], w[i + 1]].every(x => ex.has(x.toLowerCase()))
      )
        return 1;
      /* „der“, „gut“ und Ähnliches ist nie ein Produkt */
      return n === 1 && ansageWissen().leer.has(ansageWort(w[i])) ? 0 : n;
    },
    /* „Berg Linsen“, „Brat Kartoffeln“: ein Wort, das die Tastatur getrennt hat. „Butter Milch“ sind zwei Produkte. */
    getrennt = i => {
      if (!w[i + 1] || ex.has(w[i].toLowerCase())) return "";
      const passt = x => ansageWissen().teile.has(x.toLowerCase());
      return [w[i], stem(w[i])].map(x => x + w[i + 1].toLowerCase()).find(passt) || "";
    },
    /* „Kirsch Marmelade“, „Dinkel Brötchen“, „Penne Nudeln“ */
    gehoertZu = i => {
      const [a, b] = [w[i], w[i + 1]].map(x => ansageWort(x || "")),
        { leer, vorsilben, sorten, paare } = ansageWissen();
      if (!b || leer.has(a) || !ansageKennt(b)) return false;
      return (
        paare.has(a + " " + b) ||
        vorsilben.has(a) ||
        (sorten.has(a) && katalogGang(a) === katalogGang(b)) ||
        (GRUNDWORT.test(b) &&
          (!ex.has(a) || /^(?:saft|eis|tee|joghurt|marmelade|sirup|suppe|kuchen|quark|pudding|mark|püree)$/.test(b)) &&
          einProdukt(w[i], w[i + 1]))
      );
    },
    /* „mittelalter Gouda“: Das erste Wort beschreibt nur, auch wenn der Katalog etwas Ähnliches kennt */
    beschreibt = i => {
      const { sorten, eigenschaft } = ansageWissen(),
        a = w[i];
      return (
        !!w[i + 1] &&
        !ex.has(a.toLowerCase()) &&
        (sorten.has(ansageWort(a)) ||
          eigenschaft.test(a) ||
          (!kennt(a) && /^(?:\p{Ll}{4,}e[nrsm]?|\p{Lu}\p{L}{3,}er)$/u.test(a))) &&
        ansageKennt(w[i + 1])
      );
    },
    l = [];
  let vor = [];
  for (let i = 0; i < w.length;) {
    const ganz = getrennt(i);
    if (ganz) {
      l.push({ t: [...ansageVorn(vor), ganz].join(" "), k: ganz });
      vor = [];
      i += 2;
      continue;
    }
    if (gehoertZu(i)) {
      l.push({ t: [...ansageVorn(vor), w[i], w[i + 1]].join(" "), k: w[i] + " " + w[i + 1] });
      vor = [];
      i += 2;
      continue;
    }
    /* „2 Barilla Tomatensoße“: Hersteller und Produkt gehören zusammen */
    const n = beschreibt(i) || (istMarke(w[i]) && laenge(i + 1) && !istMarke(w[i + 1])) ? 0 : laenge(i);
    if (n) {
      const k = w.slice(i, i + n).join(" "),
        /* „Bananen für Oma Pralinen“ */
        fuer = /^(?:für|fürs)$/i.test(vor[0]) && vor.length < 4;
      l.push({ t: [...(fuer ? vor : ansageVorn(vor)), k].join(" "), k });
      vor = [];
      i += n;
    } else if (w[i][0] === "(" && l.length && !vor.length) l[l.length - 1].t += " " + w[i++];
    else vor.push(w[i++]);
  }
  const menge = vor.length && !/^(?:am|in|im|zum)$/i.test(vor[0]) && ansageVorn(vor).join(" ");
  if (menge && ANSAGE_NUR_MENGE.test(menge)) l.push({ t: menge, k: "" });
  else if (vor.length && l.length) {
    /* „Joghurt Natur“ und „Shampoo gegen Schuppen“ gehören zusammen, in „Tahin Silbermond“ ist das zweite etwas Eigenes */
    const rest = ansageRest(vor, true),
      bis = rest.findIndex(x => ANSAGE_BINDET.test(x)),
      worte = bis < 0 ? rest : rest.slice(0, bis),
      ende = bis < 0 ? [] : rest.slice(bis),
      passt = x => x.length < 2 || ansagePasst(x),
      fremd = worte.filter(x => !passt(x)),
      dabei = [...worte.filter(passt), ...(fremd.length ? [] : ende)];
    if (dabei.length) l[l.length - 1].t += " " + dabei.join(" ");
    if (fremd.length) l.push({ t: [...fremd, ...ende].join(" "), k: "", unklar: fremd.length > 3, dahinter: true });
  } else if (vor.length) {
    const rest = ansageRest(vor),
      bis = rest.findIndex(x => ANSAGE_BINDET.test(x)),
      name = rest.slice(0, bis < 0 ? rest.length : bis);
    /* „der Kühlschrank ist kaputt“ ist ein Satz, „Geburtstagskarte für Oma“ ein Produkt */
    if (name.length && !vor.slice(0, bis < 0 ? vor.length : vor.indexOf(rest[bis])).some(x => satz.has(ansageWort(x))))
      l.push({ t: ansageVorn(name).concat(rest.slice(name.length)).join(" "), k: "", unklar: name.length > 3 });
  }
  return l.map(x => ({ ...x, t: x.t.replace(/\u0001/g, " "), k: x.k.replace(/\u0001/g, " ") }));
}
/* Alle Muster aus den Wortlisten. Erst beim ersten Ansagen gebaut: Sehr alte Browser kennen (?<!…) nicht, der Rest der App läuft dort
   trotzdem. */
let ansageVorrat = null;
function ansageMuster() {
  if (ansageVorrat) return ansageVorrat;
  /* Wortliste als Muster, Längeres zuerst */
  const L = {};
  Object.keys(SPRACHE).forEach(k => {
    if (["satz", "vorwort", "marken", "eigenschaften", "sortennamen", "vorsilben", "paare", "arten"].includes(k))
      return;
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
    /* „kurz nach ne Packung“ */
    neEinheit:
      /(^|[\s,.;])'?(ne|nen|n|en) (?=(?:kilo|liter|pfund|packung|päckchen|dose|flasche|glas|becher|beutel|tüte|kiste|kasten|bund|netz|tafel|rolle|halbe[ns]?|große[ns]?|kleine[ns]?)(?![a-zäöüß]))/gi,
    ne: /(^|[,.;]| und| noch| dann| brauchen?| auch) (?:'?ne|'?nen|'?n) (?=\S+ \S|[^\s,.;]{4,})(?!lieber|besser|doch|kein|ich mein|\d)/gi,
    nicht: wort(`(?:doch )?(?:ja )?${L.nicht}(?: genug| mehr)?`),
    phrasen: wort(`(?!${korrektur}${WORT_ENDE})${L.phrasen}${klein}(?! +(?:nicht|doch|schon|keine?n?)${WORT_ENDE})`),
    still: wort(L.still),
    /* „ich schaue mal kurz nach“, „lass mich mal gucken“ */
    einVorZahl: new RegExp(WORT_VORN + "ein(?:e[nmrs]?)? (?=\\d)", "gi"),
    zahlBisZahl: new RegExp("(?<![\\d,.])(\\d) (?:(?:oder|bis) )?(\\d)(?= [^\\s\\d])", "g"),
    schauen: wort(
      `(?:(?:ich|wir|lass(?: mich| uns)?|muss|müssen|geh|gehe)${NEBENBEI} )?(?:schaue?n?|gucke?n?|kucke?n?|sehe?n?)${NEBENBEI}(?: nach)?|(?:ich|wir) (?:muss|müssen|gehe?n?)${NEBENBEI} (?:nachschauen|nachgucken|nachsehen|nach)`,
    ),
    /* „Milch haben wir nicht mehr“, „Milch fehlt“, „aber keine Milch“, „wir haben jetzt keine Milch“, „Milch ist alle“: wird gebraucht */
    fehlt: wort(
      `hab(?:en|e)? (?:wir|ich)${NEBENBEI} (?:keine?[nrs]?|nichts?) mehr|(?:fehlt|fehlen)(?: uns| mir| noch| auch)*|(?:ist|sind)${NEBENBEI} (?:ausgegangen|nicht mehr da|keine?[nrs]? mehr da)|(?<!(?:wir|ich) )auch (?:nicht|keine?[nrs]?) mehr`,
    ),
    alle: wort(
      `(?:aber|(?:(?:wir|ich) )?hab(?:en|e)?(?: wir| ich)?)${NEBENBEI} keine?n?(?= )|(?:ist|sind|wird|werden)${NEBENBEI} ${L.alle}`,
    ),
    /* „keinen Joghurt mehr“ wird gebraucht, „brauchen keinen Joghurt mehr“ nicht */
    keinMehr: new RegExp(
      "(?<![a-zäöüß])(?<!(?:brauch\\w*|woll\\w*|kauf\\w*|hol\\w*|nimm|nehm\\w*|nein|nee|ne|doch|lieber|möcht\\w*|will)(?: ich| wir| aber| doch| auch)*,? )keine?n? ((?:[^\\s,.;]+ ){0,2}?[^\\s,.;]+) mehr(?: da)?(?![a-zäöüß])",
      "gi",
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
      .replace(M.still, " ")
      .replace(/ +/g, " ")
      .replace(M.neEinheit, "$1eine ")
      .replace(M.ne, "$1 eine ")
      .replace(M.einVorZahl, "")
      /* „2 oder 3 Zitronen“, „zwei drei Zitronen“: lieber eine mehr */
      .replace(M.zahlBisZahl, (m, a, b) => (b - a > 0 && b - a < 3 ? b : m))
      /* „Schwarzbrot nicht Weißbrot“ */
      .replace(/(^ |[,.;] ?)(?!doch |aber |ja |bitte )(\S+) nicht (\S+)(?=\s*(?:[,.;]|$))/gi, "$1$2, kein $3")
      /* „Eier haben wir noch“, „Eier brauchen wir nicht“: vor den Wendungen, weil sie sich überschneiden */
      .replace(M.fehlt, ",")
      .replace(M.schauen, ",")
      .replace(M.alle, ",")
      .replace(M.keinMehr, ", $1,")
      .replace(M.nicht, "\u0003,")
      .replace(M.phrasen, ",")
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
  const eintragen = ({ t, k, unklar, dahinter }, wofuer, ort, dazu, erstes) => {
    const m = (!kennt(t) && M.wofuerHinter.exec(t)) || (wofuer && [0, t, wofuer]),
      roh = (m ? m[1] : t).replace(/ (\d+) stück$/i, " $1"),
      ohneEin = roh.replace(/^(?:eine[nr]?|ein) (?!paar)(?=\S+$)/i, ""),
      p = parse(ohneEin),
      geprueft = ansagePruefen(p.n, k),
      n = ansageSchreiben(geprueft.n),
      o = notizen(p.o, m && m[2]),
      x = l[suche(n)];
    /* „eine Gurke“ steht als „Gurken“ da, dann muss die Eins dazu */
    if (ohneEin !== roh && !p.q && n.toLowerCase() !== geprueft.n.toLowerCase()) p.q = "1";
    if (!n) return;
    if (unklar) {
      weg.push({ n, g: "wohl kein Produkt" });
      return;
    }
    if (x) {
      if (dazu && !nein && !lieber && !doch) x.q = ansageDazu(x.q, p.q);
      else if (p.q) mengeSetzen(x, p.q);
      x.o = notizen(x.o, o);
      zuletzt = x;
      return;
    }
    const neu = {
      n,
      q: p.q,
      o,
      s: ort || laden,
      neu: !ansageKennt(geprueft.n) && !katalogGang(geprueft.n),
    };
    if (geprueft.frage) neu.frage = geprueft.frage;
    /* „Zwibeln“, „Silbermond“: nicht einfach ändern, sondern fragen */
    if (neu.neu) {
      const aehnlich = ansageAehnlich(n);
      neu.frage = { w: n, l: aehnlich, roh: n, leise: !aehnlich.length && !dahinter };
      if (dahinter && zuletzt) neu.frage.zu = zuletzt.n;
    }
    /* Erst nur „Tomatensoße“, dann „2 Barilla Tomatensoße“, oder erst „Rhodel Linsen“, dann „rote Linsen“: Das Genauere gilt */
    const vorher = l.findIndex(
      y =>
        (y.frage && y.frage.l.some(z => same(z, n))) ||
        (k && !y.q && same(y.n, k) && ansageWissen().marken.has(ansageWort(geprueft.n.split(" ")[0]))),
    );
    if (vorher >= 0 && (l[vorher].frage || (!nein && !lieber))) {
      neu.q = neu.q || l[vorher].q;
      l[vorher] = zuletzt = neu;
      return;
    }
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
    ansageStuecke(s).forEach((x, nr, alle) => {
      const { t } = x,
        menge = ANSAGE_NUR_MENGE.exec(t),
        fuer = nr && M.wofuerVor.exec(t);
      if (fuer && fuer[2] === x.k) {
        eintragen({ ...x, t: x.k }, fuer[1], ort.nur, dazu, false);
        return fertig();
      }
      if (kein ? nr === 0 : letztesWeg && nr === alle.length - 1)
        streichen(parse(t).n, kein ? "doch nicht" : "haben wir noch");
      else if (menge) nurMenge(menge[1]);
      else eintragen(x, nr ? "" : wofuer, ort.nur, dazu, nr === 0);
      fertig();
    });
  }
  return { l, weg };
}
