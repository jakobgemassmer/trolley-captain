/* Einstellungen: Grundlagen. Alle festen Werte der App stehen in js/config/, nach Thema getrennt. Nur Werte, keine Logik.
     server.js     Adresse, Schlüssel und Paketgrößen von Supabase
     zeiten.js     wie oft, wie lange, ab wann
     grenzen.js    höchstens so viele, höchstens so lang
     bedienung.js  Wischen, Ziehen, Fenster, Laufweg und „Wieder einkaufen“
     demo.js       Ablauf der Links zur Demo
     namen.js      Namen im Speicher des Browsers, feste Texte, Kontakt
   Farben und Maße stehen in style.css. Ob die Werte zusammenpassen, prüft tests/unit/config.test.js. */
const SEKUNDE = 1000,
  MINUTE = 60 * SEKUNDE,
  STUNDE = 60 * MINUTE,
  TAG = 24 * STUNDE;
/* Die Demo ist dieselbe App ohne Server: kein Abgleich, kein Teilen, kein Umzug. werkzeug/demo.js baut sie bei jeder Veröffentlichung
   aus denselben Dateien und setzt dabei data-demo. Neues landet deshalb von selbst in beiden. */
const DEMO = typeof document !== "undefined" && document.documentElement.hasAttribute("data-demo");
/* Unveränderlich machen, auch verschachtelt */
const fest = o => {
  Object.values(o).forEach(x => x && typeof x === "object" && fest(x));
  return Object.freeze(o);
};
