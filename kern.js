/* Reine Funktionen ohne Oberfläche, Speicher und Netz. Wird vor app.js geladen, geprüft in tests/unit. */
/* Prüfung aller Daten, die von außen kommen (Speicher, Datenbank) */
const ID=/^[A-Za-z0-9_-]{1,23}$/,LIM={items:2000,stores:30,aisles:40,name:100,sname:40,aname:60,learn:3000,hist:1500,lists:30,lname:40,pname:24,q:20,note:100,ppl:60};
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

/* Produktnamen aus dem Katalog, die trotz Zahl keine Menge enthalten (setzt app.js) */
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

/* QR-Code-Erzeugung (Byte-Modus, Fehlerkorrektur M, Version 1-10), ohne fremde Bibliothek */
function qrMatrix(text){
  const data=Array.from(new TextEncoder().encode(text));
  const CAP=[14,26,42,62,84,106,122,152,180,213];
  const BL=[[10,[[1,16]]],[16,[[1,28]]],[26,[[1,44]]],[18,[[2,32]]],[24,[[2,43]]],[16,[[4,27]]],[18,[[4,31]]],[22,[[2,38],[2,39]]],[22,[[3,36],[2,37]]],[26,[[4,43],[1,44]]]];
  const AL=[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50]];
  const v=CAP.findIndex(c=>c>=data.length);
  if(v<0)throw new Error("Text zu lang für den QR-Code");
  const ver=v+1,N=17+4*ver,[ecn,groups]=BL[v],nd=groups.reduce((a,[c,d])=>a+c*d,0);
  const bits=[],put=(x,l)=>{for(let i=l-1;i>=0;i--)bits.push((x>>i)&1)};
  put(4,4);put(data.length,ver<10?8:16);data.forEach(b=>put(b,8));
  put(0,Math.min(4,nd*8-bits.length));while(bits.length%8)bits.push(0);
  const cw=[];for(let i=0;i<bits.length;i+=8)cw.push(parseInt(bits.slice(i,i+8).join(""),2));
  for(let p=0;cw.length<nd;p++)cw.push(p%2?17:236);
  const EX=[],LG=[];for(let i=0,x=1;i<255;i++){EX[i]=x;LG[x]=i;x<<=1;if(x&256)x^=0x11d}
  const mul=(a,b)=>a&&b?EX[(LG[a]+LG[b])%255]:0;
  let g=[1];for(let i=0;i<ecn;i++){const h=[];g.forEach((c,j)=>{h[j]=(h[j]||0)^c;h[j+1]=(h[j+1]||0)^mul(c,EX[i])});g=h}
  const rs=d=>{const r=new Array(ecn).fill(0);d.forEach(b=>{const f=b^r[0];r.shift();r.push(0);if(f)g.slice(1).forEach((c,i)=>{r[i]^=mul(c,f)})});return r};
  const blocks=[];let pos=0;groups.forEach(([c,d])=>{for(let i=0;i<c;i++){blocks.push(cw.slice(pos,pos+d));pos+=d}});
  const ecs=blocks.map(rs),out=[],maxd=Math.max(...blocks.map(b=>b.length));
  for(let i=0;i<maxd;i++)blocks.forEach(b=>{if(i<b.length)out.push(b[i])});
  for(let i=0;i<ecn;i++)ecs.forEach(e=>out.push(e[i]));
  const fin=[];out.forEach(b=>{for(let i=7;i>=0;i--)fin.push((b>>i)&1)});
  const M=Array.from({length:N},()=>new Array(N).fill(0)),F=Array.from({length:N},()=>new Array(N).fill(false));
  const set=(r,c,x)=>{if(r>=0&&r<N&&c>=0&&c<N){M[r][c]=x;F[r][c]=true}};
  const finder=(r,c)=>{for(let i=-1;i<=7;i++)for(let j=-1;j<=7;j++)set(r+i,c+j,(i>=0&&i<=6&&j>=0&&j<=6&&(i==0||i==6||j==0||j==6||(i>=2&&i<=4&&j>=2&&j<=4)))?1:0)};
  finder(0,0);finder(0,N-7);finder(N-7,0);
  for(let i=8;i<N-8;i++){set(6,i,i%2?0:1);set(i,6,i%2?0:1)}
  const ap=AL[v],la=ap[ap.length-1];
  ap.forEach(r=>ap.forEach(c=>{if((r==6&&c==6)||(r==6&&c==la)||(r==la&&c==6))return;for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)set(r+i,c+j,Math.max(Math.abs(i),Math.abs(j))!=1?1:0)}));
  for(let i=0;i<9;i++){if(i!=6){set(8,i,0);set(i,8,0)}}for(let i=0;i<8;i++){set(8,N-1-i,0);set(N-1-i,8,0)}
  if(ver>=7){let rem=ver;for(let i=0;i<12;i++)rem=(rem<<1)^((rem>>11)*0x1F25);const vb=(ver<<12)|rem;
    for(let i=0;i<18;i++){const x=(vb>>i)&1,a=N-11+i%3,b=Math.floor(i/3);set(b,a,x);set(a,b,x)}}
  let k=0;
  for(let right=N-1;right>=1;right-=2){if(right==6)right=5;
    for(let vert=0;vert<N;vert++)for(let j=0;j<2;j++){const x=right-j,y=((right+1)&2)==0?N-1-vert:vert;
      if(!F[y][x]){M[y][x]=fin[k]||0;k++}}}
  const MK=[(r,c)=>(r+c)%2==0,(r,c)=>r%2==0,(r,c)=>c%3==0,(r,c)=>(r+c)%3==0,(r,c)=>(Math.floor(r/2)+Math.floor(c/3))%2==0,(r,c)=>(r*c)%2+(r*c)%3==0,(r,c)=>((r*c)%2+(r*c)%3)%2==0,(r,c)=>(((r+c)%2)+(r*c)%3)%2==0];
  const build=m=>{
    const A=M.map((row,r)=>row.map((x,c)=>F[r][c]?x:(MK[m](r,c)?x^1:x)));
    const d=m;let rem=d;for(let i=0;i<10;i++)rem=(rem<<1)^((rem>>9)*0x537);const fb=((d<<10)|rem)^0x5412,bt=i=>(fb>>i)&1;
    for(let i=0;i<=5;i++)A[i][8]=bt(i);A[7][8]=bt(6);A[8][8]=bt(7);A[8][7]=bt(8);for(let i=9;i<15;i++)A[8][14-i]=bt(i);
    for(let i=0;i<8;i++)A[8][N-1-i]=bt(i);for(let i=8;i<15;i++)A[N-15+i][8]=bt(i);
    A[N-8][8]=1;return A};
  const pen=A=>{let p=0;const R=A.map(r=>r.join("")),C=A[0].map((_,c)=>A.map(r=>r[c]).join(""));
    [R,C].forEach(L=>L.forEach(s=>{(s.match(/0{5,}|1{5,}/g)||[]).forEach(x=>p+=x.length-2);(s.match(/(?=10111010000|00001011101)/g)||[]).forEach(()=>p+=40)}));
    for(let r=0;r<N-1;r++)for(let c=0;c<N-1;c++){const a=A[r][c];if(a===A[r][c+1]&&a===A[r+1][c]&&a===A[r+1][c+1])p+=3}
    const dk=A.flat().filter(x=>x).length,t=N*N;return p+(Math.ceil(Math.abs(dk*20-t*10)/t)-1)*10};
  let best=null,bp=1e9;for(let m=0;m<8;m++){const A=build(m),p=pen(A);if(p<bp){bp=p;best=A}}
  return best;
}
function qrSvg(text){
  const g=qrMatrix(text),N=g.length,q=4;let d="";
  g.forEach((row,r)=>{let c=0;while(c<N){if(row[c]){let e=c;while(e<N&&row[e])e++;d+=`M${c+q} ${r+q}h${e-c}v1h-${e-c}z`;c=e}else c++}});
  return `<svg class="qr" viewBox="0 0 ${N+2*q} ${N+2*q}" shape-rendering="crispEdges" role="img" aria-label="QR-Code"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

