/* Fenster von unten: öffnen, schließen, Knöpfe verteilen. Die Fenster selbst liegen in js/fenster/ */
/* ---- Fenster von unten. Die Zurück-Geste schließt das Fenster statt der App. ---- */
let HB=false,BK=false,HP=false,OPN=null;
const BG=["header",".pr","#tabs","#ib","#sik","#list",".bar","#start"];
const hPush=()=>{if(!HB)try{history.pushState({tc:1},"");HB=true}catch(e){}};
function sheet(h){
  qrOn=false;clearTimeout(qt);SC.stop();
  const s=$("sh"),neu=!document.body.classList.contains("so");
  s.innerHTML='<div class="gz"><div class="grab"></div></div>'+h;s.style.transform="";
  if(neu){
    OPN=document.activeElement;s.scrollTop=0;document.body.classList.add("so");
    BG.forEach(q=>{const e=document.querySelector(q);if(e)e.inert=true});
    if(BK)HP=true;else hPush();
    coachOff();
  }
  if(!s.contains(document.activeElement))s.focus({preventScroll:true});
}
function closeSheet(){
  if(!document.body.classList.contains("so"))return;
  document.body.classList.remove("so");if(ASK){ASK=false;sync()}SC.stop();NSO=false;EMO_OPEN=HND_OPEN=null;
  BG.forEach(q=>{const e=document.querySelector(q);if(e)e.inert=false});
  $("sh").style.transform="";
  if(qrOn){qrOn=false;clearTimeout(qt);setTimeout(()=>{if(!qrOn&&!document.body.classList.contains("so"))$("sh").innerHTML=""},400)}
  if(OPN&&OPN.focus&&document.contains(OPN)&&OPN!==document.body)OPN.focus({preventScroll:true});OPN=null;
  setHash();
  setTimeout(coachList,350);setTimeout(restSheet,400);
  setTimeout(()=>{if(HB&&!document.body.classList.contains("so")){HB=false;BK=true;history.back()}},60);
}
addEventListener("popstate",()=>{
  const own=BK,so=document.body.classList.contains("so");BK=false;
  if(own){setHash();if(HP){HP=false;if(so)hPush()}return}
  if(so&&HB){HB=false;fixHash();AQ=[];closeSheet()}
});
/* Nach „Zurück“ kann in der Adresse noch eine früher geöffnete Liste stehen */
function fixHash(){const s=parseSecret(location.hash);if(!s||LX.l.some(e=>e.sec===s)||!L)setHash()}
/* Fenster am Griff nach unten ziehen */
let GR=null;
$("sh").addEventListener("pointerdown",e=>{if(e.target.closest(".gz")&&!e.button){GR={y:e.clientY,d:0,id:e.pointerId};try{$("sh").setPointerCapture(e.pointerId)}catch(_){}$("sh").classList.add("drag")}});
$("sh").addEventListener("pointermove",e=>{if(GR&&e.pointerId===GR.id){GR.d=Math.max(0,e.clientY-GR.y);$("sh").style.transform="translateY("+GR.d+"px)"}});
const grEnd=e=>{if(!GR)return;const d=GR.d;GR=null;$("sh").classList.remove("drag");$("sh").style.transform="";if(d>90){AQ=[];closeSheet()}};
$("sh").addEventListener("pointerup",grEnd);$("sh").addEventListener("pointercancel",grEnd);
addEventListener("keydown",e=>{if(e.key==="Escape"&&document.body.classList.contains("so")){AQ=[];closeSheet()}});
$("ov").onclick=()=>{AQ=[];closeSheet()};
/* Zeile mit Symbol, Titel und Erklärung */
const zeile=(id,ic,t,s,cl="")=>`<button class="lr ${cl}" id="${id}"><span class="le">${ic}</span><span class="lt"><b>${t}</b><small>${esc(s)}</small></span></button>`;
/* Jedes Fenster meldet seine Knöpfe selbst an: „ok“ = Knopf mit id="ok", „.lo“ = Knopf mit data-lo="…".
   ENTER = was die Eingabetaste im Feld mit dieser id macht */
const TAP={},ENTER={};
$("sh").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.id&&TAP[b.id]){TAP[b.id]();return}
  for(const k in b.dataset)if(TAP["."+k]){TAP["."+k](b.dataset[k],b);return}
};
$("sh").onkeydown=e=>{const f=e.key==="Enter"&&e.target&&ENTER[e.target.id];if(f){e.preventDefault();f()}};
Object.assign(TAP,{ok:closeSheet,qok:closeSheet});
