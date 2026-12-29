/* Fenster: Listen wechseln, anlegen, umbenennen */
/* ---- Listen ---- */
const LE=["🛒","🏠","🛋️","🎁","🎉","🏖️","👶","🐾"];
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
    const all=await rows(l,"select=id,data,deleted,t&or=(id.like.i*,id.eq.mname)"+since(y)+"&order=id.asc");
    const by=new Map(s.items.map(i=>[i.id,i]));
    for await(const {rid,k,id,o,t} of unpack(all,l)){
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
function newListGo(){
  const n=cstr($("nln").value,LIM.lname-3);if(!n){$("nln").focus();return toast("Gib der Liste einen Namen")}
  const s=$("lcp")&&LCP?copyStores(S):fin({ob:1});closeSheet();openList(newSec(),{S:s,name:splitName(n)[0]?n:LEM+" "+n});
}
/* ---- Ungesendete Einträge einer Liste, die es nicht mehr gibt ----
   REST = es gibt etwas, das noch nicht gezeigt wurde. Wer das Fenster nur schließt, wird beim nächsten Start wieder gefragt. */
let REST=true;
function restSheet(){
  const r=restRead()[0];if(!r||!REST||document.body.classList.contains("so"))return;REST=false;
  const l=fin(isObj(r.S)?r.S:{}).items,n=l.length,name=esc(cstr(r.n,LIM.lname)||CFG.texte.liste);
  sheet(`<h2>„${name}“ ${r.zugang?"hat einen neuen Zugang":"gibt es nicht mehr"}</h2><p class="hint">${r.zugang?"Lass dich neu einladen. ":""}${n===1?"Einen Eintrag":n+" Einträge"} hattest du noch nicht gesendet:</p>`
    +l.map(i=>`<div class="lr"><span class="lt"><b>${esc(i.n)}</b>${i.o?`<small>${esc(i.o)}</small>`:""}</span>${i.q?`<span class="pq">${esc(i.q)}</span>`:""}</div>`).join("")
    +`<button class="fin" id="rsk">In neue Liste übernehmen</button><button class="skip" id="rsx">Verwerfen</button>`);
}
const restWeg=()=>{const l=restRead().slice(1);if(l.length)LS.set(SK.gerettet,l);else LS.del(SK.gerettet);REST=l.length>0;closeSheet()};
function restGo(){
  const r=restRead()[0];if(!r)return closeSheet();
  if(LX.l.length>=LIM.lists)return toast("Höchstens "+LIM.lists+" Listen. Verlasse erst eine andere.",LANG);
  const s=fin(isObj(r.S)?r.S:{});restWeg();
  openList(newSec(),{S:copyStores(s,s.items),name:cstr(r.n,LIM.lname-11)+" (gerettet)"});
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
$("ln").onclick=()=>{if(L)listSheet()};
Object.assign(TAP,{
  ".lo":k=>{const e=entry(k);closeSheet();if(e)openList(e.sec)},".lr":renSheet,
  ".le":(e,b)=>{LEM=e;b.parentNode.querySelectorAll("button").forEach(x=>{x.classList.toggle("on",x===b);x.setAttribute("aria-pressed",x===b)})},
  lcp(){const b=$("lcp");LCP=!LCP;b.classList.toggle("on",LCP);b.setAttribute("aria-checked",LCP)},
  nl:newListSheet,nlk:newListGo,rsk:restGo,rsx:restWeg,rnk:renGo,sc(){scanSheet()},
});
Object.assign(ENTER,{nln:newListGo,rnn:renGo});
