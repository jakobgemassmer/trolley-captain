/* Einstellungen: Supabase. Hängt zusammen mit datenbank/schema.sql und der Inhaltsrichtlinie (CSP) in index.html */
const SERVER = fest({
  url: "https://imveeijdkunumxcuqlfj.supabase.co", // steht auch in der CSP
  /* Öffentlicher Schlüssel, darf im Code stehen. Geschützt sind die Daten durch die Regeln in datenbank/schema.sql. */
  key: "sb_publishable_xubCsHuYk8tbVEPF6KJsyw_wVQydugN",
  zeitlimit: 10 * SEKUNDE, // danach gilt eine Anfrage als gescheitert
  seite: 1000, // Zeilen je Anfrage
  zeilen: 6000, // höchstens so viele je Liste laden (die Datenbank erlaubt 3000)
  paket: 100, // Zeilen je Hochladen
  zeichen: 16384, // größte verschlüsselte Zeile, wie in der Datenbank
  gelernt: 11000, // gelernte Gänge je Geschäft, passt verschlüsselt in eine Zeile
  rezept: 3000, // ein Rezept, passt verschlüsselt in eine kleine Zeile. Große erlaubt die Datenbank nur 100 je Liste
  umzugTeil: 4000, // Zeichen je Zeile beim Umzug auf ein neues Gerät, passt verschlüsselt in eine Zeile
  umzugZeilen: 90, // höchstens so viele Zeilen je Umzug (die Datenbank erlaubt 100 große je Liste)
});
