/* Fenster: Einstellungen, Umzug, Installieren, Über & Datenschutz */
/* ---- Einstellungen, Über & Datenschutz ---- */
const svg=d=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IM={shop:svg('<path d="M4 10l1.5-5h13L20 10M5 10v9h14v-9M9 19v-5h6v5"/>'),me:svg('<circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4.5-6 8-6s7 2 8 6"/>'),dl:svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  mv:svg('<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M12 8v7M9 12l3 3 3-3"/>'),lock:svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),eye:svg('<path d="M3 3l18 18M10.6 6.2A9.6 9.6 0 0 1 12 6c5 0 8.5 4 9.5 6a14 14 0 0 1-2.6 3.3M6.5 7.7A14 14 0 0 0 2.5 12c1 2 4.5 6 9.5 6 1.4 0 2.7-.3 3.8-.8"/>'),
  key:svg('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>'),out:svg('<path d="M14 4H6v16h8M10 12h10M17 8.5l3.5 3.5-3.5 3.5"/>'),del:svg('<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>'),
  srv:svg('<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/><path d="M8 7.5h.01M8 16.5h.01"/>')};
const {name:AUTOR,mail:MAIL,repo:REPO}=CFG.kontakt;
function menuSheet(){
  sheet(`<h2>Einstellungen</h2>${zeile("ms",IM.shop,"Geschäfte und Gänge",S.stores.map(s=>s.name).join(", "))}${zeile("mn",IM.me,"Dein Name",ME||"Noch kein Name")}${L?zeile("mv",IM.mv,"Auf neues Gerät mitnehmen",lists().length>1?"Alle "+lists().length+" Listen auf einmal":"Mit QR-Code oder Link"):""}${STANDALONE?"":zeile("inst",IM.dl,"Als App installieren","Auch ohne Netz nutzen")}${zeile("ab",IM.lock,"Über & Datenschutz","Was gespeichert wird")}`);
}
function moveSheet(){
  if(!L)return;
  const n=lists().length;let svg="";try{svg=qrSvg(moveUrl())}catch(e){}
  sheet(`<h2>Auf neues Gerät mitnehmen</h2><p class="hint">${svg?`Scanne den Code mit dem neuen Handy. Es bekommt ${n>1?"alle "+n+" Listen":"deine Liste"}, auf diesem bleibt alles, wie es ist.`:`Für ${n} Listen reicht ein QR-Code nicht. Schick dir den Link selbst und öffne ihn auf dem neuen Handy.`}</p>`
    +(svg?`<div class="qrbox">${svg}</div>`:"")+`<button class="add2 wi" id="mvl">${IC.link}Link senden</button><p class="hint sm">Wer Code oder Link hat, kann ${n>1?"alle deine Listen":"deine Liste"} lesen und ändern.${svg?" Der Code wird nach 60 Sekunden ausgeblendet.":""}</p><button class="fin" id="qok">Fertig</button>`);
  if(svg){qrOn=true;qt=setTimeout(closeSheet,CFG.takt.qr)}
}
function aboutSheet(){
  const p=(ic,t,s)=>`<div class="pt"><span class="pi">${ic}</span><p><b>${t}</b>${s}</p></div>`;
  sheet(`<h2>Über & Datenschutz</h2>`
    +p(IM.lock,"Verschlüsselt","Produkte und Namen kann nur lesen, wer den Schlüssel zur Liste hat. Er steckt im QR-Code und im Link.")
    +p(IM.eye,"Kein Konto, kein Tracking","Keine Werbung, keine Auswertung, keine Cookies.")
    +p(IM.srv,"Wo es liegt","Verschlüsselt bei Supabase in Irland. Die App selbst kommt von GitHub. Beide sehen beim Aufruf deine IP-Adresse.")
    +`<a class="lr on" id="abm" href="mailto:${MAIL}"><span class="le">${IM.me}</span><span class="lt"><small>Wer dahintersteckt</small><b>${AUTOR}</b><small class="ml">${MAIL}</small></span></a><p class="hint sm lz">Open-Source-Projekt auf <a id="abg" href="${REPO}" target="_blank" rel="noopener noreferrer">GitHub</a>, Lizenz: AGPL-3.0</p>`
    +`<button class="add2" id="abd">Ganze Datenschutzerklärung</button><button class="fin" id="ok">Fertig</button>`);
  $("sh").scrollTop=0;
}
/* Beschreibt, was die App wirklich tut. Bei Änderungen an Speicher, Abgleich oder Anbietern mit anpassen. */
function privacySheet(){
  const t=(h,x)=>`<h3>${h}</h3><p>${x}</p>`;
  sheet(`<h2>Datenschutzerklärung</h2><div class="tx">`
    +t("Verantwortlich",`${AUTOR}, <a href="mailto:${MAIL}">${MAIL}</a>`)
    +t("Kurz gesagt","Kein Konto, keine Werbung, keine Tracker, keine Cookies.")
    +t("Auf deinem Gerät","Listen, Schlüssel, dein Name und Einstellungen liegen im Browser, bis du sie löschst. Auf dem iPhone kann Safari sie vorher löschen, wenn du die Seite sieben Tage nicht öffnest und die App nicht installiert ist. Das ist technisch erforderlich (§ 25 Abs. 2 TDDDG). Beim Scannen eines QR-Codes wird das Kamerabild nur auf deinem Gerät ausgewertet und nicht gespeichert.")
    +t("Abgleich","Einträge, Listen- und Personennamen werden auf deinem Gerät verschlüsselt und bei Supabase (Supabase Pte. Ltd., Singapur) in einer Datenbank in Irland gespeichert. Ich kann die Inhalte ohne den Link zur Liste nicht lesen. Unverschlüsselt sind technische Kennungen, Zeitpunkte und Löschvermerke. Gezählt wird, wie viele neue Listen es je Stunde gibt, ohne Bezug zu dir. Supabase verarbeitet außerdem deine IP-Adresse. Für Zugriffe außerhalb der EU gelten Standardvertragsklauseln. Auch Geschäfte, Gänge und die gelernte Zuordnung der Produkte werden verschlüsselt gespeichert. Dein Laufweg bleibt auf deinem Gerät.")
    +t("Teilen","Wer Link oder QR-Code hat, kann die Liste lesen und ändern. Mit „Zugang erneuern“ (über das Teilen-Symbol) werden sie ungültig. Was jemand schon auf dem Gerät hat, lässt sich nicht zurückholen.")
    +t("Hosting","GitHub Pages (GitHub Inc., USA) verarbeitet beim Aufruf deine IP-Adresse. GitHub ist nach dem EU-US Data Privacy Framework zertifiziert.")
    +t("Speicherdauer","Erledigte Produkte werden nach sieben Tagen gelöscht, Listen nach 24 Monaten, in denen sie niemand benutzt. Gelöschte Einträge werden nach 30 Tagen entfernt. „Liste verlassen“ löscht nur die Daten auf deinem Gerät. „Liste für alle löschen“ (über das Teilen-Symbol) überschreibt alle Inhalte auf dem Server sofort. Von den anderen Geräten verschwindet die Liste, sobald sie dort mit Netz geöffnet wird. Leere technische Einträge werden nach 30 Tagen entfernt. Dauerhaft bleibt nur der Vermerk, dass die Liste gelöscht ist. Wie lange Supabase und GitHub IP-Adressen aufbewahren, legen sie selbst fest.")
    +t("Rechtsgrundlage","Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse am Betrieb der App).")
    +t("Deine Rechte","Auskunft, Berichtigung, Löschung, Einschränkung und Beschwerde bei einer Aufsichtsbehörde. Der Verarbeitung kannst du aus Gründen deiner besonderen Situation jederzeit widersprechen.")
    +`<p class="dt">Stand: Dezember 2026</p></div><button class="fin" id="abk">Zurück</button>`);
  $("sh").scrollTop=0;
}
/* ---- Installieren ---- */
const IPHN=/iPhone|iPod/.test(UA),SAFARI=IOS&&!/CriOS|FxiOS|EdgiOS/.test(UA);
function installGo(){
  if(IP){const p=IP;IP=null;try{p.prompt();Promise.resolve(p.userChoice).then(c=>{if(c&&c.outcome==="accepted")ibOff();else ibShow()},()=>{})}catch(e){}ibShow();return}
  const S1=(l)=>`<ol class="stps">${l.map(x=>`<li><span>${x}</span></li>`).join("")}</ol>`;
  if(IOS){
    /* Die installierte App hat auf dem iPhone einen eigenen Speicher. Die Adresse nimmt deshalb alle Listen mit. */
    sheet(`<h2>So kommt die App auf dein ${IPHN?"iPhone":"iPad"}</h2>${S1([`Tippe ${SAFARI&&IPHN?"unten":"oben"} auf Teilen ${IC.ios}. Siehst du es nicht, tippe erst auf „···“.`,"Wähle „Zum Home-Bildschirm“.","Tippe auf „Hinzufügen“."])}<p class="hint">Apple erlaubt Web-Apps keinen direkten Installieren-Knopf. Deine Listen kommen mit, solange dieses Fenster offen ist.</p><button class="fin m0" id="ok">Fertig</button>`);
    if(L)try{history.replaceState(history.state,"",moveUrl())}catch(e){}
  }else sheet(`<h2>Als App installieren</h2>${S1(["Öffne oben rechts das Menü deines Browsers (drei Punkte).","Wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.","Bestätige mit „Installieren“."])}<p class="hint">Schon installiert? Dann findest du Trolley Captain bei deinen Apps.</p><button class="fin m0" id="ok">Fertig</button>`);
}
/* Banner zum Installieren. Android: echter Installations-Dialog, iPhone: Anleitung. Nie in der installierten App. */
let IP=null;
if(IOS&&!STANDALONE){const m=document.querySelector("link[rel=manifest]");if(m)m.remove()} /* sonst startet iOS mit start_url und die Listen in der Adresse gehen verloren */
function ibShow(){
  const sik=IOS&&!STANDALONE&&!!L; /* auf dem iPhone mit Liste steht stattdessen die Karte „Liste sichern“ */
  $("ib").hidden=sik||LS.get(SK.banner)==="1"||STANDALONE||!(IOS||ANDROID||IP);
  $("sik").hidden=!sik||sikOk();
  $("sikt").textContent=(SAFARI?"Safari":"Dein Browser")+" kann sie löschen, wenn du die Seite sieben Tage nicht öffnest.";
}
/* ---- Liste sichern (iPhone ohne installierte App) ----
   Gesichert ist, wer sich den Link zu allen Listen geschickt hat. Kommt eine Liste dazu, erscheint die Karte wieder.
   Das x schließt sie für sieben Tage. */
const sikRead=()=>{const j=LS.json(SK.gesichert);return{l:isObj(j)&&Array.isArray(j.l)?j.l:[],t:isObj(j)?cts(j.t):0}};
const sikOk=()=>{const g=sikRead();return now()-g.t<CFG.frist.sichern||lists().every(e=>g.l.includes(e.k))};
const sikSet=o=>{LS.set(SK.gesichert,{...sikRead(),...o});ibShow()};
$("sik").onclick=async e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.id==="sikx")sikSet({t:now()});
  if(b.id==="siki")installGo();
  if(b.id==="sikl"){const l=lists().map(e=>e.k);if(await shareLink(moveUrl(),"Meine Einkaufslisten"))sikSet({l})}
};
const ibOff=()=>{LS.set(SK.banner,"1");ibShow()};
addEventListener("beforeinstallprompt",e=>{e.preventDefault();IP=e;ibShow()});
addEventListener("appinstalled",()=>{IP=null;ibOff()});
$("ib").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.id==="ibx"){ibOff();if(L)toast("Du findest „Als App installieren“ weiter in den Einstellungen",MITTEL);return}
  if(b.id==="ibi")installGo();
};
$("gear").onclick=menuSheet;
Object.assign(TAP,{
  mn(){nameSheet(menuSheet)},mv:moveSheet,mvl(){shareLink(moveUrl(),"Meine Einkaufslisten")},
  inst(){closeSheet();setTimeout(installGo,80)},ab:aboutSheet,abk:aboutSheet,abd:privacySheet,
});
