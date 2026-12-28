/* Alle Einstellungen an einem Ort. Wird als Erstes geladen. */
const SEKUNDE=1000,MINUTE=60*SEKUNDE,STUNDE=60*MINUTE,TAG=24*STUNDE;
/* Anzeigedauer der Hinweise unten. LANG gilt auch für alles mit „Rückgängig“. */
const KURZ=2.6*SEKUNDE,MITTEL=3.5*SEKUNDE,LANG=5*SEKUNDE;
const CFG=Object.freeze({
  server:{
    url:"https://imveeijdkunumxcuqlfj.supabase.co", /* steht auch in der Inhaltsrichtlinie (CSP) von index.html */
    /* Öffentlicher Schlüssel, darf im Code stehen. Geschützt sind die Daten durch die Regeln in datenbank/schema.sql. */
    key:"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImltdmVlaWpka3VudW14Y3VxbGZqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyMzg0NjIsImV4cCI6MjExMTgxNDQ2Mn0.ANSVbFLaPQYpoujASgIO4-kgBSR-UwE6FqGEl0uNImw",
    zeitlimit:10*SEKUNDE, /* danach gilt eine Anfrage als gescheitert */
    seite:1000,           /* Zeilen je Anfrage */
    zeilen:6000,          /* höchstens so viele je Liste laden (die Datenbank erlaubt 3000) */
    paket:100,            /* Zeilen je Hochladen */
    zeichen:16384,        /* größte verschlüsselte Zeile, wie in der Datenbank */
    gelernt:11000,        /* gelernte Gänge je Geschäft, passt verschlüsselt in eine Zeile */
  },
  takt:{
    sammeln:800,                /* Änderungen kurz sammeln, dann hochladen */
    nachsehen:15*SEKUNDE,       /* ohne Echtzeit-Verbindung */
    mitEchtzeit:2*MINUTE,
    herzschlag:25*SEKUNDE,
    version:STUNDE,             /* so oft höchstens nach einer neuen Version suchen */
    abgehakt:3*SEKUNDE,         /* Abgehaktes bleibt so lange an seinem Platz */
    bildschirm:20*MINUTE,       /* Bildschirm anlassen ohne weiteren Haken */
    qr:MINUTE,                  /* QR-Code ausblenden */
  },
  frist:{
    geloescht:30*TAG,           /* Löschvermerke vergessen, wie in der Datenbank */
    vergleich:29*TAG,           /* nach so langer Pause alles laden. Muss kürzer sein als geloescht */
    erledigt:7*TAG,             /* Vergessenes im Wagen aufräumen */
    wiederholt:12*STUNDE,       /* ab dann wird ein erledigter Eintrag wieder geöffnet statt ein zweiter angelegt */
    gesehen:12*STUNDE,          /* so oft höchstens „ist noch dabei“ melden */
    einkauf:3*STUNDE,           /* so lange Pause beendet einen Einkauf (Laufweg) */
  },
  limits:{items:2000,stores:30,aisles:40,name:100,sname:40,aname:60,learn:3000,hist:1500,lists:30,lname:40,pname:24,q:20,note:100,ppl:60},
  /* Namen im Speicher des Browsers. Nie ändern, sonst sind die Listen auf den Geräten weg. */
  speicher:{liste:"tc-v1",abgleich:"tc-sy",listen:"tc-lists",name:"tc-me",geloescht:"tc-del",banner:"tc-ib2",hinweis:"tc-h-",uebernommen:"tc-took",alt:"tc-secret"},
  texte:{liste:"Einkaufsliste",rest:"🛒 Sonstiges"},
  kontakt:{name:"Jakob Gemassmer",mail:"gemassmer.apps@gmail.com",repo:"https://github.com/jakobgemassmer/trolley-captain"},
});
