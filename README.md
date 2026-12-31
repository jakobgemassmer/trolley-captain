# Trolley Captain <img src="icons/favicon.svg" alt="" height="36" align="absmiddle">

App für gemeinsame Einkaufslisten. Produkte eintragen, im Geschäft abhaken, sortiert nach Kategorien. Änderungen erscheinen sofort bei allen, die die Liste nutzen.

## Funktionen

- Mehrere Listen, jede einzeln mit anderen Personen teilbar
- Mengen gleich mitschreiben: „Hackfleisch 500 g“, „6 Eier“, „1,5 l Apfelsaft“, „1 Pfund Kartoffeln“, „halbes Brot“, „zwei Gurken“, „10er Eier“, „6x1,5 l Wasser“. Mehrere Produkte trennt ein Komma.
- Sorten bleiben Sorten: „405er Mehl“ wird zu „Mehl Typ 405“, „60er Glühbirne“ bleibt, wie sie ist
- Steht ein Produkt schon drauf, erhöht sich die Menge
- Zusätze werden zur Notiz: „Brot viel“, „Sahne für Kuchen“, „Butter falls im Angebot“
- Vorschläge für oft gekaufte Produkte, gemerkt ohne Zusätze und Sonderzeichen wie „?“
- Ein Rezept oder eine Nachricht mit mehreren Zeilen einfügen: Die App zeigt erst, was sie erkannt hat. Zubereitung („fein gehackt“) und Alternativen („oder Margarine“) werden zur Notiz, „Käse (Gouda)“ wird zu „Gouda“, Eigelb zu Eiern, Leitungswasser fällt weg.
- Einkauf ansagen über das Mikrofon im Eingabefeld: Aufgenommen wird mit dem Mikrofon der Tastatur, ohne eigenen Dienst. Die App macht aus „Zwei Liter Milch, nein drei, und bei dm Shampoo“ eine Liste zum Prüfen. Füllwörter und ganze Sätze lässt sie weg. Passt ein Wort nicht zum Produkt („Rhodel Linsen“), fragt sie nach. Korrekturen merkt sie sich nur auf dem Gerät und schlägt sie beim nächsten Mal vor. Auf welche Wörter sie reagiert, steht in `js/config/sprache.js`.
- Vorlagen und Rezepte (Plus gedrückt halten oder in den Einstellungen): Rezept einfügen, Personenzahl wählen, und die Zutaten kommen mit umgerechneten Mengen auf die Liste. Salz, Pfeffer, Öl, Mehl und Zucker sind erst einmal abgewählt. Eine Vorlage für den nächsten Einkauf lässt sich selbst eintippen oder aus der aktuellen Liste speichern. Alle in der Liste sehen und ändern dieselben Rezepte.
- Nach links wischen löscht, mit „Rückgängig“. Nach rechts wischen heißt „Gab es nicht“: Alle sehen es, und nach dem Einkauf ist das Produkt wieder normal offen.
- Einkaufsmodus über den Wagen oben: große Schrift, der Bildschirm bleibt an (wenn das Gerät es unterstützt), Eingabe und Ändern sind aus. Nach „Einkauf abschließen“ endet er von selbst. Große Schrift gibt es in den Einstellungen auch dauerhaft.
- Ist alles abgehakt, räumt „Einkauf abschließen“ auf. Vergessenes im Wagen verschwindet nach sieben Tagen.
- „Wieder einkaufen?“ schlägt vor, was du regelmäßig kaufst und bald wieder brauchst. Die App erkennt das nach drei Einkäufen selbst.
- Mehrere Geschäfte, jedes mit passenden Kategorien: Die Drogerie hat andere als der Baumarkt. Die App erkennt den Typ am Namen, auch bei Tippfehlern, und du kannst ihn ändern. „Ohne Kategorien“ macht daraus eine schlichte Liste, Neues steht oben.
- Kategorien, ihre Emojis und die Zuordnung der Produkte lassen sich anpassen. Gelernte Zuordnungen gelten für alle.
- Geschäfte und Kategorien am Griff in die richtige Reihenfolge ziehen, das gilt für alle. Für neue Kategorien schlägt die App beim Tippen Namen und Emoji vor.
- Nach drei Einkäufen schlägt die App eine Reihenfolge der Kategorien vor, die zu deinem Laufweg passt
- Funktioniert auch ohne Netz und gleicht später ab. Oben steht, wie viele Änderungen noch warten. Löscht jemand die Liste oder erneuert den Zugang, fragt die App, in welche Liste noch nicht Gesendetes soll.
- Auf dem iPhone erinnert eine Karte daran, die Listen zu sichern, solange die App nicht installiert ist. Safari kann sie sonst löschen.
- Neue Versionen kommen von selbst, wenn du nach einer Pause zurückkehrst und gerade nichts offen ist
- Als App installierbar (Android über den Knopf im Banner, iPhone mit Anleitung). Auf Android führt langes Drücken auf das Symbol der App direkt zu „Produkt eintragen“, „Ansagen“ und „Einkaufen“.
- Alles auf ein neues Handy mitnehmen (Einstellungen): Listen, oft Gekauftes, Laufweg, Rhythmus und Name, mit einem QR-Code
- Sicherung als Datei (Einstellungen > Umziehen und sichern): alle Listen, mit einem Passwort verschlüsselt. Auf einem neuen Handy holt „Sicherung einlesen“ sie zurück. Das Passwort bleibt auf dem Gerät, die App speichert und verschickt es nicht. Ohne es lässt sich die Datei nicht öffnen.
- Hell, Dunkel oder wie das System (Einstellungen)

## Liste teilen

Es gibt kein Konto. Teilen-Symbol > „Person einladen“ zeigt einen QR-Code und darunter „Link senden“. Die andere Person scannt den Code mit der Handykamera oder in der App über „Geteilte Liste öffnen“. Code und Link enthalten den Schlüssel zur Liste: Wer sie hat, kann mitlesen und ändern.

Zur Wahl stehen „Mitglied“ und „Gast“. Gäste tragen ein und haken ab wie alle anderen, können aber niemanden einladen und keine eigenen Listen anlegen. Der Gast-Link gilt für beliebig viele Personen, etwa für die Urlaubsgruppe.

Ebenfalls über das Teilen-Symbol: „Liste verlassen“ entfernt sie nur auf diesem Gerät, „Liste für alle löschen“ löscht sie nach einer Rückfrage überall. „Zugang erneuern“ sperrt alte Links und QR-Codes: Der Inhalt bleibt, alle anderen brauchen eine neue Einladung.

## Datenschutz

Einträge, Listennamen und Personennamen werden im Browser verschlüsselt, bevor sie gespeichert werden. Lesen kann sie nur, wer den Schlüssel hat. Ist er auf allen Geräten verloren, lässt sich die Liste nicht wiederherstellen.

Die Datenbank liegt bei Supabase (Irland), die App wird über GitHub Pages ausgeliefert. Die ganze Datenschutzerklärung steht in der App unter Einstellungen > „Über & Datenschutz“.

Laufweg, oft Gekauftes und Rhythmus für „Wieder einkaufen?“ bleiben auf dem Gerät. Nur beim Umzug auf ein neues Gerät liegen sie kurz verschlüsselt in der Datenbank, bis das neue Gerät sie abholt, höchstens etwa 30 Tage.

## Entwicklung

Die App ist reines HTML, CSS und JavaScript, ohne Build.

| Datei | Inhalt |
| --- | --- |
| `js/config/` | Alle festen Werte nach Thema: Server, Zeiten, Grenzen, Bedienung, Namen. Nur Werte mit Erklärung, keine Logik. |
| `js/farben.js` | Hell, Dunkel oder System. Läuft vor dem ersten Bild. |
| `js/kern.js`, `js/qr.js` | Reine Funktionen: Mengen und Notizen lesen, Daten prüfen, Laufweg und Rhythmus berechnen, QR-Code erzeugen |
| `js/katalog.js` | Produkte, Kategorien und Geschäfte, gelernte Zuordnungen, Vorschläge |
| `js/verstehen.js` | Einzahl und Mehrzahl, Tippfehler und verschiedene Namen für dasselbe Produkt |
| `js/kategorien.js` | Geschäftstypen und ihre Kategorien, Umstellung älterer Geschäfte |
| `js/rezept.js` | Eingefügte Rezepte und Nachrichten in Produkte zerlegen, Mengen für mehr oder weniger Personen umrechnen |
| `js/speicher.js`, `js/krypto.js`, `js/abgleich.js` | Daten auf dem Gerät, Verschlüsselung, Abgleich mit Supabase |
| `js/listen.js`, `js/produkte.js` | Was man mit Listen und Produkten tun kann |
| `js/einkauf.js` | Im Laden: Einkaufsmodus, „Gab es nicht“, Bildschirm anlassen |
| `js/sprache.js` | Gesprochene Sätze in Produkte zerlegen, mit Korrekturen |
| `js/umzug.js` | Umzug auf ein neues Gerät |
| `js/ansicht.js`, `js/fenster.js`, `js/fenster/` | Die Seite selbst und die Fenster. Jedes Fenster meldet seine Knöpfe selbst an. |
| `js/start.js` | Start der App |
| `daten/katalog.json` | Katalog der Produkte, Geschäfte, Geschäftstypen mit ihren Kategorien und Emojis. Eine `1` hinter einem Produkt heißt: erkennen, aber nicht vorschlagen (Marken und umständliche Namen). `gangideen` sind die Vorschläge für neue Kategorien, das erste Emoji zählt. |
| `datenbank/` | Aufbau der Datenbank und die tägliche Abfrage, die sie wach hält |
| `manifest.webmanifest`, `manifest-dunkel.webmanifest` | Beschreibung der App zum Installieren, gleich bis auf die Farbe des Startbildschirms |
| `sw.js` | Offline-Speicher: startet sofort und lädt neue Versionen im Hintergrund |
| `tests/` | Unit-Tests, Datenbank-Tests und Tests der ganzen App im Browser, auch mit mehreren Handys gleichzeitig |

Die Skripte werden in der Reihenfolge aus `index.html` geladen. Eine neue Datei gehört dort und in die Liste in `sw.js`, ein Test prüft beides.

```
npm ci
npm start          # App auf http://localhost:8123
npm run test:unit
npm run test:e2e
npm run lint       # Regeln (ESLint) und Format (Prettier) prüfen
npm run format     # Format herstellen
```

Die Skripte teilen sich ihre Namen, ohne Import. ESLint kennt sie alle und meldet Tippfehler. Die kurzen Feldnamen der gespeicherten und verschickten Daten sind bei `inhalt` in `js/speicher.js` und bei `produkt()` und `geschaeft()` in `js/kern.js` erklärt.

### Andere Apps unter derselben Adresse

Alle Apps unter derselben Adresse teilen sich im Browser einen Speicher. Trolley Captain benutzt darin nur Namen mit `tc-` und Offline-Speicher mit `trolley-captain-`, löscht nur diese und lädt den eigenen Offline-Speicher neu, falls eine andere App ihn entfernt hat. Ein Test achtet darauf. Andere Apps dürfen dort ebenfalls nur Eigenes löschen. Ganz getrennt sind sie nur mit einer eigenen Adresse.

### Datenbank

Aufbau und Regeln stehen in `datenbank/schema.sql`. Nach einer Änderung den ganzen Inhalt im SQL-Editor von Supabase ausführen. Das darf beliebig oft passieren und löscht keine Einträge.

Die App darf Einträge nur anlegen und ändern. Gelöscht wird allein in der Datenbank durch `aufraeumen()`: Löschvermerke nach 30 Tagen, unbenutzte Listen nach 24 Monaten. Grenzen gegen Missbrauch: 3000 Zeilen und 100 große Zeilen je Liste, 100 neue Listen je Stunde, ab 400 MB keine neuen Listen mehr. Ein Test vergleicht die Werte mit `js/config/`.

Supabase legt kostenlose Projekte nach sieben Tagen mit wenig Betrieb schlafen. Die Action „Datenbank wach halten“ spricht die Datenbank deshalb täglich an, ruft `aufraeumen()` auf und meldet per E-Mail, wenn sie nicht antwortet. Eine Garantie von Supabase gibt es dafür nicht. Ein pausiertes Projekt lässt sich dort mit einem Klick wieder starten.

## Lizenz

[AGPL-3.0](LICENSE)