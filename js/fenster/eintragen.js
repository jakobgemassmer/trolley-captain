/* Fenster: Gang erfragen, mehrere Zeilen einfügen */
let AQ=[];
/* Unbekanntes Produkt: nach dem Gang fragen */
function askNext(){
  while(AQ.length){const i=S.items.find(x=>x.id===AQ[0]),s=i&&st(sid(i));if(i&&!i.x&&s&&s.s&&!gangVon(i))break;AQ.shift()}
  if(!AQ.length){if(document.body.classList.contains("so")&&/data-q=/.test($("sh").innerHTML))closeSheet();return}
  const i=S.items.find(x=>x.id===AQ[0]),s=st(sid(i));
  sheet(`<h2>Wo findest du „${esc(i.n)}“?</h2><p class="hint">${esc(s.name)}: In welchem Gang liegt das Produkt? Die App merkt sich deine Wahl.</p><div class="chips">${s.aisles.map(a=>`<button class="chip" data-q="${esc(a.id)}">${aisleHtml(a)}</button>`).join("")}</div><button class="skip" id="qskip">Überspringen${AQ.length>1?` (noch ${AQ.length-1})`:""}</button>`);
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
Object.assign(TAP,{
  ".q":id=>{
    const i=S.items.find(x=>x.id===AQ[0]),s=i&&st(sid(i));
    if(s&&has(s,id)){i.a=id;edited(i);learn(i,id);save();render()}
    AQ.shift();askNext();
  },
  qskip(){AQ.shift();askNext()},
  ".pi":(x,b)=>{const p=PST[x];p.on=!p.on;b.classList.toggle("on",p.on);b.setAttribute("aria-checked",p.on);pasteCount()},
  pgo:pasteGo,
});
