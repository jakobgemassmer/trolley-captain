/* Katalog: Produkte, Gänge, Geschäfte und Emojis aus daten/katalog.json. Dazu gelernte Gänge und Vorschläge */
let katalog = { s: [], a: [] },
  katalogIndex = { ex: new Map(), kw: [], sug: [], st: new Map(), dkw: {}, emo: [], idee: [], namen: [], gleich: [] },
  gangVorrat = new Map(); /* schon gesuchte Namen, denn die Suche läuft bei jedem Zeichnen für jedes Produkt */
const vergleichsform = s =>
  String(s)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");
const stem = t => (t.length > 4 ? t.replace(/(en|er|n|e|s)$/, "") : t);
function katalogSetzen(c) {
  const ex = new Map(),
    kw = [],
    st = new Map(),
    dkw = {};
  /* nurKennen: Marken und umständliche Namen gelten nur als ganzes Wort und werden nicht vorgeschlagen */
  const word = (t, a, nurKennen) => {
    const k = t.toLowerCase();
    if (!ex.has(k)) ex.set(k, a);
    if (!nurKennen && k.length >= 3 && /^[a-zäöüß]+$/.test(k)) kw.push([k, stem(k), a]);
  };
  c.produkte.forEach(([t, a, nurKennen]) => word(t, a, nurKennen));
  Object.keys(c.stichwoerter).forEach(a => c.stichwoerter[a].split(" ").forEach(t => word(t, a)));
  c.geschaefte.forEach(e =>
    [e[0], ...e.slice(2)].forEach(n => {
      const k = vergleichsform(n);
      if (!st.has(k)) st.set(k, e);
    }),
  );
  c.gaenge.forEach(x => {
    dkw[x[0]] = x[3].split(" ").filter(Boolean);
  });
  bekannteNamen = ex;
  emojiVorrat = new Map();
  gangVorrat = new Map();
  katalog = { s: c.geschaefte, a: c.gaenge };
  katalogIndex = {
    ex,
    kw,
    st,
    dkw,
    emo: c.emojis,
    idee: c.gangideen || [],
    sug: c.produkte.filter(x => !x[2]).map(x => x[0]),
    /* Alle Namen, die vorgeschlagenen zuerst, und Wörter für dasselbe Produkt, siehe js/verstehen.js */
    namen: [...c.produkte].sort((a, b) => (a[2] || 0) - (b[2] || 0)).map(x => x[0]),
    gleich: c.gleich || [],
  };
}
/* Kommt aus dem Offline-Speicher, beim allerersten Besuch aus dem Netz */
async function katalogLaden() {
  if (katalog.a.length) return;
  try {
    const r = await fetch("daten/katalog.json");
    if (!r.ok) return;
    katalogSetzen(await r.json());
    render();
    ersteFrage();
  } catch (e) {} /* start.js versucht es wieder, sobald Netz da ist */
}
/* „Ananas (Dose)“, „Kirschen im Glas“: Konserven statt Frische. Bier, Honig oder Katzenfutter bleiben, wo sie sind. */
const IN_DOSE = /(^|[\s(])(dosen?|glas|gläser)([\s)]|$)/,
  FRISCH = ["", "ob", "gm", "fl", "mi", "br"],
  HALTBAR = /(^|\s)(getrocknet|gemahlen|eingelegt|gerebelt)/,
  PFLANZENDRINK = /(^|\s)(hafer|soja|mandel|reis|dinkel|kokos|cashew|erbsen|pflanzen)[\s-]?drinks?(\s|$)/;
/* Standard-Gang laut Katalog (Kennung aus daten/katalog.json) oder "" */
function katalogGang(n) {
  const k = n.toLowerCase().trim();
  if (!gangVorrat.has(k))
    gangVorrat.set(k, katalogIndex.ex.get(k) ?? katalogIndex.ex.get(k.replace(/-/g, "")) ?? gangSuchen(k));
  return gangVorrat.get(k);
}
function gangSuchen(k) {
  const toks = k
    .replace(/\([^)]*\)/g, " ")
    .split(/[^a-zäöüß]+/)
    .filter(Boolean);
  /* Zitroneneis, Erdbeereis, Wassereis: tiefgekühlt. Basmatireis nicht. */
  if (
    toks.some(
      t => t === "tk" || t.startsWith("tiefkühl") || t === "gefroren" || /(beer|wasser|zucker|butter|[^r])eis$/.test(t),
    )
  )
    return "tk";
  if (PFLANZENDRINK.test(k)) return "mi";
  let best = "",
    bs = 0;
  toks.forEach(t => {
    const b = stem(t);
    if (katalogIndex.ex.has(t) && 3 * t.length + 1 > bs) {
      bs = 3 * t.length + 1;
      best = katalogIndex.ex.get(t);
    }
    katalogIndex.kw.forEach(([w, wb, a]) => {
      const sc =
        t === w || b === wb
          ? 3 * w.length
          : t.endsWith(w) || (wb.length >= 3 && b.endsWith(wb))
            ? 2 * w.length
            : t.startsWith(w)
              ? 0.9 * w.length
              : 0;
      if (sc > bs) {
        bs = sc;
        best = a;
      }
    });
  });
  if (IN_DOSE.test(k) && FRISCH.includes(best)) return "ko";
  if (HALTBAR.test(k) && ["gm", "ob"].includes(best)) return "ko";
  return best === "fl" && toks.some(t => /^(vegan|veget|veggie|pflanzlich)/.test(t)) ? "mi" : best;
}
/* „1 Dose Tomaten“ steht bei den Konserven und ist etwas anderes als frische Tomaten */
function alsKonserve(p) {
  const m = /(Dosen?|Glas|Gläser)$/.exec(p.q),
    n = m && `${p.n} (${m[1][0] === "D" ? "Dose" : "Glas"})`;
  return n && !IN_DOSE.test(p.n.toLowerCase()) && ["gm", "ob", "fl"].includes(katalogGang(p.n)) ? { ...p, n } : p;
}
/* Standard-Gang auf die Gänge eines Geschäfts abbilden: gleiche Kennung, sonst passender Name */
function gangZuordnen(s, a) {
  if (!a) return "";
  if (hatGang(s, a)) return a;
  const w = katalogIndex.dkw[a] || [],
    nm = x => splitName(x.name)[1].toLowerCase();
  const f = s.aisles.find(x => w.some(k => nm(x).startsWith(k))) || s.aisles.find(x => w.some(k => nm(x).includes(k)));
  return f ? f.id : "";
}
const standardGaenge = () => katalog.a.map(([id, e, n]) => ({ id, name: (e ? e + " " : "") + n }));
/* ---- Emojis der Gänge ----
   Jeder Gang zeigt drei. Selbst gewählte stehen in a.e („🧀 🐄 🔪“). Sonst sucht emoPool() passende zum Namen. */
const words = t =>
  t
    .toLowerCase()
    .split(/[^a-zäöüß]+/)
    .filter(Boolean);
/* Länge des besten Stichworts, mit dem ein Wort des Namens beginnt oder endet. 0 = passt nicht */
const stichwortTreffer = (ws, kws) =>
  Math.max(
    0,
    ...kws
      .split(" ")
      .filter(k => k && ws.some(w => w === k || (k.length > 2 && (w.startsWith(k) || w.endsWith(k)))))
      .map(k => k.length),
  );
const best = (ws, l) =>
  l
    .map(x => [stichwortTreffer(ws, x[0]), x[1]])
    .filter(x => x[0])
    .sort((a, b) => b[0] - a[0])
    .map(x => x[1]);
let emojiVorrat = new Map();
/* Passende Emojis zu einem Namen, die besten zuerst. Bei „Kaffee & Kekse“ abwechselnd aus beiden Teilen. */
function emoPool(name) {
  const key = name.trim().toLowerCase();
  if (emojiVorrat.has(key)) return emojiVorrat.get(key);
  const ideen = katalogIndex.idee.map(([, k, e]) => [k, e.split(" ")]),
    exact = katalogIndex.idee.find(x => x[0].toLowerCase() === key);
  const parts = key.split(/[&,+/]| und /).map(t => {
    const ws = words(t),
      one = best(
        ws,
        katalogIndex.emo.map(([e, k]) => [k, [e]]),
      ).slice(0, 1),
      d = katalog.a.find(x => x[0] === katalogGang(t)),
      i = d && katalogIndex.idee.find(x => x[0] === d[2]);
    let l = [...one, ...best(ws, ideen).slice(0, 2)].flat();
    if (!l.length && i) l = i[2].split(" ");
    return [...new Set(l)];
  });
  const mix = [];
  for (let n = 0; n < 12; n++)
    parts.forEach(p => {
      if (p[n]) mix.push(p[n]);
    });
  const out = [...new Set([...(exact ? exact[2].split(" ") : []), ...mix])].slice(0, 12);
  if (katalogIndex.idee.length) emojiVorrat.set(key, out);
  return out;
}
/* Bis zu drei fertige Sets aus je drei Emojis */
const emoSets = name => {
  const p = emoPool(name);
  return [0, 3, 6].map(x => p.slice(x, x + 3)).filter(x => x.length === 3);
};
/* Emojis eines Gangs als Liste. Ein einzelnes, das nicht zum Namen passt, hat jemand selbst gewählt: Dann bleibt es allein. */
function aisleSign(id, name, e) {
  if (e) return e.split(" ");
  const [em, t] = splitName(name),
    d = katalog.a.find(x => x[0] === id),
    p = emoPool(d && (!em || em === d[1]) ? d[2] : t),
    own = em && em !== "🛒" && !(d && em === d[1]);
  if (p.length < 3 || (own && !p.includes(em))) return [em || "🛒"];
  return own && !p.slice(0, 3).includes(em) ? [em, p[0], p[1]] : p.slice(0, 3);
}
const signOf = a => aisleSign(a.id, a.name, a.e);
/* Eigene kleine Bilder, weil es sie als Emoji nicht oder nur als Trinkpäckchen gibt. Gespeichert wird ein gewöhnliches Emoji.
   Die Wasserflasche ist als 🍾 und 💧 mit Verbinder gespeichert, ältere Versionen zeigen dann beide. */
const bildHtml = (n, s) =>
  `<svg class="bild" viewBox="0 0 24 24" width="1.2em" height="1.2em" role="img" aria-label="${n}">${s}</svg>`;
const BILDER = {
  "🧃": bildHtml(
    "Saft",
    '<path fill="#e07b12" d="M16 8l3.500-3v15.500l-3.500 2.500z"/><path fill="#ffa726" d="M4.500 8H16v15H4.500z"/><path fill="#ffd08a" d="M4.500 8L8 4h11.500L16 8z"/><path fill="#fff" d="M8 1.500h11.500V4H8z"/><path fill="#cfd8d3" d="M8 3.200h11.500V4H8z"/><circle cx="10.250" cy="16" r="4.200" fill="#fff"/><circle cx="10.250" cy="16.300" r="2.900" fill="#f57c00"/><path fill="#43a047" d="M10.250 13.700c.2-1.700 1.500-2.500 3.200-2.400-.1 1.700-1.400 2.600-3.200 2.400z"/>',
  ),
  "🍾\u200d💧": bildHtml(
    "Wasserflasche",
    '<rect x="9" y=".5" width="6" height="3.600" rx="1" fill="#1565c0"/><path fill="#81d4fa" d="M9.500 4.100h5v2.400c0 1.500 3 2.300 3 5v9.500a2.500 2.500 0 0 1-2.500 2.500H9A2.500 2.500 0 0 1 6.500 21v-9.500c0-2.700 3-3.500 3-5z"/><path fill="#1e88e5" d="M6.500 12.500h11v6h-11z"/><path fill="#fff" d="M12 13.300c1.300 1.500 1.900 2.300 1.900 3.100a1.900 1.900 0 0 1-3.800 0c0-.8.6-1.600 1.900-3.100z"/><path fill="#e1f5fe" d="M8 10.300c.2-.9.900-1.400 1.600-1.900v3.100H8z"/>',
  ),
};
const emojiHtml = e => BILDER[e] || esc(e);
const signHtml = l =>
  `<span class="tri em${l.length}" aria-hidden="true">${l.map(x => `<i>${emojiHtml(x)}</i>`).join("")}</span>`;
/* Emojis und Name, etwa für die Auswahl eines Gangs */
const aisleHtml = a => signHtml(signOf(a)) + esc(splitName(a.name)[1] || a.name);
/* Das erste Emoji steht zusätzlich im Namen, damit ältere Versionen der App etwas anzeigen */
function setSign(a, l, tx = splitName(a.name)[1]) {
  a.e = l.join(" ");
  a.name = alsText(l[0] + " " + tx, GRENZEN.aname);
}
/* Gang umbenennen. Die Emojis ziehen mit, solange sie niemand selbst gewählt hat. */
function renameAisle(a, tx) {
  const [em, old] = splitName(a.name),
    auto = signOf(a).join(" ") === emoPool(old).slice(0, 3).join(" ") || em === "🛒" || !em,
    p = emoPool(tx);
  if (auto && p.length > 2) setSign(a, p.slice(0, 3), tx);
  else a.name = (em ? em + " " : "") + tx;
}
/* Vorschläge für einen neuen Gang: was zum Getippten passt, ohne die vorhandenen. Die Standard-Gänge zuerst, dann was so beginnt. */
const passt = (t, k) => words(t).some(w => w.startsWith(k));
function aisleIdeas(q, s) {
  const have = new Set(s.aisles.map(a => vergleichsform(splitName(a.name)[1]))),
    k = q.trim().toLowerCase(),
    l = katalogIndex.idee.filter(x => !have.has(vergleichsform(x[0])));
  if (!k) return l.slice(0, 8);
  const rang = x => (katalog.a.some(a => a[2] === x[0]) ? 0 : x[0].toLowerCase().startsWith(k) ? 1 : 2);
  return l
    .filter(x => x[0].toLowerCase().startsWith(k) || passt(x[0], k) || passt(x[1], k))
    .sort((a, b) => rang(a) - rang(b))
    .slice(0, 5);
}
/* Vorhandene Gänge, die zum Getippten passen */
function aislesWith(q, s) {
  const k = q.trim().toLowerCase();
  return s.aisles
    .filter(a => {
      const n = splitName(a.name)[1],
        idee = katalogIndex.idee.find(x => vergleichsform(x[0]) === vergleichsform(n));
      return k && (n.toLowerCase().startsWith(k) || passt(n, k) || (idee && passt(idee[1], k)));
    })
    .slice(0, 3);
}
/* Ersatz, solange noch keine Geschäfte gewählt sind (z. B. ohne Internet beim ersten Start) */
const platzhalterGeschaeft = () => [{ id: "sm", name: "Supermarkt", s: 0, aisles: [], t: 0, nt: 0, at: 0 }];
const storeCat = n => katalogIndex.st.get(vergleichsform(n)) || null;
/* Neue Geschäfte sind gleich nach Gängen sortiert. In Bäckerei, Baumarkt oder Kleidung gibt es keine der Standard-Gänge, dort stünde
   alles unter „Sonstiges“. */
const OHNE_GAENGE = ["Läden um die Ecke", "Baumarkt", "Kleidung", "Technik", "Buchhandlung", "Weitere Geschäfte"];
const startGaenge = name => {
  const e = storeCat(name);
  return e && OHNE_GAENGE.includes(e[1]) ? [] : standardGaenge();
};
const hatGang = (s, id) => s.aisles.some(a => a.id === id);
function gangVermuten(n, sd, j = inhalt) {
  const s = geschaeftMit(sd, j);
  if (!s || !s.s) return "";
  n = clean(n);
  const l = j.learn[sd + "|" + n.toLowerCase()];
  if (l && hatGang(s, l[0])) return l[0];
  return gangZuordnen(s, katalogGang(n));
}
/* Gang, in dem ein Produkt steht. Gibt es seinen Gang nicht (mehr), zählt die Vermutung. Sie wird nie gespeichert:
   Alle Handys rechnen sie aus denselben Daten aus und zeigen deshalb dasselbe. */
const gangVon = i => {
  const s = geschaeftMit(geschaeftVon(i));
  return s && s.s ? (hatGang(s, i.a) ? i.a : gangVermuten(i.n, s.id)) : "";
};
/* Gang eines Produkts merken. Gilt je Geschäft und für alle, die die Liste nutzen. */
function gangLernen(i, aisle) {
  const k = geschaeftVon(i) + "|" + clean(i.n).toLowerCase();
  if (k.includes("__proto__")) return;
  inhalt.learn[k] = [aisle, now()];
  inhalt.lt[geschaeftVon(i)] = newer(inhalt.lt[geschaeftVon(i)]);
  const all = Object.keys(inhalt.learn);
  if (all.length > GRENZEN.learn)
    all
      .sort((a, b) => inhalt.learn[a][1] - inhalt.learn[b][1])
      .slice(0, 100)
      .forEach(x => delete inhalt.learn[x]);
}
/* Gelerntes eines Geschäfts als eine Zeile für den Server: das Neueste zuerst, so viel wie hineinpasst */
function gelerntZeile(inhalt, id) {
  const p = id + "|",
    o = {};
  let n = 0;
  for (const k of Object.keys(inhalt.learn)
    .filter(k => k.startsWith(p))
    .sort((a, b) => inhalt.learn[b][1] - inhalt.learn[a][1] || (a < b ? -1 : 1))) {
    n += bytes(k).length - p.length + 45;
    if (n > SERVER.gelernt) break;
    o[k.slice(p.length)] = inhalt.learn[k];
  }
  return n ? o : null;
}
/* Gelerntes von anderen Handys übernehmen: je Produkt gilt das Neueste. Weiß dieses Handy mehr, schickt es den gemeinsamen Stand. */
function gelerntUebernehmen(inhalt, id, l, t) {
  if (!isObj(l)) return;
  const nw = (a, b) => !b || a[1] > b[1] || (a[1] === b[1] && a[0] > b[0]);
  Object.keys(l)
    .slice(0, 1000)
    .forEach(n => {
      const k = id + "|" + n,
        e = l[n];
      if (n === "__proto__" || n.length > GRENZEN.name || !Array.isArray(e) || !alsKennung(e[0])) return;
      const x = [alsKennung(e[0]), alsZeit(e[1])];
      if (nw(x, inhalt.learn[k])) inhalt.learn[k] = x;
    });
  const m = gelerntZeile(inhalt, id) || {},
    more = Object.keys(m).some(n => !Array.isArray(l[n]) || nw(m[n], l[n]));
  inhalt.lt[id] = more ? newer(Math.max(t, inhalt.lt[id] || 0)) : Math.max(t, inhalt.lt[id] || 0);
}
const openHas = n => inhalt.items.some(i => !i.x && !i.d && same(i.n, n));
/* „Nicht mehr vorschlagen“ gilt, bis man das Produkt selbst wieder einträgt */
const vorschlagGesperrt = n => clean(n).toLowerCase() in inhalt.nie;
function vorschlagSperren(n) {
  inhalt.nie[clean(n).toLowerCase()] = now();
  save(true);
}
const vorschlagErlauben = n => delete inhalt.nie[clean(n).toLowerCase()];
/* Gemerkte Produkte für das gewählte Geschäft: zuletzt vor höchstens einem Monat dort eingetragen oder gekauft. Ohne ältere Einträge,
   in denen noch Menge oder Notiz steckt. */
const remembered = () => {
  const ab = now() - FRIST.vorschlag;
  return Object.values(inhalt.hist).filter(([n, , wann]) => {
    if (Math.max(wann[inhalt.sel] || 0, wann["*"] || 0) < ab || vorschlagGesperrt(n)) return false;
    const p = parse(n);
    return !p.q && !p.o;
  });
};
function vorschlaege(f) {
  f = clean(f).toLowerCase();
  if (!f) return [];
  const out = [],
    seen = new Set();
  const push = (n, sc) => {
    const k = n.toLowerCase();
    if (seen.has(k) || vorschlagGesperrt(n)) return;
    seen.add(k);
    /* Genau das Getippte steht ganz vorn, danach die Mehrzahl: „Apfel“ findet „Äpfel“ */
    out.push([k === f ? 2e9 : grundform(n) === grundform(f) ? 1e9 : sc, n]);
  };
  const g = buchstaben(f),
    beginnt = k => k.startsWith(f) || (g.length > 1 && buchstaben(k).startsWith(g));
  remembered()
    .concat(inhalt.items.filter(i => !i.x && merkbar(clean(i.n))).map(i => [clean(i.n), 1]))
    .forEach(([n, c]) => {
      const k = n.toLowerCase();
      if (beginnt(k)) push(schreiben(n), 1000 + c);
      else if (f.length > 1 && k.includes(" " + f)) push(n, 500 + c);
    });
  katalogIndex.sug.forEach((n, x) => {
    const k = n.toLowerCase();
    if (beginnt(k)) push(n, 100 - x / 100);
    else if (f.length > 1 && k.includes(" " + f)) push(n, 50 - x / 100);
  });
  /* Nichts gefunden: vielleicht eine Marke oder ein regionales Wort, sonst ein Tippfehler, auch mitten im Wort („Broko“) */
  if (!out.length && g.length > 2)
    katalogIndex.namen.forEach((n, x) => buchstaben(n).startsWith(g) && push(n, 60 - x / 100));
  if (!out.length) aehnliche(f, true).forEach(([a, n], x) => push(n, 40 - 10 * a - x / 100));
  return out
    .sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1], "de"))
    .slice(0, GRENZEN.vorschlaege)
    .map(x => x[1]);
}
/* Oft Gekauftes, das gerade nicht auf der Liste steht. Neue Listen starten mit gängigen Produkten. */
function oftGekauft() {
  const l = remembered()
      .sort((a, b) => b[1] - a[1])
      .map(x => x[0]),
    seen = new Set();
  return l
    .concat(katalogIndex.sug)
    .filter(n => {
      const k = n.toLowerCase();
      if (seen.has(k) || openHas(n) || vorschlagGesperrt(n)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, GRENZEN.oft);
}
