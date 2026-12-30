/* Einstellungen: Zeiten in Millisekunden */
/* Anzeigedauer der Hinweise unten. LANG gilt auch für alles mit „Rückgängig“. */
const KURZ = 2.6 * SEKUNDE,
  MITTEL = 3.5 * SEKUNDE,
  LANG = 5 * SEKUNDE;
/* Wie oft und mit welcher Pause etwas passiert */
const TAKT = fest({
  sammeln: 800, // Änderungen kurz sammeln, dann hochladen
  nochmal: 300, // kam während des Abgleichs etwas dazu, so lange bis zum nächsten warten
  meldung: 150, // nach einer Echtzeit-Meldung kurz warten, oft kommen mehrere
  nachsehen: 15 * SEKUNDE, // ohne Echtzeit-Verbindung
  mitEchtzeit: 2 * MINUTE,
  herzschlag: 25 * SEKUNDE,
  andere: 4 * SEKUNDE, // nach dem Start: Ungesendetes der anderen Listen nachreichen
  version: STUNDE, // so oft höchstens nach einer neuen Version suchen
  abgehakt: 3 * SEKUNDE, // Abgehaktes bleibt so lange an seinem Platz
  lang: 500, // so lange halten zählt als langer Druck
  hervor: 1.8 * SEKUNDE, // neu Eingetragenes so lange hervorheben
  bildschirm: 20 * MINUTE, // Bildschirm anlassen ohne weiteren Haken
  pause: MINUTE, // war die App so lange im Hintergrund, darf eine neue Version übernehmen
  uhr: 10 * SEKUNDE, // so ungenau darf die Uhr des Geräts sein, ohne dass die App sie ausgleicht
  ueberlappung: 5 * SEKUNDE, // beim Laden etwas zurückgreifen, falls sich zwei Änderungen überholt haben
  qr: MINUTE, // QR-Code ausblenden
  scannen: 180, // Pause zwischen zwei Blicken auf das Kamerabild
  rest: 600, // nach dem Öffnen kurz warten, dann nach Ungesendetem fragen
});
/* Wie lange etwas gilt */
const FRIST = fest({
  geloescht: 30 * TAG, // Löschvermerke vergessen, wie aufraeumen() in der Datenbank
  vergleich: 29 * TAG, // nach so langer Pause alles laden. Muss kürzer sein als geloescht
  erledigt: 7 * TAG, // Vergessenes im Wagen aufräumen
  wiederholt: 12 * STUNDE, // ab dann wird ein erledigter Eintrag wieder geöffnet statt ein zweiter angelegt
  sichern: 7 * TAG, // Karte „Liste sichern“ nach dem Schließen so lange ausblenden
  zukunft: 366 * TAG, // Zeiten, die weiter voraus liegen, gelten als Unsinn
  gesehen: 12 * STUNDE, // so oft höchstens „ist noch dabei“ melden
  einkauf: 3 * STUNDE, // so lange Pause beendet einen Einkauf (Einkaufsmodus, Laufweg, „Wieder einkaufen“)
  vorschlag: 30 * TAG, // so lange ohne Einkauf in diesem Geschäft bleibt ein Vorschlag
  frisch: 3 * TAG, // so lange zeigt eine Karte, was andere eingetragen haben
  ausgeblendet: 20 * STUNDE, // „Wieder einkaufen“ nach dem Schließen so lange ausblenden
});
