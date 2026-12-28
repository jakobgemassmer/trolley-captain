#!/usr/bin/env bash
# Spricht die Datenbank an, damit Supabase sie nicht schlafen legt, und räumt verwaiste Listen weg.
# Adresse und öffentlicher Schlüssel stehen in js/config.js.
set -euo pipefail
cd "$(dirname "$0")/.."
url=${URL:-$(grep -oP 'url:"\K[^"]+' js/config.js)} key=$(grep -oP 'key:"\K[^"]+' js/config.js)
ruf(){ curl -sS --max-time 20 --retry 5 --retry-delay "${PAUSE:-15}" --retry-all-errors -H "apikey: $key" -H "Authorization: Bearer $key" "$@"; }
# Eine Liste, die es nicht gibt: Die Abfrage läuft bis in die Datenbank und liefert nichts
for n in 1 2 3; do
  ruf --fail -H "x-list-id: $(printf '0%.0s' {1..64})" "$url/rest/v1/items?select=id&limit=1" >/dev/null || { echo "::error::Die Datenbank antwortet nicht. Ist das Projekt bei Supabase pausiert?"; exit 1; }
done
echo "Datenbank ist wach"
code=$(ruf -o /dev/null -w '%{http_code}' -X POST -H "Content-Type: application/json" -d '{}' "$url/rest/v1/rpc/aufraeumen")
case $code in
  2*) echo "Verwaiste Listen aufgeräumt";;
  404) echo "::notice::Die Funktion aufraeumen fehlt noch, siehe datenbank/schema.sql";;
  *) echo "::error::Aufräumen fehlgeschlagen ($code)"; exit 1;;
esac
