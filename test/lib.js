// Serves the game to a test browser. The game keeps its state private, so the served copy
// (never the file) also puts its inner parts on window.__t for the checks to use.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '../public');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};
const MARK = '/* start */';
const HOOK =
  'window.__t={get S(){return S},order,deal,dayNo,solve,hard,open,give,serveNext,finish,fewest,makes,pockets,after,can,swap,why,drawer,paying,left,drawOrder,drawTray,ask,FLOAT};\n';

exports.OUT = path.join(__dirname, 'shots/');
fs.mkdirSync(exports.OUT, { recursive: true });
exports.launch = () => chromium.launch();
exports.serve = () =>
  new Promise((ready) => {
    const server = http.createServer((req, res) => {
      const name = req.url.split('?')[0] === '/' ? 'index.html' : path.basename(req.url);
      const file = path.join(ROOT, name);
      if (!fs.existsSync(file)) return res.writeHead(404).end();
      let body = fs.readFileSync(file);
      if (name === 'game.js') {
        body = body.toString();
        if (!body.includes(MARK)) throw Error('game.js lost its "' + MARK + '" line, which the checks need');
        body = body.replace(MARK, HOOK + MARK);
      }
      res
        .writeHead(200, { 'content-type': TYPES[path.extname(name)] || 'application/octet-stream' })
        .end(body);
    });
    server.listen(0, () =>
      ready({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }),
    );
  });
exports.watch = (page, log, tag) => {
  page.on(
    'console',
    (m) => ['error', 'warning'].includes(m.type()) && log.push(`${tag} ${m.type()}: ${m.text()}`),
  );
  page.on('pageerror', (e) => log.push(`${tag} pageerror: ${e.stack}`));
};
