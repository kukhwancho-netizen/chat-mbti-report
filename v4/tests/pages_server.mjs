// 시험용 서버(127.0.0.1에서만 연다): 올렸을 때와 비슷하게 보낸다.
// - 글 파일(html·js·css·json·svg)은 gzip으로 눌러 보낸다. 10분 동안 다시 묻지 않게 한다(cache-control: max-age=600). ETag가 같으면 304.
// - --maxage -1 이면 cache-control 없이 last-modified만 보낸다(nginx·python http.server의 기본값과 같다). 브라우저가 「고친 지 오래된 파일일수록 오래 다시 묻지 않는」 어림셈을 써서, 파일마다 다시 묻는 때가 달라진다.
// - --cert/--key를 주면 HTTP/2(TLS)로, 없으면 HTTP/1.1로 연다.
// - --rtt(ms)와 --kbps를 주면 느린 통신을 흉내 낸다: 요청마다 rtt만큼 늦게 답하고, 모든 응답이 kbps를 나눠 쓴다(화면과 서비스 워커가 함께 쓴다).
// - /__log 는 받은 요청 목록(JSON), /__reset 은 목록 비우기. 시험이 끝나면 프로세스를 끈다.
// 쓰는 법: node v4/tests/pages_server.mjs --root <폴더> [--cert c.pem --key k.pem] [--rtt 562 --kbps 1440]
import http from 'node:http';
import http2 from 'node:http2';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = path.resolve(arg('root', '.')), RTT = +arg('rtt', 0), RATE = +arg('kbps', 0) * 1000 / 8, MAXAGE = +arg('maxage', 600);
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', ico: 'image/x-icon', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8', md: 'text/markdown; charset=utf-8' };
const TEXT = /^(html|js|mjs|css|json|webmanifest|svg|txt|md)$/;
const log = [], zipped = new Map();

// 느린 통신: 보낼 조각을 한 줄에 세우고, 정해진 빠르기만큼만 차례로 내보낸다
const lines = new Set(); let turn = null, debt = 0, last = 0;
function pump() { const now = Date.now(); let budget = RATE * Math.min(.1, (now - last) / 1000) - debt; last = now; while (budget > 0 && lines.size) { for (const q of [...lines]) { const c = q.chunks.shift(); if (c) { q.res.write(c); budget -= c.length; } if (!q.chunks.length) { lines.delete(q); q.res.end(); } if (budget <= 0) break; } } debt = budget < 0 ? -budget : 0; if (!lines.size) { clearInterval(turn); turn = null; debt = 0; } }
function send(res, body) { if (!RATE || !body.length) return res.end(body); const chunks = []; for (let i = 0; i < body.length; i += 1400) chunks.push(body.subarray(i, i + 1400)); lines.add({ res, chunks }); if (!turn) { last = Date.now(); turn = setInterval(pump, 20); } }

function handle(req, res) {
  const url = new URL(req.url, 'http://x'), t0 = Date.now();
  if (url.pathname === '/__log') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(log)); }
  if (url.pathname === '/__reset') { log.length = 0; res.writeHead(200); return res.end('ok'); }
  const go = () => {
    let rel = decodeURIComponent(url.pathname), file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    let st = fs.existsSync(file) ? fs.statSync(file) : null;
    if (st && st.isDirectory()) { if (!rel.endsWith('/')) { log.push({ path: rel, status: 301 }); res.writeHead(301, { location: rel + '/' + url.search }); return res.end(); } file = path.join(file, 'index.html'); st = fs.existsSync(file) ? fs.statSync(file) : null; }
    if (!st) { log.push({ path: rel, status: 404 }); res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found'); }
    const ext = path.extname(file).slice(1).toLowerCase(), etag = `"${st.size}-${Math.round(st.mtimeMs)}"`, head = { 'content-type': TYPES[ext] || 'application/octet-stream', ...(MAXAGE < 0 ? { 'last-modified': new Date(Math.floor(st.mtimeMs / 1000) * 1000).toUTCString() } : { 'cache-control': `max-age=${MAXAGE}` }), etag, vary: 'Accept-Encoding' };
    if (req.headers['if-none-match'] === etag) { log.push({ path: rel, status: 304, bytes: 0 }); res.writeHead(304, head); return res.end(); }
    let body = fs.readFileSync(file);
    if (TEXT.test(ext) && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) { const k = file + etag; if (!zipped.has(k)) zipped.set(k, zlib.gzipSync(body, { level: 6 })); body = zipped.get(k); head['content-encoding'] = 'gzip'; }
    head['content-length'] = body.length; log.push({ path: rel, status: 200, bytes: body.length, at: t0 });
    res.writeHead(200, head); if (req.method === 'HEAD') return res.end(); send(res, body);
  };
  RTT ? setTimeout(go, RTT) : go();
}
const cert = arg('cert'), key = arg('key');
const srv = cert ? http2.createSecureServer({ cert: fs.readFileSync(cert), key: fs.readFileSync(key), allowHTTP1: true }, handle) : http.createServer(handle);
srv.listen(0, '127.0.0.1', () => { console.log(`PORT ${srv.address().port}`); });
