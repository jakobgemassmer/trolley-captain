/* Eingefügter Text mit mehreren Zeilen, etwa ein Rezept oder eine Nachricht: je Zeile ein oder mehrere Produkte.
   Geprüft in tests/unit/rezept.test.js */
const AUFZAEHLUNG = /^(?:[-–—•*·▢☐☑✓✔✅▪▫◦●○‣⁃■□❑➤►]+\ufe0f?|\[[ xX]?\]|\d{1,2}[.)](?=\s+\D))\s*/u;
/* Ab „Zutaten“ geht es los, mit „Zubereitung“ ist die Liste zu Ende */
const REZEPT_ANFANG = /^(?:die |alle )?zutaten(?:liste)?(?=[\s:(]|$)/i,
  REZEPT_ENDE =
    /^(?:zubereitung|anleitung|anweisung|arbeitsschritte|so geht.?s|so wird.?s gemacht|und so|schritt 1|nährwert|kochutensilien|küchengeräte|utensilien)/i;
/* Überschriften ohne Doppelpunkt: „Für den Teig“, „4 Portionen“, „Außerdem“ */
const UEBERSCHRIFT =
    /^(?:(?:für|fürs) .+|(?:ca\. ?)?\d+(?: ?[-–] ?\d+)? (?:portion(?:en)?|person(?:en)?|stücke?)|(?:zum|zur) \S+|außerdem|sonstiges|dazu|nach belieben|optional)$/i,
  ABSCHNITT =
    /^(?:teig|boden|belag|füllung|guss|glasur|creme|streusel|topping|marinade|garnitur|deko|dekoration|sauce|soße|dressing)$/i;
/* Ganze Sätze zwischen den Zutaten: „Nicht zu lange backen, da der Kümmel sonst bitter wird.“ */
const SATZ = /^\D(?=.*\s(?:ist|sind|wird|werden|reicht|kann|können|muss|sollten?)\s?)(?:\S+\s+){4,}\S+[.!]$/i;
/* Zusätze hinter einem Komma, die kein eigenes Produkt sind */
const ZUBEREITET =
    /(?:^|\s|-)(?:(?:fein|grob|klein|frisch|ab|auf|vor)?ge(?:hackt|würfelt|schnitten|rieben|mahlen|schält|presst|hobelt|röstet|trocknet|raspelt|putzt|waschen|kocht|siebt|viertelt|häutet|schlagen|tropft|taut|schmolzen|kühlt|gart|quetscht|räuchert|salzen)|entkernt|entsteint|halbiert|püriert|passiert|zerlassen|zerdrückt|zerkleinert|zerbröselt|verquirlt|weich|kalt|warm|zimmerwarm|flüssig|frisch|trocken|reif|ungewachst|unbehandelt|gebraten|ungesalzen|edelsüß|rosenscharf|scharf|weiß|schwarz|tiefgekühlt|tiefgefroren)(?:e[rsn]?)?(?=\s|$)/i,
  ZUSATZ = new RegExp(
    "^(?:(?:in|nach|zum|zur|für|aus|ohne|mit|bei|à|á|je|davon|ca\\.?|etwa|evtl\\.?|eventuell|optional|z\\.? ?b\\.?|alternativ|oder|od\\.|o\\.|bzw\\.|ersatzweise|am besten|um|auf|vom)\\s" +
      "|tk(?:[\\s-]|$)|instant|dosenware|bio$|größe|gr\\. |zimmertemperatur|abtropf|menge |sorte |(?:(?:der|den|die|davon) )?(?:saft|abrieb|schale|zesten)(?: (?:davon|und .+|abgerieben))?$" +
      /* „Koriander, Samen“, „Champignons, Dose“ */
      "|(?:filet|pulver|samen|stücke|blätter|blättchen|röllchen|scheiben|flocken|körner|dose|glas|konserve)$" +
      /* „20 %“, „2:1“, „3-fach konzentriert“, „2 Tage alt“, „6 schöne Stücke“ */
      "|[-–] ?\\d|\\d+ ?x ge|(?:ca\\. ?)?\\d+(?:[.,]\\d+)? ?k?g schwer|\\d+(?:,\\d+)? ?%|\\d+er(?:\\s|$)|\\d+ ?x ?\\d+ ?[cm]m|\\d+ ?: ?\\d|\\d-fach|\\d+(?: ?- ?\\d+)? (?:\\p{Ll}+ )?(?:cm|mm|minuten|tage?|jahre?|stücke?|scheiben)(?:\\s|$))",
    "iu",
  ),
  /* Öffnende oder schließende Klammer allein */
  KLAMMER_ALLEIN = /^\(([^()]*)\)?$|^([^()]*)\)$/;
/* „200 g Käse, Gouda“: Nach diesen Namen folgt in Rezepten die Sorte, sofern sie im selben Gang steht */
const GATTUNG =
    /^(?:käse|wein|likör|schnaps|bier|fische?|fischfilets?|fleisch|hackfleisch|rindfleisch|schweinefleisch|lammfleisch|geflügel|wurst|würste|schinken|speck|meeresfrüchte|muscheln|pilze?|kräuter|salat|kohl|obst|beeren|früchte)$/i,
  MOLKEREI = /(?:butter|milch|sahne|eier|ei|joghurt|quark|schmand|fraîche|rahm)$/i;
/* „kalte Butter“, „frisch gemahlener Pfeffer“: gekauft wird Butter und Pfeffer. „gehackte Tomaten“ sind dagegen ein eigenes Produkt. */
const ZUSTAND =
  /^((?:(?:kalte|(?:zimmer|lau)?warme|weiche|flüssige|zerlassene|geschmolzene|heiße|reife|ungewachste|unbehandelte|frische|(?:frisch|fein|grob|klein) (?:gemahlene|geriebene|gepresste|gehackte|geschnittene|gewürfelte|gehobelte|geraspelte))[rsnm]?,? )+)(\p{Lu}.*)$/u;
const bekannt = n => bekannteNamen.has(clean(n).toLowerCase());
const WUERZE = /^(?:\S*salz|(?:.* )?\S*pfeffer)$/i;
/* Gehört s zum Produkt davor? rezept = Text, in dem die meisten Zeilen mit einer Menge beginnen, also eine Zutat je Zeile */
function istZusatz(s, davor, rezept) {
  if (!davor) return false;
  if (KLAMMER_ALLEIN.test(s) || /^\(|-$|- oder /.test(s) || ZUSATZ.test(s) || (davor.q && mengeLesen(s))) return true;
  const kern = s.replace(/\s*\(.*/, "").replace(/ (?:oder|od\.) .*/, ""),
    zutat = rezept && !!davor.q,
    g = katalogGang(kern);
  if ((bekannt(kern) && !zutat) || WUERZE.test(kern)) return false;
  if (/^\p{Ll}/u.test(s))
    return (
      zutat ||
      ZUBEREITET.test(kern) ||
      (rezept && !/\p{Lu}/u.test(kern)) ||
      (!g && (rezept || !!davor.q) && !(davor.q && /\d/.test(s)))
    );
  /* „Speck, Magerspeck“, „Käse, Gouda“, „Puddingpulver, Vanillegeschmack“, aber nicht „Petersilie, Schnittlauch“ */
  if (!rezept || /^\d/.test(s)) return false;
  return (
    stem(kern.toLowerCase()).endsWith(stem(davor.n.toLowerCase())) ||
    (zutat &&
      (!g || /pulver$/i.test(davor.n) || (GATTUNG.test(davor.n) && g === katalogGang(davor.n) && !MOLKEREI.test(kern))))
  );
}
/* Zusatz ohne Klammern am Rand */
const zusatz = s => s.replace(KLAMMER_ALLEIN, (m, a, b) => a || b || "");
/* Was die Zutat haltbar macht, gehört zum Namen, denn sie steht dann in einem anderen Gang: „TK-Erbsen“, „Oregano getrocknet“,
   „Tomaten (Dose)“ */
function haltbar(p) {
  const l = p.o.split(", "),
    ohne = x => ({ ...p, o: l.filter(y => y !== x).join(", ") }),
    frisch = ["gm", "ob", "fl"].includes(katalogGang(p.n));
  if (!p.o || !frisch) return p;
  const tk = l.find(x => /^(?:tk(?:-ware)?|tiefgekühlte?[rsn]?|tiefgefrorene?[rsn]?|gefrorene?[rsn]?)$/i.test(x)),
    dose = l.find(x => /^(?:aus der |aus dem )?(?:dose|glas|konserve|dosenware)$/i.test(x)),
    trocken = l.find(x => /^(?:getrocknet|gemahlen|gerebelt|eingelegt)e?[rsn]?$/i.test(x));
  if (tk) return { ...ohne(tk), n: /^tk/i.test(p.n) ? p.n : "TK-" + p.n };
  if (dose && !/\(/.test(p.n)) return { ...ohne(dose), n: p.n + (/glas/i.test(dose) ? " (Glas)" : " (Dose)") };
  if (trocken) return { ...ohne(trocken), n: p.n + " " + trocken.replace(/e[rsn]?$/, "") };
  return p;
}
/* „Mehl, Type 550“ heißt „Mehl Typ 550“, alles andere wird zur Notiz */
function zusatzMerken(p, s) {
  const x = /^(?:t|typ|type)?\.? ?\d{3,4}(?:er)?(?=\s|$)/i.exec(s),
    n = x && sorteSchreiben(p.n + " " + x[0]);
  if (n && n !== p.n + " " + x[0]) {
    p.n = n;
    p.o = notizen(p.o, s.slice(x[0].length).trim().replace(KLAMMER_ALLEIN, "$1"));
  } else p.o = notizen(p.o, s);
}
/* „Butter / Margarine“, „Sahne bzw. Milch“ */
const ODER = /^(\p{Lu}[^/]+?) ?(?:und\/oder|bzw\.|od\.| o\.|\/) ?([\p{Lu}\d].+)$/u;
function oderTrennen(p) {
  const m = ODER.exec(p.n);
  return m ? { ...p, n: m[1], o: notizen("oder " + m[2], p.o) } : p;
}
function zustandTrennen(p) {
  const m = bekannt(p.n) ? null : ZUSTAND.exec(p.n);
  return m ? { n: m[2], q: p.q, o: notizen(m[1].trim(), p.o) } : p;
}
/* „Salz und Pfeffer“ sind zwei Produkte, „Kraut und Rüben“ nicht */
function undTrennen(p, je) {
  const l = p.n.split(/\s+(?:und|u\.|&|\+)\s+/),
    teile = l.length > 1 && (!p.q || je) && !bekannt(p.n) ? l.map(x => zustandTrennen(parse(x))) : [];
  return teile.length && teile.every(x => bekannt(x.n) || WUERZE.test(x.n))
    ? teile.map(x => ({ n: x.n, q: x.q || p.q, o: notizen(x.o, p.o) }))
    : [p];
}
/* Steht die Menge in einer eigenen Zeile, gehört sie zum Produkt danach oder davor, je nachdem, womit der Text beginnt */
const nurMenge = z => !!mengeLesen(z) || /^(?:etwas|n\. ?b\.|einige|evtl\.)$/i.test(z);
function mengenVerbinden(l) {
  const out = [],
    zuerst = l.find(z => z && !UEBERSCHRIFT.test(z) && !/:$/.test(z)),
    vorn = !!zuerst && nurMenge(zuerst);
  let offen = "";
  for (const z of l) {
    if (offen && /^[a-zäöü]+\.?$/i.test(z) && einheit(z) !== undefined) offen += " " + z;
    else if (nurMenge(z)) {
      if (vorn) offen = z;
      else if (out.at(-1)) out.push(out.pop() + " " + z);
    } else if (z) {
      out.push(offen ? offen + " " + z : z);
      offen = "";
    }
  }
  return out;
}
/* Schreibweisen aus Rezepten: „Chili - Flocken“, „einige Stiele Petersilie“, „Prise Salz“, „eine Zwiebel oder“ */
const schreibweisen = s =>
  s
    .replace(/^(?:und|sowie) (?=\S)/, "")
    .replace(/[„“”"«»]/g, "")
    .replace(/([\p{L})]) - (?=\p{Lu})/gu, "$1-")
    .replace(/^(.*?)(getr|gemahl)\. ?(\p{Lu}[^,(]*)/u, "$1$3 $2.")
    .replace(/(^| )(getr|gemahl)\.?(?=[\s,]|$)/, (m, v, w) => v + (w === "getr" ? "getrocknet" : "gemahlen"))
    .replace(/^(\S+ )KL (?=\p{Lu})/u, "$1TL ")
    /* „100g - 125g“ */
    .replace(/^(\d+) ?(k?g|m?l) ?[-–] ?(\d+) ?\2(?=\s|$)/, "$1-$3 $2")
    /* „1 gr. Dose“ ist eine große, „500 gr. Mehl“ sind Gramm */
    .replace(/^([1-4]) gr\.? (?=\p{Lu})/u, "$1 große ")
    .replace(/([\p{L}\d]{4,})\.$/u, "$1")
    .replace(/^(einige|ein paar|mehrere|wenige) (\p{L}+) (?=\p{L})(.+)$/u, (m, a, u, n) =>
      einheit(u) === undefined ? m : `${n} (${a} ${u})`,
    )
    .replace(/ n\.B\.$/, " nach Belieben")
    .replace(/^(\p{Lu}\p{L}+) (?=\p{Lu})/u, (m, u, x, t) => (einheit(u) === undefined || bekannt(t) ? m : "1 " + m))
    .replace(/ (?:o\. ?ä\.|etc\.|usw\.|oder|od\.|o\.|bzw\.)$/, "");
function zeilen(text) {
  const nachricht = chatBereinigen(String(text || ""));
  let l = nachricht.text
    .replace(/[\u200b-\u200d\ufeff\u00ad]/g, "")
    .split(/\r?\n/)
    .slice(0, GRENZEN.zeilenLesen)
    .map(z =>
      z.slice(0, GRENZEN.zeileLesen).trim().replace(/\s+/g, " ").replace(AUFZAEHLUNG, "").replace(AUFZAEHLUNG, ""),
    );
  const von = l.findIndex(z => REZEPT_ANFANG.test(z));
  if (von >= 0) l = [l[von].replace(/^[^:]*(?::|$)/, "").trim(), ...l.slice(von + 1)];
  const bis = l.findIndex((z, x) => x && REZEPT_ENDE.test(z));
  if (bis > 0) l = l.slice(0, bis);
  l = l.filter((z, x) => !(ABSCHNITT.test(z) && /^[\d½¼¾⅓]/.test(l[x + 1] || "")));
  l = mengenVerbinden(l);
  const out = [],
    mitMenge = l.filter(z => /^(?:ca\. ?)?[\d½⅓⅔¼¾⅛]/.test(z)).length,
    rezept = mitMenge > 2 && mitMenge * 3 >= l.length;
  for (let z of l) {
    if (!/\p{L}/u.test(z) || /:$/.test(z) || /https?:\/\//.test(z) || UEBERSCHRIFT.test(z)) continue;
    if (rezept && SATZ.test(z.replace(/\([^)]*\)/g, ""))) continue;
    /* „Wann bist du zu Hause?“ */
    if (nachricht.chat && z.split(" ").length > 3 && !aufteilen(z).some(s => trennen(s).some(t => kennt(parse(t).n))))
      continue;
    /* „Für den Teig: 500 g Mehl“, aber „Mehl: 500 g“ */
    const m = /^([^:(]*\p{L}[^:(]*): (.+)$/u.exec(z);
    if (m && !/^\d/.test(z)) z = mengeLesen(m[2]) ? m[1] + " " + m[2] : bekannt(m[1]) ? `${m[1]} (${m[2]})` : m[2];
    /* Fehlende Klammer ergänzen, überzählige weglassen */
    const offen = z.split("(").length - z.split(")").length;
    if (offen > 0) z += ")".repeat(offen);
    else if (offen < 0) z = z.replace(/\)(?=[^)]*$)/, "");
    if (rezept) z = z.replace(/^eine?n? (?!paar )(?=\p{L})/u, "1 ");
    let davor = null;
    /* „je 1 TL Salz und Zucker“ */
    const je = /^je(?:weils)? (?=\d|½|eine?n? )/i.test(z);
    if (je) z = z.replace(/^\S+ /, "");
    /* „1 TL, gestr. Salz“ */
    z = z.replace(
      /^([\d.,/½⅓⅔¼¾⅛]+(?: [\d/½⅓⅔¼¾⅛]+)?) ?([a-z]+)\.?, (gestr\.|geh\.|gestrichene?r?|gehäufte?r?) (?=\S)/i,
      "$1 $3 $2 ",
    );
    const teile = aufteilen(z).flatMap(s => (/[()]/.test(s) ? [s] : s.split(/\s+(?:und|sowie|&)\s+(?=[\d½¼¾⅓])/)));
    /* „100 g Gouda, Emmentaler oder Parmesan“: eins davon genügt */
    const wahl = rezept && teile.slice(1).some(s => /^[^\d(]+ (?:oder|od\.) /.test(s));
    teile.forEach(s => {
      s = rezept ? schreibweisen(s) : s.replace(/^(?:und|sowie) (?=\S)/, "");
      /* „Mehl, 500 g“ */
      const a = davor && !davor.q && mengeLesen(s);
      if (a) davor.q = mengeSchreiben(a.v, a.u);
      else if (istZusatz(s, davor, rezept) || (wahl && davor && davor.q && !/^\d/.test(s)))
        zusatzMerken(davor, zusatz(s));
      else {
        /* „50 g geröstete, gesalzene Erdnüsse“ */
        const wort = davor && davor.q && /^\p{Ll}+e[rsn]?$/u.test(davor.n) && !bekannt(davor.n);
        if (wort) {
          davor.n += " " + s;
          return;
        }
        const getrennt = rezept || je ? [s] : trennen(s);
        if (getrennt.length > 1) {
          out.push(...getrennt.map(parse));
          davor = out.at(-1);
          return;
        }
        const p = oderTrennen(zustandTrennen(parse(s)));
        if (!p.n || KLAMMER_ALLEIN.test(p.n)) return;
        if (je && davor && !p.q) p.q = davor.q;
        out.push(...undTrennen(p, je));
        davor = out.at(-1);
      }
    });
  }
  /* Mengen wie „2 EL“ zeigen, dass jemand kocht. Eine Einkaufsliste mit „6 Wasser“ bleibt, wie sie ist. */
  const kochen = rezept && out.some(p => /(?:EL|TL|ml|Prisen?|Msp\.|Zehen?|Tassen?)(?: |$)/.test(p.q)),
    fertig = rezept ? out.map(nameSuchen).map(sorteWaehlen) : out;
  return zusammenfassen(
    (kochen ? eierZaehlen(fertig.filter(p => !istLeitungswasser(p))) : fertig).map(haltbar).map(alsKonserve),
  ).slice(0, GRENZEN.zeilenNehmen);
}
/* „1 große oder 2 kleine Auberginen“, „Hühner- oder Gemüsebrühe“: Der Name steht erst hinter dem „oder“ */
function nameSuchen(p) {
  const h = /-$/.test(p.n) && /^oder \p{Lu}\S+/u.exec(p.o);
  if (h) return { ...p, n: p.n + " " + h[0], o: p.o.slice(h[0].length).replace(/^[, ]+/, "") };
  /* „Knoblauchzehen evtl. 3“, „Pfannkuchen aus 2 Eiern“ */
  const z = /^(\p{L}.*?) ((?:bis|evtl\.|aus|nach Belieben auch) \d.*)$/u.exec(p.n);
  if (z) return { ...p, n: z[1], o: notizen(z[2], p.o) };
  const m = p.q && !/\p{Lu}/u.test(p.n) && !bekannt(p.n) && /^([^\p{Lu}]*)(\p{Lu}[\p{L}-]+)[, ]*(.*)$/u.exec(p.o);
  return m ? { ...p, n: m[2], o: notizen(p.n + " " + m[1].trim(), m[3]) } : p;
}
/* „Käse (Gouda)“ kommt als „Gouda“ auf die Liste. Bei mehreren Sorten zur Wahl bleibt der allgemeine Name mit Notiz. */
const ALLGEMEIN =
    /^(?:käse|wein|likör|schnaps|fisch|fleisch|hackfleisch|rindfleisch|schweinefleisch|wurst|schinken|speck|pilze?|kräuter|salat|kohl|obst|beeren|nudeln|pasta|reis|linsen|bohnen|öl|essig|mehl|zucker|sauce|soße|gewürzmischung|gewürzpaste|gewürz|paprikawurst|knoblauchwurst|grieß|joghurt|quark|brot)$/i,
  NUR_TEIL =
    /^(?:rind|schwein|kalb|lamm|pute|huhn|hähnchen|wild|reh|geflügel|ente|gans|(?:.*(?:schulter|keule|nacken|hüfte|brust|filets?|steaks?|gulasch|würfel)))$/i;
function sorteWaehlen(p) {
  const [s, ...rest] = p.o.split(", "),
    k = s.toLowerCase(),
    n = p.n.toLowerCase(),
    genauer = k !== n && stem(k).endsWith(stem(n));
  if (!/^\p{Lu}[\p{L}-]*(?: [\p{L}-]+){0,2}$/u.test(s) || / (?:oder|und|o|bzw) /.test(p.o + " ")) return p;
  if (rest.some(x => /^\p{Lu}/u.test(x) && katalogGang(x)) || /(?:^|, )oder /.test(p.o)) return p;
  return genauer || (ALLGEMEIN.test(n) && bekannt(s) && !NUR_TEIL.test(s)) ? { ...p, n: s, o: rest.join(", ") } : p;
}
/* Leitungswasser muss niemand kaufen, „2 Flaschen Wasser“ schon */
const LEITUNG = /^(?:(?:lau)?(?:warm|kalt|heiß|kochend)es )?(?:salz|leitungs|eis|koch|nudel|trink)?wasser$/i,
  istLeitungswasser = p => LEITUNG.test(p.n) && !/(?:Flasche|Kasten|Kiste|Pck)/.test(p.q);
/* Eigelb und Eiweiß stecken in ganzen Eiern: „3 Eier“ und „2 Eigelb“ sind 5 Eier, „4 Eigelb“ und „4 Eiweiß“ nur 4 */
function eierZaehlen(l) {
  const zahlVon = p => Math.ceil(Number(p.q.replace(",", "."))) || 0,
    teil = p =>
      /^(?:eigelbe?|eidotter|eiweiße?)$/i.test(p.n) && /^[\d,]*$/.test(p.q)
        ? /w/.test(p.n)
          ? "Eiweiß"
          : "Eigelb"
        : "",
    ganz = p => /^(?:ei|eier)$/i.test(p.n) && /^[\d,]*$/.test(p.q),
    summe = f => l.filter(f).reduce((s, p) => s + zahlVon(p), 0);
  if (!l.some(teil)) return l;
  const anzahl = summe(ganz) + Math.max(...["Eigelb", "Eiweiß"].map(t => summe(p => teil(p) === t))),
    eier = l.filter(p => teil(p) || ganz(p)),
    notiz = ["Eigelb", "Eiweiß"]
      .filter(t => l.some(p => teil(p) === t))
      .map(t => (l.some(ganz) ? "davon " + (summe(p => teil(p) === t) || "") + " " + t : t).replace("  ", " "));
  const neu = {
    n: anzahl === 1 ? "Ei" : "Eier",
    q: anzahl ? String(anzahl) : "",
    o: notizen(...eier.filter(ganz).map(p => p.o), ...notiz, ...eier.filter(teil).map(p => p.o)),
  };
  return l.flatMap(p => (p === eier[0] ? [neu] : eier.includes(p) ? [] : [p]));
}
/* Butter für den Teig und Butter für die Form: einmal auf der Liste */
function zusammenfassen(l) {
  const da = new Map();
  for (const p of l) {
    /* „1 Zwiebel“ und „2 Zwiebeln“ sind dasselbe, „Möhren“ und „Karotten“ auch */
    const k = schluessel(p.n),
      v = da.get(k);
    if (!v) da.set(k, p);
    else {
      if (p.n.length > v.n.length) v.n = p.n;
      v.q = v.q && p.q ? mengenAddieren(v.q, p.q) : v.q || p.q;
      if (!/^(?:etwas|n\. ?b\.|nach .+)$/i.test(p.o)) v.o = notizen(v.o, p.o);
    }
  }
  return [...da.values()];
}
/* ---- Rezepte speichern ----
   Geprüft in tests/unit/rezepte.test.js */
const ZAHL_WORT = "\\d{1,2}|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf",
  PERSONEN = new RegExp(
    `(?:^|[^\\p{L}\\d])(${ZAHL_WORT})(?: ?(?:[-–]|bis) ?\\d{1,2})? ?(?:portion(?:en)?|person(?:en)?|pers\\b|leute|erwachsene|esser)|(?:portionen|personen(?:zahl)?) ?[:=]? ?(\\d{1,2})|zutaten für (${ZAHL_WORT})(?= ?[:)]|\\s*$)`,
    "imu",
  );
/* Für wie viele Personen steht das Rezept da? 0 = steht nicht dabei */
function personenLesen(text) {
  const m = PERSONEN.exec(text),
    w = m && (m[1] || m[2] || m[3]);
  return w ? Number(w) || ZAHLWORT.indexOf(w.toLowerCase()) + 2 : 0;
}
/* Kopierter Text als {n, p, z}. Der Name steht in der ersten Zeile, wenn danach die Zutaten kommen. "" = kein Name gefunden */
function rezeptLesen(text) {
  const l = chatBereinigen(String(text || ""))
      .text.split("\n")
      .map(z => z.trim())
      .filter(z => z && !/^https?:\/\/\S+$/.test(z)),
    [kopf = "", ...rest] = l,
    zahlVorn = z => /^(?:[-–•*]\s*)?(?:ca\. ?)?[\d½⅓⅔¼¾⅛]/.test(z),
    name = !zahlVorn(kopf) && !/:$/.test(kopf) && !REZEPT_ANFANG.test(kopf) && !UEBERSCHRIFT.test(kopf),
    folgt = rest.some(z => REZEPT_ANFANG.test(z)) || rest.slice(0, 3).some(z => zahlVorn(z) || UEBERSCHRIFT.test(z)),
    n =
      name && folgt
        ? kopf
            .replace(/^(?:rezept(?: für)?|zutaten für)[: ]+/i, "")
            .replace(new RegExp(`[ ,(–-]*(?:für )?(?:${ZAHL_WORT})(?: ?[-–] ?\\d+)? ?(?:port|pers|leute).*$`, "i"), "")
            .trim()
        : "",
    z = zeilen((name && folgt ? rest : l).join("\n"));
  return { n: alsText(n, GRENZEN.lname), p: Math.min(personenLesen(text), GRENZEN.personen), z };
}
/* Menge für mehr oder weniger Personen, aufgerundet auf das, was man kaufen kann: 187,5 g → 190 g, 1,5 Dosen → 2 Dosen */
function mengeMal(q, f) {
  if (!q || f === 1) return q;
  return q
    .split(/\s*\+\s*/)
    .map(x => {
      const a = mengeLesen(x);
      if (!a) return x;
      const schritt = /^(?:g|ml)$/.test(a.u) ? 10 : /^(?:kg|l)$/.test(a.u) ? 0.05 : /^(?:EL|TL)$/.test(a.u) ? 0.5 : 1,
        v = a.v * f,
        /* 3 g Hefe werden nicht zu 10 g */
        s = schritt === 10 && v < 50 ? 1 : schritt;
      let r = Math.max(Math.ceil(v / s - 0.05) * s, s),
        u = a.u;
      if (/^(?:g|ml)$/.test(u) && r >= 1000) {
        r /= 1000;
        u = u === "g" ? "kg" : "l";
      }
      return mengeSchreiben(Math.round(r * 100) / 100, u);
    })
    .join(" + ");
}
/* Hat man meistens noch zu Hause */
const VORRAT =
    /^(?:(?:meer|jod|stein)?salz|pfeffer|zucker|öl|(?:oliven|sonnenblumen|raps|pflanzen|speise|brat)öl|(?:weizen)?mehl(?: typ \d+)?)$/i,
  hastDuNoch = n => VORRAT.test(n.replace(/\s*\(.*/, "").replace(/^\p{Ll}+e[rsn]? (?=\p{Lu})/u, ""));
/* Eine Zutat als Zeile zum Bearbeiten. Muss sich wieder genauso lesen lassen. */
function zutatZeile({ n, q = "", o = "" }) {
  const klammer = o ? ` (${o})` : "",
    formen = [`${q} ${n}${klammer}`, `${n} ${q}${klammer}`].map(x => x.trim());
  return (
    formen.find(x => {
      const p = parse(x);
      return p.n === n && p.q === q && p.o === o;
    }) || formen[1]
  );
}
