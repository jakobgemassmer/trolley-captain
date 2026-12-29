/* Einstellungen: Grundlagen. Alle festen Werte der App stehen in js/config/, nach Thema getrennt. Nur Werte, keine Logik.
     server.js     Adresse, Schlüssel und Paketgrößen von Supabase
     zeiten.js     wie oft, wie lange, ab wann
     grenzen.js    höchstens so viele, höchstens so lang
     bedienung.js  Wischen, Ziehen, Fenster, Laufweg und „Wieder einkaufen“
     namen.js      Namen im Speicher des Browsers, feste Texte, Kontakt
   Farben und Maße stehen in style.css. Ob die Werte zusammenpassen, prüft tests/unit/config.test.js. */
const SEKUNDE = 1000,
  MINUTE = 60 * SEKUNDE,
  STUNDE = 60 * MINUTE,
  TAG = 24 * STUNDE;
/* Unveränderlich machen, auch verschachtelt */
const fest = o => {
  Object.values(o).forEach(x => x && typeof x === "object" && fest(x));
  return Object.freeze(o);
};
