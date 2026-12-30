/* Kopierte Nachrichten aus WhatsApp, Signal, Telegram und anderen: Datum, Absender, Grüße und Gestrichenes fallen weg.
   Geprüft in tests/unit/chat.test.js */
const CHAT_DATUM =
    "(?:(?:heute|gestern|mo|di|mi|do|fr|sa|so|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\\.?,? )?(?:\\d{1,4}[./-]\\d{1,2}(?:[./-](?:\\d{2,4})?)?|\\d{1,2}\\. \\p{L}{3,9}\\.?(?: \\d{4})?)",
  CHAT_ZEIT = "\\d{1,2}[:.]\\d{2}(?:[:.]\\d{2})?(?: ?[ap]\\.?m\\.?)?(?: uhr)?",
  CHAT_WANN = `(?:${CHAT_DATUM},?(?: um)? ${CHAT_ZEIT}|${CHAT_ZEIT},? ${CHAT_DATUM})`;
/* „[24.12.26, 10:15:33] Anna: “, „24.12.26, 10:15 - Anna: “, „[10:15, 24.12.2026] Anna: “ */
const CHAT_VORN = new RegExp(`^(?:\\[${CHAT_WANN}\\]|${CHAT_WANN} ?[-–:])\\s*(?:([^:]{1,40}): ?)?`, "iu"),
  /* Kopfzeile über der Nachricht: „Anna, [24.12.2026 10:15]“, „Anna 10:15“, „Heute, 10:15“ */
  CHAT_KOPF = new RegExp(
    `^(?:\\p{Lu}[^\\d,:]{0,30},? ?)?(?:\\[?${CHAT_WANN}\\]?|\\[?${CHAT_ZEIT}\\]?|(?:heute|gestern)(?:,? ${CHAT_ZEIT})?):?$`,
    "iu",
  ),
  CHAT_MELDUNG =
    /^<.*(?:ausgeschlossen|weggelassen|omitted).*>$|^‎?(?:bild|video|audio|gif|sticker|dokument|kontaktkarte|sprachnachricht|image)\s(?:weggelassen|omitted)$|nachricht (?:wurde )?gelöscht|ende-zu-ende-verschlüsselt|^verpasster? \S*anruf|<diese nachricht wurde bearbeitet>$/i;
const GRUSS =
  /^(?:(?:hi|hey|hallo|huhu|moin(?: moin)?|servus|grüß dich|guten (?:morgen|tag|abend)|na)(?: (?:schatz|mama|papa|du|ihr|zusammen|\p{Lu}\p{L}+))?|(?:vielen |lieben )?dank(?:e)?(?: (?:dir|euch|schön|schatz|schon mal|im voraus))*|(?:lg|vg|liebe grüße|viele grüße|gruß)(?: \p{L}+)?|(?:bis )(?:gleich|später|dann|nachher|morgen)|ok(?:ay)?|ja|nein|super|perfekt|alles klar|mach ich|kein problem|gerne|bussi|kuss|bitte)$/iu;
/* Was um die Produkte herum steht: „Kannst du bitte noch … mitbringen?“ */
const BITTE_VORN =
    /^(?:(?:und |hi,? |hey,? |hallo,? )?(?:(?:kannst|könntest|magst|würdest) du|könnt ihr|bringst du|holst du|kaufst du|bring|hol|kauf|wir (?:brauchen|bräuchten)|ich (?:brauche|bräuchte)|brauchen wir|es fehl(?:t|en)|uns fehl(?:t|en)|fehlt|denk an|vergiss nicht)(?: (?:bitte|noch|auch|mir|uns|mal|vielleicht|dann|nachher|auf dem heimweg|vom einkaufen|eben|schnell))*) (?=\S)/i,
  BITTE_HINTEN = /(?:,? (?:bitte|noch|mit|danke|mitbringen|mitnehmen|kaufen|holen|besorgen|einkaufen|ein))+$/i;
/* Emojis und Satzzeichen am Rand gehören nicht zum Produkt */
const randWeg = z =>
  z.replace(/[\s!.…]*(?:\p{Extended_Pictographic}(?:\ufe0f|\u200d|\p{Emoji_Modifier})*\s*)+$/u, "").trim();
/* Aus dem kopierten Text werden Zeilen mit Produkten */
function chatBereinigen(text) {
  let chat = false;
  const l = text
    .replace(/[\u200e\u200f\u202a-\u202e]/g, "")
    .split(/\r?\n/)
    .flatMap(z => {
      z = z.trim();
      if (CHAT_VORN.test(z) || CHAT_KOPF.test(z)) {
        chat = true;
        if (CHAT_KOPF.test(z)) return [];
        z = z.replace(CHAT_VORN, "");
      }
      /* ~gestrichen~ ist erledigt, *fett* und _kursiv_ sind nur Schmuck */
      z = z
        .replace(/~~?[^~\n]+~~?/g, "")
        .replace(/(^|\s)([*_])(\S(?:[^*_\n]*\S)?)\2(?=[\s,.:;!?]|$)/g, "$1$3")
        .trim();
      return CHAT_MELDUNG.test(z) ? [] : [z];
    })
    .map(z => {
      const ohne = randWeg(z).replace(/[\s!.?…]+$/, "");
      if (GRUSS.test(ohne)) return "";
      if (!BITTE_VORN.test(z)) return randWeg(z);
      /* „Hallo Schatz, kannst du bitte …“ */
      return ohne.replace(BITTE_VORN, "").replace(BITTE_HINTEN, "");
    });
  return { text: l.join("\n"), chat };
}
