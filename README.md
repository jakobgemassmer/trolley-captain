# Trolley Captain <img src="icons/favicon.svg" alt="" height="36" align="absmiddle">

App für gemeinsame Einkaufslisten. Produkte eintragen, im Geschäft abhaken, auf Wunsch nach Gängen sortiert. Änderungen erscheinen sofort bei allen, die die Liste nutzen.

**App öffnen:** https://jakobgemassmer.github.io/trolley-captain/

## Funktionen

- Mehrere Listen, jede einzeln mit anderen Personen teilbar
- Mengen gleich mitschreiben: „Hackfleisch 500 g“, „6 Eier“, „1,5 l Apfelsaft“. Mehrere Produkte trennt ein Komma.
- Steht ein Produkt schon drauf, erhöht sich die Menge
- Zusätze werden zur Notiz: „Brot viel“, „Sahne für Kuchen“, „Butter falls im Angebot“
- Vorschläge für oft gekaufte Produkte, gemerkt ohne Zusätze und Sonderzeichen wie „?“
- Nach links wischen löscht, mit „Rückgängig“
- Mehrere Geschäfte, pro Geschäft auf Wunsch nach Gängen sortiert. Geschäfte, Gänge (samt Emoji) und die Zuordnung der Produkte lassen sich anpassen.
- Der Bildschirm bleibt beim Einkaufen an, wenn das Gerät es unterstützt
- Funktioniert auch ohne Netz und gleicht später ab
- Als App installierbar (Android über den Knopf im Banner, iPhone mit Anleitung)

## Liste teilen

Es gibt kein Konto. Teilen-Symbol > „Person einladen“ zeigt einen QR-Code und darunter „Link senden“. Die andere Person scannt den Code mit der Handykamera oder in der App über „Geteilte Liste öffnen“. Code und Link enthalten den Schlüssel zur Liste: Wer sie hat, kann mitlesen und ändern.

Ebenfalls über das Teilen-Symbol: „Liste auf diesem Gerät verlassen“ entfernt sie nur bei dir, „Liste für alle löschen“ löscht sie nach einer Rückfrage überall.

## Datenschutz

Einträge, Listennamen und Personennamen werden im Browser verschlüsselt, bevor sie gespeichert werden. Lesen kann sie nur, wer den Schlüssel hat. Ist er auf allen Geräten verloren, lässt sich die Liste nicht wiederherstellen.

Die Datenbank liegt bei Supabase (Irland), die App wird über GitHub Pages ausgeliefert. Die ganze Datenschutzerklärung steht in der App unter Einstellungen > „Über & Datenschutz“.

## Entwicklung

Die App ist reines HTML, CSS und JavaScript, ohne Build.

| Datei | Inhalt |
| --- | --- |
| `kern.js` | Reine Funktionen: Mengen und Notizen lesen, Mengen rechnen, Schlüssel und fremde Daten prüfen, QR-Code erzeugen |
| `app.js` | Oberfläche, Speicher, Verschlüsselung und Abgleich |
| `sw.js` | Offline-Zwischenspeicher, lädt immer zuerst die neueste Version aus dem Netz |
| `tests/unit` | Unit-Tests für `kern.js` |
| `tests/e2e` | Tests der ganzen App im Browser, auch mit mehreren Handys gleichzeitig |

## Lizenz

[AGPL-3.0](LICENSE)