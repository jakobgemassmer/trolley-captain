/* Helle oder dunkle Farben. Läuft im Kopf der Seite, damit schon das erste Bild stimmt. style.css kennt dafür nur data-dunkel.
   Gewählt wird in den Einstellungen, ohne Auswahl gilt das System. */
const FARBEN = { system: "System", hell: "Hell", dunkel: "Dunkel" };
const systemDunkel = matchMedia("(prefers-color-scheme: dark)");
function farbenLesen() {
  try {
    const f = localStorage.getItem(SPEICHERNAMEN.farben);
    return Object.hasOwn(FARBEN, f) ? f : "system";
  } catch (e) {
    return "system";
  }
}
function farbenZeigen() {
  const f = farbenLesen(),
    seite = document.documentElement;
  seite.toggleAttribute("data-dunkel", f === "dunkel" || (f === "system" && systemDunkel.matches));
  /* Leiste des Browsers und der installierten App */
  document.querySelector("meta[name=theme-color]").content = getComputedStyle(seite).getPropertyValue("--bg").trim();
  /* Der Startbildschirm der installierten App kennt nur eine Farbe. Deshalb gibt es zwei Beschreibungen der App, und es gilt
     die zum System. Android übernimmt einen Wechsel irgendwann nach dem nächsten Start. */
  const m = document.querySelector("link[rel=manifest]");
  if (m) m.href = systemDunkel.matches ? "manifest-dunkel.webmanifest" : "manifest.webmanifest";
}
farbenZeigen();
systemDunkel.addEventListener("change", farbenZeigen);
