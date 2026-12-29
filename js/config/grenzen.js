/* Einstellungen: Grenzen. Mehr nimmt die App weder aus dem Speicher noch vom Server noch als Eingabe an. */
const GRENZEN = fest({
  /* Anzahl */
  lists: 30,
  items: 2000,
  stores: 30,
  aisles: 40,
  ppl: 60,
  learn: 3000,
  hist: 400, // Produkte in „Oft gekauft“
  kauf: 300, // Produkte mit gemerkten Einkäufen („Wieder einkaufen“)
  gone: 200, // Löschvermerke von Geschäften
  fehler: 30, // Einträge im Fehlerprotokoll
  vorschlaege: 6, // über dem Eingabefeld und in „Wieder einkaufen“
  oft: 12, // „Oft“ über dem leeren Eingabefeld
  zeilenLesen: 200, // so viele Zeilen eines eingefügten Textes ansehen
  zeileLesen: 1000,
  zeilenNehmen: 60, // und höchstens so viele Produkte daraus vorschlagen
  /* Zeichen */
  name: 100,
  sname: 40, // Geschäft
  aname: 60, // Gang samt Emojis
  gangtext: 48, // Gang ohne Emojis
  lname: 40, // Liste
  pname: 24, // Person
  q: 20, // Menge
  note: 100,
  meldung: 160, // Eintrag im Fehlerprotokoll
});
