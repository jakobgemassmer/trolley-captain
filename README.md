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

## Fremdcode

`vendor/jsQR.js` (Apache-2.0, Lizenz daneben) liest QR-Codes in Browsern ohne eingebaute Erkennung.
