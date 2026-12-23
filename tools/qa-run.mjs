// `npm run qa`: serves dist/ on a free port and runs tools/qa.mjs against it.
// The server lives in this process, so it can't outlive the run, whatever ends it.
// Usage: npm run qa                        (after `npm run build`)
//        npm run qa -- <baseURL> [outDir]  (no server: same as `node tools/qa.mjs <baseURL> [outDir]`)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist', import.meta.url));
const TYPES = {
  html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8', txt: 'text/plain; charset=utf-8', xml: 'application/xml; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2',
  mp4: 'video/mp4', m3u8: 'application/vnd.apple.mpegurl', ts: 'video/mp2t',
};

const stat = (f) => fs.statSync(f, { throwIfNoEntry: false });

// the file in dist/ for a request URL, or null
function resolveFile(url) {
  let name;
  try { name = decodeURIComponent(url.split(/[?#]/)[0]); } catch { return null; }
  if (name.includes('\0')) return null;
  let file = path.join(DIST, path.posix.normalize('/' + name)); // normalizing from / keeps ../ inside dist/
  if (stat(file)?.isDirectory()) file = path.join(file, 'index.html');
  return stat(file)?.isFile() ? file : null;
}

function handle(req, res) {
  const found = resolveFile(req.url);
  const file = found || path.join(DIST, '404.html');
  fs.readFile(file, (err, body) => {
    if (err) { res.writeHead(found ? 500 : 404, { 'Content-Type': TYPES.txt }); res.end(found ? 'Read error' : 'Not found'); return; }
    res.writeHead(found ? 200 : 404, { 'Content-Type': TYPES[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream', 'Content-Length': body.length });
    res.end(body);
  });
}

if (process.argv[2]) {
  await import('./qa.mjs'); // reads the same argv, and exits by itself
} else {
  if (!stat(DIST)?.isDirectory()) {
    console.error('dist/ does not exist. Run `npm run build` first, then `npm run qa`.');
    process.exit(1);
  }
  const server = http.createServer(handle);
  // every way out (qa.mjs's own process.exit, a crash, a signal) goes through 'exit'
  process.on('exit', () => { server.close(); server.closeAllConnections(); });
  for (const [sig, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(sig, () => process.exit(code));
  // npm killed on its own (SIGHUP, SIGKILL) tells us nothing, so notice that the parent is gone. `exec` in
  // package.json makes npm the direct parent; without it, the shell in between also swallows npm's SIGTERM.
  if (process.env.npm_lifecycle_event === 'qa') {
    const parent = process.ppid;
    setInterval(() => { if (process.ppid !== parent) process.exit(1); }, 500).unref();
  }
  try {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    process.argv[2] = `http://127.0.0.1:${server.address().port}`;
    console.log(`serving dist/ at ${process.argv[2]}`);
    await import('./qa.mjs');
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
}
