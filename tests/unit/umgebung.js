/* Die Dateien der App sind normale Browser-Skripte. Für die Unit-Tests laufen sie in einer eigenen Umgebung ohne Browser. */
const fs = require("fs"),
  path = require("path"),
  vm = require("vm");
const ROOT = path.join(__dirname, "../.."),
  read = f => fs.readFileSync(path.join(ROOT, f), "utf8"),
  skripte = [...read("index.html").matchAll(/src="(js\/[^"]+)"/g)].map(m => m[1]);
/* Alle Einstellungen in der Reihenfolge von index.html, dazu die genannten Dateien */
function umgebung(...dateien) {
  const ctx = vm.createContext({ TextEncoder });
  for (const f of [...skripte.filter(f => f.startsWith("js/config/")), ...dateien]) vm.runInContext(read(f), ctx);
  return ctx;
}
module.exports = { ROOT, read, skripte, umgebung };
