/* Reine Funktionen ohne Oberfläche, Speicher und Netz. Geprüft in tests/unit. */
/* Prüfung aller Daten, die von außen kommen (Speicher, Datenbank) */
const KENNUNG = /^[A-Za-z0-9_-]{1,23}$/;
const alsKennung = x => {
  x = String(x);
  return KENNUNG.test(x) ? x : "";
};
const alsText = (x, n) =>
  typeof x === "string"
    ? x
        .replace(/[\u0000-\u001f\u007f]/g, " ")
        .trim()
        .slice(0, n)
    : "";
const alsZeit = x => {
  x = Number(x);
  return Number.isFinite(x) && x >= 0 ? Math.min(Math.floor(x), Date.now() + FRIST.zukunft) : 0;
};
const isObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const SCHLUESSEL = /^(?:[A-Za-z0-9_-]{43,128}|~[A-Za-z0-9_-]{86})$/;
/* Mit ~ vorn ist es ein Gast-Schlüssel, siehe gastSchluessel() in krypto.js */
const istGast = sec => sec[0] === "~";
/* Schlüssel aus Link, QR-Code oder eingefügtem Text lesen, sonst "" */
function parseSecret(t) {
  t = String(t || "").trim();
  const m = /secret=(~?[A-Za-z0-9_-]+)/.exec(t.replace(/%7e/gi, "~"));
  const s = m ? m[1] : /^~?[A-Za-z0-9_-]+$/.test(t) ? t : "";
  return SCHLUESSEL.test(s) ? s : "";
}
/* Alle Schlüssel aus einem Link, der mehrere Listen mitnimmt: #secret=A&also=B.C */
function parseSecrets(t) {
  const s = parseSecret(t),
    m = /also=([A-Za-z0-9_.~-]+)/.exec(String(t || "").replace(/%7e/gi, "~"));
  return s ? [...new Set([s, ...(m ? m[1].split(".").filter(x => SCHLUESSEL.test(x)) : [])])] : [];
}
/* Schlüssel des Pakets vom Umzug auf ein neues Gerät, sonst "" */
function parseUmzug(t) {
  const m = /[#&]umzug=([A-Za-z0-9_-]+)/.exec(String(t || ""));
  return m && SCHLUESSEL.test(m[1]) ? m[1] : "";
}
/* Emoji am Anfang eines Namens (Gänge und Listen) */
const EMOJI_VORN =
  /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:️|‍\p{Extended_Pictographic}|\p{Emoji_Modifier})*)\s*/u;
function splitName(n) {
  const m = EMOJI_VORN.exec(n || "");
  return m ? [m[1], n.slice(m[0].length)] : ["", n || ""];
}

/* Eine Kategorie aus fremden Daten, oder null. Bis Version 4 der Zeile stand hinter dem Namen noch eine Dreiergruppe Emojis. */
function gang(id, name) {
  id = alsKennung(id);
  name = alsText(name, GRENZEN.aname);
  return id && name ? { id, name } : null;
}

/* Zeiten für Teile einer Zeile (Angaben, Haken, Name, Gänge). Ältere Versionen schreiben nur t, dann gilt es für alle. */
const zeit = (x, t) => (x == null ? t : Math.min(alsZeit(x), t));
/* Ein Produkt aus dem Speicher oder vom Server, oder null. Beide benutzen dieselben Namen:
   n = Name, a = Gang, s = Geschäft, d = im Wagen, q = Menge, o = Notiz, x = gelöscht,
   w = von wem eingetragen (Kennung der Person), e = wann eingetragen, f = gab es nicht, t/ct/dt/ft = Zeiten, siehe produktMischen() */
function produkt(id, r) {
  id = alsKennung(id);
  const n = alsText(r.n, GRENZEN.name),
    t = alsZeit(r.t);
  if (!id || !n) return null;
  const i = {
      id,
      n,
      a: r.a ? alsKennung(r.a) : "",
      s: r.s ? alsKennung(r.s) : "",
      d: !!r.d,
      t,
      ct: zeit(r.ct, t),
      dt: zeit(r.dt, t),
    },
    q = alsText(r.q, GRENZEN.q),
    o = alsText(r.o, GRENZEN.note),
    w = r.w ? alsKennung(r.w) : "",
    e = r.e ? Math.min(alsZeit(r.e), t) : 0;
  if (r.x) i.x = 1;
  if (q) i.q = q;
  if (o) i.o = o;
  if (w) i.w = w;
  if (e) i.e = e;
  if (r.ft) {
    i.f = r.f ? 1 : 0;
    i.ft = zeit(r.ft, t);
  }
  return i;
}
/* Als „Gab es nicht“ markiert? Gilt nur an dem Tag, an dem es jemand markiert hat. */
function fehltHeute(i, jetzt) {
  return !!i.f && !i.d && i.ft >= new Date(jetzt).setHours(0, 0, 0, 0);
}
/* Ein Geschäft, oder null: s = hat Kategorien, ty = Geschäftstyp (js/kategorien.js), p = Platz in der Reihenfolge,
   t/nt/at/pt = Zeiten, siehe geschaeftMischen() */
function geschaeft(id, r) {
  id = alsKennung(id);
  const name = alsText(r.name, GRENZEN.sname),
    t = alsZeit(r.t),
    aisles = [],
    seen = new Set();
  if (!id || !name) return null;
  (Array.isArray(r.aisles) ? r.aisles : []).slice(0, GRENZEN.aisles).forEach(a => {
    const g = isObj(a) && gang(a.id, a.name);
    if (g && !seen.has(g.id)) {
      seen.add(g.id);
      aisles.push(g);
    }
  });
  const g = { id, name, s: r.s ? 1 : 0, aisles, t, nt: zeit(r.nt, t), at: zeit(r.at, t) },
    ty = typeof r.ty === "string" && /^(?:-|[a-z]{1,20})$/.test(r.ty) ? r.ty : "";
  if (ty) g.ty = ty;
  if (Number.isInteger(r.p) && r.p >= 0 && r.p < 1000 && r.pt) {
    g.p = r.p;
    g.pt = zeit(r.pt, t);
  }
  return g;
}

/* Ein Rezept oder eine Vorlage, oder null: n = Name, v = 1 bei einer Vorlage, p = für so viele Personen, x = gelöscht,
   z = Zutaten [{n, q, o, s}], s = Geschäft (nur in Vorlagen). Gilt als Ganzes, die neuere Fassung gewinnt. */
function rezept(id, r) {
  id = alsKennung(id);
  const n = alsText(r.n, GRENZEN.lname),
    t = alsZeit(r.t),
    p = Math.min(Math.floor(Number(r.p)) || 0, GRENZEN.personen);
  if (!id || !n) return null;
  const z = (Array.isArray(r.z) ? r.z : [])
    .filter(isObj)
    .slice(0, GRENZEN.zutaten)
    .map(x => {
      const w = { n: alsText(x.n, GRENZEN.name) },
        mehr = { q: alsText(x.q, GRENZEN.q), o: alsText(x.o, GRENZEN.note), s: x.s ? alsKennung(x.s) : "" };
      Object.keys(mehr).forEach(k => mehr[k] && (w[k] = mehr[k]));
      return w;
    })
    .filter(x => x.n);
  return { id, n, z, t, ...(r.v ? { v: 1 } : {}), ...(p > 0 ? { p } : {}), ...(r.x ? { x: 1 } : {}) };
}
/* Fassungen eines Rezepts in die Sammlung l übernehmen. Gibt zurück, ob sich etwas geändert hat. */
function rezeptMischen(l, r) {
  const x = l.findIndex(o => o.id === r.id);
  if (x >= 0 && l[x].t >= r.t) return false;
  if (x >= 0) l[x] = r;
  else l.push(r);
  return true;
}

/* ---- Produkt von einem anderen Gerät übernehmen ----
   Jedes Produkt hat vier Zeiten: ct = Angaben (Name, Menge, Notiz, Geschäft, Gang), dt = Haken, ft = „Gab es nicht“, t = die ganze Zeile.
   Sie gelten getrennt, jeweils die neueren. Ältere Versionen schicken f und ft nicht mit, dann bleiben die eigenen.
   So bleibt Milch abgehakt, auch wenn jemand danach die Menge ändert.
   Gelöscht (x) richtet sich nach t. Hat dieses Gerät etwas Neueres als der Server, rückt t vor: Dann lädt es den gemeinsamen Stand hoch.
   r.v = von einer alten Version ohne Mengen geschrieben: Eigene Menge und Notiz behalten. */
function produktMischen(o, r) {
  let own = o.ct > r.ct || o.dt > r.dt || (o.ft || 0) > (r.ft || 0);
  const c = r.ct > o.ct,
    h = r.dt > o.dt,
    f = (r.ft || 0) > (o.ft || 0);
  if (c) {
    o.n = r.n;
    o.a = r.a;
    if (r.s) o.s = r.s;
    /* Ältere Versionen schicken w und e nicht mit */
    if (r.w) o.w = r.w;
    if (r.e) o.e = r.e;
    o.ct = r.ct;
    if (!r.v) {
      if (r.q) o.q = r.q;
      else delete o.q;
      if (r.o) o.o = r.o;
      else delete o.o;
    } else if (o.q || o.o) own = true;
  }
  if (h) {
    o.d = !!r.d;
    o.dt = r.dt;
  }
  if (f) {
    o.f = r.f;
    o.ft = r.ft;
  }
  if (r.t > o.t) {
    if (r.x) o.x = 1;
    else delete o.x;
  }
  o.t = neueZeilenzeit(o, r, own, c || h || f);
}
/* Neue Zeit der Zeile. own = hier ist etwas neuer als dort, neu = von dort kam etwas dazu */
const neueZeilenzeit = (o, r, own, neu) => (r.t >= o.t ? r.t + (own ? 1 : 0) : o.t + (neu ? 1 : 0));
/* Dasselbe für ein Geschäft: nt = Name, at = Kategorien samt Reihenfolge und Typ, pt = Platz des Geschäfts.
   Ältere Versionen schicken Typ und Platz nicht mit, dann bleiben die eigenen. */
function geschaeftMischen(o, r) {
  const n = r.nt > o.nt,
    g = r.at > o.at,
    p = (r.pt || 0) > (o.pt || 0),
    own = o.nt > r.nt || o.at > r.at || (o.pt || 0) > (r.pt || 0) || (g && !!o.ty && !r.ty);
  if (n) {
    o.name = r.name;
    o.nt = r.nt;
  }
  if (g) {
    o.s = r.s;
    o.aisles = r.aisles.map(a => ({ ...a }));
    o.at = r.at;
    if (r.ty) o.ty = r.ty;
  }
  if (p) {
    o.p = r.p;
    o.pt = r.pt;
  }
  o.t = neueZeilenzeit(o, r, own, n || g || p);
}
/* Geschäfte in die gemeinsame Reihenfolge bringen. Neue ohne Platz stehen hinten. */
const geschaefteOrdnen = l => l.sort((a, b) => (a.p ?? 1000) - (b.p ?? 1000));

/* Produktnamen aus dem Katalog, die trotz Zahl keine Menge enthalten (setzt katalog.js) */
let bekannteNamen = new Map();
/* ---- Mengen: „Hackfleisch 500 g“, „6 Eier“, „1,5 l Milch“ ---- */
const EINHEITEN = [
  ["Stück", "Stück", "stk", "stck", "st", "stücke", "stückchen"],
  ["Pck.", "Pck.", "pck", "pkg", "pkt", "packg", "päck", "packung", "packungen", "pack", "päckchen", "paket", "pakete"],
  ["Dose", "Dosen"],
  ["Flasche", "Flaschen", "fl", "fläschchen"],
  ["Glas", "Gläser"],
  ["Bund", "Bund", "bd", "bunde"],
  ["Kasten", "Kästen"],
  ["Kiste", "Kisten"],
  ["Beutel", "Beutel"],
  ["Becher", "Becher"],
  ["Tüte", "Tüten", "tütchen"],
  ["Netz", "Netze"],
  ["Rolle", "Rollen"],
  ["Tafel", "Tafeln"],
  ["Scheibe", "Scheiben"],
  ["Tube", "Tuben"],
  ["Kopf", "Köpfe"],
  ["Sack", "Säcke"],
  ["Zehe", "Zehen"],
  ["Zweig", "Zweige"],
  /* aus Rezepten */
  ["Prise", "Prisen", "pr"],
  ["Msp.", "Msp.", "messerspitze", "messerspitzen"],
  ["Spritzer", "Spritzer"],
  ["Schuss", "Schuss", "schuß"],
  ["Tropfen", "Tropfen"],
  ["Handvoll", "Handvoll"],
  ["Tasse", "Tassen"],
  ["Stange", "Stangen"],
  ["Stängel", "Stängel", "stengel"],
  ["Stiel", "Stiele"],
  ["Blatt", "Blätter"],
  ["Würfel", "Würfel"],
  ["Knolle", "Knollen"],
  ["Kugel", "Kugeln"],
  ["Schale", "Schalen", "schälchen", "körbchen"],
  ["Topf", "Töpfe", "töpfchen"],
  ["Beet", "Beete", "kästchen"],
  ["Rispe", "Rispen"],
  ["Riegel", "Riegel"],
  ["Portion", "Portionen", "port"],
  ["Paar", "Paar"],
  ["Löffel", "Löffel"],
  ["Ring", "Ringe"],
  ["Rippe", "Rippen"],
  ["Körner", "Körner"],
  ["cm", "cm"],
];
const EINHEIT_NACH_WORT = new Map([
  ["g", "g"],
  ["gr", "g"],
  ["gramm", "g"],
  ["kg", "kg"],
  ["kilo", "kg"],
  ["ml", "ml"],
  ["cl", "cl"],
  ["dl", "dl"],
  ["l", "l"],
  ["liter", "l"],
  ["el", "EL"],
  ["essl", "EL"],
  ["esslöffel", "EL"],
  ["eßlöffel", "EL"],
  ["tl", "TL"],
  ["teel", "TL"],
  ["teelöffel", "TL"],
  ["kaffeelöffel", "TL"],
  ["x", ""],
  ["×", ""],
  ["pfund", "Pfund"],
  ["pfd", "Pfund"],
  ["dutzend", "Dutzend"],
]);
EINHEITEN.forEach(u => u.forEach(w => EINHEIT_NACH_WORT.set(w.toLowerCase().replace(/\.$/, ""), u[0])));
const BRUCH = {
    "½": 1 / 2,
    "⅓": 1 / 3,
    "⅔": 2 / 3,
    "¼": 1 / 4,
    "¾": 3 / 4,
    "⅕": 1 / 5,
    "⅛": 1 / 8,
    "⅜": 3 / 8,
    "⅝": 5 / 8,
  },
  BRUECHE = Object.keys(BRUCH).join("");
const ZAHL_RE = "(\\d+(?:[.,]\\d+)?|[" + BRUECHE + "])",
  EINHEIT_RE = "([a-zäöüß×]+\\.?)";
/* ---- Sorten, keine Mengen ----
   „405er Mehl“, „Mehl 405“ und „Mehl T 405“ heißen einheitlich „Mehl Typ 405“, „50er Sonnencreme“ heißt „Sonnencreme LSF 50“ */
const MEHL = "([a-zäöüß-]*mehl)",
  MEHLTYP = "(405|550|630|812|997|1050|1150|1370|1600|1700|1740|1800)",
  SONNE = "(sonnen(?:creme|milch|spray|schutz|öl|gel|lotion)|after ?sun)",
  LSF = "(6|10|15|20|25|30|50)\\+?";
const SORTEN = [
  [new RegExp("(^|\\s)" + MEHLTYP + "(?:er)? " + MEHL + "(?=\\s|$)", "i"), "$1$3 Typ $2"],
  [
    new RegExp("(^|\\s)" + MEHL + " \\(?(?:t|typ|type)?\\.? ?" + MEHLTYP + "(?:er)?\\)?(?=[\\s?!]|$)", "i"),
    "$1$2 Typ $3",
  ],
  [new RegExp("(^|\\s)" + LSF + "er " + SONNE + "(?=\\s|$)", "i"), "$1$3 LSF $2"],
  [new RegExp("(^|\\s)" + SONNE + " " + LSF + "(?:er)?(?=\\s|$)", "i"), "$1$2 LSF $3"],
];
const sorteSchreiben = t => SORTEN.reduce((x, [von, zu]) => x.replace(von, zu), t);
/* „10er“ ist nur bei einer Packung eine Menge: „6er Träger Cola“ oder bei Produkten, die man so kauft. „60er Glühbirne“ bleibt ein Name. */
const PACK_WORT = "[- ]?(?:pack|packung|träger|karton|kasten|kiste|box|set)",
  PACK_PRODUKT =
    "(?:[a-zäöüß-]*(?:eier|batterien?|akkus?|brötchen|semmeln|schrippen|brezeln|croissants?|würstchen|wiener|bier|radler|wasser|cola|joghurts?|kapseln|pads|tabs|windeln|teelichter|servietten|taschentücher|tempos?|riegel|duplo|müllbeutel|papier|küchenrollen?))",
  /* Schleifpapier zählt nach Körnung */
  PACK_VORN = new RegExp(
    "^(\\d{1,3})er(?:" + PACK_WORT + " (?=\\S)| (?!schleif|sand)(?=" + PACK_PRODUKT + "(?:\\s|$)))",
    "i",
  ),
  PACK_HINTEN = new RegExp(
    "^((?:.* )?(?:(?!schleif|sand)" + PACK_PRODUKT + ") )(\\d{1,3})er$|^(.+ )(\\d{1,3})er" + PACK_WORT + "$",
    "i",
  );
/* „2 10er Eier“ sind 20 */
const MEHRERE_PACKS = new RegExp("^(\\d{1,2})(?: ?[x×])? " + PACK_VORN.source.slice(1), "i");
/* Zahlwörter. „ein“ fehlt mit Absicht: „ein Brot“ bleibt, wie es ist. */
const ZAHLWORT = ["zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"],
  ZAHLWORT_RE = new RegExp("^(" + ZAHLWORT.join("|") + ")(einhalb)? (?=\\S)", "i"),
  zahlwort = (m, w, h) => ZAHLWORT.indexOf(w.toLowerCase()) + 2 + (h ? ",5 " : " ");
const MAL_VORN = new RegExp("^(\\d{1,2}|" + ZAHLWORT.join("|") + ") ?mal (?=\\S)", "i"),
  MAL_HINTEN = new RegExp("^(.*\\S) (\\d{1,2}|" + ZAHLWORT.join("|") + ") ?mal$", "i");
/* Namen, die mit einer Zahl beginnen */
const ZAHL_IM_NAMEN =
  /^(7 ?up|(3|drei) wetter taft|5 gum|(4|vier) käse|\d+ minuten|(3|drei) glocken|8 ?x ?4)(?=[\s-]|$)/i;
/* ---- Größen, keine Mengen: „Müllbeutel 35 l“, „Ibuprofen 400“, „Wein 2019“ ---- */
const BEUTEL = "(?:\\S+ )?(?:[a-zäöüß-]*(?:müll|abfall|gefrier|bio|kompost|papier)[- ]?(?:beutel|säcke|sack|tüten?))",
  ARZNEI =
    "(?:ibuprofen|ibu|paracetamol|aspirin|ass|diclofenac|naproxen|magnesium|calcium|vitamin [a-z]\\d*|melatonin)",
  JAHRGANG = "(?:\\S+ )?(?:[a-zäöüß-]*(?:wein|riesling|burgunder|merlot|chardonnay|sekt|champagner|port))",
  NAME_MIT_LITER = new RegExp("^(?:\\d+ ?x? )?(" + BEUTEL + ") \\d+(?:[.,]\\d+)? ?(?:l|liter)$", "i"),
  LITER_VOR_NAME = new RegExp("^(\\d+(?:[.,]\\d+)?) ?(?:l|liter) (" + BEUTEL + ")$", "i"),
  GROESSE_IM_NAMEN = new RegExp(
    "^(.*?)((?:" +
      BEUTEL +
      " \\d+(?:[.,]\\d+)? ?(?:l|liter)|" +
      ARZNEI +
      " \\d{2,4}(?: ?mg)?|" +
      JAHRGANG +
      " (?:19[5-9]|20\\d)\\d)(?=\\s|$))(.*)$",
    "i",
  );
/* {n, q}, wenn die Zahl zum Namen gehört. Davor oder dahinter kann noch eine Menge stehen: „2 Rollen Müllbeutel 35 l“ */
function groesseImNamen(t) {
  t = t.replace(LITER_VOR_NAME, "$2 $1 l");
  const m = GROESSE_IM_NAMEN.exec(t);
  if (!m) return null;
  const menge = (m[1] + m[3]).trim(),
    a = menge && mengeLesen(menge.replace(/^(\d+) ?x$/i, "$1"));
  if (menge && !a) return null;
  return {
    n: m[2].replace(/(\d) ?(?:l|liter)$/i, "$1 l").replace(/(\d) ?mg$/i, "$1 mg"),
    q: a ? mengeSchreiben(a.v, a.u) : "",
  };
}
/* Deutsche Mengenwörter in Zahlen umschreiben: „halbes Brot“, „1/2 Brot“, „ein Pfund“, „Dutzend“, „10er Pack Eier“, „zwei Gurken“ */
const BRUCH_GETIPPT = {
  "1/2": "½",
  "1/3": "⅓",
  "2/3": "⅔",
  "1/4": "¼",
  "3/4": "¾",
  "1/5": "⅕",
  "1/8": "⅛",
  "3/8": "⅜",
  "5/8": "⅝",
};
const MIT_BRUCH = new RegExp("(^|\\s)(?:(\\d+) ?)?([" + BRUECHE + "])(?=[\\sa-zäöü–-]|$)", "gi"),
  /* „2-3 EL“, „2 bis 3 EL“: Eingekauft wird die größere Menge */
  SPANNE = new RegExp("^" + ZAHL_RE + " ?(?:-|–|—|bis) ?" + ZAHL_RE + "(?=[\\sa-zäöü]|$)", "i"),
  UNGEFAEHR = new RegExp(
    "^(?:ca\\.?|circa|zirka|etwa|ungefähr|gut|knapp|rund|mind(?:\\.|estens)|max(?:\\.|imal)) ?(?=[\\d" + BRUECHE + "])",
    "i",
  );
const EINHEIT_WORTE = EINHEITEN.flatMap(u => u.map(w => w.toLowerCase().replace(".", "\\.")))
  .concat("pfund", "pfd\\.?", "kilo", "kg", "liter", "dutzend")
  .join("|");
const mengenwoerter = t =>
  t
    .replace(
      /(^|\s|\d[–-])(?:(\d+) )?([1-5][/⁄][23458])(?=[\sa-zäöü–-]|$)/gi,
      (m, v, g, b) => v + (g ? g + " " : "") + (BRUCH_GETIPPT[b.replace("⁄", "/")] || b),
    )
    .replace(
      MIT_BRUCH,
      (m, v, g, b) => v + (g ? String(Math.round((Number(g) + BRUCH[b]) * 1000) / 1000).replace(".", ",") : b),
    )
    /* „1/2kleine Zwiebel“ */
    .replace(new RegExp("^(\\d+,\\d+|[" + BRUECHE + "])(?=[a-zäöü])", "i"), "$1 ")
    .replace(UNGEFAEHR, "")
    .replace(SPANNE, (m, a, b) => (zahl(b) > zahl(a) ? b : m))
    .replace(/^eine[rs] (?=halben |\p{Lu})/u, "1 ")
    .replace(/^1 halbe[nrs]? (?=\S)/, "½ ")
    .replace(/^(?:eine?n? )?hand ?voll (?=\S)/i, "1 Handvoll ")
    .replace(/^(\S+) hand voll (?=\S)/i, "$1 Handvoll ")
    .replace(/^(?:eine?n? )?halbe[rsn]? (?=\S)/i, "½ ")
    .replace(/^drei ?viertel (?=\S)/i, "¾ ")
    .replace(/^(?:eine?n? )?viertel (?=\S)/i, "¼ ")
    .replace(/^(?:anderthalb|eineinhalb) (?=\S)/i, "1,5 ")
    .replace(ZAHLWORT_RE, zahlwort)
    /* „4 mal Joghurt“, „dreimal Milch“, „Milch 2 mal“ */
    .replace(MAL_VORN, (m, a) => (/\d/.test(a) ? a : ZAHLWORT.indexOf(a.toLowerCase()) + 2) + " ")
    .replace(MAL_HINTEN, (m, a, b) => a + " " + (/\d/.test(b) ? b : ZAHLWORT.indexOf(b.toLowerCase()) + 2))
    /* „ein Paar Socken“ sind zwei, „ein paar Trauben“ einige */
    .replace(new RegExp("^eine?n? (?=(?:" + EINHEIT_WORTE + ") \\S)", "i"), (m, x, s) =>
      /^ein paar/i.test(s) && s[4] === "p" ? m : "1 ",
    )
    .replace(/^(?=(?:pfund|dutzend) \S)/i, "1 ")
    .replace(MEHRERE_PACKS, (m, a, b) => a * b + " ")
    .replace(PACK_VORN, "$1 ")
    .replace(PACK_HINTEN, (m, a, b, c, d) => (a || c) + (b || d));
/* Umrechnen, was es im Laden so nicht gibt: Pfund in Gramm, Dutzend in Stück */
const pfundUmrechnen = v => (v >= 2 ? { v: v / 2, u: "kg" } : { v: v * 500, u: "g" });
const NUR_MENGE = new RegExp("^" + ZAHL_RE + "\\s*(?:" + EINHEIT_RE + ")?$", "i"),
  MENGE_EINHEIT_NAME = new RegExp("^" + ZAHL_RE + "\\s*" + EINHEIT_RE + "\\s+(.+)$", "i"),
  MENGE_NAME = new RegExp("^" + ZAHL_RE + '\\s+((?:\\d+er |[a-zäöüß„"(]).*)$', "i"),
  NAME_MENGE = new RegExp("^(.+?)\\s+" + ZAHL_RE + "\\s*(?:" + EINHEIT_RE + ")?$", "i");
const einheit = u => EINHEIT_NACH_WORT.get((u || "").toLowerCase().replace(/\.$/, ""));
const zahl = t => BRUCH[t] || (/^\d{1,3}\.\d{3}$/.test(t) ? Number(t.replace(".", "")) : Number(t.replace(",", ".")));
const mengeSchreiben = (v, u) => {
  /* „1/8 l“ */
  if (u === "l" && Math.round(v * 100) / 100 !== v) return mengeSchreiben(Math.round(v * 1000), "ml");
  v = Math.round(v * 100) / 100;
  const w = EINHEITEN.find(x => x[0] === u);
  return String(v).replace(".", ",") + (u ? " " + (w && v !== 1 ? w[1] : u) : "");
};
/* Mehrere gleiche Packungen: „6x1,5 l“. Die Packung zählt dabei als Einheit: {v: 6, u: "× 1,5 l"} */
const MEHRFACH_RE = "(\\d{1,3}) ?[x×*] ?" + ZAHL_RE + " ?" + EINHEIT_RE,
  NUR_MEHRFACH = new RegExp("^" + MEHRFACH_RE + "$", "i"),
  MEHRFACH_NAME = new RegExp("^(" + MEHRFACH_RE + ") (.+)$", "i"),
  NAME_MEHRFACH = new RegExp("^(.+?) (" + MEHRFACH_RE + ")$", "i");
function mehrfachLesen(t) {
  const m = NUR_MEHRFACH.exec(t),
    eine = m && einheit(m[3]) && mengeLesen(m[2] + " " + m[3]);
  return eine && Number(m[1]) > 0 ? { v: Number(m[1]), u: "× " + mengeSchreiben(eine.v, eine.u) } : null;
}
/* Text einer Menge lesen: {v,u} oder null */
function mengeLesen(t) {
  const mehrfach = mehrfachLesen(String(t || "").trim());
  if (mehrfach) return mehrfach;
  const m = NUR_MENGE.exec(mengenwoerter(String(t || "").trim()));
  if (!m) return null;
  const u = m[2] ? einheit(m[2]) : "",
    v = zahl(m[1]);
  if (u === undefined || !(v > 0) || v > 99999) return null;
  return u === "Pfund"
    ? pfundUmrechnen(v)
    : u === "Dutzend"
      ? { v: v * 12, u: "" }
      : u === "dl"
        ? { v: v * 100, u: "ml" }
        : { v, u };
}
function mengeTrennen(t) {
  t = sorteSchreiben(t.trim().replace(/\s+/g, " "));
  const no = { n: t, q: "" };
  if (bekannteNamen.has(t.toLowerCase()) || ZAHL_IM_NAMEN.test(t)) return no;
  t = mengenwoerter(t);
  const fest = groesseImNamen(t);
  if (fest) return fest;
  const ok = (n, v, u) => {
    const a = mengeLesen(v + " " + (u || ""));
    return a && /[a-zäöüß]/i.test(n) ? { n: n.trim(), q: mengeSchreiben(a.v, a.u) } : null;
  };
  let m = MEHRFACH_NAME.exec(t);
  const mehrfach = m ? ok(m[5], m[1]) : (m = NAME_MEHRFACH.exec(t)) && ok(m[1], m[2]);
  if (mehrfach) return mehrfach;
  m = MENGE_EINHEIT_NAME.exec(t);
  if (m && einheit(m[2]) !== undefined) {
    const r = ok(m[3], m[1], m[2]);
    if (r) return r;
  }
  m = MENGE_NAME.exec(t);
  if (m) {
    const r = ok(m[2], m[1]);
    if (r) return r;
  }
  m = NAME_MENGE.exec(t);
  if (
    m &&
    (!m[3] || einheit(m[3]) !== undefined) &&
    !/(^|\s)(typ|type|größe|gr\.?|lsf|nr\.?|stufe|omega|faktor|vitamin( \w+)?|\w*(schleif|sand)papier)$/i.test(m[1])
  ) {
    const r = ok(m[1], m[2], m[3]);
    if (r) return r;
  }
  return no;
}
/* ---- Merken und Notizen: „Brot?“, „Brot viel“, „Sahne für Kuchen“ ---- */
/* Name ohne Sonderzeichen am Rand. So merkt sich die App ein Produkt, auf der Liste bleibt es wie eingegeben. */
function clean(n) {
  let s = String(n || "").replace(/^[^\p{L}\p{N}]+/u, "");
  for (;;) {
    const x = s.replace(/[^\p{L}\p{N}%)]+$/u, ""),
      y = x.endsWith(")") && !x.includes("(") ? x.slice(0, -1) : x;
    if (y === s) return s;
    s = y;
  }
}
const MENGENWORT = "viele?|(?:ein )?wenige?|(?:ein )?paar|(?:ein )?bisschen|etwas|einige|mehr|genug|reichlich",
  VERSTAERKER = "(?:(?:ganz|sehr|nicht zu|nicht so|möglichst|extra) )?",
  SATZENDE = "[\\s?!.…]*$";
const KLAMMER = "\\(((?:[^()]|\\([^()]*\\))+)\\)",
  NOTIZ_KLAMMER = new RegExp("^(.*?)\\s*" + KLAMMER + "([\\s?!.…]*|\\s+.+)$"),
  NOTIZ_ZUSATZ =
    /^(.+?),?\s+((?:für|fürs|zum|zur|falls|wenn|aber|nur|oder|am besten|z\.? ?b\.|à|á|je nach|je (?=ca|\d)|von (?=ca|\d|eine)|bei)\s?.+|nach (?:belieben|geschmack|bedarf|wahl)|in (?:\S+ ){0,3}(?:scheiben|scheibchen|ringen?|würfeln?|streifen|stücken?|stückchen|spalten|röllchen|stiften?)|als (?:beilage|deko|dekoration|garnitur|topping)|im angebot.*|aus der mühle.*)$/i,
  NOTIZ_HINTEN = new RegExp(
    "^(.+?)\\s+(" +
      VERSTAERKER +
      "(?:" +
      MENGENWORT +
      "|gro(?:ß|ss)(?:e[rsn]?)?|kleine?[rsn]?|vielleicht|eventuell|evtl\\.?|dringend|wichtig|eilig|bitte|günstig|reduziert)" +
      SATZENDE +
      ")",
    "i",
  ),
  NOTIZ_VORN = new RegExp(
    "^(" +
      VERSTAERKER +
      "(?:" +
      MENGENWORT +
      ")|evtl\\.?|eventuell|ggf\\.?|optional|n\\. ?b\\.|nach belieben)\\s+(.+)$",
    "i",
  );
function notizTrennen(t) {
  t = t.trim().replace(/\s+/g, " ");
  const no = { n: t, o: "" };
  if (bekannteNamen.has(clean(t).toLowerCase())) return no;
  const ok = (n, o) => (/\p{L}{2}/u.test(n) ? { n: n.trim(), o: o.trim() } : null);
  let m = NOTIZ_KLAMMER.exec(t);
  /* „Ananas (Dose)“ ist ein anderes Produkt als „Ananas“ und steht in einem anderen Gang */
  if (m && !/^(dosen?|glas|gläser)$/i.test(m[2].trim())) {
    const rest = m[3].trim(),
      r = ok(m[1] + (/^[\p{L}\d]/u.test(rest) ? " " : "") + rest, m[2]);
    if (r) return r;
  }
  m = NOTIZ_ZUSATZ.exec(t);
  if (m) {
    const r = ok(m[1], m[2]);
    if (r) return r;
  }
  m = NOTIZ_HINTEN.exec(t);
  if (m) {
    const r = ok(m[1], m[2]);
    if (r) return r;
  }
  m = NOTIZ_VORN.exec(t);
  if (m) {
    const r = ok(m[2], m[1]);
    if (r) return r;
  }
  return no;
}
/* „Zehe(n)“, „Dose/n“, „Ei(er)“: Mehrzahl nur, wenn es mehrere sind */
const mehrzahl = t =>
  t.replace(/(\p{Ll}+)(?:\((n|en|er|e|s|se)\)|\/(n|en|er|e))(?=[\s,)-]|$)/gu, (m, a, b, c, x) => {
    /* „1 Zwiebel(n)“, aber „1 kg Zwiebel(n)“ */
    const [v, ...l] = t.slice(0, x).split(" ").slice(0, -1);
    return /^(?:1|[½¼¾]|1\/\d|eine?)$/.test(v) && !l.some(w => einheit(w.replace(/[/(].*/, ""))) ? a : a + (b || c);
  });
/* „2 große Zwiebeln“, „1 gestr. TL Salz“, „3 frische Zweige Rosmarin“: Was zwischen Zahl und Produkt steht, wird zur Notiz */
const ABKUERZUNG = {
    "m.-große": "mittelgroß",
    "m.-gr.": "mittelgroß",
    "kl.": "klein",
    "gr.": "groß",
    "gestr.": "gestrichen",
    "geh.": "gehäuft",
  },
  GROESSE = new RegExp(
    "^" +
      ZAHL_RE +
      " ((?:(?:sehr |leicht )?(?:kl\\.|gr\\.|m\\.-gr\\.|(?:mittel|m\\.-)?(?:kleine|große)[rsn]?|mittlere[rsn]?|dicke[rsn]?|dünne[rsn]?) )+)(.+)$",
    "i",
  ),
  ART_EINHEIT = new RegExp(
    "^" +
      ZAHL_RE +
      " ((?:[a-zäöüß]+(?:e[rsn]?|\\.),? |gehäuft |gestrichen ){1,2})((?:" +
      EINHEITEN.flat()
        .concat("EL", "TL", "esslöffel", "teelöffel")
        .map(w => w.replace(".", "\\."))
        .join("|") +
      ")\\.? \\S.*)$",
  );
function artTrennen(t) {
  const v = mengenwoerter(t),
    m = ART_EINHEIT.exec(v) || GROESSE.exec(v);
  if (!m || einheit(m[2].split(" ")[0]) !== undefined) return null;
  const r = mengeTrennen(m[1] + " " + m[3]);
  return r.q ? { ...r, o: ABKUERZUNG[m[2].trim().toLowerCase()] || m[2].trim() } : null;
}
/* „Saft von 1 Zitrone“, „Schale einer halben Orange“: Gekauft wird die Frucht */
const TEIL_VON =
  /^(?:etwas |der |die |das )?((?:frisch gepresster |abgeriebene |geriebene )?(?:saft|schale|abrieb|zesten|mark)(?: (?:und|u\.|\+|&) (?:saft|schale|abrieb|zesten))?) (?:von (?=\S)|(?=eine[rs] |\d|½))(.+)$/i;
const notizen = (...l) => [...new Set(l.filter(Boolean))].join(", ");
/* Eingabe in Name, Menge und Notiz zerlegen */
function parse(t) {
  t = mehrzahl(sorteSchreiben(t.trim().replace(/\s+/g, " ")));
  if (bekannteNamen.has(clean(t).toLowerCase())) return { n: t, q: "", o: "" };
  let m = TEIL_VON.exec(t);
  if (m) {
    const r = parse(m[2]);
    return { ...r, o: notizen(m[1], r.o) };
  }
  /* „100 g + 2 EL Zucker“ */
  m = /^([^+]*\d[^+]*?) ?\+ ?(?=\d)(.+)$/.exec(mengenwoerter(t));
  if (m && mengeLesen(m[1])) {
    const r = parse(m[2]);
    if (r.q) return { ...r, q: mengenAddieren(m[1], r.q) };
  }
  /* „Milch 1 l + 2“ */
  m = /^(.*\S) ?\+ ?(\d[^+]*)$/.exec(t);
  if (m && mengeLesen(m[2])) {
    const r = parse(m[1]);
    if (r.q) return { ...r, q: mengenAddieren(r.q, m[2]) };
  }
  let { n, o } = notizTrennen(t),
    q = "",
    r = artTrennen(n) || mengeTrennen(n);
  if (!r.q) {
    const m = /^(.*?)([?!]+)$/.exec(n),
      x = m && mengeTrennen(m[1]);
    if (x && x.q) r = { n: x.n + m[2], q: x.q };
  }
  n = r.n;
  q = r.q;
  /* „Butter (100 g)“ */
  if (!q && o && mengeLesen(o)) {
    const a = mengeLesen(o);
    return { n, q: mengeSchreiben(a.v, a.u), o: "" };
  }
  const art = r.o || "";
  /* Dahinter kann noch eine Notiz stehen: „1 Dose (400 g) Tomaten, gehackt (Bio)“ */
  if (q || o.length) {
    const x = notizTrennen(n);
    n = x.n;
    o = notizen(o, x.o);
  }
  return { n: n.replace(/\s+[-–]$/, ""), q, o: notizen(art, o) };
}
const GRUNDEINHEIT = { kg: ["g", 1000], l: ["ml", 1000], cl: ["ml", 10] };
const inGrundeinheit = a => (GRUNDEINHEIT[a.u] ? { v: a.v * GRUNDEINHEIT[a.u][1], u: GRUNDEINHEIT[a.u][0] } : a);
const ausGrundeinheit = (v, u) =>
  u === "g" && v >= 1000
    ? mengeSchreiben(v / 1000, "kg")
    : u === "ml" && v >= 1000
      ? mengeSchreiben(v / 1000, "l")
      : mengeSchreiben(v, u);
/* ---- Mengen aus mehreren Teilen: „1 l + 2“ ----
   Was sich nicht zusammenzählen lässt, bleibt nebeneinander stehen. Jeder Teil hat beim Bearbeiten eigene Knöpfe. */
const mengenTeile = q => String(q || "1").split(/\s*\+\s*/);
/* Alle Teile gelesen, oder null, wenn einer keine Menge ist („viel“) */
const teileLesen = q => {
  const l = mengenTeile(q).map(mengeLesen);
  return l.every(Boolean) ? l : null;
};
const zusammenzaehlen = (x, y) => {
  if (x.u === y.u && !["g", "ml"].includes(x.u)) return { v: x.v + y.v, u: x.u };
  const p = inGrundeinheit(x),
    q = inGrundeinheit(y);
  return p.u === q.u ? mengeLesen(ausGrundeinheit(p.v + q.v, p.u)) : null;
};
const teileSchreiben = l => l.map(a => mengeSchreiben(a.v, a.u)).join(" + ");
/* Zweimal dasselbe Produkt: Mengen zusammenzählen. Steht auf der Liste keine Menge, gilt die neue. Kommt eine ohne Menge dazu,
   zählt sie als 1: „500 g“ und noch einmal ergibt „500 g + 1“. */
function mengenAddieren(a, b) {
  if (!a && b) return b;
  const l = teileLesen(a),
    dazu = teileLesen(b);
  if (!l || !dazu) return a || b;
  dazu.forEach(y => {
    const x = l.findIndex(z => zusammenzaehlen(z, y));
    if (x < 0) l.push(y);
    else l[x] = zusammenzaehlen(l[x], y);
  });
  const text = teileSchreiben(l);
  return text.length <= GRENZEN.q ? text : a || b;
}
/* gleichzeitig auf zwei Geräten eingetragen: je Teil die größere Menge behalten */
function groessereMenge(a, b) {
  const l = teileLesen(a),
    andere = teileLesen(b);
  if (!a) return b;
  if (!b || !l || !andere) return a;
  const neu = l.map(x => {
    const y = andere.find(z => zusammenzaehlen(x, z));
    return y && inGrundeinheit(y).v > inGrundeinheit(x).v ? y : x;
  });
  return neu.every((x, n) => x === l[n]) ? a : teileSchreiben(neu);
}
/* Einen Schritt mehr (d = 1) oder weniger (-1). welcher = Nummer des Teils bei „1 l + 2“ */
function mengeSchritt(q, d, welcher = 0) {
  const teile = mengenTeile(q),
    a = mengeLesen(teile[welcher]);
  if (!a) return q;
  const klein = d < 0 && (a.u === "kg" || a.u === "l") && a.v <= 0.5 ? inGrundeinheit(a) : a,
    s =
      klein.u === "g" || klein.u === "ml"
        ? klein.v < 100 || (d < 0 && klein.v <= 100)
          ? 50
          : 100
        : klein.u === "kg" || klein.u === "l"
          ? 0.5
          : klein.u === "cl"
            ? 10
            : 1,
    v = klein.v + d * s;
  if (teile.length > 1) {
    teile[welcher] = v > 0 ? ausGrundeinheit(v, klein.u) : "";
    const rest = teile.filter(Boolean).join(" + ");
    return rest === "1" ? "" : rest;
  }
  if (v <= 0 || (v === 1 && !klein.u)) return v <= 0 && !klein.u ? q : "";
  return ausGrundeinheit(v, klein.u);
}
/* Einen Teil von Hand ändern. Unlesbares wie „viel“ bleibt, wie es getippt ist. */
function mengeTeilSetzen(q, welcher, text) {
  const teile = mengenTeile(q),
    neu = mengenTeile(text.trim() || " ").map(x => {
      const a = mengeLesen(x);
      return a ? mengeSchreiben(a.v, a.u) : x.trim();
    });
  teile.splice(welcher, 1, ...neu);
  const l = teile.filter(Boolean),
    alle = l.length > 1 && l.every(mengeLesen) ? l.reduce(mengenAddieren) : l.join(" + ");
  return alle === "1" ? "" : alsText(alle, GRENZEN.q);
}
/* Eingabe an Kommas trennen, aber nicht in Zahlen wie 1,5 und nicht in Klammern: „Minze (frisch, TK oder gerebelt)“ */
const trennerSchuetzen = v =>
  v
    .replace(/\((?:[^()\n]|\([^()\n]*\))*\)/g, k => k.replace(/,/g, "\u0001").replace(/;/g, "\u0002"))
    .replace(/(\d),(?=\d)/g, "$1\u0001");
const aufteilen = v =>
  trennerSchuetzen(v)
    .split(/[,;\n]/)
    .map(s =>
      s
        .replace(/\u0001/g, ",")
        .replace(/\u0002/g, ";")
        .trim(),
    )
    .filter(Boolean);
const letzterTeilAb = v => {
  const p = trennerSchuetzen(v);
  return Math.max(p.lastIndexOf(","), p.lastIndexOf(";"), p.lastIndexOf("\n")) + 1;
};
/* ---- Wieder einkaufen ----
   kauf = {Produkt klein geschrieben: [Name, Geschäft, Zeit, Zeit, …]}, die letzten Einkäufe je Produkt. Bleibt auf diesem Gerät. */
/* Was innerhalb von zwölf Stunden noch einmal abgehakt wird, zählt als derselbe Einkauf */
function kaufMerken(kauf, name, s, t) {
  const n = clean(name),
    k = n.toLowerCase();
  if (!k || k in {}) return; /* „constructor“ hat jedes Objekt schon */
  const [, , ...z] = kauf[k] || [];
  if (z.length && t < z.at(-1) + FRIST.wiederholt) return;
  kauf[k] = [n, s, ...[...z, t].slice(-RHYTHMUS.merken)];
  const alle = Object.keys(kauf);
  if (alle.length > GRENZEN.kauf) delete kauf[alle.reduce((a, b) => (kauf[a].at(-1) <= kauf[b].at(-1) ? a : b))];
}
/* Üblicher Abstand in ganzen Tagen, wenn das Produkt regelmäßig gekauft wird und jetzt wieder fällig ist, sonst 0. Ab drei Einkäufen.
   Wer dreimal ausgesetzt hat, kauft es wohl nicht mehr. */
function rhythmus(zeiten, jetzt) {
  const weit = zeiten.slice(1).map((t, x) => (t - zeiten[x]) / TAG),
    mitte = weit.slice().sort((a, b) => a - b)[weit.length >> 1],
    seit = (jetzt - zeiten.at(-1)) / TAG;
  if (weit.length < RHYTHMUS.abstaende || mitte < RHYTHMUS.min || mitte > RHYTHMUS.max) return 0;
  const passt = weit.filter(w => w >= mitte / 2 && w <= mitte * 2).length;
  return passt * 3 >= weit.length * 2 && seit >= mitte * RHYTHMUS.frueh && seit <= mitte * RHYTHMUS.spaet
    ? Math.round(mitte)
    : 0;
}
const rhythmusText = tage =>
  tage < 5
    ? "mehrmals pro Woche"
    : tage < 10
      ? "etwa jede Woche"
      : tage < 20
        ? "etwa alle zwei Wochen"
        : "etwa jeden Monat";
/* ---- Laufweg ----
   touren = Gänge in der Reihenfolge, in der bei den letzten Einkäufen abgehakt wurde. Vorschlag, sobald ein Gang
   dreimal vor einem anderen kam, der in der Liste vor ihm steht (und höchstens in einem Viertel der Fälle andersherum). */
function laufweg(order, touren) {
  const n = (a, b) => touren.filter(t => t.includes(a) && t.includes(b) && t.indexOf(a) < t.indexOf(b)).length;
  const vor = (a, b) => {
    const x = n(a, b);
    return x >= LAUFWEG.gleich && x >= LAUFWEG.oefter * n(b, a);
  };
  let hit = null;
  order.forEach((b, x) =>
    order.slice(x + 1).forEach(a => {
      if (!hit && vor(a, b)) hit = [a, b];
    }),
  );
  if (!hit) return null;
  /* Nur Gänge mit klarer Reihenfolge tauschen untereinander die Plätze, alle anderen bleiben stehen */
  const klar = order.filter(a => order.some(b => vor(a, b) || vor(b, a))),
    rest = klar.slice(),
    neu = order.slice();
  klar
    .map(a => order.indexOf(a))
    .forEach(p => {
      const x = Math.max(
        0,
        rest.findIndex(b => !rest.some(a => a !== b && vor(a, b))),
      );
      neu[p] = rest.splice(x, 1)[0];
    });
  return neu.join() === order.join() ? null : { neu, erst: hit[0], dann: hit[1] };
}
