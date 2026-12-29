/* Alle Einstellungen an einem Ort. Wird als Erstes geladen. */
const SEKUNDE = 1000,
  MINUTE = 60 * SEKUNDE,
  STUNDE = 60 * MINUTE,
  TAG = 24 * STUNDE;
/* Anzeigedauer der Hinweise unten. LANG gilt auch für alles mit „Rückgängig“. */
const KURZ = 2.6 * SEKUNDE,
  MITTEL = 3.5 * SEKUNDE,
  LANG = 5 * SEKUNDE;
const CFG = Object.freeze({
  server: {
    url: "https://imveeijdkunumxcuqlfj.supabase.co", // steht auch in der Inhaltsrichtlinie (CSP) von index.html
    /* Öffentlicher Schlüssel, darf im Code stehen. Geschützt sind die Daten durch die Regeln in datenbank/schema.sql. */
    key: "sb_publishable_xubCsHuYk8tbVEPF6KJsyw_wVQydugN",
    zeitlimit: 10 * SEKUNDE, // danach gilt eine Anfrage als gescheitert
    seite: 1000, // Zeilen je Anfrage
    zeilen: 6000, // höchstens so viele je Liste laden (die Datenbank erlaubt 3000)
    paket: 100, // Zeilen je Hochladen
    zeichen: 16384, // größte verschlüsselte Zeile, wie in der Datenbank
    gelernt: 11000, // gelernte Gänge je Geschäft, passt verschlüsselt in eine Zeile
  },
  takt: {
    sammeln: 800, // Änderungen kurz sammeln, dann hochladen
    nachsehen: 15 * SEKUNDE, // ohne Echtzeit-Verbindung
    mitEchtzeit: 2 * MINUTE,
    herzschlag: 25 * SEKUNDE,
    version: STUNDE, // so oft höchstens nach einer neuen Version suchen
    abgehakt: 3 * SEKUNDE, // Abgehaktes bleibt so lange an seinem Platz
    bildschirm: 20 * MINUTE, // Bildschirm anlassen ohne weiteren Haken
    pause: MINUTE, // war die App so lange im Hintergrund, darf eine neue Version übernehmen
    uhr: 10 * SEKUNDE, // so ungenau darf die Uhr des Geräts sein, ohne dass die App sie ausgleicht
    ueberlappung: 5 * SEKUNDE, // beim Laden etwas zurückgreifen, falls sich zwei Änderungen überholt haben
    qr: MINUTE, // QR-Code ausblenden
    rest: 600, // nach dem Öffnen kurz warten, dann nach Ungesendetem fragen
  },
  frist: {
    geloescht: 30 * TAG, // Löschvermerke vergessen, wie aufraeumen() in der Datenbank
    vergleich: 29 * TAG, // nach so langer Pause alles laden. Muss kürzer sein als geloescht
    erledigt: 7 * TAG, // Vergessenes im Wagen aufräumen
    wiederholt: 12 * STUNDE, // ab dann wird ein erledigter Eintrag wieder geöffnet statt ein zweiter angelegt
    sichern: 7 * TAG, // Karte „Liste sichern“ nach dem Schließen so lange ausblenden
    zukunft: 366 * TAG, // Zeiten, die weiter voraus liegen, gelten als Unsinn
    gesehen: 12 * STUNDE, // so oft höchstens „ist noch dabei“ melden
    einkauf: 3 * STUNDE, // so lange Pause beendet einen Einkauf (Laufweg, „Wieder dran“)
    ausgeblendet: 20 * STUNDE, // „Wieder dran“ nach dem Schließen so lange ausblenden
  },
  limits: {
    items: 2000,
    stores: 30,
    aisles: 40,
    name: 100,
    sname: 40,
    aname: 60,
    learn: 3000,
    hist: 400,
    kauf: 300, // Produkte mit gemerkten Einkäufen („Wieder dran“)
    fehler: 30, // Einträge im Fehlerprotokoll
    gone: 200,
    lists: 30,
    lname: 40,
    pname: 24,
    q: 20,
    note: 100,
    ppl: 60,
  },
  /* Namen im Speicher des Browsers. Nie ändern, sonst sind die Listen auf den Geräten weg. */
  speicher: {
    liste: "tc-v1",
    abgleich: "tc-sy",
    listen: "tc-lists",
    name: "tc-me",
    banner: "tc-ib2",
    gesichert: "tc-sik",
    gerettet: "tc-rest",
    hinweis: "tc-h-",
    uebernommen: "tc-took",
    alt: "tc-secret",
    fehler: "tc-log",
  },
  texte: { liste: "Einkaufsliste", rest: "🛒 Sonstiges" },
  kontakt: {
    name: "Jakob Gemassmer",
    mail: "gemassmer.apps@gmail.com",
    repo: "https://github.com/jakobgemassmer/trolley-captain",
  },
});
