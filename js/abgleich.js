/* Abgleich mit Supabase: laden, hochladen, zusammenführen, Echtzeit */
/* Anfrage an den Server. Bricht nach dem Zeitlimit ab, sonst würde eine hängende Verbindung den Abgleich blockieren. */
async function req(l,q,o={}){
  const t=Date.now(),r=await fetch(CFG.server.url+"/rest/v1/items?"+q,{cache:"no-store",headers:H(!!o.body,l),...o,signal:AbortSignal.timeout(CFG.server.zeitlimit)});
  uhrStellen(Date.parse(r.headers.get("Date")),t,Date.now());return r;
}
/* Geht die Uhr dieses Geräts falsch, rechnet die App mit der Zeit des Servers. Er nennt sie auf die Sekunde genau.
   Lief die Uhr voraus, bekommen Änderungen, die noch nicht gesendet sind, die richtige Zeit. Sonst würden sie später
   jede Änderung der anderen schlagen. */
function uhrStellen(server,von,bis){
  if(!server)return;
  const ab=Math.round(server+500-(von+bis)/2),alt=UHR;UHR=Math.abs(ab)>CFG.takt.uhr?ab:0;
  if(UHR-alt>-CFG.takt.uhr||!L)return;
  const t=now(),zurueck=(o,k,...teile)=>{const da=SY.k[k];if(!(o.t>t)||da>=o.t)return;o.t=Math.max(t,(da||0)+1);teile.forEach(x=>{o[x]=Math.min(o[x],o.t)})};
  S.items.forEach(i=>zurueck(i,"i"+i.id,"ct","dt"));S.stores.forEach(s=>zurueck(s,"s"+s.id,"nt","at"));
  Object.keys(S.ppl).forEach(id=>zurueck(S.ppl[id],"p"+id));
}
const H=(j,l=L)=>({apikey:CFG.server.key,"x-list-id":l.id,...(j?{"Content-Type":"application/json"}:{})});
/* Alle Zeilen einer Abfrage laden, seitenweise */
async function rows(l,q){
  const all=[],P=CFG.server.seite;let n;
  do{
    const r=await req(l,q+"&limit="+P+"&offset="+all.length);if(!r.ok)throw{status:r.status};
    const j=await r.json();if(!Array.isArray(j)||j.length>P)throw{status:-1};
    all.push(...j);n=j.length;
  }while(n===P&&all.length<CFG.server.zeilen);
  return all;
}
/* Sync arbeitet immer auf einem festen Satz c={L,S,SY}. Wird währenddessen die Liste gewechselt, bricht er ab. */
const live=c=>{if(L!==c.L)throw{status:0}};
const since=y=>{const ms=Date.parse(y.cur);return ms?"&updated_at=gt."+encodeURIComponent(new Date(ms-CFG.takt.ueberlappung).toISOString()):""};
/* Zeilen vom Server prüfen und entschlüsseln. Unlesbares wird übergangen. */
async function* unpack(rows,l){
  for(const r of rows){
    if(!isObj(r)||typeof r.id!=="string"||typeof r.data!=="string"||r.data.length>CFG.server.zeichen)continue;
    let o;try{o=await unseal(r.id,r.data,l)}catch(e){continue}
    if(isObj(o))yield{rid:r.id,k:r.id[0],id:r.id.slice(1),o,t:cts(o.t),r};
  }
}
/* Entfernt hier, was auf dem Server nicht mehr steht. Eigene Änderungen, die er noch nicht kennt, bleiben. */
function compare(ids,y){
  if(!ids.has("mlist")){y.k={};return} /* Liste fehlt dort ganz: alles wieder hochladen */
  const lost=(rid,t)=>!ids.has(rid)&&rid in y.k&&t<=y.k[rid];
  S.items=S.items.filter(i=>!lost("i"+i.id,i.t));
  S.stores.filter(s=>lost("s"+s.id,s.t||0)).forEach(s=>cutStore(s.id));
  Object.keys(y.k).forEach(k=>{if(!ids.has(k))delete y.k[k]});
}
/* Zeilen vom Server nach Art sortiert und geprüft. Wirft {gone}, wenn die Liste für alle gelöscht ist.
   gesehen = [Kennung, Zeit] je Zeile, bis = neuester Zeitpunkt des Servers */
async function lesen(all,l){
  const p={items:[],stores:[],gone:[],ppl:[],learn:[],name:null,gesehen:[],bis:0};
  for await(const {rid,k,id,o,t,r} of unpack(all,l)){
    if(!ID.test(id)||(!"islp".includes(k)&&rid!=="mname"&&rid!=="mlist"))continue;
    if(rid==="mlist"){if(o.x)throw{gone:{x:o.x,zugang:!!o.r}};continue}
    if(t!==Number(r.t))continue;
    if(k==="i"){const i=produkt(id,o);if(i)p.items.push({...i,ohneMenge:typeof o.q!=="string"})}
    else if(k==="s"){
      if(o.x)p.gone.push([id,t]);
      else if(Array.isArray(o.al)){const s=geschaeft(id,{...o,s:o.f,aisles:o.al.map(a=>Array.isArray(a)?{id:a[0],name:a[1],e:a[2]}:null)});if(s)p.stores.push(s)}
    }
    else if(k==="l"){if(!o.x)p.learn.push([id,o.l,t])}
    else if(k==="p")p.ppl.push({id,n:cstr(o.n,LIM.pname),t,...(o.x?{x:1}:{})});
    else p.name={n:cstr(o.n,LIM.lname),t};
    p.gesehen.push([rid,t]);p.bis=Math.max(p.bis,Date.parse(r.updated_at)||0);
  }
  return p;
}
async function pull(c){
  /* Der Server vergisst Löschvermerke nach 30 Tagen. Nach so langer Pause deshalb alles laden und vergleichen.
     Ebenso einmal nach dem Update auf v 2, weil ältere Versionen die gelernten Gänge übergangen haben. */
  const y=c.SY,first=!y.cur,full=!first&&(y.v!==2||Date.parse(y.cur)<now()-CFG.frist.vergleich);
  const all=await rows(c.L,"select=id,data,deleted,t,updated_at"+(full?"":since(y))+"&order=updated_at.asc,id.asc"),p=await lesen(all,c.L);
  live(c);
  if(full)compare(new Set(all.map(r=>r.id)),y);
  const e=entry(c.L.k);
  if(p.name&&e&&p.name.n&&p.name.t>e.nt)lxDo(x=>{const a=x.l.find(z=>z.k===e.k);if(a){a.n=p.name.n;a.nt=p.name.t}});
  const neu=leute(p.ppl,e,first);
  if(p.items.length||p.stores.length||p.gone.length)merge(p);
  p.learn.forEach(x=>learnt(...x));
  /* Platzhalter-Geschäft einer frisch geteilten Liste entfernen, wenn die Liste eigene Geschäfte hat */
  const sm=first&&S.stores.length>1&&st("sm");
  if(sm&&!sm.t&&!p.stores.some(s=>s.id==="sm"))dropStore("sm");
  if(full||p.gesehen.length){save(true);render()}
  p.gesehen.forEach(([rid,t])=>{y.k[rid]=Math.max(y.k[rid]||0,t)});
  const bis=Math.max(p.bis,Date.parse(y.cur)||0);if(bis)y.cur=new Date(bis).toISOString();
  y.v=2;
  saveSY(c);
  if(neu.length)joined(neu);
}
/* Personen übernehmen. Gibt die Namen derer zurück, die neu dabei sind. */
function leute(l,e,first){
  const neu=[];
  l.forEach(({id,...p})=>{
    const o=S.ppl[id];if(o&&o.t>=p.t)return;
    if(!o&&Object.keys(S.ppl).length>=LIM.ppl)return;
    if(!p.x&&(!o||o.x)&&!first&&e&&id!==e.me)neu.push(p.n);
    S.ppl[id]=p;
  });
  return neu;
}
/* Geprüfte Produkte und Geschäfte vom Server übernehmen */
function merge(p){
  const kopie=s=>({...s,aisles:s.aisles.map(a=>({...a}))}),vomServer=new Map(p.stores.map(s=>[s.id,s]));
  /* erst neue Geschäfte übernehmen, dann gelöschte entfernen */
  p.stores.forEach(s=>{if(!st(s.id)&&!(S.gone[s.id]>=s.t)&&S.stores.length<LIM.stores)S.stores.push(kopie(s))});
  p.gone.forEach(([id,t])=>{if(!(S.gone[id]>=t))S.gone[id]=t;const s=st(id);if(s&&t>=(s.t||0))cutStore(id)});
  p.stores.forEach(r=>{const s=st(r.id);if(!s)return;
    /* Hat jemand einen Gang angelegt, während hier derselbe Laden sortiert wurde, bleibt er erhalten. Nur aus Zeilen, die dieses
       Gerät noch nicht kannte: Sonst käme ein gerade gelöschter Gang gleich wieder. */
    const frisch=r.t>(SY.k["s"+r.id]||0);mixS(s,r);
    if(s.s&&frisch)p.items.forEach(i=>{
      if(i.x||i.s!==s.id||!i.a||has(s,i.a)||s.aisles.length>=LIM.aisles)return;
      const g=r.aisles.find(a=>a.id===i.a);if(g)s.aisles.push({...g});
    });
  });
  const by=new Map(S.items.map(i=>[i.id,i]));
  p.items.forEach(({ohneMenge,...r})=>{
    const o=by.get(r.id);if(o){mix(o,{...r,v:ohneMenge});return}
    room();if(S.items.length>=LIM.items)return;
    S.items.push(r);by.set(r.id,r);if(!r.x)hbump(S.hist,r.n);
  });
  /* Produkte gelöschter Geschäfte umziehen. Erst jetzt, sonst würde der Umzug neuere Angaben der anderen überschreiben. */
  S.items.forEach(i=>{if(!i.x&&S.gone[i.s]&&!st(i.s)){i.s=S.stores[0].id;i.a=guess(i.n,i.s);edited(i)}});
  doppelte(new Set(p.items.filter(i=>!i.x&&!i.d).map(i=>i.id)));
}
/* Gleiches Produkt gleichzeitig auf zwei Geräten eingetragen: Alle Geräte behalten denselben Eintrag (kleinste Kennung) */
function doppelte(neu){
  const keep=new Map();
  S.items.filter(i=>!i.x&&!i.d).sort((a,b)=>a.id<b.id?-1:1).forEach(i=>{
    const k=sid(i)+"|"+(clean(i.n)||i.n).toLowerCase(),o=keep.get(k);
    if(!o){keep.set(k,i);return}
    if(!neu.has(i.id)&&!neu.has(o.id))return;
    const t=Math.max(o.t,i.t)+1,q=qMax(o.q||"",i.q||""),no=o.o||i.o||"";
    if(q!==(o.q||"")||no!==(o.o||"")){if(q)o.q=q;if(no)o.o=no;o.t=o.ct=t}
    i.x=1;i.t=t;
  });
}
/* Alles, was der Server noch nicht hat */
function outbox({L,S,SY}){
  const w=[],e=entry(L.k),neu=(rid,t)=>!(rid in SY.k)||t>SY.k[rid],put=(rid,o,t,del)=>{if(neu(rid,t))w.push([rid,o,t,!!del])};
  S.items.forEach(i=>put("i"+i.id,{n:i.n,a:i.a,s:i.s||"",d:i.d?1:0,x:i.x?1:0,t:i.t,q:i.q||"",...(i.o?{o:i.o}:{}),...(i.ct<i.t?{ct:i.ct}:{}),...(i.dt<i.t?{dt:i.dt}:{})},i.t,i.x));
  if(!("mlist" in SY.k))w.push(["mlist",{v:1,t:0},0,false]);
  Object.keys(S.gone).forEach(id=>put("s"+id,{name:"x",f:0,al:[],x:1,t:S.gone[id]},S.gone[id],true));
  Object.keys(S.gone).forEach(id=>{if("l"+id in SY.k)put("l"+id,{x:1,t:S.gone[id]},S.gone[id],true)});
  S.stores.forEach(s=>put("s"+s.id,{name:s.name,f:s.s?1:0,al:s.aisles.map(a=>[a.id,a.name,...(a.e?[a.e]:[])]),t:s.t,...(s.nt<s.t?{nt:s.nt}:{}),...(s.at<s.t?{at:s.at}:{})},s.t));
  S.stores.forEach(s=>{const t=S.lt[s.id]||0;if(neu("l"+s.id,t)){const l=lrow(S,s.id);if(l)put("l"+s.id,{l,t},t)}});
  if(e){
    if(e.nt)put("mname",{n:e.n,t:e.nt},e.nt);
    const m=S.ppl[e.me];if(m)put("p"+e.me,{n:m.n,x:m.x?1:0,t:m.t},m.t);
  }
  return w;
}
/* Grenzen der Datenbank, siehe items_guard() in datenbank/schema.sql */
const why=t=>({full:/voll/.test(t),neu:/neuen Listen/.test(t)});
async function post(l,ch){
  const body=[];
  for(const [rid,o,t,del] of ch)body.push({list_id:l.id,id:rid,data:await seal(rid,o,l),deleted:del,t});
  const r=await req(l,"on_conflict=list_id,id",{method:"POST",headers:{...H(true,l),Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(body)});
  if(!r.ok)throw{status:r.status,...why(await r.text().catch(()=>""))};
}
async function push(c,w=outbox(c)){
  for(let x=0;x<w.length;x+=CFG.server.paket){
    const ch=w.slice(x,x+CFG.server.paket);await post(c.L,ch);
    ch.forEach(([rid,,t])=>{c.SY.k[rid]=Math.max(c.SY.k[rid]||0,t)});
  }
  saveSY(c);return w.length;
}
/* Eigenen Eintrag in der Personenliste aktuell halten (höchstens zweimal am Tag, sonst nur bei neuem Namen) */
let ASK=false; /* Beim Beitreten wird gerade nach dem Namen gefragt: erst danach melden, sonst erscheint man namenlos */
function beat(S,e){
  if(ASK)return false;
  const m=S.ppl[e.me],n=ME||"";
  if(m&&!m.x&&m.n===n&&m.t>now()-CFG.frist.gesehen)return false;
  S.ppl[e.me]={n,t:newer(m&&m.t)};return true;
}
/* Vergessenes im Wagen verschwindet nach sieben Tagen. Der Zeitstempel rückt nur um eins vor: So gewinnt jede echte
   Änderung, die ein anderes Handy inzwischen gemacht hat. */
function tidy(){
  const l=S.items.filter(i=>!i.x&&i.d&&!HOLD.has(i.id)&&i.t<now()-CFG.frist.erledigt);
  l.forEach(i=>{i.x=1;i.t++});if(l.length)render();return l.length>0;
}
/* Abgleich-Gedächtnis klein halten: Zeilen, die es hier nicht mehr gibt, braucht es nicht */
function forget({S,SY}){
  const ids=new Set(S.items.map(i=>"i"+i.id));
  Object.keys(SY.k).forEach(k=>{if(k[0]==="i"&&!ids.has(k))delete SY.k[k]});
}
async function sync(){
  if(!L){return}
  if(busy){again=true;return}
  const c={L,S,SY};busy=true;again=false;stat();
  try{
    await pull(c);
    const e=entry(c.L.k),old=tidy();if((e&&beat(S,e))||old)save(true);
    const n=await push(c);live(c);
    net="ok";OKT=dauer();forget(c);
    if(n)RT.ping();
    if(JN){JN=false;toast("„"+lname(entry(CK))+"“ ist jetzt bei deinen Listen",MITTEL)}
  }catch(e){
    if(L!==c.L)return;
    if(e&&e.gone){await finishDelete(c.L,e.gone);return}
    const s=e&&e.status;net=e&&e.full?"full":e&&e.neu?"neu":(s===401||s===403)?"deny":s===-1||(s>=400&&s<500&&s!==408&&s!==429)?"bad":"off"}
  busy=false;stat();
  if(again&&L)setTimeout(sync,300);
}
/* Nicht geöffnete Listen: noch nicht gesendete Änderungen nachreichen */
async function flushOthers(){
  for(const e of LX.l.slice()){
    if(e.k===CK)continue;
    if(e.rm){await retire(e);continue}
    try{
      const s=load(e.k),y=loadSY(e.k),m=s.ppl[e.me];
      if(m&&!m.x&&m.n!==(ME||"")){beat(s,e);LS.set(KS(e.k),s)}
      const c={L:{k:e.k,sec:e.sec},S:s,SY:y};
      if(!y.cur||!outbox(c).length)continue;
      const d=await derive(e.sec);if(e.k===CK)continue;
      c.L={k:e.k,sec:e.sec,id:d.id,key:d.key};
      const g=await deleted(c.L);if(g){await finishDelete(c.L,g);continue}
      await push(c);
    }catch(x){}
  }
}
/* Echtzeit: Supabase Realtime Broadcast (Kanal = list_id). Es wird nur "es gab eine Änderung" gemeldet, keine Daten. */
const RT={ws:null,hb:0,tm:0,rc:0,seq:0,ok:false,wait:false,late:false,
  topic(){return"realtime:tc-"+L.id},
  send(o){try{if(RT.ws&&RT.ws.readyState===1)RT.ws.send(JSON.stringify(o))}catch(e){}},
  open(){
    if(RT.ws||!L||document.hidden||typeof WebSocket==="undefined")return;
    let ws;try{ws=new WebSocket(CFG.server.url.replace("https","wss")+"/realtime/v1/websocket?apikey="+CFG.server.key+"&vsn=1.0.0")}catch(e){return}
    RT.ws=ws;const tp=RT.topic();
    ws.onopen=()=>{
      RT.rc=0;
      RT.send({topic:tp,event:"phx_join",payload:{config:{broadcast:{self:false,ack:false},presence:{key:""},postgres_changes:[],private:false}},ref:String(++RT.seq),join_ref:"1"});
      clearInterval(RT.hb);RT.hb=setInterval(()=>{
        if(RT.ok&&RT.wait){ws.onclose();try{ws.close()}catch(e){}return} /* letzter Herzschlag blieb ohne Antwort */
        RT.wait=true;RT.send({topic:"phoenix",event:"heartbeat",payload:{},ref:String(++RT.seq)});
      },CFG.takt.herzschlag);
    };
    ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(_){return}
      if(!isObj(m))return;
      if(m.event==="phx_reply"){
        if(m.topic==="phoenix")RT.wait=false;
        else if(m.topic===tp&&isObj(m.payload)&&m.payload.status==="ok"&&!RT.ok){RT.ok=true;if(RT.late)RT.ping()}
      }
      if(m.event==="broadcast"&&m.topic===tp){clearTimeout(RT.dt);RT.dt=setTimeout(sync,150)}};
    ws.onclose=()=>{if(RT.ws!==ws)return;RT.reset();
      if(L&&!document.hidden){RT.rc=Math.min(RT.rc+1,6);clearTimeout(RT.tm);RT.tm=setTimeout(RT.open,1000*Math.pow(2,RT.rc))}};
    ws.onerror=()=>{try{ws.close()}catch(e){}};
  },
  reset(){clearInterval(RT.hb);RT.ws=null;RT.ok=RT.wait=false},
  close(){clearTimeout(RT.tm);const w=RT.ws;RT.reset();if(w){w.onclose=null;try{w.close()}catch(e){}}},
  msg:tp=>({topic:tp,event:"broadcast",payload:{type:"broadcast",event:"ch",payload:{}},ref:String(++RT.seq),join_ref:"1"}),
  /* Den anderen Bescheid geben. Steht die Verbindung noch nicht, geschieht das direkt nach dem Beitritt. */
  ping(){RT.late=!RT.ok;if(L&&RT.ok)RT.send(RT.msg(RT.topic()))},
  /* Liste wechseln oder verlassen: letzte Änderungen hochladen, den anderen Bescheid geben, erst dann die Verbindung schließen */
  bye(c){
    const w=RT.ws,tp=L?RT.topic():"";if(w)w.onclose=w.onmessage=null;RT.ws=null;RT.close();RT.late=false;
    const end=n=>{if(w)try{if(n&&w.readyState===1)w.send(JSON.stringify(RT.msg(tp)));w.close()}catch(e){}};
    /* sofort zusammenstellen: Beim Verlassen ist die Liste gleich nicht mehr im Verzeichnis */
    const o=c.L?outbox(c):[];if(o.length)deleted(c.L).then(g=>g?0:push(c,o)).then(end,()=>end(0));else end(0);
  }
};
