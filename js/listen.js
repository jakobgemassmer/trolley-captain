/* Listen öffnen, verlassen, für alle löschen, Zugang erneuern und aus Links übernehmen */
/* Adresse zeigt immer auf die offene Liste, damit Neuladen und Lesezeichen funktionieren */
const setHash=()=>{try{history.replaceState(history.state,"",location.pathname+location.search+(L?"#secret="+L.sec:""))}catch(e){}};
const secUrl=()=>location.origin+location.pathname+"#secret="+L.sec;
/* ---- Alle Listen auf ein neues Handy mitnehmen ---- */
const moveUrl=()=>{const s=[L.sec,...lists().map(e=>e.sec).filter(x=>x!==L.sec)];return location.origin+location.pathname+"#secret="+s[0]+(s.length>1?"&also="+s.slice(1).join("."):"")};
let JN=false;
/* Liste öffnen. Unbekannte Geheimnisse kommen als weitere Liste dazu, vorhandene Listen bleiben unberührt.
   o.S = Startinhalt einer neuen Liste, o.name = Name, o.join = von jemandem geteilt */
async function openList(sec,o={}){
  const t=++OT;
  let d;try{d=await derive(sec)}catch(e){toast("Link ungültig");return false}
  if(t!==OT)return false;
  if(L&&L.sec===sec){setHash();return true}
  let e=LX.l.find(x=>x.sec===sec);const add=!e;
  if(add&&LX.l.length>=LIM.lists){toast("Höchstens "+LIM.lists+" Listen");return false}
  RT.bye({L,S,SY});clearTimeout(kt);toastOff();
  const k=add?uid()+uid():e.k;
  lxDo(x=>{if(add)x.l.push({k,sec,n:o.name||"",nt:o.name?now():0,me:uid()+uid()});x.cur=k});
  if(!entry(k))return false;
  L={sec,id:d.id,key:d.key,k};
  if(CK!==k){S=add&&o.S?o.S:load(k);SY=loadSY(k);CK=k}
  busy=false;again=false;net="";ce=null;EX=null;HOLD.clear();RD=false;JN=!!(add&&o.join);ASK=JN&&ME===null;
  save(true);setHash();
  document.body.classList.remove("st");
  render();window.scrollTo(0,0);sync();RT.open();ibShow();obShow();coachList();
  if(ASK)nameSheet(closeSheet,true);
  return true;
}
/* Link oder Code öffnen: die erste Liste zeigen, weitere nur ergänzen */
async function openLink(t){
  const [s,...also]=parseSecrets(t);if(!s)return false;
  const known=LX.l.some(e=>e.sec===s),n=addLists(also);
  const ok=await openList(s,{join:!known&&!n});
  if(ok&&n)toast((known?n:n+1)+(known&&n===1?" Liste":" Listen")+" übernommen",MITTEL);
  return ok;
}
/* Listen aus einem Link ergänzen, ohne sie zu öffnen. Namen und Zahlen werden nachgeladen. */
function addLists(secs){
  const neu=secs.filter(x=>!LX.l.some(e=>e.sec===x)).slice(0,Math.max(0,LIM.lists-LX.l.length));
  if(neu.length)lxDo(x=>neu.forEach(sec=>x.l.push({k:uid()+uid(),sec,n:"",nt:0,me:uid()+uid()})));
  neu.forEach(sec=>peek(LX.l.find(e=>e.sec===sec)));return neu.length;
}
function joinGo(t){
  const l=parseSecrets(t),has=l.length===1&&LX.l.some(e=>e.sec===l[0]);closeSheet();
  openLink(t).then(ok=>{if(ok&&has)toast("„"+lname(entry(CK))+"“ hast du schon")});
}
/* Geschäfte und gelernte Gänge in eine neue Liste übernehmen, auf Wunsch samt Produkten. Alles mit neuen Kennungen,
   damit der Server die Listen nicht miteinander verknüpfen kann. */
function copyStores(S,items){
  const m={},lt={},t=now(),stores=S.stores.map(s=>{const id=m[s.id]=uid();return{...s,id,aisles:s.aisles.map(a=>({...a})),t,nt:t,at:t}}),learn={};
  Object.keys(S.learn).forEach(k=>{const p=k.indexOf("|"),id=m[k.slice(0,p)];if(id){learn[id+k.slice(p)]=S.learn[k];lt[id]=t}});
  const way={};Object.keys(S.way).forEach(id=>{if(m[id])way[m[id]]=S.way[id]});
  return fin({v:4,stores,learn,lt,way,sel:m[S.sel],view:m[S.view]||"all",hist:items?S.hist:{},
    items:(items||[]).filter(i=>!i.x).map(i=>({...i,id:uid()+uid(),s:m[i.s]||stores[0].id}))});
}
async function leaveList(){
  const e=entry(CK);if(!L||!e)return;
  clearTimeout(kt);
  const m=S.ppl[e.me];if(m){m.x=1;touch(m)}
  RT.bye({L,S,SY});
  await dropList(e.k);
}
/* Liste nur von diesem Gerät entfernen, danach next oder die erste andere Liste zeigen */
async function dropList(k,next){
  lxDo(x=>{x.l=x.l.filter(z=>z.k!==k)});
  LS.del(KS(k),YS(k),...(k?[]:[SK.alt]));
  if(CK!==k)return;
  L=null;CK=null;S=fin({});SY=newSY();net="";busy=false;EX=null;HOLD.clear();WK.end();JN=ASK=false;
  closeSheet();
  if(lists().length){await openList(next||lists()[0].sec);return}
  setHash();render();document.body.classList.add("st");ibShow();
}
/* ---- Liste für alle löschen ----
   Die App darf auf dem Server nichts löschen, nur als gelöscht markieren. Deshalb:
   1. Vermerk in der Zeile "mlist" (x:1). Ab jetzt lädt kein Gerät mehr etwas hoch.
   2. Alle anderen Zeilen mit leerem Inhalt überschreiben, danach Vermerk x:2. Bricht das ab, macht das nächste Gerät weiter.
   3. Jedes Gerät, das den Vermerk sieht, entfernt die Liste bei sich. Nach 30 Tagen räumt aufraeumen() in der Datenbank die leeren Zeilen weg.
   Der Vermerk selbst bleibt, sonst könnte ein lange unbenutztes Gerät die Liste wiederbeleben. */
async function deleted(l){
  const j=await rows(l,"select=id,data&id=eq.mlist");let o=null;try{o=await unseal("mlist",j[0].data,l)}catch(e){}
  return isObj(o)&&o.x?{x:o.x,zugang:!!o.r}:null;
}
/* zugang: Nicht gelöscht, sondern der Zugang wurde erneuert. Das sagt die App den anderen dann auch so. */
const mark=(l,x,zugang)=>{const t=now()+x;return post(l,[["mlist",{v:1,x,t,...(zugang?{r:1}:{})},t,false]])};
const BLANK={i:{n:"x",a:"",s:"",d:0,x:1,q:""},s:{name:"x",f:0,al:[],x:1},l:{x:1},p:{n:"",x:1},m:{n:""}};
async function wipe(l,zugang){
  const done={};
  /* Mehrere Runden, falls ein anderes Gerät genau jetzt noch etwas hochgeladen hat */
  for(let n=0;n<5;n++){
    const all=await rows(l,"select=id,t&order=id.asc");
    const w=all.filter(r=>r.id!=="mlist"&&done[r.id]!==Number(r.t)).map(r=>{const t=newer(Number(r.t));return[r.id,{...BLANK[r.id[0]],t},t,true]});
    if(!w.length)return mark(l,2,zugang);
    for(let x=0;x<w.length;x+=CFG.server.paket)await post(l,w.slice(x,x+CFG.server.paket));
    w.forEach(([id,,t])=>{done[id]=t});
  }
  throw{status:0};
}
/* Vermerk ist gesetzt: Inhalte auf dem Server leeren, dann die Liste hier entfernen */
async function finishDelete(l,g,own,next){
  const open=()=>L===l,e=entry(l.k),n=lname(e);
  if(open()){busy=true;clearTimeout(kt)}
  try{if(g.x<2)await wipe(l,g.zugang)}catch(e){if(open()){busy=false;net="off";stat()}if(own===true)toast("„"+n+"“ ist gelöscht. Der Rest wird erledigt, sobald du wieder Netz hast.",LANG);return}
  if(open()){if(own)RT.ping();RT.close()}
  const rest=own||!e||e.weg?0:retten(l,e,g.zugang);
  await dropList(l.k,next);
  if(rest)restSheet();
  else if(own!=="still")toast("„"+n+"“ "+(own?"ist für alle gelöscht":g.zugang?"hat einen neuen Zugang. Lass dich neu einladen.":"wurde für alle gelöscht"),LANG);
}
/* ---- Ungesendetes retten ----
   Hat jemand die Liste gelöscht oder den Zugang erneuert, während hier ohne Netz etwas notiert wurde, legt die App es zur Seite
   und fragt nach (restSheet). Es bleibt liegen, bis man es übernimmt oder verwirft. Gibt die Zahl der Einträge zurück. */
const restRead=()=>{const j=LS.json(SK.gerettet);return(Array.isArray(j)?j:[]).filter(isObj)};
function retten(l,e,zugang){
  const offen=l.k===CK,von=offen?S:load(l.k),y=offen?SY:loadSY(l.k),alle=restRead();
  const items=von.items.filter(i=>!i.x&&!i.d&&!(y.k["i"+i.id]>=i.t));
  if(!items.length||alle.some(r=>r.k===e.k))return items.length;
  LS.set(SK.gerettet,[...alle,{k:e.k,n:lname(e),zugang:zugang?1:0,S:{...von,items,hist:{},ppl:{}}}]);REST=true;
  return items.length;
}
/* Warten, bis ein laufender Abgleich fertig ist */
const idle=async()=>{for(let n=0;busy&&n<150;n++)await new Promise(f=>setTimeout(f,100))};
async function deleteList(){
  const l=L,b=$("dlk");if(!l||!entry(CK))return;
  if(b){b.disabled=true;b.textContent="Wird gelöscht …"}
  clearTimeout(kt);
  await idle();if(L!==l)return;
  const no=()=>{closeSheet();toast("Keine Verbindung. Die Liste wurde nicht gelöscht.",LANG)};
  if(busy)return no();
  busy=true;
  try{await mark(l,1)}catch(e){busy=false;if(L===l)no();return}
  lxDo(x=>{const o=x.l.find(z=>z.k===l.k);if(o)o.weg=1});
  await finishDelete(l,{x:1},true);
}
/* ---- Zugang erneuern ----
   Wer den Schlüssel hat, behält ihn. Aussperren geht deshalb nur so: gleicher Inhalt in einer neuen Liste mit neuem Schlüssel,
   dann die alte für alle löschen. Erst wenn die neue auf dem Server liegt, wird die alte gelöscht. */
async function renew(){
  const l=L,e=entry(CK),b=$("rnz");if(!l||!e)return;
  if(b){b.disabled=true;b.textContent="Wird erneuert …"}
  const no=t=>{if(L===l){closeSheet();toast(t,LANG)}};
  if(LX.l.length>=LIM.lists)return no("Höchstens "+LIM.lists+" Listen. Verlasse erst eine andere.");
  /* Alles von den anderen holen, bevor kopiert wird */
  await idle();await sync();if(L!==l)return;
  if(net!=="ok"||outbox({L,S,SY}).length)return no("Keine Verbindung. Der Zugang ist noch der alte.");
  const sec=newSec(),d=await derive(sec),k=uid()+uid(),c={L:{sec,k,id:d.id,key:d.key},S:copyStores(S,S.items),SY:newSY()};
  lxDo(x=>x.l.splice(x.l.findIndex(z=>z.k===e.k)+1,0,{k,sec,n:e.n,nt:now(),me:uid()+uid()}));
  try{LS.set(KS(k),c.S);await push(c)}
  catch(x){await dropList(k);return no("Keine Verbindung. Der Zugang ist noch der alte.")}
  lxDo(x=>{const o=x.l.find(z=>z.k===e.k);if(o)o.rm=1});
  closeSheet();clearTimeout(kt);const ok=await retire(e,sec);
  if(CK!==k)await openList(sec);
  toast(ok?"Zugang erneuert. Lade die anderen jetzt neu ein.":"Der neue Zugang steht. Der alte wird gesperrt, sobald du wieder Netz hast.",LANG);
}
/* Alte Fassung nach dem Erneuern für alle löschen. Klappt es nicht, versucht flushOthers() es später erneut. */
async function retire(e,next){
  try{
    let l=L;if(e.k!==CK){const d=await derive(e.sec);l={sec:e.sec,k:e.k,id:d.id,key:d.key}}
    const g=await deleted(l);
    if(!g)await mark(l,1,true);
    await finishDelete(l,g||{x:1,zugang:true},"still",next);return !entry(e.k);
  }catch(x){return false}
}
