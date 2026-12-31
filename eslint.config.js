/* Regeln für npm run lint. Findet vor allem Tippfehler in Namen: Die Skripte der App teilen sich ihre Namen ohne Import. */
const fs = require("fs");
const path = require("path");
const espree = require("espree");
const globals = require("globals");
const js = require("@eslint/js");

/* Alle Namen, die ein Skript der App auf oberster Ebene anlegt, stehen allen anderen zur Verfügung */
const skripte = [...fs.readFileSync(path.join(__dirname, "index.html"), "utf8").matchAll(/src="(js\/[^"]+)"/g)];
const namen = muster => {
  if (muster.type === "Identifier") return [muster.name];
  if (muster.type === "ObjectPattern") return muster.properties.flatMap(p => namen(p.value));
  return [];
};
const app = {};
for (const [, datei] of skripte) {
  const { body } = espree.parse(fs.readFileSync(path.join(__dirname, datei), "utf8"), { ecmaVersion: 2024 });
  for (const teil of body) {
    if (teil.type === "FunctionDeclaration") app[teil.id.name] = "writable";
    if (teil.type === "VariableDeclaration")
      teil.declarations
        .flatMap(d => namen(d.id))
        .forEach(n => (app[n] = teil.kind === "const" ? "readonly" : "writable"));
  }
}

const regeln = {
  eqeqeq: ["error", "always", { null: "ignore" }],
  "no-empty": ["error", { allowEmptyCatch: true }],
  "no-unused-vars": ["error", { vars: "local", caughtErrors: "none", argsIgnorePattern: "^_" }],
  "no-redeclare": ["error", { builtinGlobals: false }],
  "no-control-regex": "off",
  "no-var": "error",
  "prefer-const": ["error", { destructuring: "all" }],
};

module.exports = [
  { ignores: ["vendor/", "playwright-report/", "test-results/"] },
  js.configs.recommended,
  {
    files: ["js/**/*.js"],
    languageOptions: {
      sourceType: "script",
      ecmaVersion: 2024,
      globals: { ...globals.browser, jsQR: "readonly", ...app },
    },
    /* Was hier nie neu gesetzt wird, setzt vielleicht ein anderes Skript */
    rules: { ...regeln, "prefer-const": "off", "no-useless-assignment": "off" },
  },
  { files: ["sw.js"], languageOptions: { sourceType: "script", globals: globals.serviceworker }, rules: regeln },
  {
    /* Die Tests führen Teile ihres Codes im Browser aus, deshalb kennen sie beide Welten */
    files: ["tests/**/*.js", "werkzeug/**/*.js", "*.config.js"],
    languageOptions: {
      sourceType: "commonjs",
      globals: { ...globals.node, ...globals.browser, ...app, axe: "readonly" },
    },
    rules: { ...regeln, "no-redeclare": "off", "no-empty-pattern": "off", "no-dupe-else-if": "off" },
  },
];
