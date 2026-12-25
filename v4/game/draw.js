// 어떤 그림으로 볼까: 고르는 카드 셋, 멈춤 창의 단추, 그리고 고른 그림으로 칠한 종이(결과 화면·저장하는 그림·글자 화면의 바탕).
// 그림은 재는 것이 아니다. 점수·깃발·씨앗·길·만남·글 어디에도 쓰지 않는다. 고른 것은 pen.js의 변수에만 있고 기기·주소·엽서에 남지 않는다.
import { DRAWS, PEN, setDraw, onDraw, DRAW_BASE } from './pen.js';
import { STORY } from './story.js';
import { soon } from './pulse.js';

const INK = '#3a2c25', LINE = '#7a5844', PAPER = '#fff6e3';
const maker = (seed) => { let a = seed | 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
// 종이에 쓰는 물감. 펜 선에는 등불의 노랑만 있다
const LAMP = '#f3c455', TONE = {
  line: { star: INK },
  wash: { sky: '#dde4d3', wood: '#dfdeb8', ground: '#f3dcae', cap: '#e09c84', cap2: '#e6bd84', stem: '#f7e8c6', leaf: '#c0c896', fur: '#f0d09a', ear: '#dba866', muz: '#fbf1da', nose: '#d98a7c', star: INK },
  night: { sky: '#5f7697', deep: '#2f3d5c', wood: '#7fa196', woodDeep: '#446a61', ground: '#e8cf9c', cap: '#d58a72', cap2: '#cfa964', stem: '#ece0c0', leaf: '#8fa47f', fur: '#e8c284', ear: '#cd9650', muz: '#f6e8c8', nose: '#c97a6c', star: '#fbf4de' } };

// ---------- 손으로 그은 것 ----------
function pen(g, pts, w = 1.6, r = Math.random, gap = .015) { // 조금 떨리고 눌린 힘이 고르지 않은 줄. 군데군데 끊긴다
  g.strokeStyle = LINE; g.lineCap = 'round'; const j = r() * 9, seg = []; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (w * 3.2))); for (let k = 0; k < n; k++) seg.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } seg.push(pts[pts.length - 1]);
  let off = 0; for (let i = 0; i < seg.length - 1; i++) { if (off > 0) { off--; continue; } if (r() < gap) off = 1; const s = Math.sin(i * .22 + j), d = (k) => Math.sin(k * .31 + j) * w * .35; g.globalAlpha = .84 + .16 * s; g.lineWidth = w * (.85 + .3 * s); g.beginPath(); g.moveTo(seg[i][0] + d(i), seg[i][1] + d(i + 7)); g.lineTo(seg[i + 1][0] + d(i + 1), seg[i + 1][1] + d(i + 8)); g.stroke(); } g.globalAlpha = 1; }
const ring = (cx, cy, rx, ry, a0 = 0, a1 = 6.283, n = 28) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
const shape = (g, pts) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); };
function wash(g, pts, color, r, { rag = 0, alpha = .92, mott = 5 } = {}) { // 묽은 물감 한 번: 가장자리는 들쭉날쭉하고 안은 고르지 않다
  if (!color) return; let q = pts; if (rag) { q = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / (rag * 1.3))); for (let k = 0; k < n; k++) { const t = k / n, o = (r() - .5) * rag * 1.5; q.push([a[0] + (b[0] - a[0]) * t + (b[1] - a[1]) / (L || 1) * o, a[1] + (b[1] - a[1]) * t - (b[0] - a[0]) / (L || 1) * o]); } } }
  g.save(); g.fillStyle = color; g.globalAlpha = alpha; g.beginPath(); q.forEach((p, i) => { const n = q[(i + 1) % q.length]; if (!i) g.moveTo((p[0] + n[0]) / 2, (p[1] + n[1]) / 2); else g.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2); }); g.closePath(); g.fill(); g.clip();
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); for (let i = 0; i < mott; i++) { const R = (x1 - x0 + y1 - y0) * (.12 + r() * .16), x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), m = g.createRadialGradient(x, y, 0, x, y, R), k = r() < .6 ? '255,246,227' : '150,112,66'; m.addColorStop(0, `rgba(${k},${k[0] === '2' ? .26 : .07})`); m.addColorStop(1, `rgba(${k},0)`); g.globalAlpha = 1; g.fillStyle = m; g.fillRect(x - R, y - R, R * 2, R * 2); } g.restore(); }
function star(g, x, y, s, color, r) { g.strokeStyle = color; g.lineCap = 'round'; g.lineWidth = Math.max(.8, s * .16); const a0 = r() * 1; for (let i = 0; i < 3; i++) { const a = a0 + i * 1.05, l = s * (.8 + r() * .3); g.beginPath(); g.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
function glowAt(g, x, y, R) { const m = g.createRadialGradient(x, y, 0, x, y, R); m.addColorStop(0, 'rgba(245,200,84,.75)'); m.addColorStop(.5, 'rgba(247,208,110,.3)'); m.addColorStop(1, 'rgba(247,208,110,0)'); g.fillStyle = m; g.fillRect(x - R, y - R, R * 2, R * 2); }

/** 고르는 카드의 작은 그림: 낮의 숲. 셋이 같은 줄에 물감만 다르다 */
export function forestCard(draw, W = 330, H = 420) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), T = TONE[draw], r = maker(41), u = W / 330, P = (a) => a.map(([x, y]) => [x * u, y * u]), h = H / u; g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
  if (T.wood) wash(g, P([[18, 14], [312, 18], [316, h * .56], [170, h * .64], [14, h * .55]]), T.wood, r, { rag: 6 * u, mott: 9 }); if (T.woodDeep) wash(g, P([[20, 16], [310, 20], [306, h * .26], [160, h * .33], [22, h * .24]]), T.woodDeep, r, { rag: 6 * u, alpha: .85, mott: 7 });
  if (draw === 'night') for (const [x, y, s] of [[40, 40, 6], [172, 34, 5], [296, 58, 6], [150, 78, 4], [30, 190, 4]]) star(g, x * u, y * u, s * u, T.star, r);
  wash(g, P([[12, h - 96], [100, h - 112], [220, h - 112], [318, h - 98], [312, h - 16], [16, h - 14]]), T.ground, r, { rag: 5 * u, mott: 6 });
  const shroom = (x, y, w, tall, cap) => { const st = P([[x - w * .2, y], [x + w * .2, y], [x + w * .27, y + tall], [x - w * .27, y + tall]]), top = P([...ring(x, y, w, w * .72, Math.PI, 6.283, 26), ...ring(x, y, w, w * .13, 0, Math.PI, 20)]); shape(g, st); g.fillStyle = PAPER; g.fill(); wash(g, st, T.stem, r, { mott: 3 }); shape(g, top); g.fillStyle = PAPER; g.fill(); wash(g, P([...ring(x + 2, y - 3, w * .98, w * .69, Math.PI, 6.283, 22)]), cap, r, { rag: 4 * u, mott: 4 });
    for (const [dx, dy, s] of [[-.42, -.36, .13], [.08, -.5, .16], [.5, -.26, .11]]) { const d = P(ring(x + dx * w, y + dy * w, s * w, s * w * .72)); shape(g, d); g.fillStyle = PAPER; g.fill(); pen(g, d, 1.3 * u, r); }
    pen(g, [st[0], st[3]], 1.7 * u, r); pen(g, [st[1], st[2]], 1.7 * u, r); pen(g, top.slice(0, 27), 1.9 * u, r); pen(g, P(ring(x, y, w, w * .13, 0, Math.PI, 20)), 1.6 * u, r); for (let i = 1; i < 14; i++) { const a = i / 14 * Math.PI, o = P([[x + Math.cos(a) * w * .5, y + Math.sin(a) * w * .02], [x + Math.cos(a) * w * .93, y + Math.sin(a) * w * .11]]); pen(g, o, .8 * u, r, .15); } };
  shroom(74, 118, 92, h - 190, T.cap2); shroom(238, 178, 96, h - 262, T.cap);
  pen(g, P(Array.from({ length: 21 }, (_, i) => [10 + i * 15.5, h - 84 - Math.sin(i / 20 * Math.PI) * 26])), 1.5 * u, r, .12);
  const lampAt = (x, y0, y) => { pen(g, P([[x, y0], [x + 1, y - 13]]), 1 * u, r); glowAt(g, x * u, y * u, 34 * u); const o = P(ring(x, y, 9, 13)); shape(g, o); g.fillStyle = PAPER; g.fill(); shape(g, P(ring(x, y, 5, 11))); g.fillStyle = LAMP; g.fill(); pen(g, o, 1.4 * u, r); }; lampAt(142, 128, 176); lampAt(168, 192, 236);
  const blade = (x, dx, t) => { const a = [x, h - 40], b = [x + dx, h - 40 - t], m = [x + dx * .25, h - 40 - t * .55], q = P([a, m, b, [m[0] + 11, m[1] + 8], [a[0] + 13, a[1]]]); shape(g, q); g.fillStyle = PAPER; g.fill(); wash(g, q, T.leaf, r, { mott: 2 }); pen(g, [...q, q[0]], 1.4 * u, r); }; blade(22, 22, 120); blade(296, -20, 104);
  // 앉아 있는 강아지: 넓적한 머리, 밖으로 벌어져 늘어진 귀, 옅은 주둥이, 올라온 꼬리
  { const x = 162, y = h - 46, Q = (a) => P(a.map(([dx, dy]) => [x + dx * 1.12, y + dy * 1.12])), R = (cx, cy, a, b, n = 24) => ring(cx, cy, a, b, 0, 6.283, n), put = (q, col, w = 1.5) => { shape(g, q); g.fillStyle = PAPER; g.fill(); wash(g, q, col, r, { mott: 1, alpha: 1 }); if (w) pen(g, [...q, q[0]], w * u, r, .02); };
    const bend = (a, n = 6) => a.flatMap((p, k) => { const m = a.length, p0 = a[(k + m - 1) % m], p2 = a[(k + 1) % m], p3 = a[(k + 2) % m]; return Array.from({ length: n }, (_, e) => { const t = e / n, f = (c) => .5 * (2 * p[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t); return [f(0), f(1)]; }); }); // 점을 지나는 둥근 줄
    put(Q(bend([[10, -4], [24, -2], [35, -12], [37, -26], [31, -34], [24, -28], [21, -14]])), T.fur); put(Q(bend([[-13, -34], [13, -34], [20, -14], [18, 0], [-18, 0], [-20, -14]])), T.fur); { const q = Q(R(0, -13, 11, 12)); shape(g, q); g.fillStyle = PAPER; g.fill(); }
    for (const k of [-1, 1]) put(Q(R(k * 12, -3, 7.4, 5.2, 16)), T.fur, 1.3); put(Q(bend([[0, -66], [17, -62], [26, -49], [24, -36], [12, -29], [-12, -29], [-24, -36], [-26, -49], [-17, -62]])), T.fur); { const q = Q(R(0, -39, 13, 8.2)); shape(g, q); g.fillStyle = T.muz || PAPER; g.fill(); }
    for (const k of [-1, 1]) put(Q(bend([[k * 15, -63], [k * 25, -62], [k * 33, -50], [k * 33, -37], [k * 27, -34], [k * 22, -45]])), T.ear); if (T.nose) { const q = Q([[-3.2, -34], [3.2, -34], [2.6, -29], [0, -27.6], [-2.6, -29]]); shape(g, q); g.fillStyle = T.nose; g.fill(); }
    g.fillStyle = INK; for (const k of [-1, 1]) { const [[a, b]] = Q([[k * 12.5, -46]]); g.beginPath(); g.arc(a, b, 2.7 * u, 0, 7); g.fill(); } shape(g, Q([[-3.6, -43.4], [3.6, -43.4], [0, -39.2]])); g.fill(); pen(g, Q([[-6, -37.4], [-3, -34.8], [0, -34], [3, -34.8], [6, -37.4]]), 1.3 * u, r, 0); }
  return c; }

/** 고른 그림으로 칠한 종이 한 장: 위에 하늘, 아래에 땅. 글은 그 사이의 흰 종이나 하늘에 얹는다. sky·land는 높이에서 차지하는 몫, quiet는 글이 놓일 네모 */
export function paintPage(g, W, H, draw = PEN.on ? PEN.draw : DRAW_BASE, { sky = .2, land = .1, seed = 7, sun = false, hill = true, quiet = null } = {}) {
  const T = TONE[draw], r = maker(seed), u = Math.min(W, H * .8) / 390, m = 9 * u, y0 = H * sky, y1 = H * (1 - land); g.save(); g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
  if (T.sky) wash(g, [[m, m], [W - m, m], [W - m * 1.2, y0 * .92], [W * .55, y0], [m * 1.3, y0 * .88]], T.sky, r, { rag: 6 * u, mott: 10 }); if (T.deep) wash(g, [[m, m], [W - m, m], [W - m, y0 * .74], [W * .5, y0 * .82], [m, y0 * .7]], T.deep, r, { rag: 6 * u, alpha: .9, mott: 7 });
  const n = Math.round(W * y0 / (u * u) / 7000) + 3; for (let i = 0; i < n; i++) { const x = W * (.07 + .86 * ((i * .618 + r() * .1) % 1)), y = y0 * (.1 + r() * .62), s = (3 + r() * 3.4) * u; if (quiet && x > quiet[0] && x < quiet[2] && y > quiet[1] && y < quiet[3]) continue; star(g, x, y, s, T.star, r); } // quiet: 글이 놓일 자리에는 별을 찍지 않는다
  if (land && T.ground) wash(g, [[m, y1 + 6 * u], [W * .5, y1 - 8 * u], [W - m, y1 + 4 * u], [W - m, H - m], [m, H - m]], T.ground, r, { rag: 6 * u, mott: 7 });
  if (sun) { glowAt(g, W / 2, y1, 120 * u); const s = ring(W / 2, y1 + 4 * u, 40 * u, 40 * u, Math.PI, 6.283); shape(g, s); g.fillStyle = LAMP; g.fill(); pen(g, s, 1.6 * u, r); }
  if (land && hill) pen(g, Array.from({ length: 31 }, (_, i) => [W * i / 30, y1 + 8 * u - Math.sin(i / 30 * Math.PI) * 14 * u]), 1.6 * u, r, .08); g.restore(); }
const pageUrl = (draw, o) => { const c = document.createElement('canvas'); c.width = 390; c.height = 844; paintPage(c.getContext('2d'), 390, 844, draw, o); return `url(${c.toDataURL('image/png')})`; };
/** 손으로 두른 펜 테 */
export function penBox(g, x, y, w, h, lw = 3, seed = 3) { const r = maker(seed); for (const q of [[[x - lw, y], [x + w + lw, y + lw * .4]], [[x + w, y - lw], [x + w - lw * .3, y + h + lw]], [[x + w + lw, y + h], [x - lw, y + h - lw * .3]], [[x, y + h + lw], [x + lw * .3, y - lw]]]) pen(g, q, lw, r, .012); }

// ---------- 화면 바탕 ----------
let dressed = null;
/** 결과 화면과 글자 화면의 바탕 종이. 받은 엽서는 늘 기본 그림으로 본다 */
export function dressPage() { if (!PEN.on || dressed === PEN.draw) return; dressed = PEN.draw; try { const s = document.documentElement.style; s.setProperty('--page', pageUrl(PEN.draw)); if (!s.getPropertyValue('--page-base')) s.setProperty('--page-base', pageUrl(DRAW_BASE)); } catch (_) { /* 바탕이 없어도 흰 종이 위에서 읽힌다 */ } }
onDraw(() => { if (dressed) dressPage(); });

// ---------- 고르는 자리 ----------
const PIC = new Map(), pic = (id) => { if (!PIC.has(id)) { try { PIC.set(id, forestCard(id).toDataURL('image/png')); } catch (_) { PIC.set(id, ''); } } return PIC.get(id); };
/** 카드 셋을 el에 놓는다. 누르거나 화살표로 고르면 그 자리에서 그림이 바뀐다 */
export function drawCards(el, { say = () => {} } = {}) {
  el.classList.add('draws'); el.setAttribute('role', 'radiogroup'); el.setAttribute('aria-label', STORY.draw.ask);
  el.innerHTML = DRAWS.map((d) => `<button type="button" role="radio" class="draw-b" data-draw="${d.id}"><img alt="" src="${pic(d.id)}"><span><b>${d.name}</b>${d.base ? `<small>${STORY.draw.base}</small>` : ''}</span></button>`).join('');
  const bs = [...el.querySelectorAll('.draw-b')], paint = () => bs.forEach((b) => { const on = b.dataset.draw === PEN.draw; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
  const pick = (b) => { setDraw(b.dataset.draw); paint(); b.focus({ preventScroll: true }); say(`${DRAWS.find((d) => d.id === PEN.draw).name}. ${STORY.draw.say[PEN.draw]}`); };
  bs.forEach((b, i) => { b.onclick = () => pick(b); b.onkeydown = (e) => { const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); e.stopPropagation(); pick(bs[(i + k + bs.length) % bs.length]); }; }); paint(); return paint; }
/** 첫 장면에서 한 번 묻는다. 건너뛰면(quit를 부르면) 지금 것 그대로 이어 간다 */
export function askDraw(app, { hud = null } = {}) {
  if (!PEN.on || app.ui.fast) return Promise.resolve();
  return new Promise((res) => { const ui = app.ui, box = document.createElement('div'); box.className = 'draw-ask'; box.innerHTML = `<h2 id="draw-h">${STORY.draw.ask}</h2><div class="set"></div><button type="button" class="go" data-a="draw-go">${STORY.draw.go}</button>`; box.setAttribute('role', 'group'); box.setAttribute('aria-labelledby', 'draw-h');
    let over = false; const quit = () => { if (over) return; over = true; off(); box.classList.remove('on'); setTimeout(() => box.remove(), app.reduced ? 0 : 300); res(PEN.draw); };
    const off = onDraw(drawCards(box.querySelector('.set'), { say: (t) => ui.announce(t) })); /* 멈춤 창에서 바꿔도 여기 표시가 따라온다 */ box.querySelector('[data-a=draw-go]').onclick = quit; if (hud) hud(quit); ui.caption(''); ui.root.append(box); soon(() => { if (!over) box.classList.add('on'); }); ui.announce(STORY.draw.ask); setTimeout(() => { const b = box.querySelector('[aria-checked=true]'); if (!over && b && !box.contains(document.activeElement)) b.focus({ preventScroll: true }); }, 90); /* 앞 글을 넘긴 손가락이 떨어진 뒤에 초점을 옮긴다 */ }); }
