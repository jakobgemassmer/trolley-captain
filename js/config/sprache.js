/* Einstellungen: Wörter, auf die die App beim Ansagen reagiert (js/sprache.js). Groß und klein ist egal, Umlaute dürfen fehlen.
   Geprüft mit den Sätzen in tests/unit/sprache.json. */
const SPRACHE = fest({
  /* Halt, das war falsch. Danach kommt die Korrektur: dieselbe Sache mit neuer Menge, oder ein anderes Produkt ersetzt das letzte. */
  nein: ["nein", "nee", "nö", "ne", "quatsch", "falsch", "korrektur", "stopp", "sorry", "ich meine", "ich meinte"],
  /* Wie oben, klingt nur höflicher. Darf auch nach „nein“ stehen. */
  lieber: ["lieber", "besser", "stattdessen", "eher", "besser gesagt", "vielmehr", "sagen wir"],
  /* Nur die Menge ändern. Ein anderes Produkt kommt dazu, es ersetzt nichts. */
  doch: ["doch", "mach daraus", "insgesamt", "mach mal lieber", "nimm", "in summe"],
  /* Dazuzählen: „2 Butter, noch 1 Butter“ sind 3. Ohne diese Wörter gilt die letzte Menge. */
  dazu: ["plus", "sowie", "außerdem", "zusätzlich", "noch", "auch noch"],
  /* Das Produkt danach streichen */
  kein: [
    "kein",
    "keine",
    "keinen",
    "streich",
    "streiche",
    "lösch",
    "lösche",
    "ohne die",
    "vergiss",
    "verwirf",
    "lass weg",
  ],
  /* Das Produkt davor streichen */
  nicht: [
    "brauchen wir nicht",
    "brauche ich nicht",
    "brauchen wir doch nicht",
    "haben wir noch",
    "haben wir schon",
    "habe ich noch",
    "habe ich schon",
    "hab ich noch",
    "ist noch da",
    "sind noch da",
    "doch nicht",
    "nicht",
    "streichen",
    "wieder weg",
    "kann weg",
  ],
  /* Nach „ist“, „sind“ oder „wird“: Das Produkt davor kommt auf die Liste */
  alle: ["alle", "leer", "aus", "aufgebraucht", "weg"],
  /* Fallen am Anfang eines Stücks weg */
  fuell:
    "also ja und dann äh ähm öh öhm hm ah ach oh bitte auch so gut mal na eben halt aber vielleicht sonst wieder natürlich".split(
      " ",
    ),
  /* Fallen überall weg, dahinter beginnt ein neues Produkt */
  phrasen: [
    "wir brauchen",
    "wir bräuchten",
    "wir möchten",
    "wir wollen",
    "wir hätten",
    "ich brauche",
    "ich bräuchte",
    "ich möchte",
    "ich will",
    "ich hätte",
    "brauchen wir",
    "brauche ich",
    "ich glaube",
    "glaube ich",
    "glaub ich",
    "ich denke",
    "kannst du",
    "könntest du",
    "holst du",
    "bringst du",
    "kaufst du",
    "gibt es",
    "sag mal",
    "kauf",
    "kaufe",
    "bring",
    "hol",
    "schreib",
    "schreibe",
    "setz",
    "setze",
    "pack",
    "mach",
    "tu",
    "mitbringen",
    "kaufen",
    "besorgen",
    "mitnehmen",
    "auf die liste",
    "auf die einkaufsliste",
    "das war's",
    "das war es",
    "das ist alles",
    "das war alles",
    "was noch",
    "mal sehen",
    "mal überlegen",
    "mal schauen",
    "und so weiter",
    "moment",
    "warte",
    "genau",
    "okay",
    "ok",
  ],
  /* Keine genaue Menge, fällt weg */
  ungefaehr: ["paar", "bisschen", "wenig", "etwas", "einige"],
  /* Hinter dem Produkt wird die Sorte zur Notiz: „Tomaten kleine und große“. Endungen wie -e oder -er gelten mit. */
  sorten: "klein groß rot grün gelb weiß braun dunkl hell frisch reif süß sauer saur bunt mild scharf jung alt".split(
    " ",
  ),
  /* Zusatz zum letzten Produkt: „Joghurt, aber ohne Zucker“ */
  zusatz: ["ohne", "mit", "am", "wenn", "falls"],
  /* Für wen oder wofür, wird Notiz */
  wofuer: ["für", "fürs", "zum", "zur", "am Stück", "in Scheiben", "gerieben", "geschnitten", "in würfeln"],
  /* Davor steht ein Geschäft: „Bei dm Shampoo“ */
  laden: ["bei", "beim", "im", "vom", "von", "aus dem", "für"],
});
