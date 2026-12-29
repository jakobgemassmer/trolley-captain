/* Fenster: Personen, Name, Einladen, Zugang erneuern, Verlassen und Löschen */
/* ---- Personen und Teilen ---- */
const ago=t=>{const d=Math.floor((new Date(now()).setHours(0,0,0,0)-new Date(t).setHours(0,0,0,0))/TAG);return d<=0?"heute aktiv":d===1?"gestern aktiv":"zuletzt vor "+d+" Tagen aktiv"};
function pplSheet(){
  if(!L)return;
  const e=entry(CK),o=others(S,e),us=new Set();
  sheet(`<h2>${esc(lname(e))}</h2><p class="hint">Diese Personen sehen und ändern die Liste. Alle Einträge und Namen sind verschlüsselt.</p>`
    +`<div class="lr">${av(ME,us)}<span class="lt"><b>${esc(ME||"Du")}</b><small>${ME?"Du":"Noch kein Name"}</small></span><button class="gb2" id="nmb">${ME?"Ändern":"Eintragen"}</button></div>`
    +o.map(p=>`<div class="lr">${av(p.n,us)}<span class="lt"><b>${esc(p.n||"Ohne Namen")}</b><small>${ago(p.t)}</small></span></div>`).join("")
    +`<button class="add2 ab" id="gqr">+ Person einladen</button>`+zeile("rnw",IM.key,"Zugang erneuern","Alte Links und QR-Codes gelten nicht mehr")+zeile("gx",IM.out,"Liste verlassen","Nur auf diesem Gerät. Die anderen behalten sie.")+zeile("dl",IM.del,"Liste für alle löschen","Endgültig, bei allen Personen","rot"));
}
let NMT=null;
/* Einmalige Frage nach dem Namen, beim ersten Teilen oder Beitreten. next = womit es danach weitergeht */
function nameSheet(next,join){
  NMT=next;
  sheet(`<h2>Wie heißt du?</h2><p class="hint">${join?"Diese Liste ist geteilt. ":""}So sehen die anderen, wer auf der Liste ist. Dein Name gilt für alle deine Listen.</p><input class="fi" id="nmi" value="${esc(ME||"")}" placeholder="Dein Name" maxlength="${LIM.pname}" autocomplete="given-name" autocapitalize="words" enterkeyhint="done" aria-label="Dein Name"><button class="fin" id="nmk">${ME?"Speichern":"Weiter"}</button>${ME?"":`<button class="skip" id="nms">Ohne Namen weiter</button>`}`);
  $("nmi").focus();
}
function nameGo(skip){
  const n=skip?"":cstr($("nmi").value,LIM.pname);if(!skip&&!n){$("nmi").focus();return toast("Gib deinen Namen ein")}
  ME=n;LS.set(SK.name,n);
  ASK=false;const e=entry(CK);if(e&&L&&beat(S,e)){save();render()}
  flushOthers();const f=NMT;NMT=null;(f||closeSheet)();
}
function joined(l){
  const n=l.filter(Boolean);
  toast(n.length?und(n)+(n.length>1?" sind":" ist")+" jetzt dabei":"Ein neues Gerät ist jetzt dabei",MITTEL);
  if(qrOn)pplSheet();
}
/* Der Code liegt nur im Adress-Fragment (wird nie an einen Server gesendet) */
function qrSheet(){
  if(!L)return;
  let svg="";try{svg=qrSvg(secUrl())}catch(e){}
  sheet(`<h2>Person einladen</h2><p class="hint">Mit der Handykamera scannen oder den Link direkt an die Person schicken. Geteilt wird nur „${esc(lname(entry(CK)))}“.</p>`+(svg
    ?`<div class="qrbox">${svg}</div>`
    :`<p class="hint warn">Der Code ist zu lang für einen QR-Code.</p>`)
    +`<button class="add2 wi" id="lks">${IC.link}Link senden</button><p class="hint sm">Code und Link sind der Schlüssel zur Liste: Wer sie hat, kann mitlesen und ändern. Der Code wird nach 60 Sekunden ausgeblendet.</p><button class="fin" id="qok">Fertig</button>`);
  if(svg){qrOn=true;qt=setTimeout(closeSheet,CFG.takt.qr)}
}
/* Gibt zurück, ob der Link wirklich verschickt oder kopiert wurde */
async function shareLink(url=secUrl(),title="Einkaufsliste „"+lname(entry(CK))+"“"){
  if(navigator.share){try{await navigator.share({title,text:title,url});return true}catch(e){if(e&&e.name==="AbortError")return false}}
  try{await navigator.clipboard.writeText(url);toast("Link kopiert",MITTEL);return true}catch(e){toast("Der Link konnte nicht kopiert werden");return false}
}
function renewSheet(){
  const e=entry(CK),nm=others(S,e).map(p=>p.n||"Ohne Namen");
  sheet(`<h2>Zugang zu „${esc(lname(e))}“ erneuern?</h2><p class="hint">Der alte Link und QR-Code gelten danach nicht mehr. Produkte, Geschäfte und Gänge bleiben. ${nm.length?`${esc(und(nm))} ${nm.length>1?"brauchen":"braucht"} eine neue Einladung.`:"Alle anderen brauchen eine neue Einladung."}</p>`
    +`<button class="fin m0" id="rnz">Zugang erneuern</button><button class="skip" id="qok">Abbrechen</button>`);
}
function leaveSheet(){
  sheet(`<h2>„${esc(lname(entry(CK)))}“ verlassen?</h2><p class="hint warn">Die Liste verschwindet von diesem Gerät. Ohne QR-Code oder Link von jemandem, der sie noch hat, kommst du nicht mehr hinein.</p>`
    +`<button class="fin m0" id="qok">Abbrechen</button><button class="del" id="lvk">Ja, Liste verlassen</button>`);
}
function deleteSheet(){
  const e=entry(CK),o=others(S,e),nm=o.filter(p=>p.n).map(p=>p.n);
  const w=o.length?"auch bei "+(nm.length===o.length&&nm.length<4?und(nm):"allen anderen Personen"):"auch auf allen anderen Geräten";
  sheet(`<h2>„${esc(lname(e))}“ für alle löschen?</h2><p class="hint warn">Bist du sicher? Die Liste wird mit allen Produkten und Geschäften komplett gelöscht, ${esc(w)}. Das lässt sich nicht rückgängig machen.</p>`
    +`<button class="fin m0" id="qok">Abbrechen</button><button class="del" id="dlk">Ja, für alle löschen</button>`);
}
$("shr").onclick=()=>{if(!L)return;if(ME===null)nameSheet(pplSheet);else pplSheet()};
Object.assign(TAP,{
  nmb(){nameSheet(pplSheet)},nmk(){nameGo()},nms(){nameGo(true)},gqr:qrSheet,lks(){shareLink()},
  rnw:renewSheet,rnz:renew,gx:leaveSheet,lvk:leaveList,dl:deleteSheet,dlk:deleteList,
});
ENTER.nmi=TAP.nmk;
