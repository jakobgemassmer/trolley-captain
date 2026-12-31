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
    "ist noch genug da",
    "sind noch genug da",
    "ist genug da",
    "haben wir genug",
    "habe ich genug",
    "reicht noch",
    "reichen noch",
    "sind noch da",
    "doch nicht",
    "nicht",
    "streichen",
    "wieder weg",
    "kann weg",
  ],
  /* Nach „ist“, „sind“ oder „wird“: Das Produkt davor kommt auf die Liste */
  alle: ["alle", "leer", "aus", "aufgebraucht", "weg"],
  /* Fallen vor und hinter einem Produkt weg */
  fuell: (
    "also ja und dann äh ähm öh öhm hm ah ach oh bitte auch so gut mal na eben halt aber vielleicht sonst wieder natürlich " +
    "danach davor vorher nachher zuerst zuletzt erstmal erst jetzt gerade grad gleich nochmal nochmals kurz schnell schon noch immer " +
    "eigentlich irgendwie irgendwas irgendwelche wahrscheinlich vermutlich bestimmt sicher sicherlich unbedingt definitiv jedenfalls " +
    "ungefähr etwa circa ca ruhig einfach nur bloß wohl denn doch leider zumindest wenigstens mindestens höchstens dort hier da dazu " +
    "dabei dafür davon deshalb nämlich heute morgen übermorgen gestern neulich ansonsten übrigens quasi sozusagen echt wirklich total " +
    "genau okay ok super prima alles klar gell oder nun tja mhm hallo danke gern gerne mehr nix nichts was wie wo wann warum ob dass weil " +
    "damit falls wenn zwar letztens langsam bald welche welcher welches übliche übliches oft meistens normalerweise wichtig nötig zufällig woche wochen tag tage tagen"
  ).split(" "),
  /* Fallen vor einem Produkt weg: „in Essig“, „nach Tomatensoße“ */
  vorwort: (
    "in im an am auf nach zu zum zur bei beim von vom aus mit für über unter um bis durch gegen der die das den dem des " +
    "dieser diese dieses diesen jeder jede jedes jeden unser unsere unseren mein meine meinen dein deine deinen"
  ).split(" "),
  /* Kommen nur in ganzen Sätzen vor. Was damit gesagt wird, ist kein Produkt: „Ich schaue mal kurz nach“ */
  satz: (
    "ich du er sie es wir ihr man mir mich dir dich uns euch ihm ihn ihnen sich jemand " +
    "bin bist ist sind seid war waren wäre wären sein gewesen habe hab hast hat haben hatte hatten hätte hätten " +
    "werde wird werden wurde würde würden kann kannst können könnte könnten muss musst müssen müsste müssten soll sollen sollte sollten " +
    "will willst wollen wollte wollten möchte möchten darf dürfen mag brauch brauche brauchst braucht brauchen bräuchte bräuchten " +
    "schau schaue schaut schauen guck gucke guckt gucken kuck kucke seh sehe sieht sehen such suche suchen finde findet finden " +
    "nachschauen nachgucken nachsehen reinschauen geh gehe geht gehen gehts komm komme kommt kommen steht stehen liegt liegen fehlt fehlen " +
    "glaub glaube glauben denk denke denken weiß wissen mein meine meint sag sage sagt sagen gesagt überleg überlege überlegen warte warten " +
    "nehm nehme nimm nimmt nehmen kauf kaufe kaufen hol hole holen bring bringe bringen mach mache macht machen gemacht tu tue tun " +
    "schreib schreibe schreiben pack packe packen setz setze setzen lass lassen gibt gib geben gab reicht reichen passt vergessen " +
    "kochen koche backen backe essen esse trinken trinke gekauft geholt gegessen getrunken gekocht gebraucht " +
    "ausgegangen aufgegessen ausgetrunken leer alle kaputt " +
    "küche kühlschrank kühltruhe gefrierfach gefriertruhe tiefkühler schrank vorratsschrank speisekammer vorratskammer keller regal schublade hause zuhause " +
    "freund freundin mann frau kinder besuch gäste einkauf einkaufen einkaufsliste einkaufszettel liste supermarkt laden lust bock hunger durst egal"
  ).split(" "),
  /* Fallen mitten im Satz weg, ohne dass ein neues Produkt beginnt: „eine Packung auf jeden Fall rote Linsen“ */
  still: [
    "auf jeden fall",
    "auf jedenfall",
    "auf alle fälle",
    "in jedem fall",
    "auf keinen fall vergessen",
    "nicht vergessen",
    "nicht zu vergessen",
    "ganz wichtig",
    "zur sicherheit",
    "sicherheitshalber",
    "am besten",
    "wie immer",
    "wie gesagt",
    "wie üblich",
    "sag ich mal",
    "sagen wir mal",
    "würde ich sagen",
    "wenn's geht",
    "wenn es geht",
    "wenn möglich",
    "soweit ich weiß",
    "zum beispiel",
    "vor allem",
    "unter anderem",
    "ich glaube",
    "glaube ich",
    "glaub ich",
    "ich denke",
    "denke ich",
    "denk ich",
    "unbedingt",
    "irgendwie",
    "sozusagen",
  ],
  /* Hersteller. Stehen sie vor einem Produkt, gehören beide zusammen: „2 Barilla Tomatensoße“. Marken, die selbst ein Produkt sind
     (Nutella, Fanta), gehören nicht hierher. */
  marken: [
    ..."barilla birkel buitoni knorr maggi oetker erasco bonduelle hengstenberg kühne heinz hela thomy bertolli rummo iglo frosta wagner".split(
      " ",
    ),
    ..."langnese mövenpick coppenrath weihenstephan landliebe müller ehrmann danone zott bauer berchtesgadener bärenmarke alpro oatly".split(
      " ",
    ),
    ..."kerrygold rügenwalder herta gutfried wiesenhof dallmayr jacobs lavazza tchibo melitta eduscho segafredo illy teekanne messmer".split(
      " ",
    ),
    ..."milka lindt ferrero haribo katjes bahlsen leibniz lorenz chio funny-frisch kölln seitenbacher kelloggs kellogg's mymuesli".split(
      " ",
    ),
    ..."krombacher warsteiner paulaner erdinger augustiner bitburger veltins gerolsteiner vittel volvic adelholzener granini valensina".split(
      " ",
    ),
    ..."persil ariel somat finish pril fairy frosch nivea dove colgate elmex meridol hipp alete pampers huggies whiskas sheba pedigree".split(
      " ",
    ),
    ..."alnatura rapunzel dennree dmbio milbona milsani mutti cirio miracoli mirácoli ostmann fuchs mondamin".split(
      " ",
    ),
  ],
  /* Beschreiben ein Produkt. Endungen wie -e oder -er gelten mit, ebenso Wörter auf -frei, -arm, -ig, -isch, -lich, -bar und -iert. */
  eigenschaften: (
    "klein groß mittelgroß rot grün gelb weiß braun schwarz rosa lila orange blau dunkel dunkl hell bunt gemischt frisch reif unreif süß sauer saur " +
    "herb bitter mild scharf pikant jung alt mittelalt gereift neu normal einfach fein grob zart kernig fest festkochend mehligkochend mehlig weich hart " +
    "dick dünn lang kurz rund ganz halb viertel gut best billig günstig teuer leicht light zero fett mager voll leer warm kalt heiß still medium " +
    "bio vegan regional ungesalzen gesalzen gesüßt ungesüßt gemahlen ungemahlen gerieben geschnitten gehackt geschält getrocknet geräuchert gekocht " +
    "gebacken gefroren tiefgekühlt eingelegt gefüllt gewürzt geröstet passiert stückig natur pur extra klassisch original türkisch griechisch " +
    "roh trocken nass flüssig fest offen lose haltbar laktosefrei glutenfrei zuckerfrei alkoholfrei kernlos entsteint entkernt mini maxi xl xxl tk h"
  ).split(" "),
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
  /* Namen von Sorten, die vor dem Produkt stehen: „Boskop Äpfel“ */
  sortennamen: (
    "freiland baby sensitiv rohr ersatz typ barista dijon sushi arborio carnaroli mie ramen udon soba " +
    "cherry roma ochsenherz datterini san marzano granny smith boskop braeburn gala elstar jonagold fuji topaz pink lady cox holsteiner " +
    "williams conference abate hass medjool deglet linda belana annabelle drillinge hokkaido butternut " +
    "earl grey darjeeling assam ceylon matcha chai pinot grigio merlot riesling chardonnay sauvignon blanc cabernet primitivo dornfelder silvaner " +
    "penne fusilli rigatoni farfalle spaghetti tagliatelle rooibos kamillen pils weizen export helles arabica espresso crema halb classic deluxe premium größe prozent hawaii margherita tonno multivitamin filet sprudel"
  ).split(" "),
  /* Woraus oder wonach etwas ist. Direkt vor einem Produkt gehören sie dazu: „Dinkel Brötchen“, „Rinder Hackfleisch“ */
  vorsilben:
    "dinkel weizen roggen hafer soja kokos mandel vollkorn vanille schoko zartbitter rinder schweine puten hähnchen geflügel lamm kalbs wild".split(
      " ",
    ),
  /* Getrennt Geschriebenes, das zusammengehört, obwohl beides für sich ein Produkt ist */
  paare: [
    "weißwein essig",
    "rotwein essig",
    "apfel essig",
    "kräuter essig",
    "kräuter baguette",
    "knoblauch baguette",
    "kräuter butter",
    "knoblauch butter",
    "kräuter quark",
    "mais tortillas",
    "pfeffer salami",
    "nürnberger würstchen",
  ],
  /* Sorten, die nicht im Katalog stehen. Aus beidem schlägt die App etwas vor, wenn ein Wort nicht zum Produkt passt. */
  arten: [
    "Grüne Linsen",
    "Gelbe Linsen",
    "Braune Linsen",
    "Tellerlinsen",
    "Berglinsen",
    "Belugalinsen",
    "Frische Milch",
    "Laktosefreie Milch",
    "Rote Paprika",
    "Gelbe Paprika",
    "Grüne Paprika",
    "Festkochende Kartoffeln",
    "Mehlige Kartoffeln",
    "Mischbrot",
    "Weißbrot",
    "Schwarzbrot",
    "Vollkornnudeln",
    "Langkornreis",
    "Rote Trauben",
    "Helle Trauben",
    "Rote Äpfel",
    "Grüne Äpfel",
    "Weizenmehl",
    "Balsamicoessig",
    "Apfelessig",
  ],
  /* Davor steht ein Geschäft: „Bei dm Shampoo“ */
  laden: ["bei", "beim", "im", "vom", "von", "aus dem", "für"],
});
