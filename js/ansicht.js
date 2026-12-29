/* Die Seite selbst: Liste, Kopf, Eingabe, Hinweise */
/* Kurze Meldung unten, auf Wunsch mit einem Knopf (z. B. Rückgängig) */
function toast(m,ms,act){
  const t=$("ts");t.textContent="";const a=document.createElement("span");a.textContent=m;t.append(a);
  if(act){const b=document.createElement("button");b.textContent=act.t;b.onclick=()=>{toastOff();act.f()};t.append(b)}
  t.classList.toggle("act",!!act);t.classList.add("on");clearTimeout(toast.h);toast.h=setTimeout(toastOff,ms||(act?LANG:KURZ));
}
function toastOff(){clearTimeout(toast.h);$("ts").classList.remove("on","act")}
/* Stand des Abgleichs: Wolke = alles angekommen, Wolke mit rotem X = nicht. Tippen erklärt es. */
const NET={neu:"Gerade lassen sich keine neuen Listen speichern. Die App versucht es weiter, bis dahin liegt alles auf diesem Gerät.",full:"Die Liste ist voll. Leere erledigte Produkte, dann geht es weiter.",ok:"Alles gespeichert und für alle aktuell",off:"Keine Verbindung. Deine Änderungen werden automatisch nachgereicht.",deny:"Der Zugriff auf diese Liste wurde abgelehnt",bad:"Der Abgleich hat nicht geklappt. Deine Änderungen bleiben auf diesem Gerät gespeichert."};
const WHY={neu:"Noch nicht gespeichert",off:"Kein Netz",full:"Liste ist voll",deny:"Kein Zugriff",bad:"Fehler beim Abgleich"};
function stat(){
  const v=vis(),d=v.filter(i=>i.d).length;
  /* Wartet etwas auf den Abgleich, steht das im Klartext da */
  const w=L&&net&&net!=="ok"?outbox({L,S,SY}).filter(x=>/^(i|s|mname)/.test(x[0])).length:0;
  $("sb1").textContent=w?"":v.length?d+" von "+v.length+" im Wagen":"Bereit zum Planen";
  $("sb2").textContent=w?WHY[net]+", "+w+(w===1?" Änderung wartet":" Änderungen warten"):"";
  $("wk").hidden=!WK.s;const c=$("cl");c.hidden=!net;c.classList.toggle("bad",!!net&&net!=="ok");c.setAttribute("aria-label",NET[net]||"");
}
const IC={plus:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,minus:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>`,pen:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z"/></svg>`,scan:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/></svg>`,link:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>`,ios:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9H5v12h14V9h-3M12 15V3M8.5 6.5L12 3l3.5 3.5"/></svg>`,shr:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6"/></svg>`,
  more:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/></svg>`, up:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>`, dn:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`, x:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`, grip:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h14M5 15h14"/></svg>`, cmp:`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>`};
/* EX = aufgeklapptes Produkt, XG = Gang-Auswahl darin offen, HOLD = gerade abgehakt (bleibt noch kurz stehen), FL = kurz hervorheben */
let EX=null,XG=false,FL=null,RD=false;
const HOLD=new Set();
const row=i=>`<div class="sw" data-id="${esc(i.id)}"><div class="swb" aria-hidden="true">Löschen</div><div class="it${i.d?" d":""}${FL===i.id?" hi":""}"><button class="ck" role="checkbox" aria-checked="${i.d?"true":"false"}" aria-label="${esc(i.n)}"></button><span class="nm">${esc(i.n)}${i.d&&S.view==="all"&&!HOLD.has(i.id)?`<small> · ${esc(st(sid(i)).name)}</small>`:""}${i.o?`<small class="nt">${esc(i.o)}</small>`:""}</span>${i.q?`<button class="qy" aria-label="Menge ${esc(i.q)} ändern">${esc(i.q)}</button>`:""}<button class="mo" aria-label="${esc(i.n)} bearbeiten" aria-expanded="${EX===i.id}">${IC.more}</button></div>${EX===i.id?panel(i):""}</div>`;
function panel(i){
  const s=st(sid(i)),g=gangVon(i),a=s.aisles.find(x=>x.id===g);
  return `<div class="ex"><label class="fl" for="xn">Produkt</label><input class="fi" id="xn" value="${esc(i.n)}" maxlength="${LIM.name}" autocomplete="off" enterkeyhint="done">`
    +`<div class="qr1"><label class="fl" for="xq">Menge</label><div class="stp"><button id="xm" aria-label="Weniger"${i.q?"":" disabled"}>${IC.minus}</button><input id="xq" value="${esc(i.q||"1")}" maxlength="${LIM.q}" autocomplete="off" enterkeyhint="done"><button id="xp" aria-label="Mehr">${IC.plus}</button></div></div>`
    +`<label class="fl" for="xo">Notiz</label><input class="fi" id="xo" value="${esc(i.o||"")}" maxlength="${LIM.note}" placeholder="z. B. laktosefrei" autocomplete="off" enterkeyhint="done">`
    +(S.stores.length>1?`<p class="fl">Geschäft</p><div class="chips">${S.stores.map(x=>`<button class="chip${x.id===s.id?" on":""}" data-s="${esc(x.id)}">${esc(x.name)}</button>`).join("")}</div>`:"")
    +(s.s?`<p class="fl">Gang in ${esc(s.name)}</p><div class="chips">${XG?s.aisles.map(x=>`<button class="chip${x.id===g?" on":""}" data-a="${esc(x.id)}">${aisleHtml(x)}</button>`).join(""):`<button class="chip on" id="xg">${aisleHtml(a||{id:"so",name:CFG.texte.rest})}</button><button class="chip" id="xg2">Ändern</button>`}</div>`:"")
    +`<div class="exb"><button class="del" id="xd">Löschen</button><button class="fin" id="xf">Fertig</button></div></div>`;
}
const opn=l=>l.filter(i=>!i.d).length;
/* Gruppe mit den Emojis des Gangs links, bei sortierten Geschäften (named) mit seinem Namen darüber. Ein Tipp auf die Emojis nennt ihn. */
function grpRow(id,name,l,e,named){
  const n=esc(splitName(name)[1]||name);
  return `<div class="gp"><h3><button class="gs" data-gn="${n}" aria-label="${n}">${signHtml(aisleSign(id,name,e))}</button></h3><div>${named?`<p class="gn" aria-hidden="true">${n}</p>`:""}${l.map(row).join("")}</div></div>`;
}
function grp(s,l){
  let h="";
  if(s.s){
    const g=new Map(l.map(i=>[i,gangVon(i)]));
    s.aisles.forEach(a=>{const x=l.filter(i=>g.get(i)===a.id);if(x.length)h+=grpRow(a.id,a.name,x,a.e,true)});
    const r=l.filter(i=>!g.get(i));if(r.length)h+=grpRow("so",CFG.texte.rest,r,"",true);
    return h;
  }
  /* Ohne Sortierung bleibt die Reihenfolge. Nur was ohnehin untereinander steht und zusammengehört, teilt sich ein Zeichen. */
  for(let x=0;x<l.length;){
    const g=i=>catAisle(clean(i.n))||"so",id=g(l[x]),d=CAT.a.find(y=>y[0]===id);let y=x+1;while(y<l.length&&g(l[y])===id)y++;
    h+=grpRow(id,d?d[1]+" "+d[2]:CFG.texte.rest,l.slice(x,y));x=y;
  }
  return h;
}
/* Karten über der Liste, sobald nichts mehr offen ist */
function cards(done){
  const s=S.stores.find(x=>(S.view==="all"||S.view===x.id)&&wayTip(x)),nm=id=>{const [e,n]=splitName(s.aisles.find(a=>a.id===id).name);return esc(n||e)};
  let h="";
  if(s){const r=wayTip(s);h+=`<section class="cd"><h3>Laufweg bei ${esc(s.name)} anpassen?</h3><p>Du holst „${nm(r.erst)}“ meist vor „${nm(r.dann)}“. Soll die Liste so sortiert werden?</p><div><button class="no" id="wn">Nein</button><button id="wy">Anpassen</button></div></section>`}
  if(done)h+=`<section class="cd"><h3>Alles eingekauft 🎉</h3><p>${done} ${done===1?"Produkt":"Produkte"} im Wagen</p><div><button id="fi">Einkauf abschließen</button></div></section>`;
  return h;
}
function render(){
  const v=vis(),open=v.filter(i=>!i.d||HOLD.has(i.id)),done=v.filter(i=>i.d&&!HOLD.has(i.id));
  headr();stat();
  $("prog").style.width=(v.length?v.filter(i=>i.d).length/v.length*100:0)+"%";
  const cnt=id=>S.items.filter(i=>!i.x&&!i.d&&(id==="all"||sid(i)===id)).length;
  $("tabs").innerHTML=[["all","Alle"],...S.stores.map(s=>[s.id,s.name])].map(([id,n])=>`<button class="tab${S.view===id?" on":""}" data-v="${esc(id)}"${S.view===id?' aria-current="true"':""}>${esc(n)}<i>${cnt(id)||""}</i></button>`).join("");
  const ts=st(S.sel);$("tb").hidden=S.stores.length<2;$("tbn").textContent=ts?ts.name:"";$("tb").setAttribute("aria-label","Geschäft: "+(ts?ts.name:"")+". Ändern");
  $("tg").innerHTML="<em>Eintragen für</em>"+S.stores.map(s=>`<button data-t="${esc(s.id)}" class="${S.sel===s.id?"on":""}" aria-pressed="${S.sel===s.id}">${esc(s.name)}</button>`).join("");
  /* Während in der Liste getippt oder gewischt wird, bleibt sie stehen und wird danach neu gezeichnet */
  const f=document.activeElement,inL=f&&$("list").contains(f);
  if((inL&&f.tagName==="INPUT")||(SW&&SW.on)){RD=true;return}
  RD=false;
  let h="";
  S.stores.forEach(s=>{const l=open.filter(i=>sid(i)===s.id);if(l.length)h+=`<section>${S.view==="all"?`<h2>${esc(s.name)}${opn(l)?`<span>${opn(l)}</span>`:""}</h2>`:""}${grp(s,l)}</section>`});
  if(!open.length)h=cards(done.length);
  if(done.length)h+=`<section><h3>✓ Im Wagen<span>${done.length}</span>${open.length?`<button id="clr">Leeren</button>`:""}</h3>${done.map(row).join("")}</section>`;
  if(!v.length)h+=`<div class="empty"><b>🛒</b>Noch nichts auf der Liste.<br>${S.stores.length>1?"Wähle unten das Geschäft und tippe":"Tippe unten"} ein Produkt ein, gern mit Menge. Mehrere trennst du mit Komma.</div>`;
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
const und=l=>l.length>1?l.slice(0,-1).join(", ")+" und "+l[l.length-1]:l[0]||"";
function headr(){
  const e=entry(CK),o=others(S,e),us=new Set();
  $("lnt").textContent=lname(e);
  $("shr").classList.toggle("ppl",o.length>0);
  $("shr").innerHTML=o.length?[ME||"",...o.map(p=>p.n)].slice(0,o.length>1?1+(o.length===2):2).map(n=>av(n,us)).join("")+(o.length>1?`<i class="av pl">+${o.length===2?1:o.length}</i>`:""):IC.shr;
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
/* ---- Erklärungen beim ersten Mal ---- */
const hSeen=k=>LS.get(SK.hinweis+k)==="1";
function coachDone(k){LS.set(SK.hinweis+k,"1");$(k==="l"?"co":"cq").hidden=true}
function coachOff(){$("co").hidden=true}
function coachList(){
  if(!(NEWVER||CNEW)||!L||hSeen("l")||S.ob||document.body.classList.contains("so"))return;
  $("coh").textContent=NEWVER?"Neu: mehrere Listen":"Das ist deine erste Liste";
  $("cot").textContent="Tippe auf den Namen, um ihn zu ändern oder weitere Listen anzulegen, zum Beispiel für die WG. Jede Liste kannst du mit anderen Personen teilen.";
  $("co").hidden=false;
}
function coachQty(){if(L&&!hSeen("q"))$("cq").hidden=false}
const byRow=t=>{const r=t.closest(".sw");return r?S.items.find(x=>x.id===r.dataset.id&&!x.x):null};
const setX=id=>{
  EX=EX===id?null:id;XG=false;if(document.activeElement&&$("list").contains(document.activeElement))document.activeElement.blur();render();
  const r=EX&&rowEl(EX);if(!r)return;
  r.lastElementChild.classList.add("neu"); /* nur beim Öffnen einblenden, nicht bei jedem Neuzeichnen */
  const q=r.getBoundingClientRect(),u=document.querySelector(".bar").getBoundingClientRect().top-10;
  if(q.bottom>u)scrollBy({top:Math.min(q.bottom-u,q.top-10),behavior:"smooth"});
};
$("list").onclick=e=>{
  if(dauer()-SWC<350)return;
  if(e.target.id==="clr"||e.target.id==="fi"){del(vis().filter(i=>i.d&&!HOLD.has(i.id)),e.target.id==="fi"?"Einkauf abgeschlossen":"");return}
  const gs=e.target.closest(".gs");if(gs){toast(gs.dataset.gn);return}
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
    edited(i);save();render();return;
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
  edited(i);save();RD=true;stat();
};
$("list").addEventListener("focusin",e=>{if(e.target.id==="xq")e.target.select()});
$("list").addEventListener("focusout",late);
$("list").onkeydown=e=>{if(e.key==="Enter"&&e.target.tagName==="INPUT"){e.preventDefault();e.target.blur()}};
/* Wischen nach links löscht */
let SW=null,SWC=-1000;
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
  SWC=dauer();const i=byRow(s.t),ok=e.type==="pointerup"&&s.w.isConnected&&s.dx<-100&&s.w.classList.contains("rdy")&&i;
  s.w.classList.remove("mv");s.t.style.transform=ok?"translateX(-105%)":"";
  setTimeout(()=>{if(ok&&!i.x)del([i]);else{s.w.classList.remove("rdy");if(RD)render()}},190);
};
$("list").addEventListener("pointerup",swEnd);$("list").addEventListener("pointercancel",swEnd);
$("tabs").onclick=e=>{const b=e.target.closest(".tab");if(!b)return;S.view=b.dataset.v;if(S.view!=="all")S.sel=S.view;save(true);render()};
$("tg").onclick=e=>{const b=e.target.closest("button");if(!b)return;S.sel=b.dataset.t;if(S.view!=="all")S.view=S.sel;tgOpen(false);save(true);render()};
/* Auswahl des Geschäfts: klappt über dem Eingabefeld auf, ein Tipp daneben schließt sie */
function tgOpen(on){$("tg").hidden=!on;$("tb").setAttribute("aria-expanded",on)}
$("tb").onclick=()=>tgOpen($("tg").hidden);
addEventListener("pointerdown",e=>{if(!$("tg").hidden&&!e.target.closest(".bar"))tgOpen(false)});
$("tb").onkeydown=$("tg").onkeydown=e=>{if(e.key==="Escape"){tgOpen(false);$("tb").focus()}};
$("in").oninput=showSg;
/* Das Eingabefeld würde Zeilenumbrüche verschlucken und alles zu einem Produkt machen */
$("in").addEventListener("paste",e=>{
  const l=L&&e.clipboardData?zeilen(e.clipboardData.getData("text/plain")):[];
  if(l.length>1&&/\n/.test(e.clipboardData.getData("text/plain").trim())){e.preventDefault();pasteSheet(l)}
});
$("in").onfocus=()=>{showSg();coachQty()};
$("in").onblur=()=>setTimeout(()=>{if(document.activeElement!==$("in"))showSg()},120);
/* Tipp auf einen Vorschlag darf die Tastatur nicht schließen */
["pointerdown","mousedown"].forEach(t=>["sg","cq","tb","tg"].forEach(k=>$(k).addEventListener(t,e=>e.preventDefault())));
$("sg").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.a){add(b.dataset.a);showSg();return}
  const v=$("in").value,i=tailAt(v),{q,o}=parse(v.slice(i));
  $("in").value=(i>0?v.slice(0,i)+" ":"")+(q?q+" ":"")+b.dataset.n+(o?" ("+o+")":"")+", ";$("in").focus();showSg();
};
const go=()=>{tgOpen(false);const v=$("in").value;if(v.trim()){coachDone("q");add(v);$("in").value="";$("in").focus();showSg()}};
$("add").onclick=go;
$("in").onkeydown=e=>{if(e.key==="Enter")go()};
$("cl").onclick=()=>toast(NET[net],net==="ok"?MITTEL:LANG,net==="ok"?null:{t:"Neu versuchen",f:sync});
$("wk").onclick=()=>toast("Der Bildschirm bleibt beim Einkaufen an",MITTEL);
$("cok").onclick=()=>coachDone("l");$("cqk").onclick=()=>coachDone("q");
