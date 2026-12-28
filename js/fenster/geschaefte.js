/* Fenster: Geschäfte auswählen und bearbeiten, Gänge ordnen */
/* NSO = Feld für ein neues Geschäft offen, SLOT = gewählter Platz bei den Emojis, OBSEL = gewählte Geschäfte der ersten Frage */
let NSO=false,EMO_OPEN=null,HND_OPEN=null,SLOT=0,OBSEL=[];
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
/* Eigenes Geschäft aus dem Textfeld dazunehmen */
function obAdd(){const v=cstr($("obn").value,LIM.sname);if(v){const e=storeCat(v),n=e?e[0]:v;if(!OBSEL.includes(n))OBSEL.push(n)}obSheet()}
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
/* Gänge eines Geschäfts. Offen ist höchstens eins: die Emojis eines Gangs (EMO_OPEN) oder seine Knöpfe hinter dem Griff (HND_OPEN) */
function aisleSheet(id){
  ce=id;const s=st(id);if(!s)return setSheet(); /* inzwischen von jemand anderem gelöscht */
  const n=s.aisles.length;
  const zeile=(a,x)=>{const tx=splitName(a.name)[1],em=EMO_OPEN===a.id,h=HND_OPEN===a.id;
    return `<div class="gw" data-a="${esc(a.id)}"><div class="ar gg"><button class="em${em?" on":""}" data-em="1" aria-label="Emojis von ${esc(tx)} ändern" aria-expanded="${em}">${signHtml(signOf(a))}</button><input value="${esc(tx)}" aria-label="Name des Gangs"><button class="hd" data-h="1" aria-label="${esc(tx)} verschieben oder löschen" aria-expanded="${h}">${IC.grip}</button></div>`
      +(h?`<div class="ar gt"><button data-m="-1"${x?"":" disabled"}>${IC.up}Nach oben</button><button data-m="1"${x<n-1?"":" disabled"}>${IC.dn}Nach unten</button><button data-m="x" aria-label="Gang löschen">${IC.x}Löschen</button></div>`:"")
      +(em?emoPanel(a):"")+`</div>`};
  sheet(`<h2>Gänge: ${esc(s.name)}</h2><p class="hint">So läufst du durch ${esc(s.name)}. Halte den Griff rechts und zieh den Gang an seinen Platz. Ein Tipp darauf zeigt weitere Knöpfe.</p><div id="gl">${s.aisles.map(zeile).join("")}</div><button class="add2" id="na">+ Neuen Gang hinzufügen</button><button class="add2" id="nd">Standard-Gänge ergänzen</button><button class="fin" id="back">Fertig</button>`);
}
/* Emojis eines Gangs ändern: oben fertige Sets, darunter jeden der drei Plätze einzeln */
function emoPanel(a){
  if(!CX.emo.length)return `<div class="emg"><p>Emojis werden geladen, sobald die App online ist.</p></div>`;
  const tx=splitName(a.name)[1],now=signOf(a),sets=emoSets(tx),p=emoPool(tx);
  const alle=[...new Set([...p,...CX.emo.map(x=>x[0]),...CX.idee.flatMap(x=>x[2].split(" "))])];
  return `<div class="emg">${sets.length?`<p>Passende Sets</p><div class="set">${sets.map(l=>`<button data-set="${esc(l.join(" "))}" class="${l.join()===now.join()?"on":""}" aria-label="${esc(l.join(" "))}">${signHtml(l)}</button>`).join("")}</div>`:""}`
    +`<p>Einzeln tauschen</p><div class="set">${[0,1,2].map(x=>`<button data-sl="${x}" class="${x===SLOT?"on":""}" aria-pressed="${x===SLOT}" aria-label="Platz ${x+1}: ${esc(now[x]||"leer")}">${emo(now[x]||"＋")}</button>`).join("")}</div>`
    +`<div class="all" tabindex="0" role="group" aria-label="Emojis">${alle.map(e=>`<button data-pe="${esc(e)}">${emo(e)}</button>`).join("")}</div></div>`;
}
const openAisle=()=>{const s=st(ce);return s&&s.aisles.find(a=>a.id===EMO_OPEN)};
/* Emojis übernehmen. l = Liste aus einem Set, sonst kommt e auf den gewählten Platz */
function emoSet(l,e){
  const s=st(ce),a=openAisle();if(!a)return;
  if(!l){l=signOf(a).slice();l[Math.min(SLOT,l.length)]=e;SLOT=(SLOT+1)%3}
  if(emos(l.join(" "))){setSign(a,l);touch(s);save();render()}
  emoDraw();
}
/* Neu zeichnen, ohne dass die Auswahl nach oben springt */
function emoDraw(){
  const y=$("sh").querySelector(".all"),top=y&&y.scrollTop;aisleSheet(ce);
  const z=$("sh").querySelector(".all");if(z)z.scrollTop=top;
}
/* Neuer Gang: passende Vorschläge beim Tippen, sonst ein eigener Name */
function newAisleSheet(){
  const s=st(ce);if(!s)return setSheet();if(s.aisles.length>=LIM.aisles)return toast("Höchstens "+LIM.aisles+" Gänge");
  EMO_OPEN=HND_OPEN=null;
  sheet(`<h2>Neuer Gang</h2><p class="hint">Für ${esc(s.name)}. Du kannst ihn danach an seinen Platz ziehen.</p><input class="fi" id="ann" placeholder="Name, z. B. Käsetheke" maxlength="${LIM.aname-12}" autocomplete="off" enterkeyhint="done" aria-label="Name des Gangs"><div id="ans">${aisleSug("")}</div><button class="skip" id="anx">Abbrechen</button>`);
  $("sh").scrollTop=0;$("ann").focus();
}
function aisleSug(q){
  q=cstr(q,LIM.aname-12);const l=aisleIdeas(q,st(ce)),b=(n,e,own)=>`<button class="lr" data-an="${esc(n)}"><span class="le">${signHtml(e)}</span><span class="lt"><b>${esc(own?"„"+n+"“ hinzufügen":n)}</b></span></button>`;
  const eigen=q&&!l.some(x=>nst(x[0])===nst(q)),p=emoPool(q);
  return l.map(x=>b(x[0],x[2].split(" ").slice(0,3))).join("")+(eigen?(l.length?`<p class="fl">Oder eigener Name</p>`:"")+b(q,p.length>2?p.slice(0,3):["🛒"],true):"");
}
function aisleAdd(n){
  const s=st(ce),a={id:uid(),name:""};n=cstr(n,LIM.aname-12);if(!s)return;
  if(!n){$("ann").focus();return toast("Bitte einen Namen eingeben")}
  if(s.aisles.some(x=>nst(splitName(x.name)[1])===nst(n)))return toast(n+" gibt es schon");
  const [em,tx]=splitName(n),p=emoPool(tx);
  if(em)a.name=n;else setSign(a,p.length>2?p.slice(0,3):["🛒"],n);
  s.aisles.push(a);touch(s);save();render();aisleSheet(ce);
  $("gl").lastElementChild.scrollIntoView({block:"center"});
}
/* ---- Gang am Griff ziehen ----
   Der gezogene Gang bleibt im Dokument stehen und wird nur verschoben gezeichnet, die Nachbarn rücken um ihn herum. Sonst
   verliert der Browser den Finger. */
let DR=null,DRC=0;
/* Abstand zu seinem Platz. Weiter als bis zum ersten und letzten Gang geht es nicht. */
function drTop(d){
  const g=$("gl"),y=d.el.offsetTop,min=g.offsetTop-y;
  return Math.max(min,Math.min(min+g.offsetHeight-d.el.offsetHeight,d.y-d.y0+$("sh").scrollTop-d.s0-(y-d.t0)));
}
function drMove(d){
  if(!d.on){if(Math.abs(d.y-d.y0)<5)return;d.on=true;d.el.classList.add("dr");$("sh").querySelectorAll(".emg,.gt").forEach(x=>x.remove());EMO_OPEN=HND_OPEN=null;d.t0=d.el.offsetTop;d.s0=$("sh").scrollTop;d.y0=d.y;drScroll(d)}
  /* Getauscht wird, sobald der Gang gut zur Hälfte beim Nachbarn ist */
  const h=d.el.offsetHeight,mid=()=>d.el.offsetTop+drTop(d)+h/2,half=x=>x.offsetTop+x.offsetHeight/2;let x;
  while((x=d.el.previousElementSibling)&&mid()-h*.4<=half(x))d.el.after(x);
  while((x=d.el.nextElementSibling)&&mid()+h*.4>=half(x))d.el.before(x);
  d.el.style.transform="translateY("+drTop(d)+"px)";
}
/* Am Rand des Fensters weiterrollen */
function drScroll(d){
  if(DR!==d)return;
  const r=$("sh").getBoundingClientRect(),v=d.y<r.top+70?-8:d.y>Math.min(r.bottom,innerHeight)-70?8:0,o=$("sh").scrollTop;
  if(v){$("sh").scrollTop+=v;if($("sh").scrollTop!==o)drMove(d)}
  requestAnimationFrame(()=>drScroll(d));
}
$("sh").addEventListener("pointerdown",e=>{
  const h=e.target.closest(".hd");if(!h||e.button)return;
  const el=h.closest(".gw");DR={id:e.pointerId,el,y:e.clientY,y0:e.clientY,s0:$("sh").scrollTop,t0:el.offsetTop,on:false};
  try{h.setPointerCapture(e.pointerId)}catch(_){}
});
$("sh").addEventListener("pointermove",e=>{if(DR&&e.pointerId===DR.id){DR.y=e.clientY;drMove(DR)}});
const drEnd=e=>{
  const d=DR;if(!d||e.pointerId!==d.id)return;DR=null;if(!d.on)return;DRC=now();
  const s=st(ce);if(!s||!d.el.isConnected)return;
  if(e.type==="pointerup"){
    const o=[...$("gl").children].map(x=>x.dataset.a),at=a=>{const x=o.indexOf(a.id);return x<0?o.length:x},neu=s.aisles.slice().sort((a,b)=>at(a)-at(b));
    if(neu.some((a,x)=>a!==s.aisles[x])){s.aisles=neu;touch(s);save();render()}
  }
  aisleSheet(ce);
};
$("sh").addEventListener("pointerup",drEnd);$("sh").addEventListener("pointercancel",drEnd);
/* Mit der Tastatur: Pfeiltasten auf dem Griff */
$("sh").addEventListener("keydown",e=>{const m={ArrowUp:-1,ArrowDown:1}[e.key];if(m&&e.target.dataset.h){e.preventDefault();aisleMove(m,e.target.closest(".gw").dataset.a,"[data-h]")}});
/* Geschäft entfernen: Produkte wandern ins erste verbleibende Geschäft */
function dropStore(id){
  if(!cutStore(id))return;
  const f=S.stores[0].id;S.items.forEach(i=>{if(i.s===id){i.s=f;i.a=guess(i.n,f);edited(i)}});
}
/* Nur das Geschäft selbst entfernen, wenn es jemand anderes gelöscht hat */
function cutStore(id){
  const x=S.stores.findIndex(s=>s.id===id);if(x<0||S.stores.length<2)return false;
  S.stores.splice(x,1);
  if(!st(S.sel))S.sel=S.stores[0].id;
  if(S.view!=="all"&&!st(S.view))S.view="all";
  return true;
}
/* Sortierung nach Gängen ein und aus. Beim ersten Mal kommen die Standard-Gänge dazu. */
function sortToggle(s){
  s.s=s.s?0:1;touch(s);
  const first=s.s&&!s.aisles.length;if(first)s.aisles=defA();
  save();render();if(first)aisleSheet(s.id);else setSheet();
}
function storeDel(s){
  const x=S.stores.indexOf(s),u=undoer(S.items.filter(i=>!i.x&&sid(i)===s.id)),bk={...s},c=L;
  S.gone[s.id]=newer(s.t);dropStore(s.id);
  save();render();setSheet();
  toast(bk.name+" entfernt",0,{t:"Rückgängig",f:()=>{if(L!==c||st(bk.id))return;delete S.gone[bk.id];bk.t=newer(bk.t+1);S.stores.splice(x,0,bk);if(S.lt[bk.id])S.lt[bk.id]=newer(bk.t);u();if($("sh").querySelector(".sr"))setSheet()}});
}
/* m = x löscht den Gang, -1 und 1 verschieben ihn. Danach steht der Fokus wieder auf demselben Knopf. */
function aisleMove(m,id,f=`[data-m="${m}"]`){
  const s=st(ce),l=s?s.aisles:[],x=l.findIndex(a=>a.id===id),y=x+Number(m);if(x<0)return aisleSheet(ce);
  if(m==="x")l.splice(x,1);else{if(!l[y])return;[l[x],l[y]]=[l[y],l[x]]}
  touch(s);save();render();aisleSheet(ce);
  const g=[...$("gl").children].find(e=>e.dataset.a===id),b=g&&(g.querySelector(f+":not(:disabled)")||g.querySelector("[data-h]"));if(b){b.focus({preventScroll:true});g.scrollIntoView({block:"nearest"})}
}
const storeAt=b=>st(b.closest(".sr").dataset.s);
Object.assign(TAP,{
  ".ob":n=>{const x=OBSEL.indexOf(n);if(x<0)OBSEL.push(n);else OBSEL.splice(x,1);obSheet()},
  oba:obAdd,obk:obDone,obs(){S.ob=0;OBSEL=[];save();closeSheet();coachList()},
  ms:setSheet,ns(){NSO=true;setSheet()},".ns":newStore,nsa(){newStore($("nsn").value)},
  ".e":(_,b)=>aisleSheet(b.closest(".sr").dataset.s),".g":(_,b)=>{const s=storeAt(b);if(s)sortToggle(s);else setSheet()},
  ".m":(m,b)=>{const a=b.closest(".gw");if(a)aisleMove(m,a.dataset.a);else{const s=storeAt(b);if(s)storeDel(s);else setSheet()}},
  na:newAisleSheet,anx(){aisleSheet(ce)},".an":aisleAdd,back(){EMO_OPEN=HND_OPEN=null;setSheet()},
  nd(){const s=st(ce);if(!s)return setSheet();defA().forEach(a=>{if(!has(s,a.id)&&s.aisles.length<LIM.aisles)s.aisles.push(a)});touch(s);save();render();aisleSheet(ce)},
  ".em":(_,b)=>{const id=b.closest(".gw").dataset.a;EMO_OPEN=EMO_OPEN===id?null:id;HND_OPEN=null;SLOT=0;aisleSheet(ce)},
  ".h":(_,b)=>{if(now()-DRC<350)return;const id=b.closest(".gw").dataset.a;HND_OPEN=HND_OPEN===id?null:id;EMO_OPEN=null;aisleSheet(ce)},
  ".set":t=>{emoSet(t.split(" "))},".sl":x=>{SLOT=Number(x);emoDraw()},".pe":e=>emoSet(null,e),
});
Object.assign(ENTER,{obn:obAdd,nsn:TAP.nsa,ann(){aisleAdd($("ann").value)}});
$("sh").onchange=e=>{
  const sr=e.target.closest(".sr");
  if(sr){const s=st(sr.dataset.s);if(s){const n=cstr(e.target.value,LIM.sname);if(n){const c=storeCat(n);s.name=c&&nst(c[0])===nst(n)?c[0]:n;touch(s);save();render();setSheet()}}return}
  const r=e.target.closest(".gw"),s=st(ce),a=r&&s&&s.aisles.find(x=>x.id===r.dataset.a),tx=a&&cstr(e.target.value,LIM.aname-12);if(!tx)return;
  const alt=signOf(a).join();renameAisle(a,tx);touch(s);save();render();
  if(EMO_OPEN===a.id||signOf(a).join()!==alt)aisleSheet(ce);
};
$("sh").oninput=e=>{const t=e.target;if(t.id==="nsn")$("nss").innerHTML=storeSug(t.value);if(t.id==="ann")$("ans").innerHTML=aisleSug(t.value)};
