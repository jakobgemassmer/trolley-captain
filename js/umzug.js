/* Umzug auf ein neues Gerät. Der Link nimmt die Schlüssel aller Listen mit. Was sonst nur auf diesem Gerät liegt (oft Gekauftes, Laufweg,
   Rhythmus für „Wieder einkaufen“, eigener Name, Farben), kommt als verschlüsseltes Paket dazu:
   1. Das alte Gerät legt es unter einem neuen, zufälligen Schlüssel beim Server ab, wie eine eigene kleine Liste. Der Schlüssel steht nur im Link.
   2. Das neue Gerät holt es ab und überschreibt es danach mit leeren Zeilen.
   Alle Zeilen tragen von Anfang an den Löschvermerk. Holt sie niemand ab, entfernt aufraeumen() sie nach 30 Tagen.
   Ohne Netz oder mit einem alten Paket kommen nur die Listen mit, wie bei jedem anderen Link. */
const moveUrl = umzug => {
  const [erste, ...rest] = [liste.sec, ...lists().map(e => e.sec)].filter((x, n, l) => l.indexOf(x) === n);
  return APP_ADRESSE + "#secret=" + erste + (rest.length ? "&also=" + rest.join(".") : "") + umzugTeil(umzug);
};
const umzugTeil = umzug => (umzug ? "&umzug=" + umzug : "");
/* Passen nicht alle Schlüssel in einen QR-Code, genügt der des Pakets: Die anderen stehen auch darin */
const umzugQr = umzug => qrBild(moveUrl(umzug)) || (umzug ? qrBild(APP_ADRESSE + "#umzug=" + umzug) : "");

const umzugPaket = () => ({
  name: meinName,
  farben: farbenLesen(),
  code: zugangscode(),
  l: lists()
    .sort((a, b) => (b.k === aktuell) - (a.k === aktuell))
    .map(e => {
      const { stores, gone, hist, nie, eigen, way, kauf, kaufZu, sel, view } = e.k === aktuell ? inhalt : load(e.k);
      return { sec: e.sec, stores, gone, hist, nie, eigen, way, kauf, kaufZu, sel, view };
    }),
});
/* Paket ablegen. Gibt seinen Schlüssel zurück oder "", wenn es nicht geklappt hat */
async function umzugSenden() {
  /* Das Paket ist für den Server eine neue Liste. Wer nur Gast ist, nimmt allein die Listen mit. */
  if (nurGast()) return "";
  try {
    const sec = neuerSchluessel(),
      text = JSON.stringify(umzugPaket()),
      n = Math.ceil(text.length / SERVER.umzugTeil);
    if (n > SERVER.umzugZeilen) throw new Error("Umzug zu groß");
    const zeilen = Array.from({ length: n }, (_, x) => {
      const t = now();
      return ["u" + x, { n, t, s: text.slice(x * SERVER.umzugTeil, (x + 1) * SERVER.umzugTeil) }, t, true];
    });
    await hochladen(await derive(sec), zeilen);
    return sec;
  } catch (e) {
    return "";
  }
}
/* Paket abholen und leeren. null = schon abgeholt oder abgelaufen */
async function umzugHolen(sec) {
  const l = await derive(sec),
    teile = [];
  for await (const { k, id, o, t } of entschluesseln(await zeilenLaden(l, "select=id,data&order=id.asc"), l))
    if (k === "u" && typeof o.s === "string") teile[Number(id)] = { ...o, t };
  if (!teile[0] || Object.keys(teile).length !== teile[0].n) return null;
  const paket = JSON.parse(teile.map(x => x.s).join(""));
  if (!isObj(paket) || !Array.isArray(paket.l)) return null;
  for (const x of paket.l)
    if (isObj(x) && SCHLUESSEL.test(x.sec)) x.sec = await zugangVereinen(x.sec).catch(() => x.sec);
  umzugUebernehmen(paket);
  const leer = teile.map((x, n) => ["u" + n, {}, newer(x.t), true]);
  hochladen(l, leer).catch(() => {});
  return paket.l.map(x => x.sec);
}
function umzugUebernehmen(paket) {
  if (meinName === null && typeof paket.name === "string") {
    meinName = alsText(paket.name, GRENZEN.pname);
    speicher.set(SPEICHERNAMEN.name, meinName);
  }
  if (!speicher.get(SPEICHERNAMEN.farben) && Object.hasOwn(FARBEN, paket.farben)) {
    speicher.set(SPEICHERNAMEN.farben, paket.farben);
    farbenZeigen();
  }
  codeUebernehmen(paket.code);
  paket.l = paket.l.filter(x => isObj(x) && SCHLUESSEL.test(x.sec));
  listenAufnehmen(paket.l.map(x => x.sec));
  paket.l.forEach(x => {
    const e = lists().find(e => e.sec === x.sec);
    if (!e) return;
    /* hist fehlt nie: Ohne hist nähme aufbereiten() die Produkte der Liste */
    const mit = aufbereiten({ ...x, items: [], hist: isObj(x.hist) ? x.hist : {} });
    if (e.k === aktuell) {
      vereinen(inhalt, mit);
      save(true);
      render();
      return;
    }
    const text = speicher.get(speicherListe(e.k)) || "",
      j = text ? ausText(text) : mit;
    if (text) vereinen(j, mit);
    ablegen(e.k, j, loadSY(e.k), text);
  });
}
