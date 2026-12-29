/* Start der App und Ereignisse des Browsers. Wird als Letztes geladen */
$("start").onclick = e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "mk") {
    CNEW = true;
    openList(neuerSchluessel(), { inhalt: aufbereiten({ ob: 1 }) });
    return;
  }
  if (b.id === "opn") {
    scanSheet();
    return;
  }
  if (b.id === "abs") {
    aboutSheet();
    return;
  }
};
addEventListener("hashchange", () => {
  const s = parseSecret(location.hash);
  if (!s || (liste && s === liste.sec)) return;
  closeSheet();
  openLink(location.hash);
});
/* Ein anderer Tab hat etwas gespeichert */
addEventListener("storage", e => {
  if (e.key === SPEICHERNAMEN.listen) {
    verzeichnis = verzeichnisLesen();
    if (aktuell !== null && !entry(aktuell)) dropList(aktuell);
  }
  if (aktuell !== null && e.key === speicherListe(aktuell)) {
    const mehr = tabHolen();
    if (mehr !== null) {
      if (mehr) save(true);
      render();
    }
  }
});
/* Regelmäßig nachsehen. Steht die Echtzeit-Verbindung, genügt das viel seltener. */
setInterval(() => {
  if (liste && !document.hidden && !(echtzeit.ok && netz === "ok" && dauer() - letzterAbgleich < CFG.takt.mitEchtzeit))
    sync();
}, CFG.takt.nachsehen);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (qrOn) closeSheet();
    echtzeit.close();
  } else if (liste) {
    sync();
    echtzeit.open();
    bildschirm.req();
  }
});
addEventListener("offline", () => {
  if (liste) {
    netz = "off";
    standZeigen();
  }
});
addEventListener("online", () => {
  katalogLaden();
  if (liste) {
    sync();
    echtzeit.open();
  }
  flushOthers();
});
render();
katalogLaden();
(async () => {
  speicher.del("einkauf-gh", "tc-cat", "tc-del"); /* Reste früherer Versionen */
  const h0 = location.hash;
  let hs = parseSecret(h0);
  if (!hs && /secret=/.test(h0)) toast("Der Link ist ungültig oder der Schlüssel zu kurz", LANG);
  /* Installierte App auf dem iPhone: Die Startadresse bleibt immer gleich, ihre Listen nur einmal übernehmen */
  if (IOS && STANDALONE && hs) {
    if (speicher.get(SPEICHERNAMEN.uebernommen) === h0) hs = "";
    else {
      addLists(parseSecrets(h0));
      speicher.set(SPEICHERNAMEN.uebernommen, h0);
    }
  }
  const e0 = entry(aktuell);
  if (hs) await openLink(h0);
  else if (e0) await openList(e0.sec);
  else document.body.classList.add("st");
  bannerZeigen();
  setTimeout(flushOthers, 4000);
  setTimeout(restSheet, 600);
})();
try {
  navigator.storage && navigator.storage.persist && navigator.storage.persist();
} catch (e) {}
/* Offline-Speicher. Bleibt die App lange offen, sucht sie höchstens stündlich nach einer neuen Version. */
if ("serviceWorker" in navigator)
  addEventListener("load", () =>
    navigator.serviceWorker
      .register("sw.js")
      .then(r => {
        let t = dauer();
        document.addEventListener("visibilitychange", () => {
          if (!document.hidden && dauer() - t > CFG.takt.version) {
            t = dauer();
            r.update().catch(() => {});
          }
        });
      })
      .catch(() => {}),
  );
