/* Die Demo: dieselbe App, aber alles bleibt im Browser. Es gibt keinen Abgleich, kein Teilen und keinen Umzug, und die Inhaltsrichtlinie
   der Seite (siehe werkzeug/demo.js) verbietet jede Verbindung zu Supabase. Öffnen lässt sie sich nur mit einem Link, der noch gilt. */
/* Bis wann der Link gilt, 0 = kein gültiger Link. Wie das geht, steht in js/config/demo.js. */
async function demoGiltBis(hash) {
  const m = /^#([A-Za-z0-9_-]{22})$/.exec(hash);
  if (!m) return 0;
  let glied = ausBase64url(m[1]);
  for (let tag = 0; tag <= DEMOLINK.tage; tag++) {
    if (base64url(glied) === DEMOLINK.anker) return DEMOLINK.start + (tag + 1) * TAG;
    glied = new Uint8Array(await crypto.subtle.digest("SHA-256", glied)).slice(0, 16);
  }
  return 0;
}
/* Zeit des Webservers. Die Uhr des Geräts lässt sich verstellen und gilt nur, wenn er sie nicht nennt. */
async function serverZeit() {
  try {
    const r = await fetch("index.html", { method: "HEAD", cache: "no-store" });
    return Date.parse(r.headers.get("Date")) || Date.now();
  } catch (e) {
    return Date.now();
  }
}
let demoBis = 0;
const demoTag = () =>
  new Date(demoBis - 1).toLocaleDateString("de-DE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
/* Startseite statt der App. Ohne text: der Moment, in dem der Link geprüft wird */
function demoStartseite(titel, text = "") {
  document.body.classList.add("st");
  ["mk", "opn", "sia"].forEach(id => ($(id).hidden = true));
  $("start").querySelector(".hint").hidden = true;
  $("abs").hidden = !text;
  $("start").querySelector("h1").textContent = titel;
  $("start").querySelector(".hero p").textContent = text;
}
async function demoStarten() {
  const [bis, jetzt] = await Promise.all([demoGiltBis(location.hash), serverZeit()]);
  if (!bis)
    return demoStartseite(
      "Demo",
      "Zum Öffnen brauchst du den vollständigen Link aus der Bewerbung. Hier fehlt ein Teil davon.",
    );
  if (jetzt >= bis) {
    speicher.leeren("tc-demo-");
    return demoStartseite(
      "Demo abgelaufen",
      "Der Link zu dieser Demo gilt nicht mehr. Bei Interesse gibt es gern einen neuen.",
    );
  }
  demoBis = bis;
  speicher.set(
    SPEICHERNAMEN.hinweis + "w",
    "1",
  ); /* Der Tipp zum Einkaufsmodus würde den Hinweis auf die Demo verdecken */
  await katalogLaden();
  const e = entry(aktuell);
  if (e) await openList(e.sec);
  else await demoListe();
  $("dm").hidden = false;
}
/* Eine Liste zum Ausprobieren */
async function demoListe() {
  const rewe = newStoreRow("REWE"),
    dm = newStoreRow("dm"),
    vor = tage => now() - tage * TAG,
    eintragen = (text, s) =>
      addAll(
        aufteilen(text).map(x => parse(x)),
        s.id,
        true,
      );
  plaetze([rewe, dm]);
  const rezepte = [
    {
      id: uid(),
      n: "Spaghetti Bolognese",
      p: 2,
      t: now(),
      z: [
        { n: "Spaghetti", q: "250 g" },
        { n: "Hackfleisch", q: "300 g" },
        { n: "Passierte Tomaten", q: "500 g" },
        { n: "Zwiebel", q: "1" },
        { n: "Parmesan", q: "50 g" },
      ],
    },
  ];
  /* Dreimal im Abstand von einer Woche gekauft: Das schlägt die App unter „Wieder einkaufen?“ vor */
  const kauf = { kaffee: ["Kaffee", rewe.id, vor(21), vor(14), vor(7)] };
  await openList(neuerSchluessel(), {
    name: "🏠 Zuhause",
    inhalt: aufbereiten({ v: 4, stores: [rewe, dm], sel: rewe.id, hist: {}, kauf, rezepte }),
  });
  eintragen("6 Eier, 2 l Milch, Brot, Bananen, 1 kg Kartoffeln, Butter falls im Angebot, Tomaten 500 g", rewe);
  eintragen("Shampoo, Zahnpasta", dm);
  window.scrollTo(0, 0);
}
/* Statt des Abgleichs: Alles gilt als angekommen, sonst sammelten sich Löschvermerke für immer an */
function demoAbgleich(c) {
  if (wagenAufraeumen(c.inhalt)) {
    save(true);
    render();
  }
  outbox(c).forEach(([rid, , t]) => (c.gedaechtnis.k[rid] = t));
  vergessen(c);
  saveSY(c);
}
/* Hinter dem Teilen-Symbol und dem Streifen oben */
function demoSheet() {
  const p = (ic, t, s) => `<div class="pt"><span class="pi">${ic}</span><p><b>${t}</b>${s}</p></div>`;
  sheet(
    `<h2>Das ist eine Demo</h2><p class="hint">Du kannst alles ausprobieren. Deine Einträge bleiben nur in diesem Browser. Das Teilen gehört nicht zur Demo, in der echten App geht es so:</p>` +
      p(ICONS.scan, "Einladen ohne Konto", "Die andere Person scannt einen QR-Code oder öffnet einen Link.") +
      p(
        ICONS.mv,
        "Abgleich in Echtzeit",
        "Änderungen erscheinen sofort auf allen Handys. Ohne Netz geht es weiter, abgeglichen wird später.",
      ) +
      p(
        ICONS.lock,
        "Ende-zu-Ende verschlüsselt",
        "Der Server speichert nur verschlüsselten Text. Den Schlüssel haben nur die Personen in der Liste.",
      ) +
      `<button class="add2" id="dmr">Demo zurücksetzen</button><p class="hint sm">Dieser Link gilt bis ${demoTag()}.</p>`,
  );
}
if (DEMO) {
  demoStartseite("Demo", "");
  $("dmk").onclick = demoSheet;
  TIPP.dmr = () => {
    aktuell = liste = null;
    speicher.leeren("tc-demo-");
    location.reload();
  };
  /* Bleibt die Seite lange offen, gilt die Frist trotzdem */
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && demoBis && Date.now() >= demoBis) location.reload();
  });
}
