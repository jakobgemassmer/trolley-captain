# Trolley Captain <img src="icons/favicon.svg" alt="" height="36" align="absmiddle">

App für gemeinsame Einkaufslisten. Produkte eintragen, im Geschäft abhaken, auf Wunsch nach Gängen sortiert. Änderungen erscheinen sofort bei allen, die die Liste nutzen.

**App öffnen:** https://jakobgemassmer.github.io/trolley-captain/

## Funktionen

- Mehrere Listen, jede einzeln mit anderen Personen teilbar
- Mengen gleich mitschreiben: „Hackfleisch 500 g“, „6 Eier“, „1,5 l Apfelsaft“. Mehrere Produkte trennt ein Komma.
- Steht ein Produkt schon drauf, erhöht sich die Menge
- Zusätze werden zur Notiz: „Brot viel“, „Sahne für Kuchen“, „Butter falls im Angebot“
- Vorschläge für oft gekaufte Produkte, gemerkt ohne Zusätze und Sonderzeichen wie „?“
- Zutaten oder eine Nachricht mit mehreren Zeilen einfügen: Die App zeigt erst, was sie erkannt hat
- Nach links wischen löscht, mit „Rückgängig“
- Ist alles abgehakt, räumt „Einkauf abschließen“ auf. Vergessenes im Wagen verschwindet nach sieben Tagen.
- Mehrere Geschäfte, pro Geschäft auf Wunsch nach Gängen sortiert. Geschäfte, Gänge (samt Emoji) und die Zuordnung der Produkte lassen sich anpassen. Gelernte Zuordnungen gelten für alle.
- Drei kleine Emojis zeigen links, was zusammengehört, etwa 🍎🍌🍇 für Obst. Ein Tipp darauf nennt den Gang.
- Nach drei Einkäufen schlägt die App eine Reihenfolge der Gänge vor, die zu deinem Laufweg passt
- Der Bildschirm bleibt beim Einkaufen an, wenn das Gerät es unterstützt
- Funktioniert auch ohne Netz und gleicht später ab. Oben steht, wie viele Änderungen noch warten.
- Als App installierbar (Android über den Knopf im Banner, iPhone mit Anleitung)
- Alle Listen auf einmal auf ein neues Handy mitnehmen (Einstellungen)

## Liste teilen

Es gibt kein Konto. Teilen-Symbol > „Person einladen“ zeigt einen QR-Code und darunter „Link senden“. Die andere Person scannt den Code mit der Handykamera oder in der App über „Geteilte Liste öffnen“. Code und Link enthalten den Schlüssel zur Liste: Wer sie hat, kann mitlesen und ändern.

Ebenfalls über das Teilen-Symbol: „Liste auf diesem Gerät verlassen“ entfernt sie nur bei dir, „Liste für alle löschen“ löscht sie nach einer Rückfrage überall. „Zugang erneuern“ sperrt alte Links und QR-Codes: Der Inhalt bleibt, alle anderen brauchen eine neue Einladung.

## Datenschutz

Einträge, Listennamen und Personennamen werden im Browser verschlüsselt, bevor sie gespeichert werden. Lesen kann sie nur, wer den Schlüssel hat. Ist er auf allen Geräten verloren, lässt sich die Liste nicht wiederherstellen.

Die Datenbank liegt bei Supabase (Irland), die App wird über GitHub Pages ausgeliefert. Die ganze Datenschutzerklärung steht in der App unter Einstellungen > „Über & Datenschutz“.

## Entwicklung

Die App ist reines HTML, CSS und JavaScript, ohne Build.

| Datei | Inhalt |
| --- | --- |
| `js/config.js` | Alle Einstellungen: Server, Zeiten, Fristen, Grenzen, Kontakt |
| `js/kern.js`, `js/qr.js` | Reine Funktionen: Mengen und Notizen lesen, Daten prüfen, Laufweg berechnen, QR-Code erzeugen |
| `js/katalog.js` | Produkte, Gänge und Geschäfte, gelernte Gänge, Vorschläge |
| `js/speicher.js`, `js/krypto.js`, `js/abgleich.js` | Daten auf dem Gerät, Verschlüsselung, Abgleich mit Supabase |
| `js/listen.js`, `js/produkte.js` | Was man mit Listen und Produkten tun kann |
| `js/ansicht.js`, `js/fenster.js`, `js/fenster/` | Die Seite selbst und die Fenster. Jedes Fenster meldet seine Knöpfe selbst an. |
| `js/start.js` | Start der App |
| `daten/katalog.json` | Katalog der Produkte, Gänge, Geschäfte und Emojis |
| `datenbank/` | Aufbau der Datenbank und die tägliche Abfrage, die sie wach hält |
| `sw.js` | Offline-Speicher: startet sofort, eine neue Version gilt ab dem nächsten Start |
| `tests/` | Unit-Tests, Datenbank-Tests und Tests der ganzen App im Browser, auch mit mehreren Handys gleichzeitig |

Die Skripte werden in der Reihenfolge aus `index.html` geladen. Eine neue Datei gehört dort und in die Liste in `sw.js`, ein Test prüft beides.

```
npm ci
npm start          # App auf http://localhost:8123
npm run test:unit
npm run test:e2e
```

### Datenbank

Aufbau und Regeln stehen in `datenbank/schema.sql`. Nach einer Änderung den ganzen Inhalt im SQL-Editor von Supabase ausführen. Das darf beliebig oft passieren und löscht keine Einträge.

Supabase legt kostenlose Projekte nach sieben Tagen mit wenig Betrieb schlafen. Die Action „Datenbank wach halten“ spricht die Datenbank deshalb täglich an und meldet per E-Mail, wenn sie nicht antwortet. Eine Garantie von Supabase gibt es dafür nicht. Ein pausiertes Projekt lässt sich dort mit einem Klick wieder starten.

## Lizenz

[AGPL-3.0](LICENSE)