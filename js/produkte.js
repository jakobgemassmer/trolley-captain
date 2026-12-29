/* Produkte eintragen, abhaken und löschen, Laufweg lernen */
/* Platz schaffen: Löschvermerke, die der Server schon hat, müssen nicht hier liegen */
function room(){if(S.items.length>=LIM.items){const x=S.items.findIndex(i=>i.x&&SY.k["i"+i.id]>=i.t);if(x>=0)S.items.splice(x,1)}}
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
      if(add){old.o=cstr(old.o?old.o+", "+o:o,LIM.note);edited(old)}
      const nq=add&&!q?old.q||"":qSum(old.q||"",q);if(nq!==(old.q||"")){old.q=nq;edited(old)}
      return;
    }
    /* Liegt es noch vom letzten Einkauf im Wagen, diesen Eintrag wieder öffnen statt einen neuen anzulegen */
    let it=S.items.find(i=>!i.x&&i.d&&!HOLD.has(i.id)&&sid(i)===S.sel&&same(i.n,n)&&i.t<now()-CFG.frist.wiederholt);
    if(it){it.n=n;it.d=false;if(!s||!has(s,it.a))it.a=guess(n,S.sel);delete it.q;delete it.o;edited(it);it.dt=it.t}
    else{room();const t=now();it={id:uid()+uid(),n,a:guess(n,S.sel),s:S.sel,d:false,t,ct:t,dt:t};S.items.push(it)}
    if(q)it.q=q;if(o)it.o=o;
    if(s&&s.s&&s.aisles.length&&!it.a)unk.push(it.id);
  });
  if(full)toast("Die Liste ist voll. Leere erst erledigte Produkte.",LANG);
  else if(dup.length){
    const d=dup[dup.length-1],ch=dup.filter(x=>(x.i.q||"")!==x.q||(x.i.o||"")!==x.o);FL=d.i.id;
    if(dup.length>1)toast(dup.length+" Produkte waren schon vorhanden. Angaben ergänzt",LANG,ch.length?{t:"Rückgängig",f:()=>ch.slice().reverse().forEach(x=>x.u())}:null);
    else if(ch.length)toast("Produkt war schon vorhanden. "+((d.i.q||"")!==d.q?"Neue Menge: "+d.i.q:"Notiz: "+d.i.o),0,{t:"Rückgängig",f:d.u});
    else toast("Produkt war schon vorhanden. Menge: "+d.q);
    setTimeout(()=>{FL=null;const r=rowEl(d.i.id);if(r)r.firstElementChild.nextElementSibling.classList.remove("hi")},1800);
  }
  save();render();
  if(FL){const r=rowEl(FL);if(r)r.scrollIntoView({block:"center",behavior:"smooth"})}
  if(unk.length){AQ=AQ.concat(unk);if(!document.body.classList.contains("so"))askNext()}
}
const kill=i=>{i.x=1;touch(i)};
/* Löschen mit Rückgängig */
function del(l,msg){
  if(!l.length)return;
  const u=undoer(l,true);l.forEach(kill);EX=null;save();render();
  toast(msg||(l.length>1?l.length+" Produkte entfernt":l[0].n+" gelöscht"),0,{t:"Rückgängig",f:u});
}
/* Merkt sich Einträge und gibt eine Funktion zurück, die sie wiederherstellt. Der Haken bleibt, wie er dann ist: Den kann
   inzwischen jemand anderes gesetzt haben. Nach dem Löschen (nurX) gilt das auch für Menge und Notiz. */
function undoer(items,nurX){
  const c=L,b=items.map(i=>({...i}));
  return()=>{
    if(L!==c)return;
    b.forEach(o=>{
      const x=S.items.find(y=>y.id===o.id);if(!x)return;
      if(o.x)x.x=1;else delete x.x;touch(x);if(nurX)return;
      ["n","a","s","q","o"].forEach(k=>{if(o[k]===undefined)delete x[k];else x[k]=o[k]});x.ct=x.t;
    });
    save();render();
  };
}
/* Abhaken: bleibt drei Sekunden an seinem Platz, dann rutscht alles gemeinsam nach unten */
let ht;
/* ---- Laufweg lernen ----
   S.way je Geschäft, nur auf diesem Gerät: c = Gänge des laufenden Einkaufs in der Reihenfolge des Abhakens, ct = letzter Haken,
   l = die letzten Einkäufe, no = abgelehnter Vorschlag */
const wayOf=s=>S.way[s.id]||(S.way[s.id]={c:[],ct:0,l:[],no:""});
function wayTick(i){
  const s=st(sid(i)),g=gangVon(i);if(!g)return;
  const w=wayOf(s);if(w.c.length&&now()-w.ct>CFG.frist.einkauf)wayEnd(s);
  if(!w.c.includes(g))w.c.push(g);w.ct=now();
}
/* Einkauf zu Ende: Er zählt ab drei verschiedenen Gängen */
function wayEnd(s){const w=S.way[s.id];if(!w)return;if(w.c.length>2)w.l=[...w.l,w.c].slice(-5);w.c=[]}
function wayTip(s){const w=s.s&&S.way[s.id],r=w&&w.l.length>2&&laufweg(s.aisles.map(a=>a.id),w.l);return r&&r.neu.join()!==w.no?r:null}
function wayGo(yes){
  const s=S.stores.find(x=>(S.view==="all"||S.view===x.id)&&wayTip(x));if(!s)return;
  const w=wayOf(s),r=wayTip(s),old=s.aisles.slice(),c=L;w.l=[];
  if(!yes){w.no=r.neu.join();save(true);render();return}
  s.aisles=r.neu.map(id=>old.find(a=>a.id===id));sorted(s);save();render();
  toast(s.name+" ist neu sortiert",0,{t:"Rückgängig",f:()=>{if(L!==c||st(s.id)!==s)return;s.aisles=old;w.no=r.neu.join();sorted(s);save();render()}});
}
function tick(i){
  i.d=!i.d;ticked(i);try{navigator.vibrate&&navigator.vibrate(10)}catch(_){}
  if(i.d){HOLD.add(i.id);WK.go();wayTick(i)}else HOLD.delete(i.id);
  save();render();clearTimeout(ht);ht=setTimeout(settle,CFG.takt.abgehakt);
}
function settle(){
  if(!HOLD.size)return;
  if(SW&&SW.on){ht=setTimeout(settle,600);return}
  HOLD.forEach(id=>{const r=rowEl(id);if(r&&EX!==id)r.classList.add("lv")});
  setTimeout(()=>{HOLD.clear();S.stores.forEach(s=>{if(!S.items.some(i=>!i.x&&!i.d&&sid(i)===s.id))wayEnd(s)});save(true);render();if(!vis().some(i=>!i.d))WK.end()},260);
}
/* Bildschirm beim Einkaufen anlassen: ab dem ersten Haken, bis alles abgehakt ist oder 20 Minuten nichts passiert */
const WK={s:null,on:false,tm:0,
  go(){WK.on=true;clearTimeout(WK.tm);WK.tm=setTimeout(WK.end,CFG.takt.bildschirm);WK.req()},
  async req(){
    if(!WK.on||WK.s||document.hidden||!navigator.wakeLock)return;
    try{const l=await navigator.wakeLock.request("screen");if(!WK.on||WK.s){l.release();return}WK.s=l;l.addEventListener("release",()=>{if(WK.s===l){WK.s=null;stat()}});stat()}catch(e){}
  },
  end(){WK.on=false;clearTimeout(WK.tm);const l=WK.s;WK.s=null;if(l)l.release().catch(()=>{});stat()}
};
