/* Kleiner Webserver für Tests und lokales Ausprobieren: npm start */
const http = require("http"),
  fs = require("fs"),
  path = require("path"),
  { demoSeite } = require("../werkzeug/demo");
const ROOT = path.join(__dirname, "..");
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};
/* version: Kennung für sw.js wie bei der Veröffentlichung. state.hang: Anfragen bleiben ohne Antwort, wie bei sehr schlechtem Empfang. */
function start(port, state = {}) {
  const server = http.createServer((req, res) => {
    if (state.hang) return;
    const seite = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"),
      demo = seite.startsWith("/demo/"),
      file = path.join(ROOT, demo ? seite.slice(5) : seite);
    if (!file.startsWith(ROOT + path.sep)) return res.writeHead(403).end();
    fs.readFile(file, (err, data) => {
      if (err) return res.writeHead(404).end();
      if (state.version && file.endsWith("sw.js"))
        data = String(data).replace('const V = "dev"', `const V = "${state.version}"`);
      if (demo && file.endsWith("index.html")) data = demoSeite(String(data));
      res.writeHead(200, { "content-type": (TYPES[path.extname(file)] || "text/plain") + "; charset=utf-8" }).end(data);
    });
  });
  return new Promise(ok => server.listen(port, () => ok(server)));
}
/* Alles, was die App laut sw.js offline braucht */
const offlineDateien = () => {
  const liste = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8").match(/^const F = \[([^\]]*)\];/m)[1];
  return [...liste.matchAll(/"([^"]+)"/g)].map(m => m[1]);
};
module.exports = { start, offlineDateien };
if (require.main === module) {
  const port = Number(process.env.PORT) || 8123;
  start(port).then(() => console.log(`http://localhost:${port}/ und die Demo unter http://localhost:${port}/demo/`));
}
