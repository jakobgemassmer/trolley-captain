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
  merken: 40, // längere Namen merkt sich die App nicht als Vorschlag
  merkenWoerter: 5, // solche mit mehr Wörtern auch nicht
  kauf: 300, // Produkte mit gemerkten Einkäufen („Wieder einkaufen“)
  gone: 200, // Löschvermerke von Geschäften
  verhoert: 200, // gemerkte Korrekturen beim Ansagen
  vorschlaege: 6, // über dem Eingabefeld und in „Wieder einkaufen“
  oft: 12, // „Oft“ über dem leeren Eingabefeld
  rezepte: 200, // Rezepte und Vorlagen je Liste
  zutaten: 60,
  personen: 99,
  zeilenLesen: 200, // so viele Zeilen eines eingefügten Textes ansehen
  zeileLesen: 1000,
  zeilenNehmen: 60, // und höchstens so viele Produkte daraus vorschlagen
  /* Zeichen */
  name: 100,
  sname: 40, // Geschäft
  aname: 60, // Gang samt Emojis
  gangtext: 48, // Gang ohne Emojis
  lname: 40, // Liste, Rezept
  pname: 24, // Person
  q: 30, // Menge, auch aus mehreren Teilen: „1 l + 2“
  note: 100,
  code: 64, // Zugangscode, wie in code_anlegen() in der Datenbank
});
