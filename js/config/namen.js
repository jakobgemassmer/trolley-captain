/* Einstellungen: Namen und feste Texte */
/* Namen im Speicher des Browsers. Nie ändern, sonst sind die Listen auf den Geräten weg. Alle beginnen mit tc-, weil sich die Apps
   unter derselben Adresse einen Speicher teilen. */
const NAMEN = {
  liste: "tc-v1",
  abgleich: "tc-sy",
  listen: "tc-lists",
  name: "tc-me",
  farben: "tc-farben",
  uhr: "tc-uhr",
  banner: "tc-ib2",
  gesichert: "tc-sik",
  sicherung: "tc-sicherung",
  gerettet: "tc-rest",
  hinweis: "tc-h-",
  einkauf: "tc-einkauf",
  gross: "tc-gross",
  verhoert: "tc-verhoert", // Korrekturen beim Ansagen, bleiben immer auf diesem Gerät
  uebernommen: "tc-took",
  alt: "tc-secret",
  code: "tc-code", // Zugangscode zum Anlegen neuer Listen
};
/* Die Demo liegt unter derselben Adresse und bekommt eigene Namen, damit sie echte Listen nie anfasst */
const SPEICHERNAMEN = fest(
  Object.fromEntries(Object.entries(NAMEN).map(([k, n]) => [k, DEMO ? n.replace("tc-", "tc-demo-") : n])),
);
const TEXTE = fest({ liste: "Einkaufsliste", rest: "🛒 Sonstiges" });
const KONTAKT = fest({
  name: "Jakob Gemassmer",
  mail: "gemassmer.apps@gmail.com",
  repo: "https://github.com/jakobgemassmer/trolley-captain",
});
