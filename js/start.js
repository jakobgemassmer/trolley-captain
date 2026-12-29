/* Start der App und Ereignisse des Browsers. Wird als Letztes geladen */
$("start").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.id==="mk"){CNEW=true;openList(newSec(),{S:fin({ob:1})});return}
  if(b.id==="opn"){scanSheet();return}
  if(b.id==="abs"){aboutSheet();return}
};
addEventListener("hashchange",()=>{const s=parseSecret(location.hash);if(!s||(L&&s===L.sec))return;closeSheet();openLink(location.hash)});
/* Ein anderer Tab hat etwas gespeichert */
addEventListener("storage",e=>{
  if(e.key===SK.listen){LX=lxRead();if(CK!==null&&!entry(CK))dropList(CK)}
  if(CK!==null&&e.key===KS(CK)){const mehr=tabHolen();if(mehr!==null){if(mehr)save(true);render()}}
});
/* Regelmäßig nachsehen. Steht die Echtzeit-Verbindung, genügt das viel seltener. */
setInterval(()=>{if(L&&!document.hidden&&!(RT.ok&&net==="ok"&&dauer()-OKT<CFG.takt.mitEchtzeit))sync()},CFG.takt.nachsehen);
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){if(qrOn)closeSheet();RT.close()}else if(L){sync();RT.open();WK.req()}});
addEventListener("offline",()=>{if(L){net="off";stat()}});
addEventListener("online",()=>{catLoad();if(L){sync();RT.open()}flushOthers()});
render();catLoad();
(async()=>{
  LS.del("einkauf-gh","tc-cat","tc-del"); /* Reste früherer Versionen */
  const h0=location.hash;let hs=parseSecret(h0);
  if(!hs&&/secret=/.test(h0))toast("Der Link ist ungültig oder der Schlüssel zu kurz",LANG);
  /* Installierte App auf dem iPhone: Die Startadresse bleibt immer gleich, ihre Listen nur einmal übernehmen */
  if(IOS&&STANDALONE&&hs){
    if(LS.get(SK.uebernommen)===h0)hs="";
    else{
      addLists(parseSecrets(h0));
      LS.set(SK.uebernommen,h0);
    }
  }
  const e0=entry(CK);
  if(hs)await openLink(h0);
  else if(e0)await openList(e0.sec);
  else document.body.classList.add("st");
  ibShow();setTimeout(flushOthers,4000);setTimeout(restSheet,600);
})();
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
/* Offline-Speicher. Bleibt die App lange offen, sucht sie höchstens stündlich nach einer neuen Version. */
if("serviceWorker" in navigator)addEventListener("load",()=>navigator.serviceWorker.register("sw.js").then(r=>{
  let t=dauer();document.addEventListener("visibilitychange",()=>{if(!document.hidden&&dauer()-t>CFG.takt.version){t=dauer();r.update().catch(()=>{})}});
}).catch(()=>{}));
