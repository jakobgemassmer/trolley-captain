/* Start der App und Ereignisse des Browsers. Wird als Letztes geladen */
$("start").onclick = e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "mk") {
    mitCode(() => {
      closeSheet();
      CNEW = true;
      openList(neuerSchluessel(), { inhalt: aufbereiten({ ob: 1 }) });
    });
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
  if (DEMO) return location.reload();
  const code = parseCode(location.hash);
  if (code) codeAusLink(code);
  const s = parseSecret(location.hash);
  if (!parseUmzug(location.hash) && (!s || (liste && s === liste.sec))) return;
  closeSheet();
  openLink(location.hash);
});
/* Ein anderer Tab hat etwas gespeichert */
addEventListener("storage", e => {
  if (e.key === SPEICHERNAMEN.farben) farbenZeigen();
  if (e.key === SPEICHERNAMEN.uhr) uhrUmstellen(Number(e.newValue) || 0, false);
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
  if (liste && !document.hidden && !(echtzeit.ok && netz === "ok" && dauer() - letzterAbgleich < TAKT.mitEchtzeit))
    sync();
}, TAKT.nachsehen);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (qrOn) closeSheet();
    echtzeit.close();
  } else if (liste) {
    render(); /* „Wieder einkaufen“ hängt vom Tag ab */
    sync();
    echtzeit.open();
    bildschirm.req();
  }
});
addEventListener("offline", () => {
  if (liste && !DEMO) {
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
/* Lang auf das Symbol der App drücken (Android): „Produkt eintragen“, „Ansagen“ und „Einkaufen“, siehe shortcuts in manifest.webmanifest */
function schnellstart() {
  const was = new URLSearchParams(location.search).get("start");
  if (!was) return;
  adresseSetzen(location.pathname + location.hash);
  if (!liste) return;
  if (was === "einkaufen") einkaufsmodusSetzen(true);
  if (was === "neu" || was === "ansagen") {
    einkaufsmodusSetzen(false);
    if (!fensterOffen()) was === "neu" ? $("in").focus() : ansagen();
  }
  render();
}
render();
katalogLaden();
(async () => {
  if (DEMO) return demoStarten();
  speicher.del("einkauf-gh", "tc-cat", "tc-del", "tc-log"); /* Reste früherer Versionen */
  const h0 = location.hash;
  let hs = parseSecret(h0) || parseUmzug(h0);
  if (!hs && /secret=/.test(h0)) toast("Der Link ist ungültig oder der Schlüssel zu kurz", LANG);
  /* Installierte App auf dem iPhone: Die Startadresse bleibt immer gleich, ihre Listen nur einmal übernehmen */
  const eigene = IOS && STANDALONE;
  if (eigene && speicher.get(SPEICHERNAMEN.uebernommen) === h0) hs = "";
  const e0 = entry(aktuell);
  if (!e0 && (!hs || parseUmzug(h0))) document.body.classList.add("st");
  const offen = hs ? await openLink(h0, eigene) : false;
  if (offen === true && eigene) speicher.set(SPEICHERNAMEN.uebernommen, h0);
  if (offen === false && !liste) {
    if (e0) await openList(e0.sec);
    else document.body.classList.add("st");
  }
  const code = parseCode(h0);
  if (code) codeAusLink(code);
  schnellstart();
  bannerZeigen();
  setTimeout(flushOthers, TAKT.andere);
  setTimeout(restSheet, TAKT.rest);
})();
try {
  navigator.storage && navigator.storage.persist && navigator.storage.persist();
} catch (e) {}
/* ---- Offline-Speicher und neue Versionen ----
   Eine neue Version lädt im Hintergrund. Sie übernimmt beim nächsten Start, oder wenn man nach einer Pause zurückkommt und gerade
   nichts offen ist. Bleibt die App lange offen, sucht sie höchstens stündlich danach. */
const nichtsOffen = () =>
  !fensterOffen() &&
  !$("in").value.trim() &&
  !aufgeklappt &&
  !(document.activeElement && document.activeElement.tagName === "INPUT") &&
  !ungesichert.has(gedaechtnis);
if (!DEMO && "serviceWorker" in navigator) {
  const sw = navigator.serviceWorker,
    /* Fehlt etwas im Offline-Speicher, lädt sw.js es nach */
    pruefen = () => sw.controller && sw.controller.postMessage("pruefen");
  let neueVersion = false,
    weg = 0,
    gesucht = Date.now();
  if (sw.controller)
    sw.addEventListener("controllerchange", () => {
      neueVersion = true;
    });
  addEventListener("load", () =>
    sw
      .register("sw.js")
      .then(pruefen)
      .catch(() => {}),
  );
  document.addEventListener("visibilitychange", async () => {
    if (document.hidden) {
      weg = Date.now();
      return;
    }
    if (neueVersion && Date.now() - weg > TAKT.pause && nichtsOffen()) {
      location.reload();
      return;
    }
    pruefen();
    if (Date.now() - gesucht < TAKT.version) return;
    gesucht = Date.now();
    const r = await sw.getRegistration().catch(() => null);
    if (r) r.update().catch(() => {});
  });
}
