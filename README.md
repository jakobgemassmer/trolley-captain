# Trolley Captain <img src="icons/favicon.svg" alt="" height="36" align="absmiddle">

Gemeinsame Einkaufslisten fürs Handy, sortiert nach Kategorien, ohne Konto. Änderungen erscheinen sofort bei allen, die die Liste nutzen, und ohne Netz läuft die App weiter. Alle Einträge und Namen werden im Browser verschlüsselt, bevor sie gespeichert werden.

## Funktionen

- **Spracheingabe:** Einkauf ansagen, etwa „Zwei Liter Milch, nein drei, und bei dm Shampoo“. Die App macht daraus eine Liste zum Prüfen.
- **Mengen und Notizen:** „Hackfleisch 500 g“ oder „Sahne für Kuchen“ einfach mitschreiben. Steht ein Produkt schon drauf, erhöht sich die Menge.
- **Rezepte und Vorlagen:** Rezept einfügen, Personenzahl wählen, und die Zutaten kommen mit umgerechneten Mengen auf die Liste.
- **Mehrere Listen und Geschäfte:** Jede Liste lässt sich einzeln teilen, jedes Geschäft hat passende Kategorien.
- **Einkaufsmodus:** Große Schrift, und der Bildschirm bleibt an.
- **Mitdenken:** Die App schlägt vor, was bald wieder fehlt, und sortiert die Kategorien nach deinem Laufweg.
- **Teilen per QR-Code oder Link:** Als Mitglied mit allen Rechten oder als Gast, etwa für die Urlaubsgruppe. Gäste tragen ein und haken ab, können aber niemanden einladen und keine eigenen Listen anlegen.
- **Umzug und Sicherung:** Alle Listen auf ein neues Handy mitnehmen oder verschlüsselt als Datei sichern.

## Technik

Reines HTML, CSS und JavaScript, ohne Build und ohne Framework. Abgleich und Echtzeit laufen über Supabase.

| Ordner | Inhalt |
| --- | --- |
| `js/` | Die App. Feste Werte stehen in `js/config/`, die Fenster in `js/fenster/`. |
| `daten/` | Katalog der Produkte, Geschäfte und Kategorien |
| `datenbank/` | Aufbau und Regeln der Datenbank |
| `tests/` | Unit-Tests, Datenbank-Tests und Tests der ganzen App im Browser |

## Lizenz

[AGPL-3.0](LICENSE)
