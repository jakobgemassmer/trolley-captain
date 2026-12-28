/* Katalog: Produkte, Gänge, Geschäfte und Emojis aus daten/katalog.json. Dazu gelernte Gänge und Vorschläge */
/* ---- Katalog: Produkte, Gänge, Geschäfte und Emojis aus daten/katalog.json ---- */
let CAT={s:[],a:[]},CX={ex:new Map(),kw:[],sug:[],st:new Map(),dkw:{},emo:[],mix:{}};
const nst=s=>String(s).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]/g,"");
const stem=t=>t.length>4?t.replace(/(en|er|n|e|s)$/,""):t;
function catSet(c){
  const ex=new Map(),kw=[],st=new Map(),dkw={};
  const word=(t,a)=>{const k=t.toLowerCase();if(!ex.has(k))ex.set(k,a);if(k.length>=3&&/^[a-zäöüß]+$/.test(k))kw.push([k,stem(k),a])};
  c.produkte.forEach(([t,a])=>word(t,a));
  Object.keys(c.stichwoerter).forEach(a=>c.stichwoerter[a].split(" ").forEach(t=>word(t,a)));
  c.geschaefte.forEach(e=>[e[0],...e.slice(2)].forEach(n=>{const k=nst(n);if(!st.has(k))st.set(k,e)}));
  c.gaenge.forEach(x=>{dkw[x[0]]=x[3].split(" ").filter(Boolean)});
  KNOWN=ex;CAT={s:c.geschaefte,a:c.gaenge};CX={ex,kw,st,dkw,emo:c.emojis,mix:c.mischung||{},sug:c.produkte.map(x=>x[0])};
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
/* Zeichen eines Gangs: für die Standard-Gänge drei Emojis, sonst das eigene. Wer das Emoji eines Gangs ändert, sieht seines. */
function aisleSign(id,name){
  const [e,t]=splitName(name),d=CAT.a.find(x=>x[0]===id||x[2]===t);
  return (d&&(!e||e===d[1])&&CX.mix[d[0]]||e||"🛒").split(" ");
}
/* Ersatz, solange noch keine Geschäfte gewählt sind (z. B. ohne Internet beim ersten Start) */
const mkSt=()=>[{id:"sm",name:"Supermarkt",s:0,aisles:[],t:0}];
const storeCat=n=>CX.st.get(nst(n))||null;
function emoSug(text){const t=text.toLowerCase(),pos=k=>Math.min(...k.split(" ").filter(Boolean).map(w=>{const i=t.indexOf(w);return i<0?1e9:i}));return CX.emo.map(([e,k],x)=>[pos(k),x,e]).filter(x=>x[0]<1e9).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2])}
const has=(s,id)=>s.aisles.some(a=>a.id===id);
function guess(n,sd){
  const s=st(sd);if(!s||!s.s)return "";
  n=clean(n);const l=S.learn[sd+"|"+n.toLowerCase()];
  if(l&&has(s,l[0]))return l[0];
  return mapAisle(s,catAisle(n));
}
/* Produkte ohne passenden Gang neu zuordnen. own = eigene Änderung, die auch andere bekommen sollen */
function regroup(s,own){S.items.forEach(i=>{if(!i.x&&sid(i)===s.id&&!has(s,i.a)){i.a=guess(i.n,s.id);if(own)touch(i)}})}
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
    n+=u8(k).length-p.length+45;if(n>CFG.server.gelernt)break;o[k.slice(p.length)]=S.learn[k];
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
