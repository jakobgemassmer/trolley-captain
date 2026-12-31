/* Fenster: Zugangscode. Neue Listen darf anlegen, wer schon bei einer Liste dabei ist. Wer noch keine hat, braucht eine Einladung oder
   einen Zugangscode, siehe Zugangscodes in datenbank/schema.sql. Der Code kommt mit einem Link (#code=…) oder wird eingetippt und gilt danach auf diesem Gerät dauerhaft. */
/* Groß und klein, Striche und Leerzeichen zählen nicht, wie code_hash() in der Datenbank */
const codeForm = t =>
  String(t || "")
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase()
    .slice(0, GRENZEN.code);
/* Aus einem Link, sonst "" */
const parseCode = t => codeForm((/[#&]code=([A-Za-z0-9-]+)/.exec(String(t || "")) || [])[1]);
const zugangscode = () => codeForm(speicher.get(SPEICHERNAMEN.code));
/* Kommt aus dem Umzug oder einer Sicherung. Ob er noch gilt, zeigt sich beim Anlegen. */
const codeUebernehmen = c => {
  if (!zugangscode() && typeof c === "string" && codeForm(c)) speicher.set(SPEICHERNAMEN.code, codeForm(c));
};
/* Fragt den Server. Merkt sich den Code, wenn er gilt. null = keine Verbindung */
async function codePruefen(code) {
  try {
    const r = await fetch(SERVER.url + "/rest/v1/rpc/code_gueltig", {
      method: "POST",
      cache: "no-store",
      headers: { apikey: SERVER.key, "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
      signal: AbortSignal.timeout(SERVER.zeitlimit),
    });
    if (!r.ok) return null;
    const ok = (await r.json()) === true;
    if (ok) speicher.set(SPEICHERNAMEN.code, code);
    return ok;
  } catch (e) {
    return null;
  }
}
/* Link mit Code geöffnet */
async function codeAusLink(code) {
  if (code === zugangscode()) return;
  const ok = await codePruefen(code);
  setHash();
  if (ok) toast("Zugang freigeschaltet. Du kannst jetzt eigene Listen anlegen.", LANG);
  else if (ok === false) toast("Dieser Zugangscode gilt nicht", LANG);
  else toast("Keine Verbindung. Öffne den Link gleich noch einmal.", LANG);
}
const darfAnlegen = () => DEMO || !!zugangscode() || bekannteListen().length > 0;
/* Nur als Gast dabei: Dann fehlt „Neue Liste“, denn der Server nähme sie nicht an */
const nurGast = () => !darfAnlegen() && lists().length > 0 && lists().every(e => istGast(e.sec));
/* f erst ausführen, wenn neue Listen erlaubt sind. f schließt das Fenster selbst oder zeichnet das nächste. */
const mitCode = f => (darfAnlegen() ? f() : codeSheet(f));
let nachDemCode = null;
function codeSheet(f) {
  nachDemCode = f;
  sheet(
    `<h2>Zugangscode</h2><p class="hint">Für deine erste Liste brauchst du einen Zugangscode. Du gibst ihn nur einmal ein, danach legst du so viele Listen an, wie du willst.</p><input class="fi" id="zc" placeholder="Zugangscode" maxlength="80" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Zugangscode"><button class="fin" id="zck">Weiter</button><p class="hint sm">Für eine Liste, die jemand mit dir teilt, brauchst du keinen: Öffne einfach den Link oder QR-Code.</p>`,
  );
  $("zc").focus();
}
async function codeEingeben() {
  const b = $("zck"),
    c = parseCode($("zc").value) || codeForm($("zc").value);
  if (b.disabled) return;
  if (!c) {
    $("zc").focus();
    return toast("Gib deinen Zugangscode ein");
  }
  b.disabled = true;
  const ok = await codePruefen(c);
  if (!nochOffen(b)) return;
  b.disabled = false;
  if (ok) return nachDemCode();
  toast(ok === false ? "Dieser Zugangscode gilt nicht" : "Keine Verbindung. Versuche es gleich noch einmal.", LANG);
}
TIPP.zck = EINGABE.zc = codeEingeben;
