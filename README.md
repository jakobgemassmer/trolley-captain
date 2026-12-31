# Trolley Captain <img src="icons/favicon.svg" alt="" height="36" align="absmiddle">

Gemeinsame Einkaufslisten fürs Handy, sortiert nach Kategorien, ohne Konto. Änderungen erscheinen sofort bei allen, die die Liste nutzen, und ohne Netz läuft die App weiter. Alle Einträge und Namen werden im Browser verschlüsselt, bevor sie gespeichert werden.

## Technik

Reines HTML, CSS und JavaScript, ohne Build und ohne Framework. Abgleich und Echtzeit laufen über Supabase.

| Ordner | Inhalt |
| --- | --- |
| `js/` | Die App. Feste Werte stehen in `js/config/`, die Fenster in `js/fenster/`. |
| `daten/` | Katalog der Produkte, Geschäfte und Kategorien |
| `datenbank/` | Aufbau und Regeln der Datenbank |
| `tests/` | Unit-Tests, Datenbank-Tests und Tests der ganzen App im Browser |

## Entwicklung

```
npm ci
npm start          # App auf http://localhost:8123
npm test           # Lint, Unit-Tests und Browser-Tests
npm run format     # Format herstellen
```

Eine neue Skriptdatei gehört in `index.html` und in die Liste in `sw.js`. Nach einer Änderung an `datenbank/schema.sql` den ganzen Inhalt im SQL-Editor von Supabase ausführen, das löscht keine Einträge.

## Lizenz

[AGPL-3.0](LICENSE)
