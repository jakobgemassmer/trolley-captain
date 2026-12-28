/* Fenster: Geschäfte auswählen und bearbeiten, Gänge ordnen */
let NSO=false,EMO_OPEN=null,OBSEL=[];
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
/* Geschäft entfernen: Produkte wandern ins erste verbleibende Geschäft */
function dropStore(id){
  const x=S.stores.findIndex(s=>s.id===id);if(x<0||S.stores.length<2)return;
  const f=S.stores[x===0?1:0].id;
  S.items.forEach(i=>{if(i.s===id){i.s=f;i.a=guess(i.n,f);touch(i)}});
  S.stores.splice(x,1);
  if(!st(S.sel))S.sel=S.stores[0].id;
  if(S.view!=="all"&&!st(S.view))S.view="all";
}
/* Sortierung nach Gängen ein und aus. Beim ersten Mal kommen die Standard-Gänge dazu. */
function sortToggle(s){
  s.s=s.s?0:1;touch(s);
  const first=s.s&&!s.aisles.length;if(first)s.aisles=defA();
  if(s.s)regroup(s,true);
  save();render();if(first)aisleSheet(s.id);else setSheet();
}
function storeDel(s){
  const x=S.stores.indexOf(s),u=undoer(S.items.filter(i=>!i.x&&sid(i)===s.id)),bk={...s},c=L;
  S.gone[s.id]=newer(s.t);dropStore(s.id);
  save();render();setSheet();
  toast(bk.name+" entfernt",0,{t:"Rückgängig",f:()=>{if(L!==c||st(bk.id))return;delete S.gone[bk.id];bk.t=newer(bk.t+1);S.stores.splice(x,0,bk);if(S.lt[bk.id])S.lt[bk.id]=newer(bk.t);u();if($("sh").querySelector(".sr"))setSheet()}});
}
function aisleNew(){
  const s=st(ce);if(s.aisles.length>=LIM.aisles)return toast("Höchstens "+LIM.aisles+" Gänge");
  const a={id:uid(),name:"🛒 Neuer Gang"};s.aisles.push(a);touch(s);EMO_OPEN=a.id;save();render();aisleSheet(ce);
  const l=$("sh").querySelectorAll(".ar input");l[l.length-1].select();
}
/* m = x löscht den Gang, -1 und 1 verschieben ihn */
function aisleMove(m,id){
  const s=st(ce),l=s.aisles,x=l.findIndex(a=>a.id===id);touch(s);
  if(m==="x")l.splice(x,1);else{const y=x+Number(m);[l[x],l[y]]=[l[y],l[x]]}
  save();render();aisleSheet(ce);
}
const storeAt=b=>st(b.closest(".sr").dataset.s);
Object.assign(TAP,{
  ".ob":n=>{const x=OBSEL.indexOf(n);if(x<0)OBSEL.push(n);else OBSEL.splice(x,1);obSheet()},
  oba:obAdd,obk:obDone,obs(){S.ob=0;OBSEL=[];save();closeSheet();coachList()},
  ms:setSheet,ns(){NSO=true;setSheet()},".ns":newStore,nsa(){newStore($("nsn").value)},
  ".e":(_,b)=>aisleSheet(storeAt(b).id),".g":(_,b)=>sortToggle(storeAt(b)),
  ".m":(m,b)=>{const a=b.closest(".gg");if(a)aisleMove(m,a.dataset.a);else storeDel(storeAt(b))},
  na:aisleNew,back(){EMO_OPEN=null;setSheet()},
  nd(){const s=st(ce);defA().forEach(a=>{if(!has(s,a.id)&&s.aisles.length<LIM.aisles)s.aisles.push(a)});touch(s);regroup(s,true);save();render();aisleSheet(ce)},
  ".em":(_,b)=>{const id=b.closest(".ar").dataset.a;EMO_OPEN=EMO_OPEN===id?null:id;aisleSheet(ce)},
  ".pe":e=>{
    const s=st(ce),a=s&&s.aisles.find(x=>x.id===EMO_OPEN);
    if(a&&CX.emo.some(x=>x[0]===e)){a.name=cstr(e+" "+splitName(a.name)[1],LIM.aname);touch(s);save();render()}
    EMO_OPEN=null;aisleSheet(ce);
  },
});
Object.assign(ENTER,{obn:obAdd,nsn:TAP.nsa});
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
