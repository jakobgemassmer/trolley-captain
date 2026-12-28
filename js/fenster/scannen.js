/* Fenster: QR-Code scannen. Nötig für die installierte App auf dem iPhone, dort öffnet die Kamera immer Safari */
/* ---- QR-Code scannen (nötig für die installierte App auf dem iPhone, dort öffnet die Kamera immer Safari) ---- */
const SC={st:null,tm:0,n:0,
  stop(){SC.n++;clearTimeout(SC.tm);const s=SC.st;SC.st=null;if(s)s.getTracks().forEach(t=>t.stop())},
  lib(){return SC.p||(SC.p=new Promise((ok,no)=>{const s=document.createElement("script");s.src="vendor/jsQR.js";s.onload=()=>ok(window.jsQR);s.onerror=()=>{SC.p=null;no(new Error("jsQR"))};document.head.append(s)}))},
  async run(){
    const n=++SC.n,msg=t=>{const e=$("scm");if(e&&n===SC.n)e.textContent=t};
    let ms;
    try{ms=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"},audio:false})}
    catch(e){const v=$("scv");if(n===SC.n&&v)v.hidden=true;return msg("Die Kamera ist nicht verfügbar oder nicht erlaubt. Füge stattdessen den Link ein.")}
    if(n!==SC.n){ms.getTracks().forEach(t=>t.stop());return}
    SC.st=ms;const v=$("scv");v.srcObject=ms;try{Promise.resolve(v.play()).catch(()=>{})}catch(e){} /* nicht darauf warten: manche Browser antworten erst mit dem ersten Bild */
    let dec;
    try{
      if("BarcodeDetector" in window&&(await BarcodeDetector.getSupportedFormats()).includes("qr_code")){const b=new BarcodeDetector({formats:["qr_code"]});dec=async()=>{const r=await b.detect(v);return r[0]?r[0].rawValue:""}}
    }catch(e){}
    if(!dec){
      let q;try{q=await SC.lib()}catch(e){return msg("Der Scanner konnte nicht geladen werden. Füge stattdessen den Link ein.")}
      const c=document.createElement("canvas"),g=c.getContext("2d",{willReadFrequently:true});
      dec=async()=>{const k=Math.min(1,640/Math.max(v.videoWidth,v.videoHeight));c.width=Math.round(v.videoWidth*k);c.height=Math.round(v.videoHeight*k);g.drawImage(v,0,0,c.width,c.height);const r=q(g.getImageData(0,0,c.width,c.height).data,c.width,c.height,{inversionAttempts:"dontInvert"});return r?r.data:""};
    }
    const loop=async()=>{
      if(n!==SC.n)return;
      try{if(v.videoWidth){const t=await dec();if(n!==SC.n)return;if(t){if(/secret=/.test(t)&&parseSecret(t)){joinGo(t);return}msg("Das ist kein Code einer Einkaufsliste.")}}}catch(e){}
      SC.tm=setTimeout(loop,180);
    };
    loop();
  }
};
function scanSheet(){
  sheet(`<h2>Geteilte Liste öffnen</h2><p class="hint" id="scm" role="status">Halte die Kamera auf den QR-Code der anderen Person.</p><video id="scv" playsinline muted></video><div class="ar"><input id="lk" placeholder="Oder Link einfügen" autocapitalize="off" autocomplete="off" spellcheck="false" aria-label="Link der Liste"><button class="gb" id="jn">Öffnen</button></div>`);
  SC.run();
}
TAP.jn=()=>{const v=$("lk").value;if(parseSecret(v))joinGo(v);else toast("Das ist kein gültiger Listen-Link")};
ENTER.lk=TAP.jn;
