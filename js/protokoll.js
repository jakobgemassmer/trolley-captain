/* Fehlerprotokoll: die letzten Fehler auf diesem Gerät, zum Ansehen und Kopieren in „Über & Datenschutz“. Nichts davon wird gesendet.
   Wird früh geladen und benutzt den Speicher selbst, damit auch dessen Fehler hier landen. */
const fehlerLesen = () => {
  try {
    const l = JSON.parse(localStorage.getItem(SPEICHERNAMEN.fehler));
    return Array.isArray(l) ? l.filter(x => x && typeof x.m === "string") : [];
  } catch (e) {
    return [];
  }
};
/* Manche Browser schreiben in die Meldung, was sie nicht lesen konnten. Deshalb fällt alles in Anführungszeichen weg, ebenso
   Adressen mit Schlüssel und lange Kennungen. */
const ohneInhalt = t =>
  String(t)
    .replace(/["'`„“‚‘”’].*["'`„“‚‘”’]/gs, "…")
    .replace(/#\S*/g, "")
    .replace(/[\w-]{20,}/g, "…")
    .slice(0, GRENZEN.meldung);
/* Kein Netz ist kein Fehler der App. Status 0 = selbst abgebrochen */
const nurNetz = e =>
  !!e && (e.status === 0 || /^(Timeout|Abort)Error$/.test(e.name) || /fetch|network|load failed/i.test(e.message));
/* wo = was die App gerade tat, e = Fehler oder {status} vom Server */
function fehlerMerken(wo, e) {
  if (nurNetz(e)) return;
  const was = isNaN(e && e.status)
      ? ohneInhalt(e && e.name ? e.name + ": " + e.message : e || "")
      : "Status " + e.status,
    ort = /js\/[\w/-]+\.js:\d+/.exec((e && e.stack) || ""),
    m = [wo, was, ort && ort[0]].filter(Boolean).join(" · "),
    alle = fehlerLesen(),
    da = alle.find(x => x.m === m);
  const l = alle.filter(x => x !== da).concat({ t: Date.now(), n: ((da && da.n) || 0) + 1, m });
  try {
    localStorage.setItem(SPEICHERNAMEN.fehler, JSON.stringify(l.slice(-GRENZEN.fehler)));
  } catch (_) {}
}
addEventListener("error", e => fehlerMerken("Unerwartet", e.error || e.message));
addEventListener("unhandledrejection", e => fehlerMerken("Unerwartet", e.reason));
