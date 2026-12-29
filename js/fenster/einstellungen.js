/* Fenster: Einstellungen, Umzug, Installieren, Über & Datenschutz */
const { name: AUTOR, mail: MAIL, repo: REPO } = KONTAKT;
function menuSheet() {
  sheet(
    `<h2>Einstellungen</h2>${zeile("ms", ICONS.shop, "Geschäfte und Gänge", inhalt.stores.map(s => s.name).join(", "))}${zeile("mn", ICONS.me, "Dein Name", meinName || "Noch kein Name")}${liste ? zeile("mv", ICONS.mv, "Auf neues Gerät mitnehmen", lists().length > 1 ? "Alle " + lists().length + " Listen auf einmal" : "Mit QR-Code oder Link") : ""}${STANDALONE ? "" : zeile("inst", ICONS.dl, "Als App installieren", "Auch ohne Netz nutzen")}${zeile("ab", ICONS.lock, "Über & Datenschutz", "Was gespeichert wird")}<div class="nb" role="radiogroup" aria-label="Farben">${Object.keys(
      FARBEN,
    )
      .map(f => `<button role="radio" aria-checked="${f === farbenLesen()}" data-farbe="${f}">${FARBEN[f]}</button>`)
      .join("")}</div>`,
  );
}
/* Umzug, siehe js/umzug.js. umzugCode = Schlüssel des Pakets für das offene Fenster */
let umzugCode = "";
async function moveSheet() {
  if (!liste) return;
  sheet(
    `<h2>Auf neues Gerät mitnehmen</h2><p class="hint" id="mvw" role="status">Einen Moment …</p><button class="skip" id="qok">Abbrechen</button>`,
  );
  const warte = $("mvw");
  umzugCode = await umzugSenden();
  if (!liste || !nochOffen(warte)) return;
  const n = lists().length,
    svg = umzugQr(umzugCode),
    listen = n > 1 ? "alle " + n + " Listen" : "deine Liste";
  qrFenster(
    svg,
    `<h2>Auf neues Gerät mitnehmen</h2><p class="hint">${svg ? "Scanne den Code mit dem neuen Handy." : `Für ${n} Listen reicht ein QR-Code nicht. Schick dir den Link selbst und öffne ihn auf dem neuen Handy.`} Es bekommt ${listen}${umzugCode ? ", dazu oft Gekauftes, deinen Laufweg und deinen Namen" : ""}. Auf diesem bleibt alles, wie es ist.</p>` +
      (umzugCode
        ? ""
        : `<p class="hint warn">Keine Verbindung: Oft Gekauftes und Laufweg kommen gerade nicht mit. Versuche es dafür später noch einmal.</p>`),
    `<button class="add2 wi" id="mvl">${ICONS.link}Link senden</button><p class="hint sm">Wer Code oder Link hat, kann ${n > 1 ? "alle deine Listen" : "deine Liste"} lesen und ändern.${svg ? ` Der Code wird nach ${TAKT.qr / SEKUNDE} Sekunden ausgeblendet.` : ""}</p><button class="fin" id="qok">Fertig</button>`,
  );
}
function aboutSheet() {
  const p = (ic, t, s) => `<div class="pt"><span class="pi">${ic}</span><p><b>${t}</b>${s}</p></div>`;
  sheet(
    `<h2>Über & Datenschutz</h2>` +
      p(
        ICONS.lock,
        "Verschlüsselt",
        "Produkte und Namen kann nur lesen, wer den Schlüssel zur Liste hat. Er steckt im QR-Code und im Link.",
      ) +
      p(ICONS.eye, "Kein Konto, kein Tracking", "Keine Werbung, keine Auswertung, keine Cookies.") +
      p(
        ICONS.srv,
        "Wo es liegt",
        "Verschlüsselt bei Supabase in Irland. Die App selbst kommt von GitHub. Beide sehen beim Aufruf deine IP-Adresse.",
      ) +
      `<a class="lr on" id="abm" href="mailto:${MAIL}"><span class="le">${ICONS.me}</span><span class="lt"><small>Wer dahintersteckt</small><b>${AUTOR}</b><small class="ml">${MAIL}</small></span></a><p class="hint sm lz">Open-Source-Projekt auf <a id="abg" href="${REPO}" target="_blank" rel="noopener noreferrer">GitHub</a>, Lizenz: AGPL-3.0</p>` +
      `<button class="add2" id="abd">Ganze Datenschutzerklärung</button><button class="add2" id="abf">Fehlerprotokoll</button><button class="fin" id="ok">Fertig</button>`,
  );
  $("sh").scrollTop = 0;
}
/* ---- Fehlerprotokoll, siehe js/protokoll.js ---- */
const fehlerZeile = x =>
  new Date(x.t).toLocaleString("de-DE", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) +
  (x.n > 1 ? ", " + x.n + "-mal" : "");
function fehlerSheet() {
  const l = fehlerLesen().reverse();
  sheet(
    `<h2>Fehlerprotokoll</h2><p class="hint">Die letzten ${GRENZEN.fehler} Fehler auf diesem Gerät, ohne Namen von Produkten, Listen oder Personen. Nichts davon wird gesendet. Klappt etwas nicht, kannst du es kopieren und mir schicken.</p>` +
      (l.length
        ? `<div class="tx">${l.map(x => `<p><b>${esc(fehlerZeile(x))}</b><br>${esc(x.m)}</p>`).join("")}</div><button class="add2" id="fek">Kopieren</button><button class="skip" id="fel">Leeren</button>`
        : `<p>Bisher ist nichts schiefgegangen.</p>`) +
      `<button class="fin" id="abk">Zurück</button>`,
  );
  $("sh").scrollTop = 0;
}
async function fehlerKopieren() {
  const sp = await caches.keys().catch(() => []),
    v = sp.find(x => x.startsWith("trolley-captain-")) || "ohne Offline-Speicher",
    text = [v, UA, ...fehlerLesen().map(x => fehlerZeile(x) + ": " + x.m)].join("\n");
  navigator.clipboard
    .writeText(text)
    .then(() => toast("Kopiert"))
    .catch(() => toast("Kopieren nicht möglich"));
}
/* Beschreibt, was die App wirklich tut. Bei Änderungen an Speicher, Abgleich oder Anbietern mit anpassen. */
function privacySheet() {
  const t = (h, x) => `<h3>${h}</h3><p>${x}</p>`;
  sheet(
    `<h2>Datenschutzerklärung</h2><div class="tx">` +
      t("Verantwortlich", `${AUTOR}, <a href="mailto:${MAIL}">${MAIL}</a>`) +
      t("Kurz gesagt", "Kein Konto, keine Werbung, keine Tracker, keine Cookies.") +
      t(
        "Auf deinem Gerät",
        "Listen, Schlüssel, dein Name und Einstellungen liegen im Browser, bis du sie löschst. Auf dem iPhone kann Safari sie vorher löschen, wenn du die Seite sieben Tage nicht öffnest und die App nicht installiert ist. Das ist technisch erforderlich (§ 25 Abs. 2 TDDDG). Beim Scannen eines QR-Codes wird das Kamerabild nur auf deinem Gerät ausgewertet und nicht gespeichert. Ein Fehlerprotokoll bleibt ebenfalls auf dem Gerät und wird nie gesendet. Du findest es unter „Über & Datenschutz“.",
      ) +
      t(
        "Abgleich",
        "Einträge, Listen- und Personennamen werden auf deinem Gerät verschlüsselt und bei Supabase (Supabase Pte. Ltd., Singapur) in einer Datenbank in Irland gespeichert. Ich kann die Inhalte ohne den Link zur Liste nicht lesen. Unverschlüsselt sind technische Kennungen, Zeitpunkte und Löschvermerke. Gezählt wird, wie viele neue Listen es je Stunde gibt, ohne Bezug zu dir. Supabase verarbeitet außerdem deine IP-Adresse. Für Zugriffe außerhalb der EU gelten Standardvertragsklauseln. Auch Geschäfte, Gänge und die gelernte Zuordnung der Produkte werden verschlüsselt gespeichert. Dein Laufweg und wie oft du etwas kaufst, bleiben auf deinem Gerät.",
      ) +
      t(
        "Neues Gerät",
        `Mit „Auf neues Gerät mitnehmen“ und beim Installieren auf dem iPhone kommen auch oft Gekauftes, Laufweg, Rhythmus, dein Name und die Farben mit. Dafür liegen sie verschlüsselt bei Supabase, bis das neue Gerät sie abholt, höchstens etwa ${FRIST.geloescht / TAG} Tage. Den Schlüssel dazu enthält nur der angezeigte Code oder Link.`,
      ) +
      t(
        "Teilen",
        "Wer Link oder QR-Code hat, kann die Liste lesen und ändern. Der Schlüssel steht in der Adresse der Seite. Dein Browser merkt sie sich deshalb im Verlauf, und wenn er den Verlauf zwischen Geräten abgleicht, auch dort. An GitHub oder Supabase wird dieser Teil der Adresse nicht gesendet. Mit „Zugang erneuern“ (über das Teilen-Symbol) werden Link und QR-Code ungültig. Was jemand schon auf dem Gerät hat, lässt sich nicht zurückholen.",
      ) +
      t(
        "Hosting",
        "GitHub Pages (GitHub Inc., USA) verarbeitet beim Aufruf deine IP-Adresse. GitHub ist nach dem EU-US Data Privacy Framework zertifiziert.",
      ) +
      t(
        "Speicherdauer",
        `Erledigte Produkte werden nach ${FRIST.erledigt / TAG} Tagen gelöscht, Listen nach 24 Monaten, in denen sie niemand benutzt. Gelöschte Einträge werden nach ${FRIST.geloescht / TAG} Tagen entfernt. „Liste verlassen“ löscht nur die Daten auf deinem Gerät. „Liste für alle löschen“ (über das Teilen-Symbol) überschreibt alle Inhalte auf dem Server sofort. Von den anderen Geräten verschwindet die Liste, sobald sie dort mit Netz geöffnet wird. Hat dort jemand noch nicht gesendete Einträge, bleiben diese auf dem Gerät, bis die Person sie übernimmt oder verwirft. Leere technische Einträge werden ebenfalls nach ${FRIST.geloescht / TAG} Tagen entfernt. Dauerhaft bleibt nur der Vermerk, dass die Liste gelöscht ist. Wie lange Supabase und GitHub IP-Adressen aufbewahren, legen sie selbst fest.`,
      ) +
      t("Rechtsgrundlage", "Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse am Betrieb der App).") +
      t(
        "Deine Rechte",
        "Auskunft, Berichtigung, Löschung, Einschränkung und Beschwerde bei einer Aufsichtsbehörde. Der Verarbeitung kannst du aus Gründen deiner besonderen Situation jederzeit widersprechen.",
      ) +
      `<p class="dt">Stand: Dezember 2026</p></div><button class="fin" id="abk">Zurück</button>`,
  );
  $("sh").scrollTop = 0;
}
/* ---- Installieren ---- */
const IPHONE = /iPhone|iPod/.test(UA),
  SAFARI = IOS && !/CriOS|FxiOS|EdgiOS/.test(UA);
function installGo() {
  if (installDialog) {
    const p = installDialog;
    installDialog = null;
    try {
      p.prompt();
      Promise.resolve(p.userChoice).then(
        c => {
          if (c && c.outcome === "accepted") bannerAus();
          else bannerZeigen();
        },
        () => {},
      );
    } catch (e) {}
    bannerZeigen();
    return;
  }
  const S1 = l => `<ol class="stps">${l.map(x => `<li><span>${x}</span></li>`).join("")}</ol>`;
  if (IOS) {
    /* Die installierte App hat auf dem iPhone einen eigenen Speicher. Die Adresse nimmt deshalb alle Listen mit. */
    sheet(
      `<h2>So kommt die App auf dein ${IPHONE ? "iPhone" : "iPad"}</h2>${S1([`Tippe ${SAFARI && IPHONE ? "unten" : "oben"} auf Teilen ${ICONS.ios}. Siehst du es nicht, tippe erst auf „···“.`, "Wähle „Zum Home-Bildschirm“.", "Tippe auf „Hinzufügen“."])}<p class="hint">Apple erlaubt Web-Apps keinen direkten Installieren-Knopf. Deine Listen kommen mit, solange dieses Fenster offen ist.</p><button class="fin m0" id="ok">Fertig</button>`,
    );
    if (liste) {
      const fenster = $("ok");
      adresseSetzen(moveUrl());
      umzugSenden().then(u => u && liste && nochOffen(fenster) && adresseSetzen(moveUrl(u)));
    }
  } else
    sheet(
      `<h2>Als App installieren</h2>${S1(["Öffne oben rechts das Menü deines Browsers (drei Punkte).", "Wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.", "Bestätige mit „Installieren“."])}<p class="hint">Schon installiert? Dann findest du Trolley Captain bei deinen Apps.</p><button class="fin m0" id="ok">Fertig</button>`,
    );
}
/* Banner zum Installieren. Android: echter Installations-Dialog, iPhone: Anleitung. Nie in der installierten App. */
let installDialog = null;
if (IOS && !STANDALONE) {
  const m = document.querySelector("link[rel=manifest]");
  if (m) m.remove();
} /* sonst startet iOS mit start_url und die Listen in der Adresse gehen verloren */
function bannerZeigen() {
  const sik = IOS && !STANDALONE && !!liste; /* auf dem iPhone mit Liste steht stattdessen die Karte „Liste sichern“ */
  $("ib").hidden =
    sik || speicher.get(SPEICHERNAMEN.banner) === "1" || STANDALONE || !(IOS || ANDROID || installDialog);
  $("sik").hidden = !sik || gesichert();
  $("sikt").textContent =
    (SAFARI ? "Safari" : "Dein Browser") + " kann sie löschen, wenn du die Seite sieben Tage nicht öffnest.";
}
/* ---- Liste sichern (iPhone ohne installierte App) ----
   Gesichert ist, wer sich den Link zu allen Listen geschickt hat. Kommt eine Liste dazu, erscheint die Karte wieder.
   Das x schließt sie für sieben Tage. */
const sicherungLesen = () => {
  const j = speicher.json(SPEICHERNAMEN.gesichert);
  return { l: isObj(j) && Array.isArray(j.l) ? j.l : [], t: isObj(j) ? alsZeit(j.t) : 0 };
};
const gesichert = () => {
  const g = sicherungLesen();
  return now() - g.t < FRIST.sichern || lists().every(e => g.l.includes(e.k));
};
const sicherungMerken = o => {
  speicher.set(SPEICHERNAMEN.gesichert, { ...sicherungLesen(), ...o });
  bannerZeigen();
};
$("sik").onclick = async e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "sikx") sicherungMerken({ t: now() });
  if (b.id === "siki") installGo();
  if (b.id === "sikl") {
    const l = lists().map(e => e.k);
    if (await shareLink(moveUrl(), "Meine Einkaufslisten")) sicherungMerken({ l });
  }
};
const bannerAus = () => {
  speicher.set(SPEICHERNAMEN.banner, "1");
  bannerZeigen();
};
addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  installDialog = e;
  bannerZeigen();
});
addEventListener("appinstalled", () => {
  installDialog = null;
  bannerAus();
});
$("ib").onclick = e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "ibx") {
    bannerAus();
    if (liste) toast("Du findest „Als App installieren“ weiter in den Einstellungen", MITTEL);
    return;
  }
  if (b.id === "ibi") installGo();
};
$("gear").onclick = menuSheet;
Object.assign(TIPP, {
  mn() {
    nameSheet(menuSheet);
  },
  ".farbe"(f) {
    speicher.set(SPEICHERNAMEN.farben, f);
    farbenZeigen();
    menuSheet();
    $("sh").querySelector(`[data-farbe="${f}"]`).focus({ preventScroll: true });
  },
  mv: moveSheet,
  mvl() {
    shareLink(moveUrl(umzugCode), "Meine Einkaufslisten");
  },
  inst() {
    closeSheet();
    setTimeout(installGo, 80);
  },
  ab: aboutSheet,
  abk: aboutSheet,
  abd: privacySheet,
  abf: fehlerSheet,
  fek: fehlerKopieren,
  fel() {
    speicher.del(SPEICHERNAMEN.fehler);
    fehlerSheet();
  },
});
