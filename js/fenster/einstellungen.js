/* Fenster: Einstellungen, Umzug, Installieren, Über & Datenschutz */
const { name: AUTOR, mail: MAIL, repo: REPO } = KONTAKT;
function menuSheet() {
  sheet(
    `<h2>Einstellungen</h2>` +
      zeile("ms", ICONS.shop, "Geschäfte und Kategorien", inhalt.stores.map(s => s.name).join(", ")) +
      (liste ? zeile("mr", ICONS.buch, "Vorlagen und Rezepte", rezeptZahl()) : "") +
      zeile("me", ICONS.regler, "Einstellungen", DEMO ? "Schrift, Modus" : "Dein Name, Schrift, Modus") +
      (liste && !DEMO ? zeile("mv", ICONS.mv, "Umziehen und sichern", "Mit QR-Code oder Link, Datei") : "") +
      (STANDALONE || DEMO ? "" : zeile("inst", ICONS.dl, "Als App installieren", "Auch ohne Netz nutzen")) +
      zeile("ab", ICONS.lock, "Über & Datenschutz", "Was gespeichert wird"),
  );
}
/* Was nur dieses Gerät betrifft. wahl = [[Wert, Text, gewählt]] */
function eigenesSheet() {
  const auswahl = (titel, data, wahl) =>
    `<p class="fl nbl">${titel}</p><div class="nb" role="radiogroup" aria-label="${titel}">${wahl.map(([k, t, an]) => `<button role="radio" aria-checked="${an}" data-${data}="${k}">${t}</button>`).join("")}</div>`;
  sheet(
    `<h2>Einstellungen</h2>` +
      (DEMO ? "" : zeile("mn", ICONS.me, "Dein Name", meinName || "Noch kein Name")) +
      auswahl("Schrift der Liste", "gross", [
        ["0", "Normal", !grossDauerhaft()],
        ["1", "Groß", grossDauerhaft()],
      ]) +
      auswahl(
        "Modus",
        "farbe",
        Object.keys(FARBEN).map(f => [f, FARBEN[f], f === farbenLesen()]),
      ),
  );
}
/* Umzug, siehe js/umzug.js. umzugCode = Schlüssel des Pakets für das offene Fenster */
let umzugCode = "";
async function moveSheet() {
  if (!liste) return;
  sheet(
    `<h2>Umziehen und sichern</h2><p class="hint" id="mvw" role="status">Einen Moment …</p><button class="skip" id="qok">Abbrechen</button>`,
  );
  const warte = $("mvw");
  umzugCode = await umzugSenden();
  if (!liste || !nochOffen(warte)) return;
  const n = lists().length,
    svg = umzugQr(umzugCode),
    listen = n > 1 ? "alle " + n + " Listen" : "deine Liste";
  qrFenster(
    svg,
    `<h2>Umziehen und sichern</h2><p class="hint">${svg ? "Scanne den Code mit dem neuen Handy." : `Für ${n} Listen reicht ein QR-Code nicht. Schick dir den Link selbst und öffne ihn auf dem neuen Handy.`} Es bekommt ${listen}${umzugCode ? ", dazu oft Gekauftes, deinen Laufweg und deinen Namen" : ""}. Auf diesem bleibt alles, wie es ist.</p>` +
      (umzugCode || nurGast()
        ? ""
        : `<p class="hint warn">Keine Verbindung: Oft Gekauftes und Laufweg kommen gerade nicht mit. Versuche es dafür später noch einmal.</p>`),
    `<button class="add2 wi" id="mvl">${ICONS.link}Link senden</button><p class="hint sm">Wer Code oder Link hat, kann ${n > 1 ? "alle deine Listen" : "deine Liste"} lesen und ändern.${svg ? ` Der Code wird nach ${TAKT.qr / SEKUNDE} Sekunden ausgeblendet.` : ""}</p>${zeile("msi", ICONS.lock, "Sicherung als Datei", sicherungStand(), "on si")}<button class="fin" id="qok">Fertig</button>`,
  );
}
function aboutSheet() {
  const p = (ic, t, s) => `<div class="pt"><span class="pi">${ic}</span><p><b>${t}</b>${s}</p></div>`;
  sheet(
    `<h2>Über & Datenschutz</h2>` +
      (DEMO
        ? ""
        : p(
            ICONS.lock,
            "Verschlüsselt",
            "Produkte und Namen kann nur lesen, wer den Schlüssel zur Liste hat. Er steckt im QR-Code und im Link.",
          )) +
      p(ICONS.eye, "Kein Konto, kein Tracking", "Keine Werbung, keine Auswertung, keine Cookies.") +
      p(
        ICONS.srv,
        "Wo es liegt",
        DEMO
          ? "Nur in diesem Browser. Die Seite selbst kommt von GitHub, und GitHub sieht beim Aufruf deine IP-Adresse."
          : "Verschlüsselt bei Supabase in Irland. Die App selbst kommt von GitHub. Beide sehen beim Aufruf deine IP-Adresse.",
      ) +
      `<a class="pt" id="abm" href="mailto:${MAIL}"><span class="pi">${ICONS.me}</span><p><b>Wer dahintersteckt</b>${AUTOR}<br><span class="ml">${MAIL}</span></p></a><p class="hint sm lz">Open-Source-Projekt auf <a id="abg" href="${REPO}" target="_blank" rel="noopener noreferrer">GitHub</a>, Lizenz: AGPL-3.0</p>` +
      `<button class="add2" id="abd">Datenschutzerklärung</button>`,
  );
  $("sh").scrollTop = 0;
}
/* Beschreibt, was die App wirklich tut. Bei Änderungen an Speicher, Abgleich oder Anbietern mit anpassen. */
function privacySheet() {
  const t = (h, x) => `<h3>${h}</h3><p>${x}</p>`;
  if (DEMO) return demoPrivacySheet(t);
  sheet(
    `<h2>Datenschutzerklärung</h2><div class="tx">` +
      t("Verantwortlich", `${AUTOR}, <a href="mailto:${MAIL}">${MAIL}</a>`) +
      t("Kurz gesagt", "Kein Konto, keine Werbung, keine Tracker, keine Cookies.") +
      t(
        "Auf deinem Gerät",
        "Listen, Schlüssel, dein Name und Einstellungen liegen im Browser, bis du sie löschst. Auf dem iPhone kann Safari sie vorher löschen, wenn du die Seite sieben Tage nicht öffnest und die App nicht installiert ist. Das ist technisch erforderlich (§ 25 Abs. 2 TDDDG). Beim Scannen eines QR-Codes wird das Kamerabild nur auf deinem Gerät ausgewertet und nicht gespeichert.",
      ) +
      t(
        "Abgleich",
        "Einträge, Listen- und Personennamen werden auf deinem Gerät verschlüsselt und bei Supabase (Supabase Pte. Ltd., Singapur) in einer Datenbank in Irland gespeichert. Ich kann die Inhalte ohne den Link zur Liste nicht lesen. Unverschlüsselt sind technische Kennungen, die Art eines Eintrags (zum Beispiel Produkt, Geschäft oder Person), seine Größe, Zeitpunkte und Löschvermerke. Gezählt wird, wie viele neue Listen es je Stunde gibt, ohne Bezug zu dir. Supabase verarbeitet außerdem deine IP-Adresse, den daraus geschätzten Ort und Angaben zu Browser und Gerät. Für Zugriffe außerhalb der EU gelten Standardvertragsklauseln. Auch Rezepte, Vorlagen, Geschäfte, Kategorien und die gelernte Zuordnung der Produkte werden verschlüsselt gespeichert. Dein Laufweg und wie oft du etwas kaufst, bleiben auf deinem Gerät.",
      ) +
      t(
        "Zugangscode",
        "Neue Listen kann anlegen, wer schon bei einer Liste dabei ist (nicht nur als Gast) oder einen Zugangscode hat. Der Code bleibt auf deinem Gerät gespeichert. Beim Eingeben und beim Hochladen schickt die App ihn mit, und die Datenbank prüft ihn. Ohne Code nennt die App beim Anlegen die technische Kennung einer deiner anderen Listen und weist nach, dass du dort nicht nur Gast bist. Mit welchem Code oder welcher Liste eine neue angelegt wurde, speichert die Datenbank nicht.",
      ) +
      t(
        "Ansagen",
        "Die App hört nicht zu. Aufgenommen wird mit dem Mikrofon deiner Tastatur, die App bekommt nur den fertigen Text und wertet ihn auf deinem Gerät aus. Korrigierst du dabei ein falsch verstandenes Wort, merkt sie sich das nur auf diesem Gerät. Es kommt weder in den Abgleich noch zu Supabase oder GitHub, auch nicht beim Umzug, und wird gelöscht, wenn du die letzte Liste verlässt. Ob die Tastatur deine Stimme zum Erkennen an ihren Anbieter schickt, zum Beispiel Google, Apple oder Microsoft, steht in ihren Einstellungen.",
      ) +
      t(
        "Neues Gerät",
        `Mit „Umziehen und sichern“ und beim Installieren auf dem iPhone kommen auch oft Gekauftes, Laufweg, Rhythmus, dein Name, dein Zugangscode und der Modus (hell oder dunkel) mit. Dafür liegen sie verschlüsselt bei Supabase, bis das neue Gerät sie abholt, höchstens etwa ${FRIST.geloescht / TAG} Tage. Den Schlüssel dazu enthält nur der angezeigte Code oder Link.`,
      ) +
      t(
        "Sicherung",
        "Die Datei entsteht auf deinem Gerät und ist mit deinem Passwort verschlüsselt. Sie enthält alle Listen mit ihren Schlüsseln, deinen Namen und was sonst nur auf deinem Gerät liegt, außer den gemerkten Korrekturen beim Ansagen. Die App schickt sie nirgendwohin, und wo du sie aufbewahrst, entscheidest du. Das Passwort benutzt die App nur in dem Moment auf deinem Gerät. Sie speichert es nicht, und weder ich noch Supabase oder GitHub bekommen es.",
      ) +
      t(
        "Teilen",
        "Wer Link oder QR-Code hat, kann die Liste lesen und ändern. Der Schlüssel steht in der Adresse der Seite. Dein Browser merkt sie sich deshalb im Verlauf, und wenn er den Verlauf zwischen Geräten abgleicht, auch dort. An GitHub oder Supabase wird dieser Teil der Adresse nicht gesendet. Mit „Zugang erneuern“ (über das Teilen-Symbol) werden Link und QR-Code ungültig. Was jemand schon auf dem Gerät hat, lässt sich nicht zurückholen.",
      ) +
      t(
        "Gäste",
        "Wer eine Liste über einen Gast-Link öffnet, kann sie lesen und ändern, aber mit der App niemanden einladen und keine eigenen Listen anlegen. Die anderen sehen, wer Gast ist. Damit die Datenbank Gäste erkennt, speichert sie je Liste einen Prüfwert, sobald dort jemand das Fenster zum Einladen öffnet. Er verrät nichts über Personen oder Inhalte.",
      ) +
      t(
        "Hosting",
        "GitHub Pages (GitHub Inc., USA) verarbeitet beim Aufruf deine IP-Adresse. GitHub ist nach dem EU-US Data Privacy Framework zertifiziert.",
      ) +
      t(
        "Speicherdauer",
        `Erledigte Produkte werden nach ${FRIST.erledigt / TAG} Tagen gelöscht, Listen nach 24 Monaten, in denen sie niemand benutzt. Gelöschte Einträge bleiben verschlüsselt noch ${FRIST.geloescht / TAG} Tage in der Datenbank, damit alle Geräte davon erfahren, und werden dann entfernt. „Liste verlassen“ löscht nur die Daten auf deinem Gerät. „Liste für alle löschen“ (über das Teilen-Symbol) überschreibt alle Inhalte auf dem Server sofort. Von den anderen Geräten verschwindet die Liste, sobald sie dort mit Netz geöffnet wird. Hat dort jemand noch nicht gesendete Einträge, bleiben diese auf dem Gerät, bis die Person sie übernimmt oder verwirft. Leere technische Einträge werden ebenfalls nach ${FRIST.geloescht / TAG} Tagen entfernt. Der Vermerk, dass die Liste gelöscht ist, wird nach 24 Monaten entfernt. Wie lange Supabase und GitHub IP-Adressen und andere Zugriffsdaten aufbewahren, legen sie selbst fest.`,
      ) +
      t("Rechtsgrundlage", "Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse am Betrieb der App).") +
      t(
        "Deine Rechte",
        "Auskunft, Berichtigung, Löschung, Einschränkung und Beschwerde bei einer Aufsichtsbehörde. Der Verarbeitung kannst du aus Gründen deiner besonderen Situation jederzeit widersprechen.",
      ) +
      `<p class="dt">Stand: Dezember 2026</p></div>`,
  );
  $("sh").scrollTop = 0;
}
/* Dasselbe für die Demo. t = Absatz mit Überschrift */
function demoPrivacySheet(t) {
  sheet(
    `<h2>Datenschutzerklärung</h2><div class="tx">` +
      t("Verantwortlich", `${AUTOR}, <a href="mailto:${MAIL}">${MAIL}</a>`) +
      t(
        "Kurz gesagt",
        "Kein Konto, keine Werbung, keine Tracker, keine Cookies. Deine Einträge verlassen das Gerät nicht.",
      ) +
      t(
        "Auf deinem Gerät",
        "Was du in der Demo einträgst und einstellst, liegt nur in diesem Browser. „Demo zurücksetzen“ (über das Teilen-Symbol) löscht es sofort. Öffnest du die Demo nach Ablauf des Links noch einmal, löscht sie es ebenfalls. Sonst bleibt es, bis du die Websitedaten im Browser löschst. Das ist technisch erforderlich (§ 25 Abs. 2 TDDDG).",
      ) +
      t(
        "Ansagen",
        "Die App hört nicht zu. Aufgenommen wird mit dem Mikrofon deiner Tastatur, die App bekommt nur den fertigen Text. Ob die Tastatur deine Stimme an ihren Anbieter schickt, steht in ihren Einstellungen.",
      ) +
      t(
        "Link",
        "Der Link zur Demo enthält nur, bis wann er gilt. Er ist für alle gleich, die ihn bekommen, und wird auf deinem Gerät geprüft. Der Teil hinter dem # wird nicht an GitHub gesendet.",
      ) +
      t(
        "Hosting",
        "GitHub Pages (GitHub Inc., USA) verarbeitet beim Aufruf deine IP-Adresse und Angaben zum Browser. GitHub ist nach dem EU-US Data Privacy Framework zertifiziert. Wie lange GitHub diese Daten aufbewahrt, legt GitHub selbst fest.",
      ) +
      t("Rechtsgrundlage", "Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse am Zeigen der App).") +
      t(
        "Deine Rechte",
        "Auskunft, Berichtigung, Löschung, Einschränkung und Beschwerde bei einer Aufsichtsbehörde. Der Verarbeitung kannst du aus Gründen deiner besonderen Situation jederzeit widersprechen.",
      ) +
      `<p class="dt">Stand: Dezember 2026</p></div>`,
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
  if (DEMO) return;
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
  me: () => weiter(eigenesSheet, menuSheet),
  mn: () => weiter(() => nameSheet(zurueck), eigenesSheet),
  ".farbe"(f) {
    speicher.set(SPEICHERNAMEN.farben, f);
    farbenZeigen();
    eigenesSheet();
    $("sh").querySelector(`[data-farbe="${f}"]`).focus({ preventScroll: true });
  },
  ".gross"(k) {
    speicher.set(SPEICHERNAMEN.gross, k);
    groesseZeigen();
    eigenesSheet();
    $("sh").querySelector(`[data-gross="${k}"]`).focus({ preventScroll: true });
  },
  mv: () => weiter(moveSheet, menuSheet),
  mvl() {
    shareLink(moveUrl(umzugCode), "Meine Einkaufslisten");
  },
  inst() {
    closeSheet();
    setTimeout(installGo, 80);
  },
  ab: () => weiter(aboutSheet, menuSheet),
  abd: () => weiter(privacySheet, aboutSheet),
});
