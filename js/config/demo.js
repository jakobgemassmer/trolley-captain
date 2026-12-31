/* Einstellungen: Ablauf der Links zur Demo
   Ein Link enthält ein Glied einer Kette, in der jedes Glied der Hash des nächsten ist. Glied n gilt bis zum Tag n nach start, und nach
   n Schritten kommt man zum Anker. Aus einem Link lassen sich so nur frühere Tage berechnen, nie spätere: Dafür braucht es das Geheimnis
   am Ende der Kette, und das kennt nur demo_link() in datenbank/schema.sql. Die Demo prüft das selbst, ohne einen Server zu fragen. */
const DEMOLINK = fest({
  start: Date.UTC(2027, 0, 1), // Tag 0, wie in demo_link()
  tage: 4000, // Länge der Kette, wie in demo_link()
  anker: "xsYWzERpoOGAP5qVxTRpAA",
});
