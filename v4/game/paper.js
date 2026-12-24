// 글 판의 종이와 색연필 테. 기기에서 그림 셋을 만들어 css에 넘긴다(내려받는 것 없음). 만들지 못하면 app.css의 가는 테가 그대로 보인다.
const maker = (seed) => { let a = seed | 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const sheetOf = (W, H, draw) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); draw(g, W, H); return `url(${c.toDataURL('image/png')})`; };
// 둥근 네모를 손으로 두른 색연필 테: 조금씩 어긋난 줄 넷, 눌린 힘이 고르지 않고 군데군데 종이가 비친다. 모서리는 60px 안에 든다(css가 그만큼 잘라 쓴다).
const frame = (color, seed) => sheetOf(480, 240, (g, W, H) => { const r = maker(seed), R = 52; g.lineCap = 'round'; g.strokeStyle = color;
  const at = (s, o) => { const w = W - 2 * R - 2 * o, h = H - 2 * R - 2 * o, q = Math.PI * R / 2; let d = s % (2 * w + 2 * h + 4 * q); // 테를 따라 s만큼 간 자리
    for (const [L, f] of [[w, (k) => [R + o + k, o]], [q, (k) => { const a = -Math.PI / 2 + k / R; return [W - R - o + Math.cos(a) * R, R + o + Math.sin(a) * R]; }], [h, (k) => [W - o, R + o + k]], [q, (k) => { const a = k / R; return [W - R - o + Math.cos(a) * R, H - R - o + Math.sin(a) * R]; }], [w, (k) => [W - R - o - k, H - o]], [q, (k) => { const a = Math.PI / 2 + k / R; return [R + o + Math.cos(a) * R, H - R - o + Math.sin(a) * R]; }], [h, (k) => [o, H - R - o - k]], [q, (k) => { const a = Math.PI + k / R; return [R + o + Math.cos(a) * R, R + o + Math.sin(a) * R]; }]]) { if (d <= L) return f(d); d -= L; } return [R, o]; };
  for (let p = 0; p < 4; p++) { let s = r() * 200, end = s + 2 * (W + H), o = 5 + p * 1.1; while (s < end) { const len = 50 + r() * 130; g.globalAlpha = .34 + r() * .4; g.lineWidth = 1.8 + r() * 2.2; g.beginPath(); const j = r() * 9; for (let k = 0; k <= len; k += 8) { const [x, y] = at(s + k, o + Math.sin((s + k) * .03 + j) * 1.3 + (r() - .5) * .9); g[k ? 'lineTo' : 'moveTo'](x, y); } g.stroke(); s += len * (.82 + r() * .3); } }
  g.globalCompositeOperation = 'destination-out'; g.globalAlpha = .55; for (let i = 0; i < 5200; i++) g.fillRect(r() * W, r() * H, 1.4, 1.4); });
// 종이결: 아주 옅은 따뜻한 알갱이. 한 겹만 깐다.
const grain = () => sheetOf(200, 200, (g, W, H) => { const r = maker(20231), im = g.createImageData(W, H); for (let i = 0; i < W * H; i++) { const v = r() - .5, k = i * 4; im.data[k] = v < 0 ? 168 : 255; im.data[k + 1] = v < 0 ? 120 : 252; im.data[k + 2] = v < 0 ? 84 : 240; im.data[k + 3] = Math.abs(v) * 34; } g.putImageData(im, 0, 0); });
// 화면 둘레의 종이 테: 붓이 닿지 않은 크림빛 여백. 안쪽 끝은 물감이 번지다 멈춘 듯 구불거린다.
const edge = () => sheetOf(390, 844, (g, W, H) => { const r = maker(977), P = Array.from({ length: 6 }, () => r() * 7), im = g.createImageData(W, H), R = 34;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const ex = Math.min(x, W - 1 - x), ey = Math.min(y, H - 1 - y); if (ex > 24 && ey > 24) continue; const d = ex < R && ey < R ? R - Math.hypot(R - ex, R - ey) : Math.min(ex, ey);
    const u = x < W / 2 ? 0 : 3, w = Math.sin(y * .031 + P[u] + x * .017) * 1.7 + Math.sin(y * .083 + P[1] - x * .061) * 1.1 + Math.sin((x + y) * .21 + P[2]) * .6, e = d + w - 6, soft = 2.2 + 3 * (.5 + .5 * Math.sin(y * .012 + x * .02 + P[4]));
    const pa = Math.max(0, Math.min(1, .5 - e / soft)), rim = e > 0 ? Math.max(0, 1 - e / 6) ** 2 * .20 * (1 - pa) : 0, al = pa + rim; if (al <= 0) continue; const k = (y * W + x) * 4, t = rim / al; im.data[k] = 255 * (1 - t) + 186 * t; im.data[k + 1] = 247 * (1 - t) + 122 * t; im.data[k + 2] = 232 * (1 - t) + 104 * t; im.data[k + 3] = al * 255; }
  g.putImageData(im, 0, 0); });
export function paper() {
  try { const h = document.documentElement; if (h.classList.contains('paper')) return; const st = h.style; st.setProperty('--frame', frame('#8f5c43', 5)); st.setProperty('--grain', grain()); st.setProperty('--edge', edge()); h.classList.add('paper'); } catch (_) { /* 없어도 읽고 누르는 데 지장이 없다 */ }
}
