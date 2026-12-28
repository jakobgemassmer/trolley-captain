/* Reine Funktionen ohne Oberfläche, Speicher und Netz. Geprüft in tests/unit. */
/* Prüfung aller Daten, die von außen kommen (Speicher, Datenbank) */
const ID=/^[A-Za-z0-9_-]{1,23}$/,LIM={...CFG.limits};
const cid=x=>{x=String(x);return ID.test(x)?x:""};
const cstr=(x,n)=>typeof x==="string"?x.replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,n):"";
const cts=x=>{x=Number(x);return Number.isFinite(x)&&x>=0?Math.min(Math.floor(x),Date.now()+864e5):0};
const isObj=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
const SEC=/^[A-Za-z0-9_-]{43,128}$/;
/* Schlüssel aus Link, QR-Code oder eingefügtem Text lesen, sonst "" */
function parseSecret(t){
  t=String(t||"").trim();const m=/secret=([A-Za-z0-9_-]+)/.exec(t);
  const s=m?m[1]:(/^[A-Za-z0-9_-]+$/.test(t)?t:"");return SEC.test(s)?s:"";
}
/* Alle Schlüssel aus einem Link, der mehrere Listen mitnimmt: #secret=A&also=B.C */
function parseSecrets(t){
  const s=parseSecret(t),m=/also=([A-Za-z0-9_.-]+)/.exec(String(t||""));
  return s?[...new Set([s,...(m?m[1].split(".").filter(x=>SEC.test(x)):[])])]:[];
}
/* Emoji am Anfang eines Namens (Gänge und Listen) */
const EMRE=/^((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:️|‍\p{Extended_Pictographic}|\p{Emoji_Modifier})*)\s*/u;
function splitName(n){const m=EMRE.exec(n||"");return m?[m[1],n.slice(m[0].length)]:["",n||""]}

/* Emojis eines Gangs: höchstens drei, durch Leerzeichen getrennt, sonst "" */
const emos=x=>{const l=typeof x==="string"&&x.length<60?x.split(" "):[];return l.length<4&&l.every(e=>{const m=EMRE.exec(e);return m&&m[1]===e})?l.join(" "):""};
/* Ein Gang aus fremden Daten, oder null */
function gang(id,name,e){id=cid(id);name=cstr(name,LIM.aname);e=emos(e);return id&&name?{id,name,...(e?{e}:{})}:null}

/* ---- Produkt von einem anderen Gerät übernehmen ----
   Jedes Produkt hat drei Zeiten: ct = Angaben (Name, Menge, Notiz, Geschäft, Gang), dt = Haken, t = die ganze Zeile.
   Angaben und Haken gelten getrennt, jeweils die neueren. So bleibt Milch abgehakt, auch wenn jemand danach die Menge ändert.
   Gelöscht (x) richtet sich nach t. Hat dieses Gerät etwas Neueres als der Server, rückt t vor: Dann lädt es den gemeinsamen Stand hoch.
   r.v = von einer alten Version ohne Mengen geschrieben: Eigene Menge und Notiz behalten. */
function mix(o,r){
  let own=o.ct>r.ct||o.dt>r.dt;const c=r.ct>o.ct,h=r.dt>o.dt;
  if(c){
    o.n=r.n;o.a=r.a;if(r.s)o.s=r.s;o.ct=r.ct;
    if(!r.v){if(r.q)o.q=r.q;else delete o.q;if(r.o)o.o=r.o;else delete o.o}else if(o.q||o.o)own=true;
  }
  if(h){o.d=!!r.d;o.dt=r.dt}
  if(r.t>o.t){if(r.x)o.x=1;else delete o.x}
  o.t=r.t>=o.t?r.t+(own?1:0):o.t+(c||h?1:0);
}
/* Zeiten für Angaben und Haken. Ältere Versionen schreiben nur t, dann gilt es für beides. */
const zeit=(x,t)=>x==null?t:Math.min(cts(x),t);

/* Produktnamen aus dem Katalog, die trotz Zahl keine Menge enthalten (setzt katalog.js) */
let KNOWN=new Map();
/* ---- Mengen: „Hackfleisch 500 g“, „6 Eier“, „1,5 l Milch“ ---- */
const UW=[["Stück","Stück","stk","st"],["Pck.","Pck.","pck","pkg","packung","packungen","pack","päckchen"],["Dose","Dosen"],["Flasche","Flaschen","fl"],["Glas","Gläser"],["Bund","Bund"],["Kasten","Kästen"],["Kiste","Kisten"],["Beutel","Beutel"],["Becher","Becher"],["Tüte","Tüten"],["Netz","Netze"],["Rolle","Rollen"],["Tafel","Tafeln"],["Scheibe","Scheiben"],["Tube","Tuben"],["Kopf","Köpfe"],["Sack","Säcke"],["Zehe","Zehen"],["Zweig","Zweige"]];
const UN=new Map([["g","g"],["gr","g"],["gramm","g"],["kg","kg"],["kilo","kg"],["ml","ml"],["cl","cl"],["l","l"],["liter","l"],["el","EL"],["tl","TL"],["x",""],["×",""]]);
UW.forEach(u=>u.forEach(w=>UN.set(w.toLowerCase().replace(/\.$/,""),u[0])));
const NUM="(\\d+(?:[.,]\\d+)?|[½¼¾])",UNI="([a-zäöüß×]+\\.?)";
const RQ=new RegExp("^"+NUM+"\\s*(?:"+UNI+")?$","i"),RA=new RegExp("^"+NUM+"\\s*"+UNI+"\\s+(.+)$","i"),RN=new RegExp("^"+NUM+"\\s+([a-zäöüß„\"(].*)$","i"),RT2=new RegExp("^(.+?)\\s+"+NUM+"\\s*(?:"+UNI+")?$","i");
const uni=u=>UN.get((u||"").toLowerCase().replace(/\.$/,""));
const num=t=>({"½":.5,"¼":.25,"¾":.75}[t]||(/^\d{1,3}\.\d{3}$/.test(t)?Number(t.replace(".","")):Number(t.replace(",","."))));
const qf=(v,u)=>{v=Math.round(v*100)/100;const w=UW.find(x=>x[0]===u);return String(v).replace(".",",")+(u?" "+(w&&v!==1?w[1]:u):"")};
/* Text einer Menge lesen: {v,u} oder null */
function qp(t){const m=RQ.exec(String(t||"").trim());if(!m)return null;const u=m[2]?uni(m[2]):"",v=num(m[1]);return u===undefined||!(v>0)||v>99999?null:{v,u}}
function splitQ(t){
  t=t.trim().replace(/\s+/g," ");const no={n:t,q:""};
  if(KNOWN.has(t.toLowerCase())||/^(7 ?up|3 wetter taft|5 gum)\b/i.test(t))return no;
  const ok=(n,v,u)=>{const a=qp(v+" "+(u||""));return a&&/[a-zäöüß]/i.test(n)?{n:n.trim(),q:qf(a.v,a.u)}:null};
  let m=RA.exec(t);if(m&&uni(m[2])!==undefined){const r=ok(m[3],m[1],m[2]);if(r)return r}
  m=RN.exec(t);if(m){const r=ok(m[2],m[1]);if(r)return r}
  m=RT2.exec(t);
  if(m&&(!m[3]||uni(m[3])!==undefined)&&!/(^|\s)(typ|type|größe|gr\.?|lsf|nr\.?|stufe|omega|faktor|vitamin( \w+)?)$/i.test(m[1])){const r=ok(m[1],m[2],m[3]);if(r)return r}
  return no;
}
/* ---- Merken und Notizen: „Brot?“, „Brot viel“, „Sahne für Kuchen“ ---- */
/* Name ohne Sonderzeichen am Rand. So merkt sich die App ein Produkt, auf der Liste bleibt es wie eingegeben. */
function clean(n){
  let s=String(n||"").replace(/^[^\p{L}\p{N}]+/u,"");
  for(;;){const x=s.replace(/[^\p{L}\p{N}%)]+$/u,""),y=x.endsWith(")")&&!x.includes("(")?x.slice(0,-1):x;if(y===s)return s;s=y}
}
const VW="viele?|wenige?|(?:ein )?paar|(?:ein )?bisschen|etwas|mehr|genug|reichlich",VM="(?:(?:ganz|sehr|nicht zu|nicht so|möglichst|extra) )?",END="[\\s?!.…]*$";
const NB=/^(.+?)\s*\(([^()]+)\)([\s?!.…]*)$/,
  NC=/^(.+?),?\s+((?:für|fürs|zum|falls|wenn|aber|nur|oder|am besten)\s.+|im angebot.*)$/i,
  NE=new RegExp("^(.+?)\\s+("+VM+"(?:"+VW+"|gro(?:ß|ss)(?:e[rsn]?)?|kleine?[rsn]?|vielleicht|eventuell|evtl\\.?|dringend|wichtig|eilig|bitte|günstig|reduziert)"+END+")","i"),
  NS=new RegExp("^("+VM+"(?:"+VW+"))\\s+(.+)$","i");
function splitO(t){
  t=t.trim().replace(/\s+/g," ");const no={n:t,o:""};
  if(KNOWN.has(clean(t).toLowerCase()))return no;
  const ok=(n,o)=>/\p{L}{2}/u.test(n)?{n:n.trim(),o:o.trim()}:null;
  let m=NB.exec(t);if(m){const r=ok(m[1]+m[3].trim(),m[2]);if(r)return r}
  m=NC.exec(t);if(m){const r=ok(m[1],m[2]);if(r)return r}
  m=NE.exec(t);if(m){const r=ok(m[1],m[2]);if(r)return r}
  m=NS.exec(t);if(m){const r=ok(m[2],m[1]);if(r)return r}
  return no;
}
/* Eingabe in Name, Menge und Notiz zerlegen */
function parse(t){
  let {n,o}=splitO(t),q="",r=splitQ(n);
  if(!r.q){const m=/^(.*?)([?!]+)$/.exec(n),x=m&&splitQ(m[1]);if(x&&x.q)r={n:x.n+m[2],q:x.q}}
  n=r.n;q=r.q;if(!o&&q)({n,o}=splitO(n));
  return{n,q,o};
}
const BASE={kg:["g",1000],l:["ml",1000],cl:["ml",10]};
const toB=a=>BASE[a.u]?{v:a.v*BASE[a.u][1],u:BASE[a.u][0]}:a;
const fromB=(v,u)=>u==="g"&&v>=1000?qf(v/1000,"kg"):u==="ml"&&v>=1000?qf(v/1000,"l"):qf(v,u);
/* zweimal dasselbe Produkt: Mengen zusammenzählen (ohne Angabe = 1) */
function qSum(a,b){
  const x=qp(a||"1"),y=qp(b||"1");
  if(!x||!y)return a||b;
  if(x.u===y.u)return qf(x.v+y.v,x.u);
  const p=toB(x),q=toB(y);if(p.u===q.u)return fromB(p.v+q.v,p.u);
  if(!a)return b;if(!b)return a;
  const j=a+" + "+b;return j.length<=LIM.q?j:a;
}
/* gleichzeitig auf zwei Geräten eingetragen: größere Menge behalten */
function qMax(a,b){const x=qp(a),y=qp(b);if(!a)return b;if(!b||!x||!y)return a;const p=toB(x),q=toB(y);return p.u===q.u&&q.v>p.v?b:a}
function qStep(q,d){
  const a=qp(q||"1");if(!a)return q;
  const s=a.u==="g"||a.u==="ml"?(a.v<100||(d<0&&a.v<=100)?50:100):a.u==="kg"||a.u==="l"?.5:a.u==="cl"?10:1;
  const v=a.v+d*s;if(v<=0||(v===1&&!a.u))return v<=0&&!a.u?q:"";
  return qf(v,a.u);
}
/* Eingabe an Kommas trennen, aber nicht in Zahlen wie 1,5 */
const prot=v=>v.replace(/(\d),(?=\d)/g,"$1\u0001");
const segs=v=>prot(v).split(/[,;\n]/).map(s=>s.replace(/\u0001/g,",").trim()).filter(Boolean);
const tailAt=v=>{const p=prot(v);return Math.max(p.lastIndexOf(","),p.lastIndexOf(";"),p.lastIndexOf("\n"))+1};
/* Eingefügter Text mit mehreren Zeilen, etwa Zutaten oder eine Nachricht: je Zeile ein oder mehrere Produkte */
function zeilen(text){
  const out=[];
  for(let z of String(text||"").split(/\r?\n/).slice(0,200)){
    z=z.replace(/^\s*(?:[-–—•*·▢☐☑✓✔]+|\[[ xX]?\]|\d{1,2}[.)](?=\s+\D))\s*/u,"").replace(/^\[[ xX]?\]\s*/,"").trim();
    if(!/\p{L}/u.test(z)||/:$/.test(z)||/https?:\/\//.test(z))continue;
    let last=null;
    segs(z).forEach(s=>{
      /* „500 g Tomaten, gehackt“: klein geschriebener Zusatz nach einer Menge ist eine Notiz */
      if(last&&last.q&&/^\p{Ll}/u.test(s)&&!/\d/.test(s)){last.o=last.o?last.o+", "+s:s;return}
      const p=parse(s);if(p.n){last=p;out.push(p)}
    });
  }
  return out.slice(0,60);
}
/* ---- Laufweg ----
   touren = Gänge in der Reihenfolge, in der bei den letzten Einkäufen abgehakt wurde. Vorschlag, sobald ein Gang
   dreimal vor einem anderen kam, der in der Liste vor ihm steht (und höchstens in einem Viertel der Fälle andersherum). */
function laufweg(order,touren){
  const n=(a,b)=>touren.filter(t=>t.includes(a)&&t.includes(b)&&t.indexOf(a)<t.indexOf(b)).length;
  const vor=(a,b)=>{const x=n(a,b);return x>=3&&x>=3*n(b,a)};
  let hit=null;
  order.forEach((b,x)=>order.slice(x+1).forEach(a=>{if(!hit&&vor(a,b))hit=[a,b]}));
  if(!hit)return null;
  /* Nur Gänge mit klarer Reihenfolge tauschen untereinander die Plätze, alle anderen bleiben stehen */
  const klar=order.filter(a=>order.some(b=>vor(a,b)||vor(b,a))),rest=klar.slice(),neu=order.slice();
  klar.map(a=>order.indexOf(a)).forEach(p=>{const x=Math.max(0,rest.findIndex(b=>!rest.some(a=>a!==b&&vor(a,b))));neu[p]=rest.splice(x,1)[0]});
  return neu.join()===order.join()?null:{neu,erst:hit[0],dann:hit[1]};
}
