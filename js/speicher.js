/* Gemeinsame Helfer und alles, was auf dem Gerät gespeichert wird: die offene Liste S und das Verzeichnis aller Listen LX */
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Math.random().toString(36).slice(2,9);
const UA=navigator.userAgent||"";
const IOS=/iPhone|iPad|iPod/.test(UA)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const ANDROID=/Android/.test(UA);
const STANDALONE=!!((window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone);
/* Uhrzeit. UHR = so viel geht die Uhr dieses Geräts falsch, gemessen an der Zeit des Servers (siehe uhrStellen).
   Für kurze Abstände auf diesem Gerät ist dauer() da: Sie springt nie. */
let UHR=0;
const now=()=>Date.now()+UHR,dauer=()=>performance.now();
/* Neuer Zeitstempel für eine Änderung: immer neuer als der alte, auch wenn die Uhr eines anderen Handys vorgeht */
const newer=t=>Math.max(now(),(t||0)+1),touch=o=>{o.t=newer(o.t)};
/* Produkt: Angaben geändert, Haken geändert. Geschäft: Name geändert, Gänge geändert. Siehe mix() und mixS() in kern.js */
const edited=i=>{i.t=i.ct=newer(i.t)},ticked=i=>{i.t=i.dt=newer(i.t)},renamed=s=>{s.t=s.nt=newer(s.t)},sorted=s=>{s.t=s.at=newer(s.t)};
const newStoreRow=name=>{const t=now();return{id:uid(),name,s:0,aisles:[],t,nt:t,at:t}};
/* Speicher des Browsers. Ist er voll oder gesperrt, läuft die App trotzdem weiter. */
const LS={
  get(k){try{return localStorage.getItem(k)}catch(e){return null}},
  json(k){try{return JSON.parse(LS.get(k))}catch(e){return null}},
  set(k,v){try{localStorage.setItem(k,typeof v==="string"?v:JSON.stringify(v));return true}catch(e){return false}},
  del(...l){l.forEach(k=>{try{localStorage.removeItem(k)}catch(e){}})},
};
const SK=CFG.speicher;
function hbump(h,n,c=1){n=clean(n);const k=n.toLowerCase();if(!k||k==="__proto__")return;h[k]=[n,(h[k]?h[k][1]:0)+c];const ks=Object.keys(h).filter(x=>x!==k);if(ks.length>LIM.hist){ks.sort((a,b)=>h[a][1]-h[b][1]);ks.slice(0,50).forEach(x=>delete h[x])}}
let S=fin({}),ce=null,qrOn=false,qt=null;
/* Jede Liste hat eigene Speicherschlüssel. Die erste (vor der Mehrlisten-Version angelegte) behält die alten. */
const KS=k=>SK.liste+(k?"."+k:""),YS=k=>SK.abgleich+(k?"."+k:"");
const load=k=>ausText(LS.get(KS(k)));
function ausText(text){
  let j;try{j=JSON.parse(text)}catch(e){}
  try{return fin(migrate(isObj(j)?j:{}))}catch(e){return fin({})}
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
  if(isObj(j.gone))Object.keys(j.gone).map(k=>[cid(k),cts(j.gone[k])]).filter(([id])=>id&&id!=="__proto__").sort((a,b)=>b[1]-a[1]).slice(0,LIM.gone).forEach(([id,t])=>{R.gone[id]=t}); /* die neuesten bleiben */
  (Array.isArray(j.stores)?j.stores:[]).slice(0,LIM.stores).forEach(s=>{
    const g=isObj(s)&&geschaeft(s.id,s);if(g&&!seenS.has(g.id)){seenS.add(g.id);R.stores.push(g)}
  });
  if(!R.stores.length)R.stores=mkSt();
  /* Löschvermerke zuletzt: Passt nicht alles hinein, fallen zuerst sie weg */
  const all=(Array.isArray(j.items)?j.items:[]).filter(isObj);
  all.filter(i=>!i.x).concat(all.filter(i=>i.x)).slice(0,LIM.items).forEach(i=>{
    const p=produkt(i.id,i);if(p)R.items.push(p);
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
/* ---- Supabase: Ende-zu-Ende-verschlüsselte Synchronisation ---- */
/* SY = Gedächtnis des Abgleichs: cur = bis wann geladen, k = zuletzt abgeglichener Stand je Zeile, v = Fassung */
const newSY=()=>({v:2,cur:"",k:{}});
let L=null,SY=newSY(),CK=null,net="",busy=false,again=false,kt,OT=0,OKT=0;
function loadSY(k){
  const R=newSY();
  const y=LS.json(YS(k));
  if(isObj(y)&&typeof y.cur==="string"&&y.cur.length<=40&&isObj(y.k)){R.cur=y.cur;R.v=y.v===2?2:1;Object.keys(y.k).slice(0,CFG.server.zeilen).forEach(x=>{if(x!=="__proto__"&&/^[ismpl][A-Za-z0-9_-]{1,23}$/.test(x)&&Number.isFinite(y.k[x]))R.k[x]=y.k[x]})}
  return R;
}
/* ---- Verzeichnis der Listen auf diesem Gerät ----
   Eintrag: k = Speicherschlüssel, sec = Geheimnis, n/nt = Name und Zeitstempel, me = eigene Kennung in dieser Liste
   (je Liste verschieden, damit der Server Listen nicht miteinander verknüpfen kann).
   rm = Zugang wurde erneuert, diese alte Fassung muss noch gelöscht werden. weg = hier für alle gelöscht, Rest steht noch aus.
   Vor jeder Änderung wird neu gelesen, damit ein zweiter Tab keine Liste überschreibt. */
function lxRead(){
  const j=LS.json(SK.listen);
  const R={cur:"",l:[]};
  if(isObj(j)&&Array.isArray(j.l)){
    j.l.slice(0,LIM.lists).forEach(e=>{
      if(!isObj(e)||typeof e.sec!=="string"||!SEC.test(e.sec)||typeof e.k!=="string"||!/^[a-z0-9]{0,20}$/.test(e.k)||R.l.some(x=>x.k===e.k||x.sec===e.sec))return;
      R.l.push({k:e.k,sec:e.sec,n:cstr(e.n,LIM.lname),nt:cts(e.nt),me:cid(e.me)||uid()+uid(),...(e.rm?{rm:1}:{}),...(e.weg?{weg:1}:{})})});
    R.cur=typeof j.cur==="string"?j.cur:"";
  }
  return R;
}
function lxDo(fn){LX=lxRead();fn(LX);const ok=LS.set(SK.listen,LX);if(!ok)toast("Speichern nicht möglich");return ok}
let LX=lxRead(),NEWVER=false,CNEW=false;
if(!LX.l.length){
  const s0=LS.get(SK.alt)||"";
  if(SEC.test(s0)){lxDo(x=>{x.l.push({k:"",sec:s0,n:"",nt:0,me:uid()+uid()});x.cur=""});NEWVER=true}
}
const lists=()=>LX.l.filter(e=>!e.rm);
const entry=k=>LX.l.find(e=>e.k===k)||null;
const lname=e=>e&&e.n||CFG.texte.liste;
/* Eigener Name. null = noch nie gefragt, "" = ohne Namen */
let ME=LS.get(SK.name);if(ME!==null)ME=cstr(ME,LIM.pname);
{const e=lists().find(e=>e.k===LX.cur)||lists()[0];if(e){CK=e.k;SY=loadSY(CK);S=load(CK)}}
const saveSY=c=>{if(entry(c.L.k))LS.set(YS(c.L.k),c.SY)};
/* GES = Text der offenen Liste, wie ihn dieser Tab zuletzt gelesen oder geschrieben hat */
let GES="";
function save(clean){
  if(CK===null||!entry(CK))return;
  tabHolen();
  /* Löschvermerke nach 30 Tagen vergessen, aber erst wenn der Server sie hat */
  const lim=now()-CFG.frist.geloescht;
  S.items=S.items.filter(i=>!i.x||i.t>lim||!(SY.k["i"+i.id]>=i.t));
  const text=JSON.stringify(S);
  if(LS.set(KS(CK),text))GES=text;else toast("Speichern nicht möglich");
  if(!clean){again=true;if(L){clearTimeout(kt);kt=setTimeout(sync,CFG.takt.sammeln)}}
}
/* ---- Zwei Tabs mit derselben Liste ----
   Jeder Tab hält die Liste im Kopf und speichert sie als Ganzes. Hat ein anderer Tab inzwischen gespeichert, wird sein Stand
   erst übernommen. Gibt zurück, ob dieser Tab etwas weiß, das im Speicher noch fehlt, oder null, wenn dort nichts Neues steht. */
function tabHolen(){
  const text=LS.get(KS(CK));if(!text||text===GES)return null;
  GES=text;return vereinen(ausText(text));
}
function vereinen(o){
  const mehr=(meine,seine)=>{const t=new Map(seine.map(x=>[x.id,x.t]));return meine.some(x=>!(t.get(x.id)>=x.t))};
  const items=new Map(S.items.map(i=>[i.id,i]));
  o.items.forEach(i=>{const da=items.get(i.id);if(da)mix(da,i);else S.items.push(i)});
  Object.keys(o.gone).forEach(id=>{if(!(S.gone[id]>=o.gone[id]))S.gone[id]=o.gone[id]});
  o.stores.forEach(s=>{const da=st(s.id);if(da)mixS(da,s);else if(!(S.gone[s.id]>=s.t)&&s.t)S.stores.push(s)});
  S.stores.filter(s=>S.gone[s.id]>=s.t).forEach(s=>cutStore(s.id));
  if(S.stores.length>1&&st("sm")&&!st("sm").t)cutStore("sm"); /* Platzhalter */
  Object.keys(o.ppl).forEach(id=>{if(!S.ppl[id]||o.ppl[id].t>S.ppl[id].t)S.ppl[id]=o.ppl[id]});
  Object.keys(o.learn).forEach(k=>{if(!S.learn[k]||o.learn[k][1]>S.learn[k][1])S.learn[k]=o.learn[k]});
  Object.keys(o.lt).forEach(id=>{S.lt[id]=Math.max(S.lt[id]||0,o.lt[id])});
  Object.keys(o.hist).forEach(k=>{if(!S.hist[k]||o.hist[k][1]>S.hist[k][1])S.hist[k]=o.hist[k]});
  Object.keys(o.way).forEach(id=>{if(!S.way[id]||o.way[id].ct>S.way[id].ct)S.way[id]=o.way[id]});
  if(!o.ob)S.ob=0;
  return mehr(S.items,o.items)||mehr(S.stores,o.stores);
}
const st=id=>S.stores.find(s=>s.id===id);
const sid=i=>st(i.s)?i.s:(S.stores[0]?S.stores[0].id:"");
const vis=()=>S.items.filter(i=>!i.x&&(S.view==="all"||sid(i)===S.view));
