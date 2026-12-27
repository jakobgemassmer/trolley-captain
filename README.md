# Trolley Captain

Gemeinsame Einkaufslisten fürs Handy. Produkte eintragen, im Geschäft abhaken, auf Wunsch nach Gängen sortiert. Änderungen erscheinen sofort bei allen, die die Liste nutzen.

**App öffnen:** https://jakobgemassmer.github.io/trolley-captain/

## Funktionen

- Mehrere Listen, jede einzeln mit anderen Personen teilbar
- Mengen gleich mitschreiben: „Hackfleisch 500 g“, „6 Eier“, „1,5 l Apfelsaft“. Mehrere Produkte trennt ein Komma.
- Steht ein Produkt schon drauf, erhöht sich die Menge
- Notiz pro Produkt, Vorschläge für oft gekaufte Produkte
- Nach links wischen löscht, mit „Rückgängig“
- Mehrere Geschäfte, pro Geschäft auf Wunsch nach Gängen sortiert. Geschäfte, Gänge (samt Emoji) und die Zuordnung der Produkte lassen sich anpassen.
- Der Bildschirm bleibt beim Einkaufen an, wenn das Gerät es unterstützt
- Funktioniert auch ohne Netz und gleicht später ab
- Als App installierbar (Android über den Knopf im Banner, iPhone mit Anleitung)

## Liste teilen

Es gibt kein Konto. Teilen-Symbol > „Person einladen“ zeigt einen QR-Code und darunter „Link senden“. Die andere Person scannt den Code mit der Handykamera oder in der App über „Geteilte Liste öffnen“. Code und Link enthalten den Schlüssel zur Liste: Wer sie hat, kann mitlesen und ändern.

## Datenschutz

Einträge, Listennamen und Personennamen werden im Browser verschlüsselt, bevor sie gespeichert werden. Lesen kann sie nur, wer den Schlüssel hat. Ist er auf allen Geräten verloren, lässt sich die Liste nicht wiederherstellen.

## Entwicklung

Die App ist reines HTML, CSS und JavaScript, ohne Build.

| Datei | Inhalt |
| --- | --- |
| `kern.js` | Reine Funktionen: Mengen lesen und rechnen, Schlüssel und fremde Daten prüfen, QR-Code erzeugen |
| `app.js` | Oberfläche, Speicher, Verschlüsselung und Abgleich |
| `sw.js` | Offline-Zwischenspeicher, lädt immer zuerst die neueste Version aus dem Netz |
| `tests/unit` | Unit-Tests für `kern.js` |
| `tests/e2e` | Tests der ganzen App im Browser, auch mit mehreren Handys gleichzeitig |

Zum Ausprobieren und Testen (Node.js 22 oder neuer):

```sh
npm ci
npx playwright install chromium webkit
npm start            # App auf http://localhost:8123/ (nutzt die echte Datenbank)
npm run test:unit
npm run test:e2e
```

Die E2E-Tests laufen mit Android- und iPhone-Einstellungen (Chromium und WebKit). Sie nutzen einen nachgebauten Server und berühren die echte Datenbank nie. Kamera und Bildschirm-anlassen sind darin nachgestellt, das Installieren auf einem echten iPhone bleibt ein Test von Hand.

## Änderungen veröffentlichen

1. Branch anlegen und Pull Request auf `main` stellen.
2. „Unit-Tests“ und „E2E-Tests“ laufen automatisch und müssen bestehen.
3. Nach dem Merge veröffentlicht GitHub Pages den Stand von `main` von selbst, meist innerhalb weniger Minuten. Installierte Apps laden ihn beim nächsten Öffnen mit Netz.

## Fremdcode

`vendor/jsQR.js` (Apache-2.0, Lizenz daneben) liest QR-Codes in Browsern ohne eingebaute Erkennung.
