/* Fenster: Personen, Name, Einladen, Zugang erneuern, Verlassen und Löschen */
const zuletztAktiv = t => {
  const d = Math.floor((new Date(now()).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / TAG);
  return d <= 0 ? "heute aktiv" : d === 1 ? "gestern aktiv" : "zuletzt vor " + d + " Tagen aktiv";
};
function personenSheet() {
  if (!liste) return;
  const e = entry(aktuell),
    o = others(inhalt, e),
    gast = istGast(e.sec),
    us = new Set();
  sheet(
    `<h2>${esc(lname(e))}</h2><p class="hint">Diese Personen sehen und ändern die Liste. Alle Einträge und Namen sind verschlüsselt.</p>` +
      `<div class="lr">${avatar(meinName, us)}<span class="lt"><b>${esc(meinName || "Du")}</b><small>${meinName ? "Du" : "Noch kein Name"}${gast ? ", Gast" : ""}</small></span><button class="gb2" id="nmb">${meinName ? "Ändern" : "Eintragen"}</button></div>` +
      o
        .map(
          p =>
            `<div class="lr">${avatar(p.n, us)}<span class="lt"><b>${esc(p.n || "Ohne Namen")}</b><small>${p.g ? "Gast, " : ""}${zuletztAktiv(p.t)}</small></span></div>`,
        )
        .join("") +
      (gast
        ? `<p class="hint">Du bist hier Gast: Du kannst alles eintragen und abhaken, aber niemanden einladen.</p>`
        : `<button class="add2 ab" id="gqr">+ Person einladen</button>` +
          zeile("rnw", ICONS.key, "Zugang erneuern", "Alte Links und QR-Codes gelten nicht mehr, auch für Gäste")) +
      zeile("gx", ICONS.out, "Liste verlassen", "Nur auf diesem Gerät. Die anderen behalten sie.") +
      (gast ? "" : zeile("dl", ICONS.del, "Liste für alle löschen", "Endgültig, bei allen Personen", "rot")),
  );
}
let nachDemNamen = null;
/* Einmalige Frage nach dem Namen, beim ersten Teilen oder Beitreten. next = womit es danach weitergeht */
function nameSheet(next, join) {
  nachDemNamen = next;
  sheet(
    `<h2>Wie heißt du?</h2><p class="hint">${join ? "Diese Liste ist geteilt. " : ""}So sehen die anderen, wer auf der Liste ist. Dein Name gilt für alle deine Listen.</p><input class="fi" id="nmi" value="${esc(meinName || "")}" placeholder="Dein Name" maxlength="${GRENZEN.pname}" autocomplete="given-name" autocapitalize="words" enterkeyhint="done" aria-label="Dein Name"><button class="fin" id="nmk">${meinName ? "Speichern" : "Weiter"}</button>${meinName ? "" : `<button class="skip" id="nms">Ohne Namen weiter</button>`}`,
  );
  $("nmi").focus();
}
function nameSpeichern(skip) {
  const n = skip ? "" : alsText($("nmi").value, GRENZEN.pname);
  if (!skip && !n) {
    $("nmi").focus();
    return toast("Gib deinen Namen ein");
  }
  meinName = n;
  speicher.set(SPEICHERNAMEN.name, n);
  namensfrage = false;
  const e = entry(aktuell);
  if (e && liste && melden(inhalt, e)) {
    save();
    render();
  }
  flushOthers();
  const f = nachDemNamen;
  nachDemNamen = null;
  (f || closeSheet)();
}
function joined(l) {
  const n = l.filter(Boolean);
  toast(
    n.length ? und(n) + (n.length > 1 ? " sind" : " ist") + " jetzt dabei" : "Ein neues Gerät ist jetzt dabei",
    MITTEL,
  );
  if (qrOn) zurueck();
}
/* Der Code liegt nur im Adress-Fragment (wird nie an einen Server gesendet) */
const qrBild = url => {
  try {
    return qrSvg(url);
  } catch (e) {
    return "";
  }
}; /* "" = zu lang für einen QR-Code */
/* Fenster mit QR-Code zwischen Text und Knöpfen. Der Code ist ein Schlüssel, deshalb schließt es sich nach einer Minute. */
function qrFenster(svg, oben, unten) {
  sheet(oben + (svg ? `<div class="qrbox">${svg}</div>` : "") + unten);
  if (svg) {
    qrOn = true;
    qrTimer = setTimeout(closeSheet, TAKT.qr);
  }
}
/* Voreingestellt ist „Gast“, damit niemand aus Versehen ein Mitglied einlädt. gastLinks = fertige Links je Liste, bis die App neu lädt */
let alsGast = true;
const gastLinks = new Map(),
  einladung = () => (alsGast ? gastLinks.get(liste.id) || "" : secUrl());
/* warten = Der Gast-Link wird gerade vorbereitet. Ohne Link und ohne warten hat das nicht geklappt. */
function qrSheet(warten) {
  if (!liste || istGast(liste.sec)) return;
  const url = einladung(),
    svg = url && qrBild(url),
    name = esc(lname(entry(aktuell))),
    fokus = document.activeElement && document.activeElement.dataset.ga,
    wahl = [
      ["1", "Gast", alsGast],
      ["0", "Mitglied", !alsGast],
    ];
  qrFenster(
    svg,
    `<h2>Person einladen</h2><div class="nb" role="radiogroup" aria-label="Einladen als">${wahl.map(([k, t, an]) => `<button role="radio" aria-checked="${an}" data-ga="${k}">${t}</button>`).join("")}</div>` +
      (alsGast
        ? `<p class="hint">Gäste können in „${name}“ eintragen und abhaken. Andere einladen oder eigene Listen anlegen können sie nicht.</p>`
        : `<p class="hint warn">Mitglieder können andere einladen und eigene Listen anlegen. Wähle das nur für Personen, denen du das erlauben möchtest, zum Beispiel aus deinem Haushalt.</p>`) +
      (svg
        ? ""
        : url
          ? `<p class="hint warn">Der Code ist zu lang für einen QR-Code.</p>`
          : `<div class="qrbox leer" role="status">${warten ? "Einen Moment …" : "Keine Verbindung. Gäste kannst du nur mit Netz einladen."}</div>`),
    (url
      ? `<button class="add2 wi" id="lks">${ICONS.link}Link senden</button><p class="hint sm">${alsGast ? "Der Link gilt für alle, die ihn bekommen, zum Beispiel in einer Gruppe. „Zugang erneuern“ sperrt ihn wieder." : `Wer Code oder Link hat, kann „${name}“ lesen und ändern.`} Der Code wird nach ${TAKT.qr / SEKUNDE} Sekunden ausgeblendet.</p>`
      : warten
        ? ""
        : `<button class="add2" id="gnv">Noch einmal versuchen</button>`) +
      `<button class="fin" id="qok">Fertig</button>`,
  );
  if (fokus)
    $("sh")
      .querySelector(`[data-ga="${alsGast ? 1 : 0}"]`)
      .focus({ preventScroll: true });
}
/* Bevor es den ersten Gast gibt, muss der Server wissen, woran er Mitglieder erkennt. Sonst hielte er Gäste auch dafür. */
async function gastFreigeben(l) {
  const mitglied = await mitgliedNachweis(l.sec);
  for (let n = 0; n < 5; n++) {
    const r = await fetch(SERVER.url + "/rest/v1/rpc/gast_freigeben", {
      method: "POST",
      cache: "no-store",
      headers: { apikey: SERVER.key, "Content-Type": "application/json" },
      body: JSON.stringify({ liste: l.id, mitglied }),
      signal: AbortSignal.timeout(SERVER.zeitlimit),
    });
    if (!r.ok) return false;
    if ((await r.json()) === true) return true;
    /* Eine gerade erst angelegte Liste kennt der Server noch nicht: abgleichen und noch einmal fragen */
    if (liste !== l) return false;
    sync();
    await new Promise(f => setTimeout(f, 800));
  }
  return false;
}
async function gastEinladen() {
  const l = liste;
  alsGast = true;
  if (!l || gastLinks.has(l.id)) return qrSheet();
  qrSheet(true);
  const feld = $("sh").querySelector(".leer");
  if (!feld) return;
  if (await gastFreigeben(l).catch(() => false))
    gastLinks.set(l.id, APP_ADRESSE + "#secret=" + (await gastSchluessel(l.sec)));
  /* Inzwischen „Mitglied“ gewählt, geschlossen oder eine andere Liste geöffnet */
  if (liste === l && nochOffen(feld)) qrSheet();
}
function mitgliedEinladen() {
  alsGast = false;
  qrSheet();
}
/* Gibt zurück, ob der Link wirklich verschickt oder kopiert wurde */
async function shareLink(url = secUrl(), title = "Einkaufsliste „" + lname(entry(aktuell)) + "“") {
  if (navigator.share) {
    try {
      await navigator.share({ title, text: title, url });
      return true;
    } catch (e) {
      if (e && e.name === "AbortError") return false;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast("Link kopiert", MITTEL);
    return true;
  } catch (e) {
    toast("Der Link konnte nicht kopiert werden");
    return false;
  }
}
function renewSheet() {
  const e = entry(aktuell),
    nm = others(inhalt, e).map(p => p.n || "Ohne Namen");
  sheet(
    `<h2>Zugang zu „${esc(lname(e))}“ erneuern?</h2><p class="hint">Der alte Link und QR-Code gelten danach nicht mehr. Produkte, Geschäfte und Kategorien bleiben. ${nm.length ? `${esc(und(nm))} ${nm.length > 1 ? "brauchen" : "braucht"} eine neue Einladung.` : "Alle anderen brauchen eine neue Einladung."}</p>` +
      `<button class="fin m0" id="rnz">Zugang erneuern</button><button class="skip" id="qok">Abbrechen</button>`,
  );
}
function leaveSheet() {
  sheet(
    `<h2>„${esc(lname(entry(aktuell)))}“ verlassen?</h2><p class="hint warn">Die Liste verschwindet von diesem Gerät. Ohne QR-Code oder Link von jemandem, der sie noch hat, kommst du nicht mehr hinein.</p>` +
      `<button class="fin m0" id="qok">Abbrechen</button><button class="del" id="lvk">Ja, Liste verlassen</button>`,
  );
}
function deleteSheet() {
  const e = entry(aktuell),
    o = others(inhalt, e),
    nm = o.filter(p => p.n).map(p => p.n);
  const w = o.length
    ? "auch bei " + (nm.length === o.length && nm.length < 4 ? und(nm) : "allen anderen Personen")
    : "auch auf allen anderen Geräten";
  sheet(
    `<h2>„${esc(lname(e))}“ für alle löschen?</h2><p class="hint warn">Bist du sicher? Die Liste wird mit allen Produkten und Geschäften komplett gelöscht, ${esc(w)}. Das lässt sich nicht rückgängig machen.</p>` +
      `<button class="fin m0" id="qok">Abbrechen</button><button class="del" id="dlk">Ja, für alle löschen</button>`,
  );
}
$("shr").onclick = () => {
  if (!liste) return;
  if (DEMO) return demoSheet();
  if (meinName === null) nameSheet(personenSheet);
  else personenSheet();
};
Object.assign(TIPP, {
  nmb: () => weiter(() => nameSheet(zurueck), personenSheet),
  nmk() {
    nameSpeichern();
  },
  nms() {
    nameSpeichern(true);
  },
  gqr: () => weiter(gastEinladen, personenSheet),
  ".ga": k => (k === "1" ? gastEinladen() : mitgliedEinladen()),
  gnv: gastEinladen,
  lks() {
    shareLink(einladung());
  },
  rnw: () => weiter(renewSheet, personenSheet),
  rnz: renew,
  gx: () => weiter(leaveSheet, personenSheet),
  lvk: leaveList,
  dl: () => weiter(deleteSheet, personenSheet),
  dlk: deleteList,
});
EINGABE.nmi = TIPP.nmk;
