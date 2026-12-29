/* Einstellungen: Bedienung und was die App aus deinen Einkäufen lernt. Längen in Pixeln, Zeiten in Millisekunden */
const WISCHEN = fest({
  start: 12, // ab so viel Weg zählt es als Wischen
  rollen: 10, // so viel senkrecht, und es ist Scrollen
  schraeg: 1.3, // waagerecht mindestens so viel mehr als senkrecht
  weg: 100, // mindestens so weit, um zu löschen
  anteil: 0.35, // und mindestens so viel der Zeilenbreite
  ausklang: 190, // Zeile fliegt heraus
  sperre: 350, // direkt danach zählt ein Tipp nicht. Gilt auch nach dem Ziehen
});
const ZIEHEN = fest({
  tausch: 0.4, // ab so viel der eigenen Höhe Platz tauschen
  rand: 70, // so nah am Rand rollt das Fenster mit
  tempo: 0.5, // px je Millisekunde
  bild: 100, // stockt das Gerät, höchstens so viel Zeit auf einmal nachholen
});
const FENSTER = fest({
  ziehen: 90, // so weit herunterziehen schließt es
  zurueck: 60, // danach den Eintrag im Verlauf entfernen
  hinweis: 350, // danach den nächsten Hinweis zeigen
  leeren: 400, // danach den QR-Code entfernen und nach Ungesendetem fragen
});
/* Laufweg: die Reihenfolge der Gänge aus dem Abhaken lernen, siehe laufweg() in kern.js */
const LAUFWEG = fest({
  gaenge: 3, // so viele Gänge braucht ein Einkauf, damit er zählt
  einkaeufe: 5, // so viele Einkäufe merken
  gleich: 3, // so oft muss ein Gang vor dem anderen drankommen
  oefter: 3, // und mindestens so viel Mal öfter als andersherum
});
/* „Wieder einkaufen“: Rhythmus in Tagen, siehe rhythmus() in kern.js */
const RHYTHMUS = fest({
  merken: 6, // so viele Einkäufe je Produkt merken
  abstaende: 2, // so viele Abstände braucht es, also einen Einkauf mehr
  min: 2,
  max: 45,
  frueh: 0.8, // ab diesem Anteil des Abstands ist es wieder dran
  spaet: 3, // ab so vielen Abständen kauft man es wohl nicht mehr
});
