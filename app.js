const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Math.random().toString(36).slice(2,9);
const UA=navigator.userAgent||"";
const IOS=/iPhone|iPad|iPod/.test(UA)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const ANDROID=/Android/.test(UA);
const STANDALONE=!!((window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone);
document.body.classList.toggle("ios",IOS);document.body.classList.toggle("android",ANDROID);document.body.classList.toggle("app",STANDALONE);
/* ---- Katalog: Produkte, Gänge, Geschäfte und Emojis aus daten/katalog.json ---- */
let CAT={s:[],a:[]},CX={ex:new Map(),kw:[],sug:[],st:new Map(),dkw:{},emo:[]};
const nst=s=>String(s).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]/g,"");
const stem=t=>t.length>4?t.replace(/(en|er|n|e|s)$/,""):t;
function catSet(c){
  const ex=new Map(),kw=[],st=new Map(),dkw={};
  const word=(t,a)=>{const k=t.toLowerCase();if(!ex.has(k))ex.set(k,a);if(k.length>=3&&/^[a-zäöüß]+$/.test(k))kw.push([k,stem(k),a])};
  c.produkte.forEach(([t,a])=>word(t,a));
  Object.keys(c.stichwoerter).forEach(a=>c.stichwoerter[a].split(" ").forEach(t=>word(t,a)));
  c.geschaefte.forEach(e=>[e[0],...e.slice(2)].forEach(n=>{const k=nst(n);if(!st.has(k))st.set(k,e)}));
  c.gaenge.forEach(x=>{dkw[x[0]]=x[3].split(" ").filter(Boolean)});
  KNOWN=ex;CAT={s:c.geschaefte,a:c.gaenge};CX={ex,kw,st,dkw,emo:c.emojis,sug:c.produkte.map(x=>x[0])};
}
/* Kommt aus dem Offline-Speicher, beim allerersten Besuch aus dem Netz */
async function catLoad(){
  if(CAT.a.length)return;
  try{const r=await fetch("daten/katalog.json");if(!r.ok)return;catSet(await r.json());render();obShow()}catch(e){}
}
/* Standard-Gang laut Katalog (Gang-Kennung wie in default_aisles) oder "" */
function catAisle(n){
  const k=n.toLowerCase().trim();if(CX.ex.has(k))return CX.ex.get(k);
  const toks=k.replace(/\([^)]*\)/g," ").split(/[^a-zäöüß]+/).filter(Boolean);
  if(toks.some(t=>t==="tk"||t.startsWith("tiefkühl")||t==="gefroren"))return "tk";
  let best="",bs=0;
  toks.forEach(t=>{
    const b=stem(t);
    if(CX.ex.has(t)&&3*t.length+1>bs){bs=3*t.length+1;best=CX.ex.get(t)}
    CX.kw.forEach(([w,wb,a])=>{
      const sc=(t===w||b===wb)?3*w.length:(t.endsWith(w)||(wb.length>=3&&b.endsWith(wb)))?2*w.length:t.startsWith(w)?0.9*w.length:0;
      if(sc>bs){bs=sc;best=a}
    });
  });
  return best;
}
/* Standard-Gang auf die Gänge eines Geschäfts abbilden: gleiche Kennung, sonst passender Name */
function mapAisle(s,a){
  if(!a)return "";if(has(s,a))return a;
  const w=CX.dkw[a]||[],nm=x=>splitName(x.name)[1].toLowerCase();
  const f=s.aisles.find(x=>w.some(k=>nm(x).startsWith(k)))||s.aisles.find(x=>w.some(k=>nm(x).includes(k)));
  return f?f.id:"";
}
const defA=()=>CAT.a.map(([id,e,n])=>({id,name:(e?e+" ":"")+n}));
/* Ersatz, solange noch keine Geschäfte gewählt sind (z. B. ohne Internet beim ersten Start) */
const mkSt=()=>[{id:"sm",name:"Supermarkt",s:0,aisles:[],t:0}];
const storeCat=n=>CX.st.get(nst(n))||null;
function emoSug(text){const t=text.toLowerCase(),pos=k=>Math.min(...k.split(" ").filter(Boolean).map(w=>{const i=t.indexOf(w);return i<0?1e9:i}));return CX.emo.map(([e,k],x)=>[pos(k),x,e]).filter(x=>x[0]<1e9).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2])}
const K="tc-v1";
function hbump(h,n,c=1){n=clean(n);const k=n.toLowerCase();if(!k||k==="__proto__")return;h[k]=[n,(h[k]?h[k][1]:0)+c];const ks=Object.keys(h).filter(x=>x!==k);if(ks.length>400){ks.sort((a,b)=>h[a][1]-h[b][1]);ks.slice(0,50).forEach(x=>delete h[x])}}
let S=fin({}),ce=null,qrOn=false,qt=null;
/* Jede Liste hat eigene Speicherschlüssel. Die erste (vor der Mehrlisten-Version angelegte) behält die alten. */
const KS=k=>K+(k?"."+k:""),YS=k=>"tc-sy"+(k?"."+k:"");
function load(k){
  let j=null;try{j=JSON.parse(localStorage.getItem(KS(k)))}catch(e){}
  if(!isObj(j))j={};
  try{return fin(migrate(j))}catch(e){return fin({})}
}
function migrate(j){
  if(!Array.isArray(j.items))j.items=[];
  if(!Array.isArray(j.stores))j.stores=mkSt();
  if(!j.v||j.v<4){
    const ga=Array.isArray(j.aisles)?j.aisles:defA();
    j.stores.forEach(s=>{s.aisles=s.s?ga.map(a=>({...a})):[]});
    const L=isObj(j.learn)?j.learn:{};j.learn={};
    Object.keys(L).forEach(k=>j.stores.forEach(s=>{if(s.s)j.learn[s.id+"|"+k]=L[k]}));
    delete j.aisles;j.v=4;
  }
  return j;
}
function fin(j){
  const R={v:4,items:[],stores:[],learn:{},lt:{},hist:{},gone:{},ppl:{},way:{},ob:j.ob?1:0},seenS=new Set();
  if(isObj(j.ppl))Object.keys(j.ppl).slice(0,LIM.ppl).forEach(k=>{const p=j.ppl[k];if(k!=="__proto__"&&cid(k)&&isObj(p))R.ppl[k]={n:cstr(p.n,LIM.pname),t:cts(p.t),...(p.x?{x:1}:{})}});
  if(isObj(j.gone))Object.keys(j.gone).slice(0,200).forEach(k=>{const id=cid(k),t=cts(j.gone[k]);if(id&&id!=="__proto__")R.gone[id]=t});
  (Array.isArray(j.stores)?j.stores:[]).slice(0,LIM.stores).forEach(s=>{
    if(!isObj(s))return;const id=cid(s.id),name=cstr(s.name,LIM.sname);
    if(!id||!name||seenS.has(id))return;seenS.add(id);
    const seenA=new Set(),aisles=[];
    (Array.isArray(s.aisles)?s.aisles:[]).slice(0,LIM.aisles).forEach(a=>{
      if(!isObj(a))return;const aid=cid(a.id),an=cstr(a.name,LIM.aname);
      if(aid&&an&&!seenA.has(aid)){seenA.add(aid);aisles.push({id:aid,name:an})}});
    R.stores.push({id,name,s:s.s?1:0,aisles,t:cts(s.t)});
  });
  if(!R.stores.length)R.stores=mkSt();
  /* Löschvermerke zuletzt: Passt nicht alles hinein, fallen zuerst sie weg */
  const all=(Array.isArray(j.items)?j.items:[]).filter(isObj);
  all.filter(i=>!i.x).concat(all.filter(i=>i.x)).slice(0,LIM.items).forEach(i=>{
    const id=cid(i.id),n=cstr(i.n,LIM.name);if(!id||!n)return;
    const it={id,n,a:i.a?cid(i.a):"",s:i.s?cid(i.s):"",d:i.d?true:false,t:cts(i.t)};
    if(i.x)it.x=1;const q=cstr(i.q,LIM.q),o=cstr(i.o,LIM.note);if(q)it.q=q;if(o)it.o=o;R.items.push(it);
  });
  if(isObj(j.learn))Object.keys(j.learn).slice(0,LIM.learn).forEach(k=>{
    if(k==="__proto__"||k.length>200||k.indexOf("|")<1)return;const e=j.learn[k],v=cid(Array.isArray(e)?e[0]:e);if(v)R.learn[k]=[v,Array.isArray(e)?cts(e[1]):0]});
  if(isObj(j.lt))R.stores.forEach(s=>{const t=cts(j.lt[s.id]);if(t)R.lt[s.id]=t});
  if(isObj(j.hist))Object.keys(j.hist).slice(0,LIM.hist).forEach(k=>{
    const e=j.hist[k];if(k==="__proto__"||!Array.isArray(e))return;
    const n=cstr(e[0],LIM.name),c=Math.min(Math.max(Math.floor(Number(e[1]))||1,1),1e6);if(n)hbump(R.hist,n,c)});
  else R.items.forEach(i=>hbump(R.hist,i.n));
  if(isObj(j.way))R.stores.forEach(s=>{const w=j.way[s.id],ids=x=>(Array.isArray(x)?x:[]).map(cid).filter(Boolean).slice(0,LIM.aisles);
    if(isObj(w))R.way[s.id]={c:ids(w.c),ct:cts(w.ct),l:(Array.isArray(w.l)?w.l:[]).slice(-5).map(ids),no:cstr(w.no,1200)}});
  const sd=R.stores.some(s=>s.id===j.sel);R.sel=sd?j.sel:(R.stores[0]?R.stores[0].id:"");
  R.view=(j.view==="all"||R.stores.some(s=>s.id===j.view))?j.view:"all";
  return R;
}
const now=()=>Date.now();
/* Neuer Zeitstempel für eine Änderung: immer neuer als der alte, auch wenn die Uhr eines anderen Handys vorgeht */
const newer=t=>Math.max(now(),(t||0)+1),touch=o=>{o.t=newer(o.t)};
/* Anfrage an den Server. Bricht nach zehn Sekunden ab, sonst würde eine hängende Verbindung den Abgleich blockieren. */
const req=(u,o={})=>fetch(u,{...o,signal:AbortSignal.timeout(10000)});
/* ---- Supabase: Ende-zu-Ende-verschlüsselte Synchronisation ---- */
const SB="https://imveeijdkunumxcuqlfj.supabase.co",WSB="wss://imveeijdkunumxcuqlfj.supabase.co";
const KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImltdmVlaWpka3VudW14Y3VxbGZqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyMzg0NjIsImV4cCI6MjExMTgxNDQ2Mn0.ANSVbFLaPQYpoujASgIO4-kgBSR-UwE6FqGEl0uNImw";
/* SY = Gedächtnis des Abgleichs: cur = bis wann geladen, k = zuletzt abgeglichener Stand je Zeile, v = Fassung */
const newSY=()=>({v:2,cur:"",k:{}});
let L=null,SY=newSY(),CK=null,net="",busy=false,again=false,kt,purged=false,OT=0,OKT=0;
function loadSY(k){
  const R=newSY();
  try{const y=JSON.parse(localStorage.getItem(YS(k)));if(isObj(y)&&typeof y.cur==="string"&&y.cur.length<=40&&isObj(y.k)){R.cur=y.cur;R.v=y.v===2?2:1;Object.keys(y.k).slice(0,6000).forEach(x=>{if(x!=="__proto__"&&/^[ismpl][A-Za-z0-9_-]{1,23}$/.test(x)&&Number.isFinite(y.k[x]))R.k[x]=y.k[x]})}}catch(e){}
  return R;
}
/* ---- Verzeichnis der Listen auf diesem Gerät ----
   Eintrag: k = Speicherschlüssel, sec = Geheimnis, n/nt = Name und Zeitstempel, me = eigene Kennung in dieser Liste
   (je Liste verschieden, damit der Server Listen nicht miteinander verknüpfen kann).
   rm = Zugang wurde erneuert, diese alte Fassung muss noch gelöscht werden.
   Vor jeder Änderung wird neu gelesen, damit ein zweiter Tab keine Liste überschreibt. */
const LXK="tc-lists";
function lxRead(){
  let j=null;try{j=JSON.parse(localStorage.getItem(LXK))}catch(e){}
  const R={cur:"",l:[]};
  if(isObj(j)&&Array.isArray(j.l)){
    j.l.slice(0,LIM.lists).forEach(e=>{
      if(!isObj(e)||typeof e.sec!=="string"||!SEC.test(e.sec)||typeof e.k!=="string"||!/^[a-z0-9]{0,20}$/.test(e.k)||R.l.some(x=>x.k===e.k||x.sec===e.sec))return;
      R.l.push({k:e.k,sec:e.sec,n:cstr(e.n,LIM.lname),nt:cts(e.nt),me:cid(e.me)||uid()+uid(),...(e.rm?{rm:1}:{})})});
    R.cur=typeof j.cur==="string"?j.cur:"";
  }
  return R;
}
function lxDo(fn){LX=lxRead();fn(LX);try{localStorage.setItem(LXK,JSON.stringify(LX));return true}catch(e){toast("Speichern nicht möglich");return false}}
let LX=lxRead(),NEWVER=false,CNEW=false;
if(!LX.l.length){
  let s0="";try{s0=localStorage.getItem("tc-secret")||""}catch(e){}
  if(SEC.test(s0)){lxDo(x=>{x.l.push({k:"",sec:s0,n:"",nt:0,me:uid()+uid()});x.cur=""});NEWVER=true}
}
const lists=()=>LX.l.filter(e=>!e.rm);
const entry=k=>LX.l.find(e=>e.k===k)||null;
const lname=e=>e&&e.n||"Einkaufsliste";
let ME=null;try{ME=localStorage.getItem("tc-me");if(ME!==null)ME=cstr(ME,LIM.pname)}catch(e){}
{const e=lists().find(e=>e.k===LX.cur)||lists()[0];if(e){CK=e.k;S=load(CK);SY=loadSY(CK)}}
const saveSY=c=>{if(entry(c.L.k))try{localStorage.setItem(YS(c.L.k),JSON.stringify(c.SY))}catch(e){}};
function save(clean){
  if(CK===null)return;
  /* Löschvermerke nach 30 Tagen vergessen, aber erst wenn der Server sie hat */
  const lim=now()-30*864e5;
  S.items=S.items.filter(i=>!i.x||i.t>lim||!(SY.k["i"+i.id]>=i.t));
  try{localStorage.setItem(KS(CK),JSON.stringify(S))}catch(e){toast("Speichern nicht möglich")}
  if(!clean){again=true;if(L){clearTimeout(kt);kt=setTimeout(sync,800)}}
}
/* Stand des Abgleichs: Wolke = alles angekommen, Wolke mit rotem X = nicht. Tippen erklärt es. */
const NET={full:"Die Liste ist voll. Leere erledigte Produkte, dann geht es weiter.",ok:"Alles gespeichert und für alle aktuell",off:"Keine Verbindung. Deine Änderungen werden automatisch nachgereicht.",deny:"Der Zugriff auf diese Liste wurde abgelehnt",bad:"Der Abgleich hat nicht geklappt. Deine Änderungen bleiben auf diesem Gerät gespeichert."};
const WHY={off:"Kein Netz",full:"Liste ist voll",deny:"Kein Zugriff",bad:"Fehler beim Abgleich"};
function stat(){
  const v=vis(),d=v.filter(i=>i.d).length;
  /* Wartet etwas auf den Abgleich, steht das im Klartext da */
  const w=L&&net&&net!=="ok"?outbox({L,S,SY}).filter(x=>/^(i|s|mname)/.test(x[0])).length:0;
  $("sb1").textContent=w?"":v.length?d+" von "+v.length+" im Wagen":"Bereit zum Planen";
  $("sb2").textContent=w?WHY[net]+", "+w+(w===1?" Änderung wartet":" Änderungen warten"):"";
  $("wk").hidden=!WK.s;const c=$("cl");c.hidden=!net;c.classList.toggle("bad",!!net&&net!=="ok");c.setAttribute("aria-label",NET[net]||"");
}
const u8=s=>new TextEncoder().encode(s);
const b64u=a=>{let t="";a.forEach(c=>t+=String.fromCharCode(c));return btoa(t).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")};
const unb64u=s=>{s=s.replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a};
const hex=a=>Array.from(a,x=>x.toString(16).padStart(2,"0")).join("");
/* Aus dem Geheimnis (#secret) werden zwei getrennte Werte abgeleitet (HKDF-SHA-256):
   list_id = öffentlich, ordnet die Zeilen in Supabase zu. Schlüssel = AES-GCM, verlässt den Browser nie (nicht auslesbar). */
async function derive(sec){
  const raw=unb64u(sec);if(raw.length<32)throw new Error("kurz");
  const base=await crypto.subtle.importKey("raw",raw,"HKDF",false,["deriveBits","deriveKey"]);
  const salt=u8("trolley-captain/v1");
  const idb=await crypto.subtle.deriveBits({name:"HKDF",hash:"SHA-256",salt,info:u8("list-id")},base,256);
  const key=await crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt,info:u8("encryption-key")},base,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  return{id:hex(new Uint8Array(idb)),key};
}
async function seal(rid,obj,L){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:u8(L.id+":"+rid)},L.key,u8(JSON.stringify(obj))));
  const o=new Uint8Array(12+ct.length);o.set(iv);o.set(ct,12);return b64u(o);
}
async function unseal(rid,data,L){
  const a=unb64u(data);if(a.length<29)throw new Error("kurz");
  const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:a.slice(0,12),additionalData:u8(L.id+":"+rid)},L.key,a.slice(12));
  return JSON.parse(new TextDecoder().decode(pt));
}
const H=(j,l=L)=>({apikey:KEY,Authorization:"Bearer "+KEY,"x-list-id":l.id,...(j?{"Content-Type":"application/json"}:{})});
/* Sync arbeitet immer auf einem festen Satz c={L,S,SY}. Wird währenddessen die Liste gewechselt, bricht er ab. */
const live=c=>{if(L!==c.L)throw{status:0}};
const since=y=>{const ms=Date.parse(y.cur);return ms?"&updated_at=gt."+encodeURIComponent(new Date(ms-5000).toISOString()):""};
/* Zeilen vom Server prüfen und entschlüsseln. Unlesbares wird übergangen. */
async function* unpack(rows,l){
  for(const r of rows){
    if(!isObj(r)||typeof r.id!=="string"||typeof r.data!=="string"||r.data.length>16384)continue;
    let o;try{o=await unseal(r.id,r.data,l)}catch(e){continue}
    if(isObj(o))yield{rid:r.id,k:r.id[0],id:r.id.slice(1),o,t:cts(o.t),r};
  }
}
/* Entfernt hier, was auf dem Server nicht mehr steht. Eigene Änderungen, die er noch nicht kennt, bleiben. */
function compare(ids,y){
  if(!ids.has("mlist")){y.k={};return} /* Liste fehlt dort ganz: alles wieder hochladen */
  const lost=(rid,t)=>!ids.has(rid)&&rid in y.k&&t<=y.k[rid];
  S.items=S.items.filter(i=>!lost("i"+i.id,i.t));
  S.stores.filter(s=>lost("s"+s.id,s.t||0)).forEach(s=>dropStore(s.id));
  Object.keys(y.k).forEach(k=>{if(!ids.has(k))delete y.k[k]});
}
async function pull(c){
  /* Der Server vergisst Löschvermerke nach 30 Tagen. Nach so langer Pause deshalb alles laden und vergleichen.
     Ebenso einmal nach dem Update auf v 2, weil ältere Versionen die gelernten Gänge übergangen haben. */
  const y=c.SY,first=!y.cur,full=!first&&(y.v!==2||Date.parse(y.cur)<now()-29*864e5),q=full?"":since(y);
  const all=[];let off=0,n;
  do{
    const r=await req(SB+"/rest/v1/items?select=id,data,deleted,t,updated_at"+q+"&order=updated_at.asc,id.asc&limit=1000&offset="+off,{headers:H(0,c.L),cache:"no-store"});
    if(!r.ok)throw{status:r.status};
    const j=await r.json();if(!Array.isArray(j)||j.length>1000)throw{status:-1};
    all.push(...j);n=j.length;off+=n;
  }while(n===1000&&off<6000);
  const p={s:[],i:[]},ppl=[],lrn=[],seen=[];let mx=Date.parse(y.cur)||0,nm=null;
  for await(const {rid,k,id,o,t,r} of unpack(all,c.L)){
    if(!ID.test(id)||(!"islp".includes(k)&&rid!=="mname"&&rid!=="mlist"))continue;
    if(rid==="mlist"){if(o.x)throw{gone:o.x};continue}
    if(t!==Number(r.t))continue;
    if(k==="i")p.i.push([id,o.n,o.a,o.d?1:0,t,o.x?1:0,o.s,o.q,o.o,typeof o.q!=="string"]);
    else if(k==="s")p.s.push([id,o.name,o.f?1:0,o.al,t,o.x?1:0]);
    else if(k==="l"){if(!o.x)lrn.push([id,o.l,t])}
    else if(k==="p")ppl.push([id,cstr(o.n,LIM.pname),t,o.x?1:0]);
    else nm=[cstr(o.n,LIM.lname),t];
    seen.push([rid,t]);
    const ms=Date.parse(r.updated_at);if(ms>mx)mx=ms;
  }
  live(c);
  if(full)compare(new Set(all.map(r=>r.id)),y);
  const e=entry(c.L.k),neu=[];
  if(nm&&e&&nm[0]&&nm[1]>e.nt)lxDo(x=>{const a=x.l.find(z=>z.k===e.k);if(a){a.n=nm[0];a.nt=nm[1]}});
  ppl.forEach(([id,n,t,x])=>{
    const o=S.ppl[id];if(o&&o.t>=t)return;
    if(!o&&Object.keys(S.ppl).length>=LIM.ppl)return;
    if(!x&&(!o||o.x)&&!first&&e&&id!==e.me)neu.push(n);
    S.ppl[id]={n,t,...(x?{x:1}:{})};
  });
  if(p.i.length||p.s.length){try{merge(p)}catch(e){throw{status:-1}}}
  lrn.forEach(x=>learnt(...x));
  /* Platzhalter-Geschäft einer frisch geteilten Liste entfernen, wenn die Liste eigene Geschäfte hat */
  const sm=first&&S.stores.length>1&&st("sm");
  if(sm&&!sm.t&&!p.s.some(x=>x[0]==="sm"))dropStore("sm");
  if(full||p.i.length||p.s.length||ppl.length||lrn.length||nm){save(true);render()}
  seen.forEach(([rid,t])=>{y.k[rid]=Math.max(y.k[rid]||0,t)});
  if(mx)y.cur=new Date(mx).toISOString();
  y.v=2;
  saveSY(c);
  if(neu.length)joined(neu);
}
/* Alles, was der Server noch nicht hat */
function outbox({L,S,SY}){
  const w=[],e=entry(L.k),neu=(rid,t)=>!(rid in SY.k)||t>SY.k[rid],put=(rid,o,t,del)=>{if(neu(rid,t))w.push([rid,o,t,!!del])};
  S.items.forEach(i=>put("i"+i.id,{n:i.n,a:i.a,s:i.s||"",d:i.d?1:0,x:i.x?1:0,t:i.t,q:i.q||"",...(i.o?{o:i.o}:{})},i.t,i.x));
  if(!("mlist" in SY.k))w.push(["mlist",{v:1,t:0},0,false]);
  Object.keys(S.gone).forEach(id=>put("s"+id,{name:"x",f:0,al:[],x:1,t:S.gone[id]},S.gone[id],true));
  Object.keys(S.gone).forEach(id=>{if("l"+id in SY.k)put("l"+id,{x:1,t:S.gone[id]},S.gone[id],true)});
  S.stores.forEach(s=>put("s"+s.id,{name:s.name,f:s.s?1:0,al:s.aisles.map(a=>[a.id,a.name]),t:s.t||0},s.t||0));
  S.stores.forEach(s=>{const t=S.lt[s.id]||0;if(neu("l"+s.id,t)){const l=lrow(S,s.id);if(l)put("l"+s.id,{l,t},t)}});
  if(e){
    if(e.nt)put("mname",{n:e.n,t:e.nt},e.nt);
    const m=S.ppl[e.me];if(m)put("p"+e.me,{n:m.n,x:m.x?1:0,t:m.t},m.t);
  }
  return w;
}
async function post(l,ch){
  const body=[];
  for(const [rid,o,t,del] of ch)body.push({list_id:l.id,id:rid,data:await seal(rid,o,l),deleted:del,t});
  const r=await req(SB+"/rest/v1/items?on_conflict=list_id,id",{method:"POST",headers:{...H(true,l),Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(body)});
  if(!r.ok)throw{status:r.status,full:/voll/.test(await r.text().catch(()=>""))};
}
async function push(c,w=outbox(c)){
  for(let x=0;x<w.length;x+=100){
    const ch=w.slice(x,x+100);await post(c.L,ch);
    ch.forEach(([rid,,t])=>{c.SY.k[rid]=Math.max(c.SY.k[rid]||0,t)});
  }
  saveSY(c);return w.length;
}
/* Eigenen Eintrag in der Personenliste aktuell halten (höchstens zweimal am Tag, sonst nur bei neuem Namen) */
let ASK=false; /* Beim Beitreten wird gerade nach dem Namen gefragt: erst danach melden, sonst erscheint man namenlos */
function beat(S,e){
  if(ASK)return false;
  const m=S.ppl[e.me],n=ME||"";
  if(m&&!m.x&&m.n===n&&m.t>now()-12*36e5)return false;
  S.ppl[e.me]={n,t:newer(m&&m.t)};return true;
}
/* Löschvermerke, die älter als 30 Tage sind, vom Server entfernen */
const purge=l=>req(SB+"/rest/v1/items?deleted=eq.true&updated_at=lt."+encodeURIComponent(new Date(now()-30*864e5).toISOString()),{method:"DELETE",headers:H(0,l)});
/* Vergessenes im Wagen verschwindet nach sieben Tagen. Der Zeitstempel rückt nur um eins vor: So gewinnt jede echte
   Änderung, die ein anderes Handy inzwischen gemacht hat. */
function tidy(){
  const l=S.items.filter(i=>!i.x&&i.d&&!HOLD.has(i.id)&&i.t<now()-7*864e5);
  l.forEach(i=>{i.x=1;i.t++});if(l.length)render();return l.length>0;
}
/* Abgleich-Gedächtnis klein halten: Zeilen, die es hier nicht mehr gibt, braucht es nicht */
function forget({S,SY}){
  const ids=new Set(S.items.map(i=>"i"+i.id));
  Object.keys(SY.k).forEach(k=>{if(k[0]==="i"&&!ids.has(k))delete SY.k[k]});
}
async function sync(){
  if(!L){return}
  if(busy){again=true;return}
  const c={L,S,SY};busy=true;again=false;stat();
  try{
    await pull(c);
    const e=entry(c.L.k),old=tidy();if((e&&beat(S,e))||old)save(true);
    const n=await push(c);live(c);
    net="ok";OKT=now();forget(c);
    if(n)RT.ping();
    if(JN){JN=false;toast("„"+lname(entry(CK))+"“ ist jetzt bei deinen Listen",3500)}
    if(!purged){purged=true;
      purge(c.L).catch(()=>{})}
  }catch(e){
    if(L!==c.L)return;
    if(e&&e.gone){await finishDelete(c.L,e.gone);return}
    const s=e&&e.status;net=e&&e.full?"full":(s===401||s===403)?"deny":s===-1||(s>=400&&s<500&&s!==408&&s!==429)?"bad":"off"}
  busy=false;stat();
  if(again&&L)setTimeout(sync,300);
}
/* Nicht geöffnete Listen: noch nicht gesendete Änderungen nachreichen */
async function flushOthers(){
  for(const e of LX.l.slice()){
    if(e.k===CK)continue;
    if(e.rm){await retire(e);continue}
    try{
      const s=load(e.k),y=loadSY(e.k),m=s.ppl[e.me];
      if(m&&!m.x&&m.n!==(ME||"")){beat(s,e);localStorage.setItem(KS(e.k),JSON.stringify(s))}
      const c={L:{k:e.k,sec:e.sec},S:s,SY:y};
      if(!y.cur||!outbox(c).length)continue;
      const d=await derive(e.sec);if(e.k===CK)continue;
      c.L={k:e.k,sec:e.sec,id:d.id,key:d.key};
      const g=await deleted(c.L);if(g){await finishDelete(c.L,g);continue}
      await push(c);
    }catch(x){}
  }
}
/* Echtzeit: Supabase Realtime Broadcast (Kanal = list_id). Es wird nur "es gab eine Änderung" gemeldet, keine Daten. */
const RT={ws:null,hb:0,tm:0,rc:0,seq:0,ok:false,wait:false,late:false,
  topic(){return"realtime:tc-"+L.id},
  send(o){try{if(RT.ws&&RT.ws.readyState===1)RT.ws.send(JSON.stringify(o))}catch(e){}},
  open(){
    if(RT.ws||!L||document.hidden||typeof WebSocket==="undefined")return;
    let ws;try{ws=new WebSocket(WSB+"/realtime/v1/websocket?apikey="+KEY+"&vsn=1.0.0")}catch(e){return}
    RT.ws=ws;const tp=RT.topic();
    ws.onopen=()=>{
      RT.rc=0;
      RT.send({topic:tp,event:"phx_join",payload:{config:{broadcast:{self:false,ack:false},presence:{key:""},postgres_changes:[],private:false},access_token:KEY},ref:String(++RT.seq),join_ref:"1"});
      clearInterval(RT.hb);RT.hb=setInterval(()=>{
        if(RT.ok&&RT.wait){ws.onclose();try{ws.close()}catch(e){}return} /* letzter Herzschlag blieb ohne Antwort */
        RT.wait=true;RT.send({topic:"phoenix",event:"heartbeat",payload:{},ref:String(++RT.seq)});
      },25000);
    };
    ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(_){return}
      if(!isObj(m))return;
      if(m.event==="phx_reply"){
        if(m.topic==="phoenix")RT.wait=false;
        else if(m.topic===tp&&isObj(m.payload)&&m.payload.status==="ok"&&!RT.ok){RT.ok=true;if(RT.late)RT.ping()}
      }
      if(m.event==="broadcast"&&m.topic===tp){clearTimeout(RT.dt);RT.dt=setTimeout(sync,150)}};
    ws.onclose=()=>{if(RT.ws!==ws)return;RT.reset();
      if(L&&!document.hidden){RT.rc=Math.min(RT.rc+1,6);clearTimeout(RT.tm);RT.tm=setTimeout(RT.open,1000*Math.pow(2,RT.rc))}};
    ws.onerror=()=>{try{ws.close()}catch(e){}};
  },
  reset(){clearInterval(RT.hb);RT.ws=null;RT.ok=RT.wait=false},
  close(){clearTimeout(RT.tm);const w=RT.ws;RT.reset();if(w){w.onclose=null;try{w.close()}catch(e){}}},
  msg:tp=>({topic:tp,event:"broadcast",payload:{type:"broadcast",event:"ch",payload:{}},ref:String(++RT.seq),join_ref:"1"}),
  /* Den anderen Bescheid geben. Steht die Verbindung noch nicht, geschieht das direkt nach dem Beitritt. */
  ping(){RT.late=!RT.ok;if(L&&RT.ok)RT.send(RT.msg(RT.topic()))},
  /* Liste wechseln oder verlassen: letzte Änderungen hochladen, den anderen Bescheid geben, erst dann die Verbindung schließen */
  bye(c){
    const w=RT.ws,tp=L?RT.topic():"";if(w)w.onclose=w.onmessage=null;RT.ws=null;RT.close();RT.late=false;
    const end=n=>{if(w)try{if(n&&w.readyState===1)w.send(JSON.stringify(RT.msg(tp)));w.close()}catch(e){}};
    /* sofort zusammenstellen: Beim Verlassen ist die Liste gleich nicht mehr im Verzeichnis */
    const o=c.L?outbox(c):[];if(o.length)deleted(c.L).then(g=>g?0:push(c,o)).then(end,()=>end(0));else end(0);
  }
};
/* Adresse zeigt immer auf die offene Liste, damit Neuladen und Lesezeichen funktionieren */
const setHash=()=>{try{history.replaceState(history.state,"",location.pathname+location.search+(L?"#secret="+L.sec:""))}catch(e){}};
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
  busy=false;again=false;purged=false;net="";ce=null;EX=null;HOLD.clear();RD=false;JN=!!(add&&o.join);ASK=JN&&ME===null;
  save(true);setHash();
  document.body.classList.remove("st");
  render();window.scrollTo(0,0);sync();RT.open();ibShow();obShow();coachList();
  if(ASK)nameSheet(closeSheet,true);
  return true;
}
const newSec=()=>{const r=new Uint8Array(32);crypto.getRandomValues(r);return b64u(r)};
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
  [KS(k),YS(k),...(k?[]:["tc-secret"])].forEach(x=>{try{localStorage.removeItem(x)}catch(z){}});
  if(CK!==k)return;
  L=null;CK=null;S=fin({});SY=newSY();net="";busy=false;EX=null;HOLD.clear();WK.end();JN=ASK=false;
  closeSheet();
  if(lists().length){await openList(next||lists()[0].sec);return}
  setHash();render();document.body.classList.add("st");ibShow();
}
/* ---- Liste für alle löschen ----
   Der Server löscht nur Zeilen, die seit 30 Tagen als gelöscht markiert sind. Deshalb:
   1. Vermerk in der Zeile "mlist" (x:1). Ab jetzt lädt kein Gerät mehr etwas hoch.
   2. Alle anderen Zeilen mit leerem Inhalt überschreiben, danach Vermerk x:2. Bricht das ab, macht das nächste Gerät weiter.
   3. Jedes Gerät, das den Vermerk sieht, entfernt die Liste bei sich. Nach 30 Tagen räumt sweep() die leeren Zeilen weg.
   Der Vermerk selbst bleibt, sonst könnte ein lange unbenutztes Gerät die Liste wiederbeleben. */
async function deleted(l){
  const r=await req(SB+"/rest/v1/items?select=id,data&id=eq.mlist",{headers:H(0,l),cache:"no-store"});if(!r.ok)throw{status:r.status};
  const j=await r.json();let o=null;try{o=await unseal("mlist",j[0].data,l)}catch(e){}
  return isObj(o)&&o.x||0;
}
const mark=(l,x)=>{const t=now()+x;return post(l,[["mlist",{v:1,x,t},t,false]])};
const BLANK={i:{n:"x",a:"",s:"",d:0,x:1,q:""},s:{name:"x",f:0,al:[],x:1},l:{x:1},p:{n:"",x:1},m:{n:""}};
async function wipe(l){
  const done={};
  /* Mehrere Runden, falls ein anderes Gerät genau jetzt noch etwas hochgeladen hat */
  for(let n=0;n<5;n++){
    const all=[];let c;
    do{
      const r=await req(SB+"/rest/v1/items?select=id,t&order=id.asc&limit=1000&offset="+all.length,{headers:H(0,l),cache:"no-store"});if(!r.ok)throw{status:r.status};
      const j=await r.json();c=j.length;all.push(...j);
    }while(c===1000&&all.length<6000);
    const w=all.filter(r=>r.id!=="mlist"&&done[r.id]!==Number(r.t)).map(r=>{const t=newer(Number(r.t));return[r.id,{...BLANK[r.id[0]],t},t,true]});
    if(!w.length)return mark(l,2);
    for(let x=0;x<w.length;x+=100)await post(l,w.slice(x,x+100));
    w.forEach(([id,,t])=>{done[id]=t});
  }
  throw{status:0};
}
/* Vermerk ist gesetzt: Inhalte auf dem Server leeren, dann die Liste hier entfernen */
async function finishDelete(l,g,own,next){
  const open=()=>L===l,n=lname(entry(l.k));
  if(open()){busy=true;clearTimeout(kt)}
  try{if(g<2)await wipe(l)}catch(e){if(open()){busy=false;net="off";stat()}if(own===true)toast("„"+n+"“ ist gelöscht. Der Rest wird erledigt, sobald du wieder Netz hast.",5000);return}
  try{const d=sweepList();if(!d.some(x=>x.id===l.id))d.push({id:l.id,t:now()});localStorage.setItem("tc-del",JSON.stringify(d.slice(-60)))}catch(e){}
  if(open()){if(own)RT.ping();RT.close()}
  await dropList(l.k,next);
  if(own!=="still")toast(own?"„"+n+"“ ist für alle gelöscht":"„"+n+"“ wurde für alle gelöscht",5000);
}
/* Warten, bis ein laufender Abgleich fertig ist */
const idle=async()=>{for(let n=0;busy&&n<150;n++)await new Promise(f=>setTimeout(f,100))};
async function deleteList(){
  const l=L,b=$("dlk");if(!l||!entry(CK))return;
  if(b){b.disabled=true;b.textContent="Wird gelöscht …"}
  clearTimeout(kt);
  await idle();if(L!==l)return;
  const no=()=>{closeSheet();toast("Keine Verbindung. Die Liste wurde nicht gelöscht.",5000)};
  if(busy)return no();
  busy=true;
  try{await mark(l,1)}catch(e){busy=false;if(L===l)no();return}
  await finishDelete(l,1,true);
}
/* ---- Zugang erneuern ----
   Wer den Schlüssel hat, behält ihn. Aussperren geht deshalb nur so: gleicher Inhalt in einer neuen Liste mit neuem Schlüssel,
   dann die alte für alle löschen. Erst wenn die neue auf dem Server liegt, wird die alte gelöscht. */
async function renew(){
  const l=L,e=entry(CK),b=$("rnz");if(!l||!e)return;
  if(b){b.disabled=true;b.textContent="Wird erneuert …"}
  const no=t=>{if(L===l){closeSheet();toast(t,5000)}};
  if(LX.l.length>=LIM.lists)return no("Höchstens "+LIM.lists+" Listen. Verlasse erst eine andere.");
  /* Alles von den anderen holen, bevor kopiert wird */
  await idle();await sync();if(L!==l)return;
  if(net!=="ok"||outbox({L,S,SY}).length)return no("Keine Verbindung. Der Zugang ist noch der alte.");
  const sec=newSec(),d=await derive(sec),k=uid()+uid(),c={L:{sec,k,id:d.id,key:d.key},S:copyStores(S.items),SY:newSY()};
  lxDo(x=>x.l.splice(x.l.findIndex(z=>z.k===e.k)+1,0,{k,sec,n:e.n,nt:now(),me:uid()+uid()}));
  try{localStorage.setItem(KS(k),JSON.stringify(c.S));await push(c)}
  catch(x){await dropList(k);return no("Keine Verbindung. Der Zugang ist noch der alte.")}
  lxDo(x=>{const o=x.l.find(z=>z.k===e.k);if(o)o.rm=1});
  closeSheet();clearTimeout(kt);const ok=await retire(e,sec);
  if(CK!==k)await openList(sec);
  toast(ok?"Zugang erneuert. Lade die anderen jetzt neu ein.":"Der neue Zugang steht. Der alte wird gesperrt, sobald du wieder Netz hast.",5000);
}
/* Alte Fassung nach dem Erneuern für alle löschen. Klappt es nicht, versucht flushOthers() es später erneut. */
async function retire(e,next){
  try{
    let l=L;if(e.k!==CK){const d=await derive(e.sec);l={sec:e.sec,k:e.k,id:d.id,key:d.key}}
    const g=await deleted(l);
    if(!g)await mark(l,1);
    await finishDelete(l,g||1,"still",next);return !entry(e.k);
  }catch(x){return false}
}
/* Leere Zeilen gelöschter Listen nach 30 Tagen vom Server entfernen */
function sweepList(){try{const d=JSON.parse(localStorage.getItem("tc-del"));return Array.isArray(d)?d.filter(x=>isObj(x)&&/^[0-9a-f]{64}$/.test(x.id)&&Number.isFinite(x.t)):[]}catch(e){return[]}}
async function sweep(){
  for(const x of sweepList().filter(x=>x.t<now()-31*864e5))try{
    if((await purge(x)).ok)localStorage.setItem("tc-del",JSON.stringify(sweepList().filter(y=>y.id!==x.id)));
  }catch(e){}
}
/* Kurze Meldung unten, auf Wunsch mit einem Knopf (z. B. Rückgängig) */
function toast(m,ms,act){
  const t=$("ts");t.textContent="";const a=document.createElement("span");a.textContent=m;t.append(a);
  if(act){const b=document.createElement("button");b.textContent=act.t;b.onclick=()=>{toastOff();act.f()};t.append(b)}
  t.classList.toggle("act",!!act);t.classList.add("on");clearTimeout(toast.h);toast.h=setTimeout(toastOff,ms||(act?5000:2600));
}
function toastOff(){clearTimeout(toast.h);$("ts").classList.remove("on","act")}
/* Merkt sich den Zustand von Einträgen und gibt eine Funktion zurück, die ihn wiederherstellt */
function undoer(items){
  const c=L,b=items.map(i=>({...i}));
  return()=>{
    if(L!==c)return;
    b.forEach(o=>{const x=S.items.find(y=>y.id===o.id);if(!x)return;const t=newer(x.t);Object.keys(x).forEach(k=>delete x[k]);Object.assign(x,o,{t})});
    save();render();
  };
}
const has=(s,id)=>s.aisles.some(a=>a.id===id);
function guess(n,sd){
  const s=st(sd);if(!s||!s.s)return "";
  n=clean(n);const l=S.learn[sd+"|"+n.toLowerCase()];
  if(l&&has(s,l[0]))return l[0];
  return mapAisle(s,catAisle(n));
}
/* Gang eines Produkts merken. Gilt je Geschäft und für alle, die die Liste nutzen. */
function learn(i,aisle){
  const k=sid(i)+"|"+clean(i.n).toLowerCase();if(k.includes("__proto__"))return;
  S.learn[k]=[aisle,now()];S.lt[sid(i)]=newer(S.lt[sid(i)]);
  const all=Object.keys(S.learn);if(all.length>LIM.learn)all.sort((a,b)=>S.learn[a][1]-S.learn[b][1]).slice(0,100).forEach(x=>delete S.learn[x]);
}
/* Gelerntes eines Geschäfts als eine Zeile für den Server: das Neueste zuerst, so viel wie hineinpasst */
function lrow(S,id){
  const p=id+"|",o={};let n=0;
  for(const k of Object.keys(S.learn).filter(k=>k.startsWith(p)).sort((a,b)=>S.learn[b][1]-S.learn[a][1]||(a<b?-1:1))){
    n+=u8(k).length-p.length+45;if(n>11000)break;o[k.slice(p.length)]=S.learn[k];
  }
  return n?o:null;
}
/* Gelerntes von anderen Handys übernehmen: je Produkt gilt das Neueste. Weiß dieses Handy mehr, schickt es den gemeinsamen Stand. */
function learnt(id,l,t){
  if(!isObj(l))return;
  const nw=(a,b)=>!b||a[1]>b[1]||(a[1]===b[1]&&a[0]>b[0]);
  Object.keys(l).slice(0,1000).forEach(n=>{
    const k=id+"|"+n,e=l[n];if(n==="__proto__"||n.length>LIM.name||!Array.isArray(e)||!cid(e[0]))return;
    const x=[cid(e[0]),cts(e[1])];if(nw(x,S.learn[k]))S.learn[k]=x;
  });
  const m=lrow(S,id)||{},more=Object.keys(m).some(n=>!Array.isArray(l[n])||nw(m[n],l[n]));
  S.lt[id]=more?newer(Math.max(t,S.lt[id]||0)):Math.max(t,S.lt[id]||0);
}
const openHas=n=>S.items.some(i=>!i.x&&!i.d&&same(i.n,n));
/* Gemerkte Produkte ohne ältere Einträge, in denen noch Menge oder Notiz steckt */
const remembered=()=>Object.values(S.hist).filter(([n])=>{const p=parse(n);return!p.q&&!p.o});
function sugg(f){
  f=clean(f).toLowerCase();
  if(!f)return[];
  const out=[],seen=new Set();
  const push=(n,sc)=>{const k=n.toLowerCase();if(seen.has(k)||k===f)return;seen.add(k);out.push([sc,n])};
  remembered().concat(S.items.map(i=>[clean(i.n),1])).forEach(([n,c])=>{const k=n.toLowerCase();if(k.startsWith(f))push(n,1000+c);else if(f.length>1&&k.includes(" "+f))push(n,500+c)});
  CX.sug.forEach((n,x)=>{const k=n.toLowerCase();if(k.startsWith(f))push(n,100-x/100);else if(f.length>1&&k.includes(" "+f))push(n,50-x/100)});
  return out.sort((a,b)=>b[0]-a[0]||a[1].localeCompare(b[1],"de")).slice(0,6).map(x=>x[1]);
}
/* Oft Gekauftes, das gerade nicht auf der Liste steht. Neue Listen starten mit gängigen Produkten. */
function often(){
  const l=remembered().sort((a,b)=>b[1]-a[1]).map(x=>x[0]),seen=new Set();
  return l.concat(CX.sug).filter(n=>{const k=n.toLowerCase();if(seen.has(k)||openHas(n))return false;seen.add(k);return true}).slice(0,12);
}
function showSg(){
  const v=$("in").value,t=v.slice(tailAt(v)),g=$("sg");let h="";
  if(t.trim()){
    const p=parse(t);
    h=(p.q?`<em>Menge: <b>${esc(p.q)}</b></em>`:"")+(p.o?`<em>Notiz: <b>${esc(p.o)}</b></em>`:"")+sugg(p.n).map(n=>`<button data-n="${esc(n)}">${esc(n)}</button>`).join("");
  }else if(document.activeElement===$("in")){
    const l=often();if(l.length)h="<em>Oft</em>"+l.map(n=>`<button data-a="${esc(n)}">${esc(n)}</button>`).join("");
  }
  g.classList.toggle("on",!!h);g.innerHTML=h;
}
const st=id=>S.stores.find(s=>s.id===id);
const sid=i=>st(i.s)?i.s:(S.stores[0]?S.stores[0].id:"");
const vis=()=>S.items.filter(i=>!i.x&&(S.view==="all"||sid(i)===S.view));
const IC={plus:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,minus:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>`,pen:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z"/></svg>`,scan:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/></svg>`,link:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>`,ok:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l5 5 9-12"/></svg>`,ios:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9H5v12h14V9h-3M12 15V3M8.5 6.5L12 3l3.5 3.5"/></svg>`,shr:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6"/></svg>`,
  more:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/></svg>`, up:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>`, dn:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`, x:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`, cmp:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>`};
/* EX = aufgeklapptes Produkt, XG = Gang-Auswahl darin offen, HOLD = gerade abgehakt (bleibt noch kurz stehen), FL = kurz hervorheben */
let EX=null,XG=false,FL=null,RD=false;
const HOLD=new Set();
const row=i=>`<div class="sw" data-id="${esc(i.id)}"><div class="swb" aria-hidden="true">Löschen</div><div class="it${i.d?" d":""}${FL===i.id?" hi":""}"><button class="ck" role="checkbox" aria-checked="${i.d?"true":"false"}" aria-label="${esc(i.n)}"></button><span class="nm">${esc(i.n)}${i.d&&S.view==="all"&&!HOLD.has(i.id)?`<small> · ${esc(st(sid(i)).name)}</small>`:""}${i.o?`<small class="nt">${esc(i.o)}</small>`:""}</span>${i.q?`<button class="qy" aria-label="Menge ${esc(i.q)} ändern">${esc(i.q)}</button>`:""}<button class="mo" aria-label="${esc(i.n)} bearbeiten" aria-expanded="${EX===i.id}">${IC.more}</button></div>${EX===i.id?panel(i):""}</div>`;
function panel(i){
  const s=st(sid(i)),a=s.aisles.find(x=>x.id===i.a);
  return `<div class="ex"><label class="fl" for="xn">Produkt</label><input class="fi" id="xn" value="${esc(i.n)}" maxlength="${LIM.name}" autocomplete="off" enterkeyhint="done">`
    +`<div class="qr1"><label class="fl" for="xq">Menge</label><div class="stp"><button id="xm" aria-label="Weniger"${i.q?"":" disabled"}>${IC.minus}</button><input id="xq" value="${esc(i.q||"1")}" maxlength="${LIM.q}" autocomplete="off" enterkeyhint="done"><button id="xp" aria-label="Mehr">${IC.plus}</button></div></div>`
    +`<label class="fl" for="xo">Notiz</label><input class="fi" id="xo" value="${esc(i.o||"")}" maxlength="${LIM.note}" placeholder="z. B. laktosefrei" autocomplete="off" enterkeyhint="done">`
    +(S.stores.length>1?`<p class="fl">Geschäft</p><div class="chips">${S.stores.map(x=>`<button class="chip${x.id===s.id?" on":""}" data-s="${esc(x.id)}">${esc(x.name)}</button>`).join("")}</div>`:"")
    +(s.s?`<p class="fl">Gang in ${esc(s.name)}</p><div class="chips">${XG?s.aisles.map(x=>`<button class="chip${x.id===i.a?" on":""}" data-a="${esc(x.id)}">${esc(x.name)}</button>`).join(""):`<button class="chip on" id="xg">${esc(a?a.name:"🛒 Sonstiges")}</button><button class="chip" id="xg2">Ändern</button>`}</div>`:"")
    +`<div class="exb"><button class="del" id="xd">Löschen</button><button class="fin" id="xf">Fertig</button></div></div>`;
}
const opn=l=>l.filter(i=>!i.d).length;
function grp(s,l){
  if(!s.s)return l.map(row).join("");
  const hd=(n,x)=>`<h3>${n}${opn(x)?`<span>${opn(x)}</span>`:""}</h3>`+x.map(row).join("");
  let h="";
  s.aisles.forEach(a=>{const x=l.filter(i=>i.a===a.id);if(x.length)h+=hd(esc(a.name),x)});
  const r=l.filter(i=>!has(s,i.a));
  if(r.length)h+=hd("🛒 Sonstiges",r);
  return h;
}
function render(){
  const v=vis(),open=v.filter(i=>!i.d||HOLD.has(i.id)),done=v.filter(i=>i.d&&!HOLD.has(i.id));
  headr();stat();
  $("prog").style.width=(v.length?v.filter(i=>i.d).length/v.length*100:0)+"%";
  const cnt=id=>S.items.filter(i=>!i.x&&!i.d&&(id==="all"||sid(i)===id)).length;
  $("tabs").innerHTML=[["all","Alle"],...S.stores.map(s=>[s.id,s.name])].map(([id,n])=>`<button class="tab${S.view===id?" on":""}" data-v="${esc(id)}"${S.view===id?' aria-current="true"':""}>${esc(n)}<i>${cnt(id)||""}</i></button>`).join("");
  $("tg").innerHTML="<em>Für</em>"+S.stores.map(s=>`<button data-t="${esc(s.id)}" class="${S.sel===s.id?"on":""}" aria-pressed="${S.sel===s.id}">${esc(s.name)}</button>`).join("");
  /* Während in der Liste getippt oder gewischt wird, bleibt sie stehen und wird danach neu gezeichnet */
  const f=document.activeElement,inL=f&&$("list").contains(f);
  if((inL&&f.tagName==="INPUT")||(SW&&SW.on)){RD=true;return}
  RD=false;
  let h="";
  S.stores.forEach(s=>{const l=open.filter(i=>sid(i)===s.id);if(l.length)h+=`<section>${S.view==="all"?`<h4>${esc(s.name)}${opn(l)?`<span>${opn(l)}</span>`:""}</h4>`:""}${grp(s,l)}</section>`});
  if(!open.length)h=cards(done.length);
  if(done.length)h+=`<section><h3>✓ Im Wagen<span>${done.length}</span>${open.length?`<button id="clr">Leeren</button>`:""}</h3>${done.map(row).join("")}</section>`;
  if(!v.length)h+=`<div class="empty"><b>🛒</b>Noch nichts auf der Liste.<br>Wähle unten das Geschäft und tippe ein Produkt ein, gern mit Menge. Mehrere trennst du mit Komma.</div>`;
  const fk=inL?f.id||(f.classList.contains("ck")?"ck":f.classList.contains("mo")?"mo":""):"",fr=inL&&f.closest(".sw");
  $("list").innerHTML=h;SW=null; /* begonnenes Wischen gehört zu einer Zeile, die es nicht mehr gibt */
  if(fk){const r=fr&&rowEl(fr.dataset.id),n=r&&(fk==="ck"||fk==="mo"?r.querySelector("."+fk):$(fk));if(n&&n.focus)n.focus({preventScroll:true})}
}
const rowEl=id=>[...$("list").querySelectorAll(".sw")].find(x=>x.dataset.id===id)||null;
const late=()=>setTimeout(()=>{if(RD)render()},300);
/* Kopf: Name der Liste, Personen */
/* Farbe als Klasse, weil die Inhaltsrichtlinie der Seite keine style-Attribute erlaubt */
const pcol=(n,used)=>{if(!n)return"x";let c=[...n.toLowerCase()].reduce((a,x)=>(a*31+x.codePointAt(0))>>>0,7)%7;for(let i=0;i<7&&used&&used.has(c);i++)c=(c+1)%7;if(used)used.add(c);return c};
const av=(n,used)=>`<i class="av p${pcol(n,used)}">${esc(n?[...n][0].toUpperCase():"?")}</i>`;
/* Andere Personen einer Liste. Gleicher Name = dieselbe Person mit mehreren Geräten. */
function others(S,e){
  const m=new Map(),me=(ME||"").toLowerCase();
  Object.keys(S.ppl).forEach(id=>{const p=S.ppl[id],k=p.n.toLowerCase();if(p.x||(e&&id===e.me)||(k&&k===me))return;const o=m.get(k||id);if(!o||p.t>o.t)m.set(k||id,p)});
  return [...m.values()].sort((a,b)=>b.t-a.t);
}
function headr(){
  const e=entry(CK),o=others(S,e),us=new Set();
  $("lnt").textContent=lname(e);
  $("shr").classList.toggle("ppl",o.length>0);
  $("shr").innerHTML=o.length?[ME||"",...o.map(p=>p.n)].slice(0,o.length>1?1+(o.length===2):2).map(n=>av(n,us)).join("")+(o.length>1?`<i class="av pl">+${o.length===2?1:o.length}</i>`:""):IC.shr;
}
/* Platz schaffen: Löschvermerke, die der Server schon hat, müssen nicht hier liegen */
function room(){if(S.items.length>=LIM.items){const x=S.items.findIndex(i=>i.x&&SY.k["i"+i.id]>=i.t);if(x>=0)S.items.splice(x,1)}}
let AQ=[];
const same=(a,b)=>(clean(a)||a).toLowerCase()===(clean(b)||b).toLowerCase();
const add=txt=>addAll(segs(txt).map(parse));
function addAll(list){
  const unk=[],dup=[],s=st(S.sel);let full=false;
  list.forEach(({n,q,o})=>{
    n=cstr(n[0].toUpperCase()+n.slice(1),LIM.name);o=cstr(o,LIM.note);if(!n)return;
    const old=S.items.find(i=>!i.x&&!i.d&&sid(i)===S.sel&&same(i.n,n));
    if(!old&&S.items.filter(i=>!i.x).length>=LIM.items){full=true;return}
    hbump(S.hist,n);
    if(old){
      dup.push({i:old,q:old.q||"",o:old.o||"",u:undoer([old])});
      /* Nur eine Notiz dazu, etwa „Brot viel“: Menge bleibt, Notiz kommt dazu */
      const add=o&&!(old.o||"").toLowerCase().includes(o.toLowerCase());
      if(add){old.o=cstr(old.o?old.o+", "+o:o,LIM.note);touch(old)}
      const nq=add&&!q?old.q||"":qSum(old.q||"",q);if(nq!==(old.q||"")){old.q=nq;touch(old)}
      return;
    }
    /* Liegt es noch vom letzten Einkauf im Wagen, diesen Eintrag wieder öffnen statt einen neuen anzulegen */
    let it=S.items.find(i=>!i.x&&i.d&&!HOLD.has(i.id)&&sid(i)===S.sel&&same(i.n,n)&&i.t<now()-12*36e5);
    if(it){it.n=n;it.d=false;if(!s||!has(s,it.a))it.a=guess(n,S.sel);delete it.q;delete it.o;touch(it)}
    else{room();it={id:uid()+uid(),n,a:guess(n,S.sel),s:S.sel,d:false,t:now()};S.items.push(it)}
    if(q)it.q=q;if(o)it.o=o;
    if(s&&s.s&&s.aisles.length&&!it.a)unk.push(it.id);
  });
  if(full)toast("Die Liste ist voll. Leere erst erledigte Produkte.",5000);
  else if(dup.length){
    const d=dup[dup.length-1],ch=dup.filter(x=>(x.i.q||"")!==x.q||(x.i.o||"")!==x.o);FL=d.i.id;
    if(dup.length>1)toast(dup.length+" Produkte waren schon vorhanden. Angaben ergänzt",5000,ch.length?{t:"Rückgängig",f:()=>ch.slice().reverse().forEach(x=>x.u())}:null);
    else if(ch.length)toast("Produkt war schon vorhanden. "+((d.i.q||"")!==d.q?"Neue Menge: "+d.i.q:"Notiz: "+d.i.o),5000,{t:"Rückgängig",f:d.u});
    else toast("Produkt war schon vorhanden. Menge: "+d.q);
    setTimeout(()=>{FL=null;const r=rowEl(d.i.id);if(r)r.firstElementChild.nextElementSibling.classList.remove("hi")},1800);
  }
  save();render();
  if(FL){const r=rowEl(FL);if(r)r.scrollIntoView({block:"center",behavior:"smooth"})}
  if(unk.length){AQ=AQ.concat(unk);if(!document.body.classList.contains("so"))askNext()}
}
/* Unbekanntes Produkt: nach dem Gang fragen */
function askNext(){
  while(AQ.length){const i=S.items.find(x=>x.id===AQ[0]),s=i&&st(sid(i));if(i&&!i.x&&s&&s.s&&!has(s,i.a))break;AQ.shift()}
  if(!AQ.length){if(document.body.classList.contains("so")&&/data-q=/.test($("sh").innerHTML))closeSheet();return}
  const i=S.items.find(x=>x.id===AQ[0]),s=st(sid(i));
  sheet(`<h2>Wo findest du „${esc(i.n)}“?</h2><p class="hint">${esc(s.name)}: In welchem Gang liegt das Produkt? Die App merkt sich deine Wahl.</p><div class="chips">${s.aisles.map(a=>`<button class="chip" data-q="${esc(a.id)}">${esc(a.name)}</button>`).join("")}</div><button class="skip" id="qskip">Überspringen${AQ.length>1?` (noch ${AQ.length-1})`:""}</button>`);
}
/* Eingefügter Text mit mehreren Zeilen: erst zeigen, was erkannt wurde */
let PST=[];
function pasteSheet(l){
  PST=l.map(p=>({...p,n:p.n[0].toUpperCase()+p.n.slice(1),old:S.items.some(i=>!i.x&&!i.d&&sid(i)===S.sel&&same(i.n,p.n))}));PST.forEach(p=>{p.on=!p.old});
  sheet(`<h2>${PST.length} Produkte gefunden</h2><p class="hint">Tippe weg, was du schon hast. Der Rest kommt zu ${esc(st(S.sel).name)}.</p>`
    +PST.map((p,x)=>`<button class="lr sel${p.on?" on":""}" data-pi="${x}" role="checkbox" aria-checked="${p.on}"><span class="ck"></span><span class="lt"><b>${esc(p.n)}</b>${p.old||p.o?`<small>${esc([p.o,p.old?"steht schon auf der Liste":""].filter(Boolean).join(" · "))}</small>`:""}</span>${p.q?`<span class="pq">${esc(p.q)}</span>`:""}</button>`).join("")
    +`<button class="fin" id="pgo"></button>`);
  pasteCount();
}
function pasteCount(){const n=PST.filter(p=>p.on).length;$("pgo").textContent=n?n+(n===1?" Produkt":" Produkte")+" übernehmen":"Nichts übernehmen"}
function pasteGo(){const l=PST.filter(p=>p.on);PST=[];closeSheet();if(l.length)addAll(l)}
const kill=i=>{i.x=1;touch(i)};
/* Löschen mit Rückgängig */
function del(l,msg){
  if(!l.length)return;
  const u=undoer(l);l.forEach(kill);EX=null;save();render();
  toast(msg||(l.length>1?l.length+" Produkte entfernt":l[0].n+" gelöscht"),5000,{t:"Rückgängig",f:u});
}
/* Abhaken: bleibt drei Sekunden an seinem Platz, dann rutscht alles gemeinsam nach unten */
let ht;
/* ---- Laufweg lernen ----
   S.way je Geschäft, nur auf diesem Gerät: c = Gänge des laufenden Einkaufs in der Reihenfolge des Abhakens, ct = letzter Haken,
   l = die letzten Einkäufe, no = abgelehnter Vorschlag */
const wayOf=s=>S.way[s.id]||(S.way[s.id]={c:[],ct:0,l:[],no:""});
function wayTick(i){
  const s=st(sid(i));if(!s.s||!has(s,i.a))return;
  const w=wayOf(s);if(w.c.length&&now()-w.ct>3*36e5)wayEnd(s);
  if(!w.c.includes(i.a))w.c.push(i.a);w.ct=now();
}
/* Einkauf zu Ende: Er zählt ab drei verschiedenen Gängen */
function wayEnd(s){const w=S.way[s.id];if(!w)return;if(w.c.length>2)w.l=[...w.l,w.c].slice(-5);w.c=[]}
function wayTip(s){const w=s.s&&S.way[s.id],r=w&&w.l.length>2&&laufweg(s.aisles.map(a=>a.id),w.l);return r&&r.neu.join()!==w.no?r:null}
function wayGo(yes){
  const s=S.stores.find(x=>(S.view==="all"||S.view===x.id)&&wayTip(x));if(!s)return;
  const w=wayOf(s),r=wayTip(s),old=s.aisles.slice(),c=L;w.l=[];
  if(!yes){w.no=r.neu.join();save(true);render();return}
  s.aisles=r.neu.map(id=>old.find(a=>a.id===id));touch(s);save();render();
  toast(s.name+" ist neu sortiert",5000,{t:"Rückgängig",f:()=>{if(L!==c||st(s.id)!==s)return;s.aisles=old;w.no=r.neu.join();touch(s);save();render()}});
}
/* Karten über der Liste, sobald nichts mehr offen ist */
function cards(done){
  const s=S.stores.find(x=>(S.view==="all"||S.view===x.id)&&wayTip(x)),nm=id=>{const [e,n]=splitName(s.aisles.find(a=>a.id===id).name);return esc(n||e)};
  let h="";
  if(s){const r=wayTip(s);h+=`<section class="cd"><h3>Laufweg bei ${esc(s.name)} anpassen?</h3><p>Du holst „${nm(r.erst)}“ meist vor „${nm(r.dann)}“. Soll die Liste so sortiert werden?</p><div><button class="no" id="wn">Nein</button><button id="wy">Anpassen</button></div></section>`}
  if(done)h+=`<section class="cd"><h3>Alles eingekauft 🎉</h3><p>${done} ${done===1?"Produkt":"Produkte"} im Wagen</p><div><button id="fi">Einkauf abschließen</button></div></section>`;
  return h;
}
function tick(i){
  i.d=!i.d;touch(i);try{navigator.vibrate&&navigator.vibrate(10)}catch(_){}
  if(i.d){HOLD.add(i.id);WK.go();wayTick(i)}else HOLD.delete(i.id);
  save();render();clearTimeout(ht);ht=setTimeout(settle,3000);
}
function settle(){
  if(!HOLD.size)return;
  if(SW&&SW.on){ht=setTimeout(settle,600);return}
  HOLD.forEach(id=>{const r=rowEl(id);if(r&&EX!==id)r.classList.add("lv")});
  setTimeout(()=>{HOLD.clear();S.stores.forEach(s=>{if(!S.items.some(i=>!i.x&&!i.d&&sid(i)===s.id))wayEnd(s)});save(true);render();if(!vis().some(i=>!i.d))WK.end()},260);
}
/* Bildschirm beim Einkaufen anlassen: ab dem ersten Haken, bis alles abgehakt ist oder 20 Minuten nichts passiert */
const WK={s:null,on:false,tm:0,
  go(){WK.on=true;clearTimeout(WK.tm);WK.tm=setTimeout(WK.end,20*6e4);WK.req()},
  async req(){
    if(!WK.on||WK.s||document.hidden||!navigator.wakeLock)return;
    try{const l=await navigator.wakeLock.request("screen");if(!WK.on||WK.s){l.release();return}WK.s=l;l.addEventListener("release",()=>{if(WK.s===l){WK.s=null;stat()}});stat()}catch(e){}
  },
  end(){WK.on=false;clearTimeout(WK.tm);const l=WK.s;WK.s=null;if(l)l.release().catch(()=>{});stat()}
};
/* ---- Fenster von unten. Die Zurück-Geste schließt das Fenster statt der App. ---- */
let HB=false,BK=false,HP=false,OPN=null;
const BG=["header",".pr","#tabs","#ib","#list",".bar","#start"];
const hPush=()=>{if(!HB)try{history.pushState({tc:1},"");HB=true}catch(e){}};
function sheet(h){
  qrOn=false;clearTimeout(qt);SC.stop();
  const s=$("sh"),neu=!document.body.classList.contains("so");
  s.innerHTML='<div class="gz"><div class="grab"></div></div>'+h;s.style.transform="";
  if(neu){
    OPN=document.activeElement;s.scrollTop=0;document.body.classList.add("so");
    BG.forEach(q=>{const e=document.querySelector(q);if(e)e.inert=true});
    if(BK)HP=true;else hPush();
    coachOff();
  }
  if(!s.contains(document.activeElement))s.focus({preventScroll:true});
}
function closeSheet(){
  if(!document.body.classList.contains("so"))return;
  document.body.classList.remove("so");if(ASK){ASK=false;sync()}SC.stop();NSO=false;EMO_OPEN=null;IGO=false;
  BG.forEach(q=>{const e=document.querySelector(q);if(e)e.inert=false});
  $("sh").style.transform="";
  if(qrOn){qrOn=false;clearTimeout(qt);setTimeout(()=>{if(!qrOn&&!document.body.classList.contains("so"))$("sh").innerHTML=""},400)}
  if(OPN&&OPN.focus&&document.contains(OPN)&&OPN!==document.body)OPN.focus({preventScroll:true});OPN=null;
  setHash();
  setTimeout(coachList,350);
  setTimeout(()=>{if(HB&&!document.body.classList.contains("so")){HB=false;BK=true;history.back()}},60);
}
addEventListener("popstate",()=>{
  const own=BK,so=document.body.classList.contains("so");BK=false;
  if(own){setHash();if(HP){HP=false;if(so)hPush()}return}
  if(so&&HB){HB=false;fixHash();AQ=[];closeSheet()}
});
/* Nach „Zurück“ kann in der Adresse noch eine früher geöffnete Liste stehen */
function fixHash(){const s=parseSecret(location.hash);if(!s||LX.l.some(e=>e.sec===s)||!L)setHash()}
let NSO=false,EMO_OPEN=null,OBSEL=[],IGO=false;
/* Erste Frage einer neuen Liste: Welche Geschäfte? (sobald der Katalog da ist) */
function obShow(){
  if(!L||!S.ob||!CAT.s.length||document.body.classList.contains("so"))return;
  obSheet();
}
function obSheet(){
  const gr=new Map();CAT.s.forEach(e=>{if(!gr.has(e[1]))gr.set(e[1],[]);gr.get(e[1]).push(e)});
  const own=OBSEL.filter(n=>!storeCat(n));
  const chip=n=>`<button class="chip${OBSEL.includes(n)?" on":""}" data-ob="${esc(n)}">${esc(n)}</button>`;
  sheet(`<h2>Welche Geschäfte besuchst du regelmäßig?</h2><p class="hint">Tippe alle an, die du nutzt. Weitere kannst du später jederzeit hinzufügen.</p>`
    +[...gr].map(([g,l])=>`<p class="obg">${esc(g)}</p><div class="chips">${l.map(e=>chip(e[0])).join("")}</div>`).join("")
    +(own.length?`<p class="obg">Eigene</p><div class="chips">${own.map(chip).join("")}</div>`:"")
    +`<div class="ar"><input id="obn" placeholder="Anderes Geschäft" autocomplete="off" aria-label="Anderes Geschäft"><button class="gb" id="oba">Hinzufügen</button></div>`
    +`<button class="fin" id="obk">${OBSEL.length?`Fertig (${OBSEL.length})`:"Fertig"}</button><button class="skip" id="obs">Später</button>`);
}
function obDone(){
  if(OBSEL.length){
    const old=S.stores.filter(s=>s.id==="sm"&&!S.items.some(i=>!i.x&&sid(i)==="sm"));
    OBSEL.slice(0,LIM.stores).forEach(n=>{if(!S.stores.some(s=>nst(s.name)===nst(n))&&S.stores.length<LIM.stores)S.stores.push({id:uid(),name:n,s:0,aisles:[],t:now()})});
    old.forEach(s=>{if(S.stores.length>1){S.gone[s.id]=newer(s.t);dropStore(s.id)}});
    S.sel=S.stores[0].id;
  }
  S.ob=0;OBSEL=[];save();render();closeSheet();coachList();
}
function storeSug(q){
  const k=nst(q),have=new Set(S.stores.map(s=>nst(s.name)));
  const fit=([n,,...more],f)=>[n,...more].some(x=>f(nst(x)));
  let l=CAT.s.filter(e=>!fit(e,x=>have.has(x)));
  if(k){const top=l.filter(e=>fit(e,x=>x.startsWith(k)));l=top.concat(l.filter(e=>!top.includes(e)&&fit(e,x=>x.includes(k))))}
  return l.slice(0,8).map(e=>`<button class="chip sc" data-ns="${esc(e[0])}">${esc(e[0])}</button>`).join("");
}
function newStore(n){
  n=cstr(n,LIM.sname);if(!n)return toast("Bitte einen Namen eingeben");
  const e=storeCat(n);if(e)n=e[0];
  if(S.stores.some(s=>nst(s.name)===nst(n)))return toast(n+" gibt es schon");
  if(S.stores.length>=LIM.stores)return toast("Höchstens "+LIM.stores+" Geschäfte");
  S.stores.push({id:uid(),name:n,s:0,aisles:[],t:now()});NSO=false;save();render();setSheet();
}
function setSheet(){
  const m=S.stores.length;
  sheet(`<h2>Geschäfte</h2><p class="hint">Mit dem Kompass-Schalter werden die Produkte eines Geschäfts nach Gängen sortiert. Die Reihenfolge der Gänge stellst du für jedes Geschäft einzeln ein.</p>${S.stores.map(s=>`<div class="ar sr" data-s="${esc(s.id)}"><input value="${esc(s.name)}" aria-label="Name des Geschäfts"><button data-g="1"${s.s?"":' class="off"'} aria-pressed="${s.s?"true":"false"}" aria-label="Nach Gängen sortieren">${IC.cmp}</button>${s.s?`<button data-e="1" class="gb">Gänge ›</button>`:""}<button data-m="x" aria-label="Geschäft löschen"${m>1?"":" disabled"}>${IC.x}</button></div>`).join("")}${NSO?`<div class="nsb"><input class="fi" id="nsn" placeholder="Name, z. B. REWE" autocomplete="off" aria-label="Name des neuen Geschäfts"><div class="chips" id="nss">${storeSug("")}</div><button class="add2" id="nsa">Hinzufügen</button></div>`:`<button class="add2" id="ns">+ Neues Geschäft</button>`}<button class="fin" id="ok">Fertig</button>`);
  if(NSO){const x=$("nsn");if(x&&x.focus)x.focus()}
}
/* ---- Einstellungen, Über & Datenschutz ---- */
const svg=d=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IM={shop:svg('<path d="M4 10l1.5-5h13L20 10M5 10v9h14v-9M9 19v-5h6v5"/>'),me:svg('<circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4.5-6 8-6s7 2 8 6"/>'),dl:svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  mv:svg('<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M12 8v7M9 12l3 3 3-3"/>'),lock:svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),eye:svg('<path d="M3 3l18 18M10.6 6.2A9.6 9.6 0 0 1 12 6c5 0 8.5 4 9.5 6a14 14 0 0 1-2.6 3.3M6.5 7.7A14 14 0 0 0 2.5 12c1 2 4.5 6 9.5 6 1.4 0 2.7-.3 3.8-.8"/>'),
  srv:svg('<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/><path d="M8 7.5h.01M8 16.5h.01"/>')};
const MAIL="gemassmer.apps@gmail.com",REPO="https://github.com/jakobgemassmer/trolley-captain";
function menuSheet(){
  const r=(id,ic,t,s)=>`<button class="lr" id="${id}"><span class="le">${ic}</span><span class="lt"><b>${t}</b><small>${esc(s)}</small></span></button>`;
  sheet(`<h2>Einstellungen</h2>${r("ms",IM.shop,"Geschäfte und Gänge",S.stores.map(s=>s.name).join(", "))}${r("mn",IM.me,"Dein Name",ME||"Noch kein Name")}${L?r("mv",IM.mv,"Auf neues Gerät mitnehmen",lists().length>1?"Alle "+lists().length+" Listen auf einmal":"Mit QR-Code oder Link"):""}${STANDALONE?"":r("inst",IM.dl,"Als App installieren","Auch ohne Netz nutzen")}${r("ab",IM.lock,"Über & Datenschutz","Was gespeichert wird")}`);
}
function aboutSheet(){
  const p=(ic,t,s)=>`<div class="pt"><span class="pi">${ic}</span><p><b>${t}</b>${s}</p></div>`;
  sheet(`<h2>Über & Datenschutz</h2>`
    +p(IM.lock,"Verschlüsselt","Produkte und Namen kann nur lesen, wer den Schlüssel zur Liste hat. Er steckt im QR-Code und im Link.")
    +p(IM.eye,"Kein Konto, kein Tracking","Keine Werbung, keine Auswertung, keine Cookies.")
    +p(IM.srv,"Wo es liegt","Verschlüsselt bei Supabase in Irland. Die App selbst kommt von GitHub. Beide sehen beim Aufruf deine IP-Adresse.")
    +`<a class="lr on" id="abm" href="mailto:${MAIL}"><span class="le">${IM.me}</span><span class="lt"><small>Wer dahintersteckt</small><b>Jakob Gemassmer</b><small class="ml">${MAIL}</small></span></a><p class="hint sm lz">Open-Source-Projekt auf <a id="abg" href="${REPO}" target="_blank" rel="noopener noreferrer">GitHub</a>, Lizenz: AGPL-3.0</p>`
    +`<button class="add2" id="abd">Ganze Datenschutzerklärung</button><button class="fin" id="ok">Fertig</button>`);
  $("sh").scrollTop=0;
}
/* Beschreibt, was die App wirklich tut. Bei Änderungen an Speicher, Abgleich oder Anbietern mit anpassen. */
function privacySheet(){
  const t=(h,x)=>`<h3>${h}</h3><p>${x}</p>`;
  sheet(`<h2>Datenschutzerklärung</h2><div class="tx">`
    +t("Verantwortlich",`Jakob Gemassmer, <a href="mailto:${MAIL}">${MAIL}</a>`)
    +t("Kurz gesagt","Kein Konto, keine Werbung, keine Tracker, keine Cookies.")
    +t("Auf deinem Gerät","Listen, Schlüssel, dein Name und Einstellungen liegen im Browser, bis du sie löschst. Das ist technisch erforderlich (§ 25 Abs. 2 TDDDG). Beim Scannen eines QR-Codes wird das Kamerabild nur auf deinem Gerät ausgewertet und nicht gespeichert.")
    +t("Abgleich","Einträge, Listen- und Personennamen werden auf deinem Gerät verschlüsselt und bei Supabase (Supabase Pte. Ltd., Singapur) in einer Datenbank in Irland gespeichert. Ich kann die Inhalte ohne den Link zur Liste nicht lesen. Unverschlüsselt sind technische Kennungen, Zeitpunkte und Löschvermerke. Supabase verarbeitet außerdem deine IP-Adresse. Für Zugriffe außerhalb der EU gelten Standardvertragsklauseln. Auch Geschäfte und Gänge werden verschlüsselt gespeichert.")
    +t("Teilen","Wer Link oder QR-Code hat, kann die Liste lesen und ändern.")
    +t("Hosting","GitHub Pages (GitHub Inc., USA) verarbeitet beim Aufruf deine IP-Adresse. GitHub ist nach dem EU-US Data Privacy Framework zertifiziert.")
    +t("Speicherdauer","Gelöschte Einträge werden frühestens nach 30 Tagen entfernt, sobald jemand die Liste wieder öffnet. „Liste verlassen“ löscht nur die Daten auf deinem Gerät. „Liste für alle löschen“ (über das Teilen-Symbol) überschreibt alle Inhalte auf dem Server sofort. Von den anderen Geräten verschwindet die Liste, sobald sie dort mit Netz geöffnet wird. Leere technische Einträge werden frühestens nach 30 Tagen entfernt. Dauerhaft bleibt nur der Vermerk, dass die Liste gelöscht ist. Wie lange Supabase und GitHub IP-Adressen aufbewahren, legen sie selbst fest.")
    +t("Rechtsgrundlage","Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse am Betrieb der App).")
    +t("Deine Rechte","Auskunft, Berichtigung, Löschung, Einschränkung und Beschwerde bei einer Aufsichtsbehörde. Der Verarbeitung kannst du aus Gründen deiner besonderen Situation jederzeit widersprechen.")
    +`<p class="dt">Stand: Dezember 2026</p></div><button class="fin" id="abk">Zurück</button>`);
  $("sh").scrollTop=0;
}
function aisleSheet(id){
  ce=id;const s=st(id),n=s.aisles.length;
  sheet(`<h2>Gänge: ${esc(s.name)}</h2><p class="hint">So läufst du durch ${esc(s.name)}. Die Liste wird in dieser Reihenfolge sortiert.</p>${s.aisles.map((a,x)=>{const [em,tx]=splitName(a.name);return `<div class="ar gg" data-a="${esc(a.id)}"><button class="em${EMO_OPEN===a.id?" on":""}" data-em="1" aria-label="Emoji wählen" aria-expanded="${EMO_OPEN===a.id}">${esc(em||"＋")}</button><input value="${esc(tx)}" aria-label="Name des Gangs"><button data-m="-1" aria-label="Nach oben"${x?"":" disabled"}>${IC.up}</button><button data-m="1" aria-label="Nach unten"${x<n-1?"":" disabled"}>${IC.dn}</button><button data-m="x" aria-label="Gang löschen">${IC.x}</button></div>`+(EMO_OPEN===a.id?emoGrid(tx):"")}).join("")}<button class="add2" id="na">+ Neuen Gang hinzufügen</button><button class="add2" id="nd">Standard-Gänge ergänzen</button><button class="fin" id="back">Fertig</button>`);
}
function emoGrid(tx){
  if(!CX.emo.length)return `<div class="emg"><p>Emojis werden geladen, sobald die App online ist.</p></div>`;
  const sg=emoSug(tx),rest=CX.emo.map(x=>x[0]).filter(e=>!sg.includes(e));
  const b=e=>`<button data-pe="${esc(e)}">${esc(e)}</button>`;
  return `<div class="emg">${sg.length?`<p>Passend</p><div>${sg.map(b).join("")}</div><p>Alle</p>`:""}<div>${rest.map(b).join("")}</div></div>`;
}
/* Kopplung: Der Code liegt nur im Adress-Fragment (wird nie an einen Server gesendet) */
/* Geschäft entfernen: Produkte wandern ins erste verbleibende Geschäft */
function dropStore(id){
  const x=S.stores.findIndex(s=>s.id===id);if(x<0||S.stores.length<2)return;
  const f=S.stores[x===0?1:0].id;
  S.items.forEach(i=>{if(i.s===id){i.s=f;i.a=guess(i.n,f);touch(i)}});
  S.stores.splice(x,1);
  if(!st(S.sel))S.sel=S.stores[0].id;
  if(S.view!=="all"&&!st(S.view))S.view="all";
}
function merge(p){
  if(!isObj(p)||!Array.isArray(p.i)||p.i.length>LIM.items*2||(p.s!=null&&(!Array.isArray(p.s)||p.s.length>LIM.stores*2)))throw new Error("Ungültige Daten");
  let na=0,nu=0;
  const rowAis=(arr,max)=>{const out=[],seen=new Set();(Array.isArray(arr)?arr:[]).slice(0,max).forEach(x=>{
    if(!Array.isArray(x))return;const aid=cid(x[0]),an=cstr(x[1],LIM.aname);if(aid&&an&&!seen.has(aid)){seen.add(aid);out.push({id:aid,name:an})}});return out};
  const legacy=rowAis(p.a,LIM.aisles);
  const ps=new Map();
  (Array.isArray(p.s)?p.s:[]).slice(0,LIM.stores).forEach(r=>{
    if(!Array.isArray(r))return;const id=cid(r[0]),name=cstr(r[1],LIM.sname);if(!id||!name)return;
    ps.set(id,{id,name,s:r[2]?1:0,aisles:Array.isArray(r[3])?rowAis(r[3],LIM.aisles):null,t:cts(r[4]),x:r[5]?1:0});
  });
  const rows=[];
  p.i.slice(0,LIM.items*2).forEach(r=>{
    if(!Array.isArray(r))return;const id=cid(r[0]),n=cstr(r[1],LIM.name);if(!id||!n)return;
    rows.push({id,n,a:r[2]?cid(r[2]):"",d:r[3]?1:0,t:cts(r[4]),x:r[5]?1:0,s:r[6]?cid(r[6]):"",q:cstr(r[7],LIM.q),o:cstr(r[8],LIM.note),v:!!r[9]});
  });
  const alOf=id=>{const x=ps.get(id);return x&&x.aisles?x.aisles:legacy};
  /* erst neue Geschäfte übernehmen, dann gelöschte entfernen */
  ps.forEach(x=>{if(!x.x&&!st(x.id)&&!(S.gone[x.id]>=x.t)&&S.stores.length<LIM.stores)S.stores.push({id:x.id,name:x.name,s:x.s,aisles:x.s?alOf(x.id).map(a=>({...a})):[],t:x.t})});
  ps.forEach(x=>{if(!x.x)return;if(!(S.gone[x.id]>=x.t))S.gone[x.id]=x.t;const s=st(x.id);if(s&&x.t>=(s.t||0))dropStore(x.id)});
  S.stores.forEach(s=>{const x=ps.get(s.id);if(x&&x.aisles&&x.t>(s.t||0)){
    s.name=x.name;s.s=x.s;s.aisles=x.aisles.map(a=>({...a}));s.t=x.t;
    S.items.forEach(i=>{if(!i.x&&sid(i)===s.id&&!has(s,i.a))i.a=guess(i.n,s.id)})}});
  rows.forEach(r=>{if(r.x)return;const s=st(r.s);if(s&&s.s&&r.a&&!has(s,r.a)&&s.aisles.length<LIM.aisles){const f=alOf(s.id).find(a=>a.id===r.a);if(f)s.aisles.push({...f})}});
  const by=new Map(S.items.map(i=>[i.id,i]));
  rows.forEach(r=>{
    const o=by.get(r.id);
    if(o){if(r.t>o.t){o.n=r.n;o.a=r.a;if(r.s)o.s=r.s;o.d=!!r.d;o.t=r.t;if(!r.v){if(r.q)o.q=r.q;else delete o.q;if(r.o)o.o=r.o;else delete o.o}else if(o.q||o.o)o.t++; /* v: von einer alten Version ohne Mengen geschrieben. Eigene Angaben behalten und wieder hochladen */
      if(r.x)o.x=1;else delete o.x;nu++}return}
    room();if(S.items.length>=LIM.items)return;
    const it={id:r.id,n:r.n,a:r.a,s:r.s,d:!!r.d,t:r.t};if(r.x)it.x=1;if(r.q)it.q=r.q;if(r.o)it.o=r.o;
    S.items.push(it);by.set(r.id,it);if(!r.x){na++;hbump(S.hist,r.n)}
  });
  /* Gleiches Produkt gleichzeitig auf zwei Geräten eingetragen: Alle Geräte behalten denselben Eintrag (kleinste Kennung) */
  const neu=new Set(rows.filter(r=>!r.x&&!r.d).map(r=>r.id)),keep=new Map();
  S.items.filter(i=>!i.x&&!i.d).sort((a,b)=>a.id<b.id?-1:1).forEach(i=>{
    const k=sid(i)+"|"+(clean(i.n)||i.n).toLowerCase(),o=keep.get(k);
    if(!o){keep.set(k,i);return}
    if(!neu.has(i.id)&&!neu.has(o.id))return;
    const t=Math.max(o.t,i.t)+1,q=qMax(o.q||"",i.q||""),no=o.o||i.o||"";
    if(q!==(o.q||"")||no!==(o.o||"")){if(q)o.q=q;if(no)o.o=no;o.t=t}
    i.x=1;i.t=t;
  });
  return[na,nu];
}
/* ---- Listen ---- */
const LE=["🛒","🏠","🛋️","🎁","🎉","🏖️","👶","🐾"];
const secUrl=()=>location.origin+location.pathname+"#secret="+L.sec;
function lsub(e,s,n){
  const o=others(s,e),nm=o.filter(p=>p.n).map(p=>p.n),un=o.length-nm.length;
  const w=nm.slice(0,3).concat(nm.length+un>Math.min(nm.length,3)?[(nm.length-Math.min(nm.length,3)+un)+" weitere"]:[]);
  return (n?n+" offen":"nichts offen")+(w.length?" · mit "+und(w):"");
}
const cntOpen=s=>s.items.filter(i=>!i.x&&!i.d).length;
function listSheet(){
  coachDone("l");
  sheet(`<h2>Meine Listen</h2>${lists().map(e=>{const s=e.k===CK?S:load(e.k),[em,tx]=splitName(lname(e));
    return `<div class="lr${e.k===CK?" on":""}"><button class="lb" data-lo="${esc(e.k)}"${e.k===CK?' aria-current="true"':""}><span class="le">${esc(em||"🛒")}</span><span class="lt"><b>${esc(tx||em)}</b><small data-lc="${esc(e.k)}">${esc(lsub(e,s,cntOpen(s)))}</small></span></button><button class="lp" data-lr="${esc(e.k)}" aria-label="${esc(lname(e))} umbenennen">${IC.pen}</button></div>`}).join("")}`
    +`<button class="add2" id="nl">+ Neue Liste</button><button class="skip wi" id="sc">${IC.scan}Geteilte Liste öffnen</button>`);
  lists().forEach(e=>{if(e.k!==CK)peek(e)});
}
/* Zahl der offenen Produkte einer nicht geöffneten Liste nachladen, ohne sie zu öffnen */
async function peek(e){
  try{
    const s=load(e.k),y=loadSY(e.k),d=await derive(e.sec),l={id:d.id,key:d.key};
    const r=await req(SB+"/rest/v1/items?select=id,data,deleted,t&or=(id.like.i*,id.eq.mname)"+since(y)+"&limit=1000",{headers:H(0,l),cache:"no-store"});
    if(!r.ok)return;
    const by=new Map(s.items.map(i=>[i.id,i]));
    for await(const {rid,k,id,o,t} of unpack(await r.json(),l)){
      if(rid==="mname"&&t>e.nt)lxDo(x=>{const a=x.l.find(z=>z.k===e.k),n=cstr(o.n,LIM.lname);if(a&&n){a.n=n;a.nt=t}});
      if(k==="i"){const a=by.get(id);if(!a||t>a.t)by.set(id,{x:o.x,d:o.d})}
    }
    const el=[...$("sh").querySelectorAll("[data-lc]")].find(z=>z.dataset.lc===e.k);
    if(!el)return;
    el.textContent=lsub(e,s,cntOpen({items:[...by.values()]}));
    const [em,tx]=splitName(lname(entry(e.k)||e)),b=el.closest(".lb");b.querySelector(".le").textContent=em||"🛒";b.querySelector("b").textContent=tx||em;
  }catch(z){}
}
let LEM="🛒",LCP=true;
const emoRow=()=>`<div class="emr" role="group" aria-label="Symbol">${LE.map(x=>`<button data-le="${x}" class="${LEM===x?"on":""}" aria-pressed="${LEM===x}">${x}</button>`).join("")}</div>`;
function newListSheet(){
  LEM="🛒";LCP=true;const own=S.stores.filter(s=>s.id!=="sm"||s.aisles.length||s.s);
  sheet(`<h2>Neue Liste</h2><input class="fi" id="nln" placeholder="Name, z. B. WG oder Urlaub" maxlength="${LIM.lname-3}" autocomplete="off" enterkeyhint="done" aria-label="Name der Liste">${emoRow()}`
    +(own.length?`<button class="lr on sel" id="lcp" role="checkbox" aria-checked="true"><span class="ck"></span><span class="lt"><b>Geschäfte übernehmen</b><small>${esc(own.slice(0,3).map(s=>s.name).join(", ")+(own.length>3?" und "+(own.length-3)+" weitere":""))}, samt Gängen</small></span></button>`:"")
    +`<button class="fin" id="nlk">Erstellen</button>`);
  $("nln").focus();
}
/* Geschäfte und gelernte Gänge in eine neue Liste übernehmen, auf Wunsch samt Produkten. Alles mit neuen Kennungen,
   damit der Server die Listen nicht miteinander verknüpfen kann. */
function copyStores(items){
  const m={},lt={},stores=S.stores.map(s=>{const id=m[s.id]=uid();return{...s,id,aisles:s.aisles.map(a=>({...a})),t:now()}}),learn={};
  Object.keys(S.learn).forEach(k=>{const p=k.indexOf("|"),id=m[k.slice(0,p)];if(id){learn[id+k.slice(p)]=S.learn[k];lt[id]=now()}});
  const way={};Object.keys(S.way).forEach(id=>{if(m[id])way[m[id]]=S.way[id]});
  return fin({v:4,stores,learn,lt,way,sel:m[S.sel],view:m[S.view]||"all",hist:items?S.hist:{},
    items:(items||[]).filter(i=>!i.x).map(i=>({...i,id:uid()+uid(),s:m[sid(i)]}))});
}
function newListGo(){
  const n=cstr($("nln").value,LIM.lname-3);if(!n){$("nln").focus();return toast("Gib der Liste einen Namen")}
  const s=$("lcp")&&LCP?copyStores():fin({ob:1});closeSheet();openList(newSec(),{S:s,name:splitName(n)[0]?n:LEM+" "+n});
}
let RNK="";
function renSheet(k){
  const e=entry(k);if(!e)return;RNK=k;const [em,tx]=splitName(e.n);LEM=em||"🛒";
  sheet(`<h2>Liste umbenennen</h2><input class="fi" id="rnn" value="${esc(tx)}" placeholder="Name der Liste" maxlength="${LIM.lname-3}" autocomplete="off" enterkeyhint="done" aria-label="Name der Liste">${emoRow()}<p class="hint">Der Name ändert sich für alle, die diese Liste nutzen.</p><button class="fin m0" id="rnk">Speichern</button>`);
  $("rnn").focus();
}
function renGo(){
  const n=cstr($("rnn").value,LIM.lname-3);if(!n)return toast("Gib der Liste einen Namen");
  lxDo(x=>{const a=x.l.find(z=>z.k===RNK);if(a){a.n=splitName(n)[0]?n:LEM+" "+n;a.nt=newer(a.nt)}});
  if(RNK===CK){save();render()}else flushOthers();
  listSheet();
}
/* ---- Personen und Teilen ---- */
const ago=t=>{const d=Math.floor((new Date().setHours(0,0,0,0)-new Date(t).setHours(0,0,0,0))/864e5);return d<=0?"heute aktiv":d===1?"gestern aktiv":"zuletzt vor "+d+" Tagen aktiv"};
function pplSheet(){
  if(!L)return;
  const e=entry(CK),o=others(S,e),us=new Set();
  sheet(`<h2>${esc(lname(e))}</h2><p class="hint">Diese Personen sehen und ändern die Liste. Alle Einträge und Namen sind verschlüsselt.</p>`
    +`<div class="lr">${av(ME,us)}<span class="lt"><b>${esc(ME||"Du")}</b><small>${ME?"Du":"Noch kein Name"}</small></span><button class="gb2" id="nmb">${ME?"Ändern":"Eintragen"}</button></div>`
    +o.map(p=>`<div class="lr">${av(p.n,us)}<span class="lt"><b>${esc(p.n||"Ohne Namen")}</b><small>${ago(p.t)}</small></span></div>`).join("")
    +`<button class="add2" id="gqr">+ Person einladen</button><button class="skip" id="rnw">Zugang erneuern</button><button class="skip" id="gx">Liste auf diesem Gerät verlassen</button><button class="del" id="dl">Liste für alle löschen</button>`);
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
  ME=n;try{localStorage.setItem("tc-me",n)}catch(e){}
  ASK=false;const e=entry(CK);if(e&&L&&beat(S,e)){save();render()}
  flushOthers();const f=NMT;NMT=null;(f||closeSheet)();
}
function joined(l){
  const n=l.filter(Boolean);
  toast(n.length?n.join(" und ")+(n.length>1?" sind":" ist")+" jetzt dabei":"Ein neues Gerät ist jetzt dabei",3500);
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
  if(svg){qrOn=true;qt=setTimeout(closeSheet,60000)}
}
async function shareLink(url=secUrl(),title="Einkaufsliste „"+lname(entry(CK))+"“"){
  if(navigator.share){try{await navigator.share({title,text:title,url});return}catch(e){if(e&&e.name==="AbortError")return}}
  try{await navigator.clipboard.writeText(url);toast("Link kopiert",3500)}catch(e){toast("Der Link konnte nicht kopiert werden")}
}
const und=l=>l.length>1?l.slice(0,-1).join(", ")+" und "+l[l.length-1]:l[0]||"";
function renewSheet(){
  const e=entry(CK),nm=others(S,e).map(p=>p.n||"Ohne Namen");
  sheet(`<h2>Zugang zu „${esc(lname(e))}“ erneuern?</h2><p class="hint">Der alte Link und QR-Code gelten danach nicht mehr. Produkte, Geschäfte und Gänge bleiben. ${nm.length?`${esc(und(nm))} ${nm.length>1?"brauchen":"braucht"} eine neue Einladung.`:"Alle anderen brauchen eine neue Einladung."}</p>`
    +`<button class="fin m0" id="rnz">Zugang erneuern</button><button class="skip" id="qok">Abbrechen</button>`);
}
/* ---- Alle Listen auf ein neues Handy mitnehmen ---- */
const moveUrl=()=>{const s=[L.sec,...lists().map(e=>e.sec).filter(x=>x!==L.sec)];return location.origin+location.pathname+"#secret="+s[0]+(s.length>1?"&also="+s.slice(1).join("."):"")};
function moveSheet(){
  if(!L)return;
  const n=lists().length;let svg="";try{svg=qrSvg(moveUrl())}catch(e){}
  sheet(`<h2>Auf neues Gerät mitnehmen</h2><p class="hint">${svg?`Scanne den Code mit dem neuen Handy. Es bekommt ${n>1?"alle "+n+" Listen":"deine Liste"}, auf diesem bleibt alles, wie es ist.`:`Für ${n} Listen reicht ein QR-Code nicht. Schick dir den Link selbst und öffne ihn auf dem neuen Handy.`}</p>`
    +(svg?`<div class="qrbox">${svg}</div>`:"")+`<button class="add2 wi" id="mvl">${IC.link}Link senden</button><p class="hint sm">Wer Code oder Link hat, kann ${n>1?"alle deine Listen":"deine Liste"} lesen und ändern.${svg?" Der Code wird nach 60 Sekunden ausgeblendet.":""}</p><button class="fin" id="qok">Fertig</button>`);
  if(svg){qrOn=true;qt=setTimeout(closeSheet,60000)}
}
/* Listen aus einem Link ergänzen, ohne sie zu öffnen. Namen und Zahlen werden nachgeladen. */
function addLists(secs){
  const neu=secs.filter(x=>!LX.l.some(e=>e.sec===x)).slice(0,Math.max(0,LIM.lists-LX.l.length));
  if(neu.length)lxDo(x=>neu.forEach(sec=>x.l.push({k:uid()+uid(),sec,n:"",nt:0,me:uid()+uid()})));
  neu.forEach(sec=>peek(LX.l.find(e=>e.sec===sec)));return neu.length;
}
/* Link oder Code öffnen: die erste Liste zeigen, weitere nur ergänzen */
async function openLink(t){
  const [s,...also]=parseSecrets(t);if(!s)return false;
  const known=LX.l.some(e=>e.sec===s),n=addLists(also);
  const ok=await openList(s,{join:!known&&!n});
  if(ok&&n)toast((known?n:n+1)+(known&&n===1?" Liste":" Listen")+" übernommen",3500);
  return ok;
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
/* ---- QR-Code scannen (nötig für die installierte App auf dem iPhone, dort öffnet die Kamera immer Safari) ---- */
const SC={st:null,tm:0,n:0,
  stop(){SC.n++;clearTimeout(SC.tm);const s=SC.st;SC.st=null;if(s)s.getTracks().forEach(t=>t.stop())},
  lib(){return SC.p||(SC.p=new Promise((ok,no)=>{const s=document.createElement("script");s.src="vendor/jsQR.js";s.onload=()=>ok(window.jsQR);s.onerror=()=>{SC.p=null;no(new Error("jsQR"))};document.head.append(s)}))},
  async run(){
    const n=++SC.n,msg=t=>{const e=$("scm");if(e&&n===SC.n)e.textContent=t};
    let ms;
    try{ms=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"},audio:false})}
    catch(e){const v=$("scv");if(n===SC.n&&v)v.hidden=true;return msg("Die Kamera ist nicht verfügbar oder nicht erlaubt. Füge stattdessen den Link ein.")}
    if(n!==SC.n){ms.getTracks().forEach(t=>t.stop());return}
    SC.st=ms;const v=$("scv");v.srcObject=ms;try{Promise.resolve(v.play()).catch(()=>{})}catch(e){} /* nicht darauf warten: manche Browser antworten erst mit dem ersten Bild */
    let dec;
    try{
      if("BarcodeDetector" in window&&(await BarcodeDetector.getSupportedFormats()).includes("qr_code")){const b=new BarcodeDetector({formats:["qr_code"]});dec=async()=>{const r=await b.detect(v);return r[0]?r[0].rawValue:""}}
    }catch(e){}
    if(!dec){
      let q;try{q=await SC.lib()}catch(e){return msg("Der Scanner konnte nicht geladen werden. Füge stattdessen den Link ein.")}
      const c=document.createElement("canvas"),g=c.getContext("2d",{willReadFrequently:true});
      dec=async()=>{const k=Math.min(1,640/Math.max(v.videoWidth,v.videoHeight));c.width=Math.round(v.videoWidth*k);c.height=Math.round(v.videoHeight*k);g.drawImage(v,0,0,c.width,c.height);const r=q(g.getImageData(0,0,c.width,c.height).data,c.width,c.height,{inversionAttempts:"dontInvert"});return r?r.data:""};
    }
    const loop=async()=>{
      if(n!==SC.n)return;
      try{if(v.videoWidth){const t=await dec();if(n!==SC.n)return;if(t){if(/secret=/.test(t)&&parseSecret(t)){joinGo(t);return}msg("Das ist kein Code einer Einkaufsliste.")}}}catch(e){}
      SC.tm=setTimeout(loop,180);
    };
    loop();
  }
};
function scanSheet(){
  sheet(`<h2>Geteilte Liste öffnen</h2><p class="hint" id="scm" role="status">Halte die Kamera auf den QR-Code der anderen Person.</p><video id="scv" playsinline muted></video><div class="ar"><input id="lk" placeholder="Oder Link einfügen" autocapitalize="off" autocomplete="off" spellcheck="false" aria-label="Link der Liste"><button class="gb" id="jn">Öffnen</button></div>`);
  SC.run();
}
function joinGo(t){
  const l=parseSecrets(t),has=l.length===1&&LX.l.some(e=>e.sec===l[0]);closeSheet();
  openLink(t).then(ok=>{if(ok&&has)toast("„"+lname(entry(CK))+"“ hast du schon")});
}
/* ---- Erklärungen beim ersten Mal ---- */
const hKey=k=>"tc-h-"+k,hSeen=k=>{try{return localStorage.getItem(hKey(k))==="1"}catch(e){return true}};
function coachDone(k){try{localStorage.setItem(hKey(k),"1")}catch(e){}$(k==="l"?"co":"cq").hidden=true}
function coachOff(){$("co").hidden=true}
function coachList(){
  if(!(NEWVER||CNEW)||!L||hSeen("l")||S.ob||document.body.classList.contains("so"))return;
  $("coh").textContent=NEWVER?"Neu: mehrere Listen":"Das ist deine erste Liste";
  $("cot").textContent="Tippe auf den Namen, um ihn zu ändern oder weitere Listen anzulegen, zum Beispiel für die WG. Jede Liste kannst du mit anderen Personen teilen.";
  $("co").hidden=false;
}
function coachQty(){if(L&&!hSeen("q"))$("cq").hidden=false}
/* ---- Installieren ---- */
const IPHN=/iPhone|iPod/.test(UA),SAFARI=IOS&&!/CriOS|FxiOS|EdgiOS/.test(UA);
function installGo(){
  if(IP){const p=IP;IP=null;try{p.prompt();Promise.resolve(p.userChoice).then(c=>{if(c&&c.outcome==="accepted")ibOff();else ibShow()},()=>{})}catch(e){}ibShow();return}
  const S1=(l)=>`<ol class="stps">${l.map(x=>`<li><span>${x}</span></li>`).join("")}</ol>`;
  if(IOS){
    IGO=true;
    /* Die installierte App hat auf dem iPhone einen eigenen Speicher. Die Adresse nimmt deshalb alle Listen mit. */
    sheet(`<h2>So kommt die App auf dein ${IPHN?"iPhone":"iPad"}</h2>${S1([`Tippe ${SAFARI&&IPHN?"unten":"oben"} auf Teilen ${IC.ios}. Siehst du es nicht, tippe erst auf „···“.`,"Wähle „Zum Home-Bildschirm“.","Tippe auf „Hinzufügen“."])}<p class="hint">Apple erlaubt Web-Apps keinen direkten Installieren-Knopf. Deine Listen kommen mit, solange dieses Fenster offen ist.</p><button class="fin m0" id="ok">Fertig</button>`);
    if(L)try{history.replaceState(history.state,"",moveUrl())}catch(e){}
  }else sheet(`<h2>Als App installieren</h2>${S1(["Öffne oben rechts das Menü deines Browsers (drei Punkte).","Wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.","Bestätige mit „Installieren“."])}<p class="hint">Schon installiert? Dann findest du Trolley Captain bei deinen Apps.</p><button class="fin m0" id="ok">Fertig</button>`);
}
const byRow=t=>{const r=t.closest(".sw");return r?S.items.find(x=>x.id===r.dataset.id&&!x.x):null};
const setX=id=>{
  EX=EX===id?null:id;XG=false;if(document.activeElement&&$("list").contains(document.activeElement))document.activeElement.blur();render();
  const r=EX&&rowEl(EX);if(!r)return;
  r.lastElementChild.classList.add("neu"); /* nur beim Öffnen einblenden, nicht bei jedem Neuzeichnen */
  const q=r.getBoundingClientRect(),u=document.querySelector(".bar").getBoundingClientRect().top-10;
  if(q.bottom>u)scrollBy({top:Math.min(q.bottom-u,q.top-10),behavior:"smooth"});
};
$("list").onclick=e=>{
  if(now()-SWC<350)return;
  if(e.target.id==="clr"||e.target.id==="fi"){del(vis().filter(i=>i.d&&!HOLD.has(i.id)),e.target.id==="fi"?"Einkauf abgeschlossen":"");return}
  if(e.target.id==="wy"||e.target.id==="wn"){wayGo(e.target.id==="wy");return}
  const i=byRow(e.target);if(!i)return;
  if(e.target.closest(".ex")){
    const b=e.target.closest("button");if(!b)return;
    if(b.id==="xf"){setX(i.id);return}
    if(b.id==="xd"){del([i]);return}
    if(b.id==="xg"||b.id==="xg2"){XG=true;render();return}
    if(b.id==="xm"||b.id==="xp"){const q=qStep(i.q||"",b.id==="xp"?1:-1);if(q)i.q=q;else delete i.q}
    else if(b.dataset.s){i.s=b.dataset.s;i.a=guess(i.n,i.s);XG=false}
    else if(b.dataset.a){i.a=b.dataset.a;XG=false;learn(i,b.dataset.a)}
    else return;
    touch(i);save();render();return;
  }
  if(e.target.closest(".mo")||e.target.closest(".qy")){setX(i.id);return}
  tick(i);
};
$("list").onchange=e=>{
  const i=byRow(e.target),v=e.target.value;if(!i)return;
  if(e.target.id==="xn"){
    const p=i.q?{n:v,q:""}:splitQ(v),n=cstr(p.n,LIM.name);if(!n||(n===i.n&&!p.q))return;
    if(n!==i.n){i.n=n;hbump(S.hist,n);const a=guess(n,sid(i));if(a)i.a=a}
    if(p.q)i.q=p.q;
  }else if(e.target.id==="xq"){const p=qp(v),q=p?qf(p.v,p.u):cstr(v,LIM.q);if(q&&q!=="1")i.q=q;else delete i.q}
  else if(e.target.id==="xo"){const o=cstr(v,LIM.note);if(o)i.o=o;else delete i.o}
  else return;
  touch(i);save();RD=true;stat();
};
$("list").addEventListener("focusin",e=>{if(e.target.id==="xq")e.target.select()});
$("list").addEventListener("focusout",late);
$("list").onkeydown=e=>{if(e.key==="Enter"&&e.target.tagName==="INPUT"){e.preventDefault();e.target.blur()}};
/* Wischen nach links löscht */
let SW=null,SWC=0;
$("list").addEventListener("pointerdown",e=>{const t=e.target.closest(".it");SW=t&&!e.button?{t,w:t.closest(".sw"),x:e.clientX,y:e.clientY,id:e.pointerId,on:false,dx:0}:null});
$("list").addEventListener("pointermove",e=>{
  if(!SW||e.pointerId!==SW.id)return;
  const dx=e.clientX-SW.x,dy=e.clientY-SW.y;
  if(!SW.on){
    if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){SW=null;return}
    if(dx>-12||Math.abs(dx)<Math.abs(dy)*1.3)return;
    SW.on=true;SW.w.classList.add("mv");try{SW.t.setPointerCapture(e.pointerId)}catch(_){}
  }
  SW.dx=Math.min(0,dx);SW.t.style.transform="translateX("+SW.dx+"px)";SW.w.classList.toggle("rdy",-SW.dx>SW.w.offsetWidth*.35);
});
const swEnd=e=>{
  const s=SW;if(!s||e.pointerId!==s.id)return;SW=null;if(!s.on)return;
  SWC=now();const i=byRow(s.t),ok=e.type==="pointerup"&&s.w.isConnected&&s.dx<-100&&s.w.classList.contains("rdy")&&i;
  s.w.classList.remove("mv");s.t.style.transform=ok?"translateX(-105%)":"";
  setTimeout(()=>{if(ok&&!i.x)del([i]);else{s.w.classList.remove("rdy");if(RD)render()}},190);
};
$("list").addEventListener("pointerup",swEnd);$("list").addEventListener("pointercancel",swEnd);
/* Fenster am Griff nach unten ziehen */
let GR=null;
$("sh").addEventListener("pointerdown",e=>{if(e.target.closest(".gz")&&!e.button){GR={y:e.clientY,d:0,id:e.pointerId};try{$("sh").setPointerCapture(e.pointerId)}catch(_){}$("sh").classList.add("drag")}});
$("sh").addEventListener("pointermove",e=>{if(GR&&e.pointerId===GR.id){GR.d=Math.max(0,e.clientY-GR.y);$("sh").style.transform="translateY("+GR.d+"px)"}});
const grEnd=e=>{if(!GR)return;const d=GR.d;GR=null;$("sh").classList.remove("drag");$("sh").style.transform="";if(d>90){AQ=[];closeSheet()}};
$("sh").addEventListener("pointerup",grEnd);$("sh").addEventListener("pointercancel",grEnd);
addEventListener("keydown",e=>{if(e.key==="Escape"&&document.body.classList.contains("so")){AQ=[];closeSheet()}});
$("sh").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.q!==undefined){
    const i=S.items.find(x=>x.id===AQ[0]),s=i&&st(sid(i));
    if(i&&s&&has(s,b.dataset.q)){i.a=b.dataset.q;touch(i);learn(i,b.dataset.q);save();render()}
    AQ.shift();askNext();return;
  }
  if(b.dataset.pi){const p=PST[b.dataset.pi];p.on=!p.on;b.classList.toggle("on",p.on);b.setAttribute("aria-checked",p.on);pasteCount();return}
  if(b.id==="pgo"){pasteGo();return}
  if(b.id==="qskip"){AQ.shift();askNext();return}
  if(b.dataset.ob){const n=b.dataset.ob,x=OBSEL.indexOf(n);if(x<0)OBSEL.push(n);else OBSEL.splice(x,1);obSheet();return}
  if(b.id==="oba"){const v=cstr($("obn").value,LIM.sname);if(v){const e=storeCat(v),n=e?e[0]:v;if(!OBSEL.includes(n))OBSEL.push(n)}obSheet();return}
  if(b.id==="obk"){obDone();return}
  if(b.id==="obs"){S.ob=0;OBSEL=[];save();closeSheet();coachList();return}
  if(b.dataset.ns){newStore(b.dataset.ns);return}
  if(b.id==="nsa"){newStore($("nsn").value);return}
  if(b.dataset.pe){
    const s1=st(ce),r=b.closest(".ar")||null,a=s1&&s1.aisles.find(x=>x.id===EMO_OPEN);
    if(a&&CX.emo.some(x=>x[0]===b.dataset.pe)){a.name=cstr(b.dataset.pe+" "+splitName(a.name)[1],LIM.aname);touch(s1);save();render()}
    EMO_OPEN=null;aisleSheet(ce);return;
  }
  if(b.dataset.em){const r=b.closest(".ar");EMO_OPEN=EMO_OPEN===r.dataset.a?null:r.dataset.a;aisleSheet(ce);return}
  if(b.id==="ok"){closeSheet();return}
  if(b.dataset.lo!==undefined){const e1=entry(b.dataset.lo);closeSheet();if(e1)openList(e1.sec);return}
  if(b.dataset.lr!==undefined){renSheet(b.dataset.lr);return}
  if(b.dataset.le){LEM=b.dataset.le;b.parentNode.querySelectorAll("button").forEach(x=>{x.classList.toggle("on",x===b);x.setAttribute("aria-pressed",x===b)});return}
  if(b.id==="lcp"){LCP=!LCP;b.classList.toggle("on",LCP);b.setAttribute("aria-checked",LCP);return}
  if(b.id==="nl"){newListSheet();return}
  if(b.id==="nlk"){newListGo();return}
  if(b.id==="rnk"){renGo();return}
  if(b.id==="sc"){scanSheet();return}
  if(b.id==="jn"){const v=$("lk").value;if(!parseSecret(v))return toast("Das ist kein gültiger Listen-Link");joinGo(v);return}
  if(b.id==="nmb"){nameSheet(pplSheet);return}
  if(b.id==="nmk"){nameGo();return}
  if(b.id==="nms"){nameGo(true);return}
  if(b.id==="lks"){shareLink();return}
  if(b.id==="ms"){setSheet();return}
  if(b.id==="mn"){nameSheet(menuSheet);return}
  if(b.id==="ab"||b.id==="abk"){aboutSheet();return}
  if(b.id==="abd"){privacySheet();return}
  if(b.id==="inst"){closeSheet();setTimeout(installGo,80);return}
  if(b.id==="gqr"){qrSheet();return}
  if(b.id==="qok"){closeSheet();return}
  if(b.id==="lvk"){leaveList();return}
  if(b.id==="gx"){leaveSheet();return}
  if(b.id==="rnw"){renewSheet();return}
  if(b.id==="rnz"){renew();return}
  if(b.id==="mv"){moveSheet();return}
  if(b.id==="mvl"){shareLink(moveUrl(),"Meine Einkaufslisten");return}
  if(b.id==="dl"){deleteSheet();return}
  if(b.id==="dlk"){deleteList();return}
  if(b.id==="back"){EMO_OPEN=null;setSheet();return}
  const sr=b.closest(".sr");
  if(sr){
    const x=S.stores.findIndex(a=>a.id===sr.dataset.s),s0=S.stores[x];
    if(b.dataset.e){aisleSheet(s0.id);return}
    if(b.dataset.g){
      s0.s=s0.s?0:1;touch(s0);let first=false;
      if(s0.s){
        first=!s0.aisles.length;if(first)s0.aisles=defA();
        S.items.forEach(i=>{if(!i.x&&sid(i)===s0.id&&!has(s0,i.a)){i.a=guess(i.n,s0.id);touch(i)}});
      }
      save();render();if(first)aisleSheet(s0.id);else setSheet();return;
    }
    const u=undoer(S.items.filter(i=>!i.x&&sid(i)===s0.id)),bk={...s0},c=L;
    S.gone[s0.id]=newer(s0.t);dropStore(s0.id);
    save();render();setSheet();
    toast(bk.name+" entfernt",5000,{t:"Rückgängig",f:()=>{if(L!==c||st(bk.id))return;delete S.gone[bk.id];bk.t=newer(bk.t+1);S.stores.splice(x,0,bk);if(S.lt[bk.id])S.lt[bk.id]=newer(bk.t);u();if($("sh").querySelector(".sr"))setSheet()}});
    return;
  }
  if(b.id==="ns"){NSO=true;setSheet();return}
  const s1=st(ce);
  if(b.id==="na"){
    if(s1.aisles.length>=LIM.aisles)return toast("Höchstens "+LIM.aisles+" Gänge");
    const na={id:uid(),name:"🛒 Neuer Gang"};s1.aisles.push(na);touch(s1);EMO_OPEN=na.id;save();render();aisleSheet(ce);
    const l=$("sh").querySelectorAll(".ar input");l[l.length-1].select();return;
  }
  if(b.id==="nd"){
    defA().forEach(a=>{if(!has(s1,a.id)&&s1.aisles.length<LIM.aisles)s1.aisles.push(a)});touch(s1);
    S.items.forEach(i=>{if(!i.x&&sid(i)===s1.id&&!has(s1,i.a)){i.a=guess(i.n,s1.id);touch(i)}});
    save();render();aisleSheet(ce);return;
  }
  const r=b.closest(".ar");
  if(r&&s1){
    const x=s1.aisles.findIndex(a=>a.id===r.dataset.a),m=b.dataset.m;touch(s1);
    if(m==="x")s1.aisles.splice(x,1);
    else{const y=x+Number(m);[s1.aisles[x],s1.aisles[y]]=[s1.aisles[y],s1.aisles[x]]}
    save();render();aisleSheet(ce);
  }
};
$("sh").onchange=e=>{
  const sr=e.target.closest(".sr");
  if(sr){const s=st(sr.dataset.s);if(s){const n=cstr(e.target.value,LIM.sname);if(n){const c=storeCat(n);s.name=c&&nst(c[0])===nst(n)?c[0]:n;touch(s);save();render();setSheet()}}return}
  const r=e.target.closest(".ar"),s=st(ce);if(!r||!s)return;
  const a=s.aisles.find(x=>x.id===r.dataset.a);
  if(a){
    const [em]=splitName(a.name),tx=cstr(e.target.value,LIM.aname-4);if(!tx)return;
    let e2=em;if(!em||em==="🛒"){const g=emoSug(tx);if(g.length)e2=g[0]}
    a.name=(e2?e2+" ":"")+tx;touch(s);save();render();
    if(EMO_OPEN===a.id||e2!==em)aisleSheet(ce);
  }
};
$("sh").oninput=e=>{if(e.target&&e.target.id==="nsn")$("nss").innerHTML=storeSug(e.target.value)};
$("sh").onkeydown=e=>{
  if(e.key!=="Enter"||!e.target)return;
  const go={nln:newListGo,rnn:renGo,nmi:()=>nameGo(),lk:()=>$("jn").click()}[e.target.id];if(go){e.preventDefault();go();return}
  if(e.target.id==="nsn"){e.preventDefault&&e.preventDefault();newStore(e.target.value)}
  if(e.target.id==="obn"){e.preventDefault&&e.preventDefault();const v=cstr(e.target.value,LIM.sname);if(v){const c=storeCat(v),n=c?c[0]:v;if(!OBSEL.includes(n))OBSEL.push(n)}obSheet()}
};
$("tabs").onclick=e=>{const b=e.target.closest(".tab");if(!b)return;S.view=b.dataset.v;if(S.view!=="all")S.sel=S.view;save(true);render()};
$("tg").onclick=e=>{const b=e.target.closest("button");if(!b)return;S.sel=b.dataset.t;if(S.view!=="all")S.view=S.sel;save(true);render()};
$("in").oninput=showSg;
/* Das Eingabefeld würde Zeilenumbrüche verschlucken und alles zu einem Produkt machen */
$("in").addEventListener("paste",e=>{
  const l=L&&e.clipboardData?zeilen(e.clipboardData.getData("text/plain")):[];
  if(l.length>1&&/\n/.test(e.clipboardData.getData("text/plain").trim())){e.preventDefault();pasteSheet(l)}
});
$("in").onfocus=()=>{showSg();coachQty()};
$("in").onblur=()=>setTimeout(()=>{if(document.activeElement!==$("in"))showSg()},120);
/* Tipp auf einen Vorschlag darf die Tastatur nicht schließen */
["pointerdown","mousedown"].forEach(t=>["sg","cq"].forEach(k=>$(k).addEventListener(t,e=>e.preventDefault())));
$("sg").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.a){add(b.dataset.a);showSg();return}
  const v=$("in").value,i=tailAt(v),{q,o}=parse(v.slice(i));
  $("in").value=(i>0?v.slice(0,i)+" ":"")+(q?q+" ":"")+b.dataset.n+(o?" ("+o+")":"")+", ";$("in").focus();showSg();
};
$("ov").onclick=()=>{AQ=[];closeSheet()};
$("ln").onclick=()=>{if(L)listSheet()};
$("cl").onclick=()=>toast(NET[net],net==="ok"?3000:5000,net==="ok"?null:{t:"Neu versuchen",f:sync});
$("wk").onclick=()=>toast("Der Bildschirm bleibt beim Einkaufen an",3000);
$("cok").onclick=()=>coachDone("l");$("cqk").onclick=()=>coachDone("q");
$("gear").onclick=menuSheet;
$("shr").onclick=()=>{if(!L)return;if(ME===null)nameSheet(pplSheet);else pplSheet()};
const go=()=>{const v=$("in").value;if(v.trim()){coachDone("q");add(v);$("in").value="";$("in").focus();showSg()}};
$("add").onclick=go;
$("in").onkeydown=e=>{if(e.key==="Enter")go()};
/* Banner zum Installieren. Android: echter Installations-Dialog, iPhone: Anleitung. Nie in der installierten App. */
let IP=null;
const IBKEY="tc-ib2";
if(IOS&&!STANDALONE){const m=document.querySelector("link[rel=manifest]");if(m)m.remove()} /* sonst startet iOS mit start_url und die Listen in der Adresse gehen verloren */
function ibShow(){
  let off=false;try{off=localStorage.getItem(IBKEY)==="1"}catch(e){}
  $("ib").hidden=off||STANDALONE||!(IOS||ANDROID||IP);
}
const ibOff=()=>{try{localStorage.setItem(IBKEY,"1")}catch(e){}ibShow()};
addEventListener("beforeinstallprompt",e=>{e.preventDefault();IP=e;ibShow()});
addEventListener("appinstalled",()=>{IP=null;ibOff()});
$("ib").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.id==="ibx"){ibOff();if(L)toast("Du findest „Als App installieren“ weiter in den Einstellungen",3500);return}
  if(b.id==="ibi")installGo();
};
$("start").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.id==="mk"){CNEW=true;openList(newSec(),{S:fin({ob:1})});return}
  if(b.id==="opn"){scanSheet();return}
  if(b.id==="abs"){aboutSheet();return}
};
addEventListener("hashchange",()=>{const s=parseSecret(location.hash);if(!s||(L&&s===L.sec))return;closeSheet();openLink(location.hash)});
addEventListener("storage",e=>{if(e.key===LXK)LX=lxRead()});
/* Nachsehen: alle 15 Sekunden, bei stehender Echtzeit-Verbindung genügen zwei Minuten */
setInterval(()=>{if(L&&!document.hidden&&!(RT.ok&&net==="ok"&&now()-OKT<12e4))sync()},15000);
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){if(qrOn)closeSheet();RT.close()}else if(L){sync();RT.open();WK.req()}});
addEventListener("offline",()=>{if(L){net="off";stat()}});
addEventListener("online",()=>{catLoad();if(L){sync();RT.open()}flushOthers()});
render();catLoad();
(async()=>{
  try{["einkauf-gh","tc-cat"].forEach(k=>localStorage.removeItem(k))}catch(e){}
  const h0=location.hash;let hs=parseSecret(h0);
  if(!hs&&/secret=/.test(h0))toast("Der Link ist ungültig oder der Schlüssel zu kurz",5000);
  /* Installierte App auf dem iPhone: Die Startadresse bleibt immer gleich, ihre Listen nur einmal übernehmen */
  if(IOS&&STANDALONE&&hs){
    let took="";try{took=localStorage.getItem("tc-took")||""}catch(e){}
    if(took===h0)hs="";
    else{
      addLists(parseSecrets(h0));
      try{localStorage.setItem("tc-took",h0)}catch(e){}
    }
  }
  const e0=entry(CK);
  if(hs)await openLink(h0);
  else if(e0)await openList(e0.sec);
  else document.body.classList.add("st");
  ibShow();setTimeout(()=>{flushOthers();sweep()},4000);
})();
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
/* Offline-Speicher. Bleibt die App lange offen, sucht sie höchstens stündlich nach einer neuen Version. */
if("serviceWorker" in navigator)addEventListener("load",()=>navigator.serviceWorker.register("sw.js").then(r=>{
  let t=now();document.addEventListener("visibilitychange",()=>{if(!document.hidden&&now()-t>36e5){t=now();r.update().catch(()=>{})}});
}).catch(()=>{}));
