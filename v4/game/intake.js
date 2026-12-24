// 첫 장면: 초가 마당의 할아버지에게 태어난 때를 답한다. 달력 두루마리·해시계·지도를 직접 돌리고 짚는다.
// 그 뒤 여덟 글자가 등불로 떠올라 여덟 물건이 되어 보따리에 들어간다.
import { THREE, mat, box, cyl, cone, ball, at, sc, grp, glow, canvasTex, textTex, lerp, clamp, ease, FONT_SERIF, ELEMENT_TINT, jitter } from './kit.js';
import { moodFor, moodAtHour, mixMood } from './stage.js';
import { Part, G } from './look.js';
import { tintOf } from './tints.js';
import { hero, npc, setLook, bornLooks, lookName, kindName, bodyBox, COLORS, ZODIAC, SPECIES, STEM_COLORS } from './cast.js';
import { facePics } from './animals.js';
import { makeItem, makeEnvelope } from './props.js';
import { STORY, CITIES, COAST, EL_KO, ABROAD } from './story.js';
import { $, esc } from './ui.js';
import { timeText, summarize, sajuInput, altKind, roadNote, cleanName, josa } from './labels.js';
import { makeProp } from './props.js';
import { PEN, unbent } from './pen.js';
import { askDraw } from './draw.js';

// 보자기: 살굿빛 천에 버터빛 테와 도톰한 가장자리. 둘레의 나무·풀과 같은 물감과 색연필로 칠한다
const CLOTH = 0xe89a84, HEM = 0xf6d49a, KNOT = 0x8fb48c;
const clothMesh = () => { const p = new Part().add(G.rbox(.74, .74, .012, .05), CLOTH, 0, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0); for (const [x, z, c] of [[-.2, -.2, 0xf4b8a2], [.2, .2, 0xf4b8a2], [.2, -.2, HEM], [-.2, .2, HEM], [0, 0, 0xfbe6c4]]) p.add(G.rbox(.13, .13, .006, .03), c, x, .009, z, 1, 1, 1, Math.PI / 2, 0, 0); return p.mesh({ shadow: false, lift: .24 }); };
const hemMesh = () => { const p = new Part(), k = .345; for (const [a, b, c, d] of [[-k, -k, k, -k], [k, -k, k, k], [k, k, -k, k], [-k, k, -k, -k]]) p.rod(HEM, a, .012, b, c, .012, d, .011, 5); return p.mesh({ shadow: false, lift: .24 }); };
const bundleMesh = () => { const g = new THREE.Group(), p = new Part().add(G.ball(18), CLOTH, 0, 0, 0, .22, .17, .19); for (const s of [-1, 1]) p.add(G.ball(9), CLOTH, s * .09, .2, 0, .085, .045, .04, 0, 0, s * .55).add(G.ball(7), HEM, s * .155, .235, 0, .025, .03, .03); p.add(G.ball(9), KNOT, 0, .165, .01, .05); for (const [x, y, z] of [[-.1, .04, .165], [.09, -.02, .172], [0, -.09, .16], [.16, .07, .11], [-.17, -.05, .1]]) p.add(G.ball(7), HEM, x, y, z, .022, .022, .012); g.add(p.mesh({ lift: .24 })); return g; };
// 첫 장면의 밤빛(tints.js의 yard). 시각을 물을 때와 글자를 띄울 때만 하늘이 바뀌고, 끝나면 이 빛으로 돌아온다
// 하늘 빛은 꾸밈이다. 바꾸다 실패해도 답하는 단계는 그대로 이어진다
const calmly = (f) => { try { const r = f(); if (r && r.catch) r.catch(() => {}); } catch (e) { console.warn('하늘 빛을 바꾸지 못함', e); } };
const NIGHT = () => ({ ...moodFor('day'), ...tintOf('yard') });

const LABEL_PX = 31; // 지도 이름: 휴대폰에서 11px 넘게 보이는 크기
const BRANCH = '子丑寅卯辰巳午未申酉戌亥', BRANCH_KO = '자축인묘진사오미신유술해';
const daysIn = (y, m, lunar) => lunar ? 30 : new Date(Date.UTC(2000 + (y % 400), m, 0)).getUTCDate();
const pad = n => String(n).padStart(2, '0');
export { timeText, summarize };
export function branchOf(h) { const i = Math.floor((h + 1) / 2) % 12; return `${BRANCH_KO[i]}시(${BRANCH[i]}時)`; }
export const YEAR_MAX = 2020, yearMin = (a) => a.calendar === 'lunar' ? 1949 : 1950; // 음력 1949년 11·12월은 양력 1950년 초다
const LON0 = 123.6, LON1 = 131.6, LAT0 = 32.7, LAT1 = 43.3;

export class Intake {
  constructor(app) { this.app = app; this.stage = app.stage; this.ui = app.ui; this.answers = app.answers; this.objs = {}; this.drag = null; }

  build() {
    const st = this.stage;
    st.buildScene({ place: 'yard', time: 'night', weather: 'clear' }, {}, { rig: 'yardWide' });
    st.player.root.visible = false;
    const e = this.elder = npc('elder', { pose: 'sit' }); e.root.position.set(...(PEN.on ? [-.72, .33, -.75] : [0, .38, -.3])); st.addActor(e);
    // 펼쳐 둔 보자기
    const cloth = this.cloth = clothMesh(); cloth.rotation.y = Math.PI / 4; cloth.position.set(0, .39, .42);
    const hem = hemMesh(); hem.rotation.y = Math.PI / 4; hem.position.set(0, .39, .42);
    st.world.add(cloth, hem); this.hem = hem;
    // 손 가까이 들어 보는 물건이 놓일 자리(카메라에 붙는다)
    this.hand = new THREE.Group(); st.camera.add(this.hand); this.layoutHand();
    st.onResize = () => this.layoutHand();
    this.makeScroll(); this.makeDial(); this.makeMap();
    const flat = new Map(), one = (m) => { if (!flat.has(m)) flat.set(m, unbent(m)); return flat.get(m); }; this.hand.traverse((o) => { if (o.material) o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); }); /* 손에 든 물건은 땅을 따라 휘지 않는다: 그려진 자리와 누르는 자리가 같아야 하고, 아래 단추 밑으로 가라앉으면 안 된다 */
    this.bindPointer();
  }
  layoutHand(name = this.active) { const p = this.stage.portrait, L = p ? ({ scroll: [-.075, .9], dial: [-.075, .7], map: [-.06, .68] }[name] || [-.075, .9]) : [-.05, 1.12]; this.handBase = L; this.handK = 1; this.handDy = 0; this.fitN = 0; this.hand.position.set(p ? 0 : .34, L[0], -1.2); this.handScale = L[1]; this.hand.scale.setScalar(this.handScale); }
  // 손에 든 물건을 말풍선과 아래 단추 사이의 빈자리에 맞춘다(작은 화면에서 지도·해시계·두루마리가 단추에 깔리던 것). 넉넉하면 본디 자리와 크기 그대로 둔다. 세로 화면에서만
  fitHand() {
    const st = this.stage, o = this.objs[this.active], ui = this.ui; if (!o || !st.portrait || this.drag || (this.fitN = (this.fitN || 0) + 1) % 6) return;
    const top = (!ui.bubble.hidden && ui.bubble.classList.contains('on') ? ui.bubble.getBoundingClientRect().bottom : 96) + 8, bot = (ui.bar.hidden ? st.h - 8 : ui.bar.getBoundingClientRect().top) - 8, v = this._fv || (this._fv = new THREE.Vector3());
    let y0 = 1e9, y1 = -1e9; o.g.updateWorldMatrix(true, true);
    o.g.traverse((m) => { if (!m.isMesh || !m.visible) return; const bb = m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox); for (let i = 0; i < 8; i++) { v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(m.matrixWorld).project(st.camera); const y = (-v.y * .5 + .5) * st.h; if (y < y0) y0 = y; if (y > y1) y1 = y; } });
    if (!(y1 > y0)) return; const hgt = y1 - y0, k = this.handK, k2 = clamp(k * Math.max(60, bot - top) / hgt, .5, 1), h2 = hgt * k2 / k, c = (y0 + y1) / 2, lo = top + h2 / 2, want = clamp(c, lo, Math.max(lo, bot - h2 / 2)); /* 넘치면 줄이고(반까지), 그래도 걸치면 빈자리 안으로 옮긴다 */
    if (Math.abs(k2 - k) < .01 && Math.abs(want - c) < 1.5) return;
    this.handK = lerp(k, k2, .6); this.handDy -= (want - c) * .6 * (2 * 1.2 * Math.tan(st.camera.fov * Math.PI / 360) / st.h); /* 눈앞 1.2 거리에서 화면 1px의 길이 */
    this.hand.position.y = this.handBase[0] + this.handDy; this.handScale = this.handBase[1] * this.handK; this.hand.scale.setScalar(this.handScale);
  }
  destroy() { this.active = null; this.drag = null; this.onChange = null; this._resolve = null; this.unbind && this.unbind(); this.unbind = null; this.stage.camera.remove(this.hand); this.stage.onResize = null; } // 앞 판의 것이 다음 판에 손대지 못하게 다 뗀다

  // ---------- 달력 두루마리 ----------
  makeScroll() {
    const W = 720, H = 600, c = document.createElement('canvas'); c.width = W; c.height = H;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const g = new THREE.Group(), w = .46, h = .383;
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, fog: false })); g.add(paper);
    for (const y of [1, -1]) { const rod = at(cyl(.017, .017, w + .07, 0x5a3626, 8), 0, y * (h / 2 + .012), 0, 0, 0, Math.PI / 2); rod.material = new THREE.MeshBasicMaterial({ color: 0x6a4230, fog: false }); g.add(rod); for (const x of [1, -1]) { const k = at(ball(.022, 0x3a2418, 1), x * (w / 2 + .04), y * (h / 2 + .012), 0); k.material = new THREE.MeshBasicMaterial({ color: 0x8a3a2c, fog: false }); g.add(k); } }
    g.rotation.x = -.5; g.visible = false; this.hand.add(g);
    this.objs.scroll = { g, paper, c, tex, W, H, off: [0, 0, 0], vel: [0, 0, 0], cols: [.27, .6, .85], rowH: 104 };
    this.drawScroll();
  }
  drawScroll() {
    const o = this.objs.scroll, g = o.c.getContext('2d'), { W, H } = o, a = this.answers;
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#efe3c6'); gr.addColorStop(.5, '#f7eeda'); gr.addColorStop(1, '#ecdfc0'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(120,96,60,.08)'; g.lineWidth = 1; for (let i = 0; i < 40; i++) { const y = (i * 37.7) % H; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * .3, y + 6, W * .6, y - 5, W, y + 3); g.stroke(); }
    const cy = H / 2 + 14; g.fillStyle = 'rgba(181,73,58,.1)'; g.fillRect(26, cy - o.rowH / 2, W - 52, o.rowH);
    g.fillStyle = '#b5493a'; g.fillRect(26, cy - o.rowH / 2, W - 52, 3); g.fillRect(26, cy + o.rowH / 2 - 3, W - 52, 3);
    const vals = [a.year, a.month, a.day], suf = ['년', '월', '일'], lim = [[yearMin(a), YEAR_MAX], [1, 12], [1, daysIn(a.year, a.month, a.calendar === 'lunar')]];
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let c = 0; c < 3; c++) {
      const x = o.cols[c] * W;
      for (let k = -3; k <= 3; k++) {
        let v = vals[c] + k; const [lo, hi] = lim[c]; if (c === 0) { if (v < lo || v > hi) continue; } else v = ((v - lo) % (hi - lo + 1) + (hi - lo + 1)) % (hi - lo + 1) + lo;
        const y = cy + (k - o.off[c]) * o.rowH, d = Math.abs(y - cy) / o.rowH, al = clamp(1 - d * .42, 0, 1); if (y < 70 || y > H - 8) continue;
        const sz = c === 0 ? lerp(74, 50, clamp(d)) : lerp(78, 52, clamp(d));
        g.font = `700 ${sz}px ${FONT_SERIF}`; g.fillStyle = d < .5 ? `rgba(34,29,24,${al})` : `rgba(94,86,76,${al * .6})`; g.fillText(String(v), x - (c === 0 ? 20 : 16), y);
        if (d < .5) { g.font = `700 30px ${FONT_SERIF}`; g.fillStyle = '#8c8376'; g.fillText(suf[c], x + (c === 0 ? 104 : 54), y + 12); }
      }
    }
    const top = g.createLinearGradient(0, 0, 0, 120); top.addColorStop(0, '#efe3c6'); top.addColorStop(.6, '#efe3c6'); top.addColorStop(1, 'rgba(239,227,198,0)'); g.fillStyle = top; g.fillRect(0, 0, W, 120);
    // 양력·음력 도장
    g.save(); g.translate(86, 50); g.rotate(-.05); g.strokeStyle = '#b5493a'; g.lineWidth = 5; g.strokeRect(-56, -30, 112, 60); g.fillStyle = '#b5493a'; g.font = `700 34px ${FONT_SERIF}`; g.fillText(a.calendar === 'lunar' ? (a.leap ? '윤달' : '음력') : '양력', 0, 3); g.restore();
    g.font = `400 24px ${FONT_SERIF}`; g.fillStyle = '#8c8376'; g.textAlign = 'right'; g.fillText('위아래로 밀어 맞춘다', W - 30, 52);
    o.tex.needsUpdate = true;
  }
  // ---------- 해시계 ----------
  makeDial() {
    const g = new THREE.Group(), R = .2, B = (c) => new THREE.MeshBasicMaterial({ color: c, fog: false });
    const tex = canvasTex('dial', 640, 640, (x, W) => {
      const c = W / 2; x.translate(c, c);
      const gr = x.createRadialGradient(0, 0, 20, 0, 0, c); gr.addColorStop(0, '#d9d2c4'); gr.addColorStop(1, '#b3ab9c'); x.fillStyle = gr; x.beginPath(); x.arc(0, 0, c, 0, 7); x.fill();
      x.fillStyle = 'rgba(30,40,70,.2)'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, c - 8, 0, Math.PI); x.fill(); // 아래 반쪽은 밤
      x.strokeStyle = '#4a443c'; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, c - 8, 0, 7); x.stroke(); x.lineWidth = 2.5; x.beginPath(); x.arc(0, 0, c - 92, 0, 7); x.stroke();
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; x.save(); x.rotate(a); x.fillStyle = '#4a443c'; x.fillRect(-1.5, -(c - 92), 3, i % 2 ? 14 : 26); x.restore(); }
      x.font = `700 54px ${FONT_SERIF}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#2a2520';
      for (let i = 0; i < 12; i++) { const a = (i - 6) / 12 * Math.PI * 2; x.save(); x.rotate(a); x.translate(0, -(c - 50)); x.fillText(BRANCH[i], 0, 2); x.restore(); }
    });
    const base = at(cyl(R + .012, R + .024, .04, 0x8d8a84, 20), 0, -.021, 0); base.material = B(0x8a857c); g.add(base);
    const face = new THREE.Mesh(new THREE.CircleGeometry(R, 40), new THREE.MeshBasicMaterial({ map: tex, fog: false })); face.rotation.x = -Math.PI / 2; g.add(face);
    const gn = at(cone(.014, .13, 0x3a342c, 6), 0, .06, .012, -.25, 0, 0); gn.material = B(0x3a342c); g.add(gn);
    const hand = new THREE.Group(); const sh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-.012, .002, 0, .012, .002, 0, 0, .002, -(R - .095)], 3)), new THREE.MeshBasicMaterial({ color: 0x1c1814, transparent: true, opacity: .62, side: THREE.DoubleSide, fog: false })); hand.add(sh);
    const bead = at(ball(.021, 0xffc860, 1), 0, .02, -(R - .012)); bead.material = B(0xffd070); hand.add(bead); const halo = at(glow(0xffc860, .16, .9), 0, .02, -(R - .012)); hand.add(halo);
    g.add(hand); g.rotation.x = .92; g.visible = false; this.hand.add(g);
    this.objs.dial = { g, face, hand, bead, halo, R };
    this.setDial();
  }
  setDial() { const o = this.objs.dial, a = this.answers, mins = a.hour * 60 + a.minute, ang = (mins - 720) / 1440 * Math.PI * 2; o.hand.rotation.y = -ang; const day = a.hour >= 6 && a.hour < 19; o.bead.material.color.set(day ? 0xffd070 : 0xe8ecf4); o.halo.material.color.set(day ? 0xffc860 : 0xbcd0f0); o.hand.visible = !a.timeUnknown; }
  // ---------- 지도 ----------
  makeMap() {
    const W = 600, H = 780, c = document.createElement('canvas'); c.width = W; c.height = H;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const g = new THREE.Group(), w = .4, h = .52;
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, fog: false })); g.add(paper);
    const pin = new THREE.Group(); const pm = new THREE.MeshBasicMaterial({ color: 0xb5493a, fog: false }); const pc = at(cone(.011, .05, 0, 6), 0, 0, .026, -Math.PI / 2, 0, 0); pc.material = pm; const pb = at(ball(.018, 0, 1), 0, 0, .058); pb.material = pm; pin.add(pc, pb); pin.visible = false; g.add(pin);
    g.rotation.x = -.42; g.visible = false; this.hand.add(g);
    this.objs.map = { g, paper, c, tex, W, H, w, h, pin };
    this.drawMap();
  }
  mapXY(lon, lat) { const o = this.objs.map; return [(lon - LON0) / (LON1 - LON0) * o.W, (LAT1 - lat) / (LAT1 - LAT0) * o.H]; }
  drawMap() {
    const o = this.objs.map, g = o.c.getContext('2d'), { W, H } = o, a = this.answers;
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#e9e0c8'); gr.addColorStop(1, '#dfe3d2'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(70,100,120,.16)'; g.lineWidth = 2; for (let i = 0; i < 14; i++) { const y = 40 + i * 56; g.beginPath(); for (let x = 0; x <= W; x += 30) g.lineTo(x, y + Math.sin(x * .03 + i) * 5); g.stroke(); }
    { const P = COAST.map(([lo, la]) => this.mapXY(lo, la)), n = P.length, mid = (i) => [(P[i % n][0] + P[(i + 1) % n][0]) / 2, (P[i % n][1] + P[(i + 1) % n][1]) / 2]; g.beginPath(); const m0 = mid(0); g.moveTo(m0[0], m0[1]); for (let i = 1; i <= n; i++) { const c = P[i % n], m = mid(i); g.quadraticCurveTo(c[0], c[1], m[0], m[1]); } g.closePath(); } // 점 사이를 곡선으로 잇는다
    g.fillStyle = '#f3ead2'; g.fill(); g.lineJoin = 'round'; g.strokeStyle = '#4a4238'; g.lineWidth = 3; g.stroke();
    const [jx, jy] = this.mapXY(126.55, 33.38); g.beginPath(); g.ellipse(jx, jy, 30, 13, -.15, 0, 7); g.fill(); g.stroke();
    const [ux, uy] = this.mapXY(130.87, 37.5); g.beginPath(); g.arc(ux, uy, 6, 0, 7); g.fill(); g.stroke(); const [dx, dy] = this.mapXY(131.3, 37.24); g.beginPath(); g.arc(dx, dy, 4, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(90,110,80,.4)'; g.lineWidth = 3; g.beginPath(); [[128.3, 41.2], [127.6, 40.3], [128.1, 39.2], [128.5, 38.3], [128.7, 37.4], [128.9, 36.6], [128.2, 36.0], [127.7, 35.4]].forEach(([lo, la], i) => { const [x, y] = this.mapXY(lo, la); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); // 백두대간
    g.textAlign = 'left'; g.textBaseline = 'middle';
    const LB = { 서울: [12, -16], 부산: [14, 12], 대구: [14, -4], 광주: [-74, 10], 대전: [-74, -2], 강릉: [14, 2], 제주: [-30, 44], 평양: [-76, -4], 함흥: [14, -4], 청진: [14, 2] }; o.labels = [];
    for (const [n, lo, la] of CITIES) { const [x, y] = this.mapXY(lo, la), o2 = LB[n]; g.fillStyle = '#6a6156'; g.beginPath(); g.arc(x, y, o2 ? 4.5 : 2.5, 0, 7); g.fill(); if (o2) { g.font = `700 ${LABEL_PX}px ${FONT_SERIF}`; o.labels.push({ n, lo, la, x0: x + o2[0] - 6, x1: x + o2[0] + g.measureText(n).width + 6, y0: y + o2[1] - LABEL_PX, y1: y + o2[1] + 8 }); g.lineWidth = 6; g.strokeStyle = 'rgba(243,234,210,.95)'; g.strokeText(n, x + o2[0], y + o2[1]); g.fillStyle = '#3a342c'; g.fillText(n, x + o2[0], y + o2[1]); } }
    g.save(); g.translate(W - 62, 66); g.strokeStyle = '#b5493a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 22); g.lineTo(0, -22); g.moveTo(-8, -10); g.lineTo(0, -24); g.lineTo(8, -10); g.stroke(); g.fillStyle = '#b5493a'; g.font = `700 22px ${FONT_SERIF}`; g.textAlign = 'center'; g.fillText('北', 0, 42); g.restore();
    o.tex.needsUpdate = true;
    if (a.place && !a.place.abroad) { const [x, y] = this.mapXY(a.place.lon, a.place.lat ?? 36.5); o.pin.position.set((x / W - .5) * o.w, (.5 - y / H) * o.h, 0); o.pin.visible = true; } else o.pin.visible = false;
  }
  placeFrom(lon, lat) { let best = null, bd = 9; for (const [n, lo, la] of CITIES) { const d = Math.hypot((lo - lon) * .8, la - lat); if (d < bd) { bd = d; best = n; } } return { name: bd < .12 ? best : bd < .9 ? `${best} 근처` : `동경 ${lon.toFixed(1)}°`, lon: Math.round(lon * 100) / 100, lat: Math.round(lat * 100) / 100 }; }

  // ---------- 손가락·마우스로 돌리고 짚기 ----------
  bindPointer() {
    const cv = this.stage.canvas, st = this.stage, plane = new THREE.Plane(), v = new THREE.Vector3(), n = new THREE.Vector3();
    const hitPlane = (e, obj) => { obj.getWorldDirection(n); obj.getWorldPosition(v); plane.setFromNormalAndCoplanarPoint(n, v); const ray = st.pick(e.clientX, e.clientY); const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? obj.worldToLocal(p) : null; };
    const down = (e) => {
      const act = this.active; if (!act) return;
      if (act === 'scroll') { const o = this.objs.scroll, p = hitPlane(e, o.paper); if (!p || Math.abs(p.x) > .25 || Math.abs(p.y) > .22) return; const u = p.x / .46 + .5; const col = u < .46 ? 0 : u < .74 ? 1 : 2; this.drag = { kind: 'scroll', col, y0: e.clientY, off0: o.off[col], moved: 0, lastY: e.clientY, lastT: performance.now(), ly: p.y, px: this.pxPerRow(o) }; o.vel[col] = 0; }
      if (act === 'dial') { if (this.answers.timeUnknown) return; const o = this.objs.dial, p = hitPlane2(e, o.face); if (!p || Math.hypot(p.x, p.z) > o.R * 1.5) return; this.drag = { kind: 'dial' }; this.dialTo(p); }
      if (act === 'map') { const o = this.objs.map, p = hitPlane(e, o.paper); if (!p || Math.abs(p.x) > o.w / 2 || Math.abs(p.y) > o.h / 2) return; this.drag = { kind: 'map' }; const cx = (p.x / o.w + .5) * o.W, cy = (.5 - p.y / o.h) * o.H, lb = (o.labels || []).find(l => cx >= l.x0 && cx <= l.x1 && cy >= l.y0 && cy <= l.y1); if (lb) { this.answers.place = this.placeFrom(lb.lo, lb.la); this.drawMap(); this.app.audio.tick(); this.onChange && this.onChange(); } else this.mapTo(p); }
      if (this.drag) { try { cv.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); }
    };
    // 해시계 판은 눕혀 있어 판의 윗면(y축)을 기준으로 맞춘다
    const hitPlane2 = (e, face) => { const g = this.objs.dial.g; n.set(0, 1, 0).transformDirection(g.matrixWorld); g.getWorldPosition(v); plane.setFromNormalAndCoplanarPoint(n, v); const ray = st.pick(e.clientX, e.clientY); const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? g.worldToLocal(p) : null; };
    const move = (e) => {
      const d = this.drag; if (!d) return;
      if (d.kind === 'scroll') { const o = this.objs.scroll, dy = e.clientY - d.y0; d.moved = Math.max(d.moved, Math.abs(dy)); const step = -(e.clientY - d.lastY) / d.px, now = performance.now(); o.off[d.col] += step; d.v = clamp(step / Math.max(8, now - d.lastT) * 1000, -9, 9); d.lastY = e.clientY; d.lastT = now; this.settle(d.col, false); }
      if (d.kind === 'dial') { const p = hitPlane2(e); if (p) this.dialTo(p); }
      if (d.kind === 'map') { const p = hitPlane(e, this.objs.map.paper); if (p) this.mapTo(p); }
    };
    const up = () => { const d = this.drag; if (!d) return; this.drag = null; if (d.kind === 'scroll') { const o = this.objs.scroll; if (d.moved < 6) { const step = d.ly > .045 ? -1 : d.ly < -.075 ? 1 : 0; if (step) { o.off[d.col] = step; o.vel[d.col] = 0; this.settle(d.col, true); } } else { const fresh = performance.now() - d.lastT < 90 && Math.abs(d.v || 0) > 2.5; o.vel[d.col] = fresh ? d.v * .6 : 0; if (!fresh) this.settle(d.col, true); } this.coast = true; } if (d.kind === 'dial') this.stage.cam.sway = 1; };
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    this.unbind = () => { cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); };
  }
  pxPerRow(o) { const d = 1.2, st = this.stage; const ppm = st.h / (2 * d * Math.tan(st.camera.fov * Math.PI / 360)); return ppm * (.383 * o.rowH / o.H) * this.handScale * .9; }
  // 시험용: 두루마리 세 칸의 화면 위치와 한 줄 높이(px)
  // 시험용: 손에 든 물건(scroll·dial·map)의 한 점이 화면 어디에 그려지는가(땅 휨을 넣지 않은 자리)
  handPoint(name, x = 0, y = 0, z = 0) { const o = this.objs[name], st = this.stage, v = new THREE.Vector3(x, y, z); (o.paper || o.g).localToWorld(v); v.project(st.camera); return [(v.x * .5 + .5) * st.w, (-v.y * .5 + .5) * st.h]; }
  scrollProbe() { const o = this.objs.scroll, pt = (x, y) => this.handPoint('scroll', x, y); return { px: this.pxPerRow(o), cols: [-.115, .046, .17].map(x => ({ mid: pt(x, -.015), above: pt(x, .1), below: pt(x, -.13) })) }; }
  // 두루마리: 밀린 만큼 값을 옮기고 남은 만큼만 어긋나게 그린다
  settle(col, snap) {
    const o = this.objs.scroll, a = this.answers, keys = ['year', 'month', 'day']; let moved = false;
    while (Math.abs(o.off[col]) >= .5) {
      const s = Math.sign(o.off[col]); let v = a[keys[col]] + s;
      if (col === 0) { if (v < yearMin(a) || v > YEAR_MAX) { o.off[col] = 0; o.vel[col] = 0; break; } } else { const hi = col === 1 ? 12 : daysIn(a.year, a.month, a.calendar === 'lunar'); v = ((v - 1) % hi + hi) % hi + 1; }
      a[keys[col]] = v; o.off[col] -= s; moved = true;
    }
    if (a.year < yearMin(a)) a.year = yearMin(a);
    const dm = daysIn(a.year, a.month, a.calendar === 'lunar'); if (a.day > dm) a.day = dm;
    if (snap) o.off[col] = 0;
    if (moved) { this.app.audio.tick(); this.onChange && this.onChange(); }
    this.drawScroll();
  }
  dialTo(p) { const a = this.answers; let ang = Math.atan2(p.x, -p.z); if (ang < 0) ang += Math.PI * 2; let mins = Math.round(ang / (Math.PI * 2) * 1440 / 10) * 10 + 720; mins %= 1440; const h = Math.floor(mins / 60), mi = mins % 60; if (h !== a.hour || mi !== a.minute) { if (h !== a.hour) this.app.audio.tick(); a.hour = h; a.minute = mi; this.setDial(); calmly(() => this.stage.applyMood(moodAtHour(h + mi / 60))); this.onChange && this.onChange(); } }
  mapTo(p) { const o = this.objs.map, lon = LON0 + (p.x / o.w + .5) * (LON1 - LON0), lat = LAT1 - (.5 - p.y / o.h) * (LAT1 - LAT0); this.answers.place = this.placeFrom(lon, lat); this.drawMap(); this.app.audio.tick(); this.onChange && this.onChange(); }
  tick(dt) {
    this.fitHand(); const o = this.objs.scroll; if (!o || this.active !== 'scroll' || this.drag) return;
    for (let c = 0; c < 3; c++) { if (Math.abs(o.vel[c]) > .4) { o.off[c] += o.vel[c] * dt; o.vel[c] *= Math.pow(.02, dt); this.settle(c, false); } else if (o.off[c] !== 0) { o.vel[c] = 0; o.off[c] = Math.abs(o.off[c]) < .02 ? 0 : o.off[c] * Math.pow(.0005, dt); this.drawScroll(); } }
  }
  async show(name) {
    const st = this.stage, my = this.showSeq = (this.showSeq || 0) + 1; this.active = null; // 뒤에 부른 것만 손 닿는 물건을 정한다
    for (const [k, o] of Object.entries(this.objs)) if (k !== name && o.g.visible) { const g = o.g, y0 = g.position.y; await st.tweens.run(.22, t => { g.position.y = y0 - t * .5; }, ease.in); g.visible = false; g.position.y = y0; }
    if (!name) return; this.layoutHand(name); const g = this.objs[name].g; if (!g.visible) { g.visible = true; const s0 = 1; await st.tweens.run(.45, t => { g.position.y = -.5 * (1 - t); g.scale.setScalar(s0 * (.8 + .2 * t)); }, ease.back); g.position.y = 0; }
    if (my !== this.showSeq) return;
    this.active = name;
  }

  // ---------- 묻고 답하기 ----------
  tagsRow(current) {
    const a = this.answers, s = summarize(a), done = this.done, rows = [];
    for (const [k, label] of [['date', '날'], ['time', '시'], ['gender', '성별'], ['place', '곳']]) if (done[k] && k !== current) rows.push({ kind: 'tag', html: `<b>${label}</b>${esc(s[k])}`, label: `${label} ${s[k]} 고치기`, on: () => this.jump(k) });
    return rows;
  }
  async run() {
    const { ui, stage: st, app } = this, e = this.elder; this.done = this.done || {};
    ui.setHud(app.hudItems({ skip: () => this.skipIntro() }));
    if (!app.resumed) {
      // 또 그 꿈이다: 문만 먼저 보이고, 눈이 내려오면 그 앞에 할아버지가 앉아 있다
      const near = this.doorView(); e.root.visible = false; st.setCam(near); await ui.fade(false, { ms: 900 }); ui.hush();
      await ui.captionWait(STORY.dream[0], 1500); if (PEN.on && !ui.fast) st.camTo({ ...near, look: near.look.clone().setY(near.look.y - (st.portrait ? 2.3 : 1.6)) }, app.reduced ? 0 : .5); await askDraw(app, { hud: (quit) => { this.quitDraw = quit; } }); this.quitDraw = null; /* 어떤 그림으로 볼까: 문이 나온 바로 뒤 한 번 */ await ui.fade(true, { ms: 260 }); e.root.visible = true; await ui.fade(false, { ms: 420 }); // 눈을 한 번 깜빡이면 할아버지가 있다
      st.camTo(st.rig('yardWide'), app.reduced ? 0 : 2.2, ease.io); await ui.captionWait(STORY.dream[1], 1500); ui.caption('');
      st.camTo(st.rig('yard'), app.reduced ? 0 : 3.6, ease.io);
      await ui.sleep(ui.fast ? 0 : 900); e.lookAt(st.camera.position); e.wave = 1; setTimeout(() => { e.wave = 0; }, 1500);
      await ui.say(STORY.introFor((app.plan || []).length), { actor: e });
    } else { st.setCam(st.rig('yard')); await ui.fade(false); }
    e.lookAt(st.camera.position); if (app.firstDone) app.firstDone(); /* 첫 화면 아래의 작은 글(권리 줄)은 첫 물음부터 걷는다 */
    let step = this.done.date ? 'confirm' : 'date';
    for (;;) {
      const r = await this.step(step);
      if (r === 'next') { e.nod(2); e.feel('smile', 2.2); } // 답을 들으면 끄덕이고 웃는다
      if (r === 'next') step = { date: 'time', time: 'gender', gender: 'place', place: 'confirm' }[step];
      else if (r && r.jump) step = r.jump; else if (r === 'packed') break;
      if (step !== 'confirm' && ['date', 'time', 'gender', 'place'].every(k => this.done[k]) && r === 'next') step = 'confirm';
    }
  }
  // 문을 바라보는 눈: 이름판과 문틈의 빛이 한눈에 든다
  doorView() { const d = this.stage.hooks.door, P0 = this.stage.portrait, y = d ? d.position.y + 1.0 : 1.4, z = d ? d.position.z : -2; return { pos: new THREE.Vector3(P0 ? .35 : .8, y + .25, z + (P0 ? 4.4 : 5.2)), look: new THREE.Vector3(0, y - .05, z), fov: P0 ? 44 : 34, ...(PEN.on ? { pos: new THREE.Vector3(.4, y + 1.3, z + 8), look: new THREE.Vector3(.1, y + .95, z), fov: P0 ? 50 : 40 } : {}) }; }
  jump(k) { if (this._resolve) this._resolve({ jump: k }); }
  step(name) {
    return new Promise(async (resolve) => {
      const { ui, stage: st, answers: a, elder: e } = this; let settled = false;
      const fin = (v) => { if (settled) return; settled = true; this._resolve = null; this.onChange = null; if (name === 'time') calmly(() => st.moodTo(NIGHT(), .8)); resolve(v); };
      this._resolve = fin;
      const quick = { kind: 'ghost', text: '숫자로 넣기', label: '숫자 자판으로 넣기', on: async () => { await this.keypad(name); render(); } };
      let refs = {};
      const render = () => {
        const s = summarize(a), tags = this.tagsRow(name);
        if (name === 'date') {
          refs = ui.setBar([[{ text: '양력', pressed: a.calendar === 'solar', on: () => { a.calendar = 'solar'; a.leap = false; this.settle(2, true); render(); } }, { text: '음력', pressed: a.calendar === 'lunar' && !a.leap, on: () => { a.calendar = 'lunar'; a.leap = false; this.settle(2, true); render(); } }, { text: '음력 윤달', pressed: a.calendar === 'lunar' && a.leap, on: () => { a.calendar = 'lunar'; a.leap = true; this.settle(2, true); render(); } }], [{ kind: 'ghost', text: '‹ 10년', label: '10년 앞으로', on: () => { a.year = Math.max(yearMin(a), a.year - 10); this.settle(0, true); render(); } }, quick, { kind: 'ghost', text: '10년 ›', label: '10년 뒤로', on: () => { a.year = Math.min(YEAR_MAX, a.year + 10); this.settle(0, true); render(); } }], [{ kind: 'go', text: STORY.answer.date, label: `${s.date} ${STORY.answer.date}`, on: () => { this.done.date = true; fin('next'); } }], tags], {});
        } else if (name === 'time') {
          refs = ui.setBar([[{ text: '시각을 모른다', pressed: a.timeUnknown, on: () => { a.timeUnknown = !a.timeUnknown; this.setDial(); if (a.timeUnknown) ui.say(STORY.timeUnknown, { hold: true, actor: e }); else ui.say(STORY.ask.time, { hold: true }); render(); } }, quick], [{ kind: 'go', text: a.timeUnknown ? STORY.answer.unknown : STORY.answer.time, on: () => { this.done.time = true; fin('next'); } }], tags], { readout: '', inBubble: true });
          refs.readout.innerHTML = a.timeUnknown ? '시각 모름 <small>시각에서 나오는 두 글자는 비워 둡니다</small>' : `${esc(timeText(a.hour, a.minute))} <small>${esc(branchOf(a.hour))}</small>`;
        } else if (name === 'gender') {
          refs = ui.setBar([[{ text: '여자', pressed: a.gender === 'F', on: () => { a.gender = 'F'; this.done.gender = true; fin('next'); } }, { text: '남자', pressed: a.gender === 'M', on: () => { a.gender = 'M'; this.done.gender = true; fin('next'); } }], tags], { readout: '', inBubble: true });
          refs.readout.innerHTML = '<small>큰 운(대운)이 흐르는 방향을 셈하는 데만 씁니다</small>';
        } else if (name === 'place') {
          refs = ui.setBar([[{ text: '모른다', pressed: a.place === null && this.placeTouched, on: () => { a.place = null; this.placeTouched = true; this.drawMap(); ui.say(STORY.placeUnknown, { hold: true, actor: e }); render(); } }, { text: '나라 밖', label: '나라 밖에서 태어났다', pressed: !!(a.place && a.place.abroad), on: async () => { const ok = await this.keypad('abroad'); if (ok) { ui.say(a.place && a.place.tz ? STORY.placeAbroad : STORY.placeAbroadUnknown, { hold: true, actor: e }); render(); } } }, { ...quick, text: '목록에서 고르기', label: '도시 목록에서 고르기' }], [{ kind: 'go', text: a.place ? STORY.answer.place : STORY.answer.unknown, on: () => { this.done.place = true; fin('next'); } }], tags], { readout: '', inBubble: true });
          refs.readout.innerHTML = a.place ? `${esc(a.place.name)} <small>${a.place.abroad ? (a.place.tz ? '그 고장의 시계로 셈한다' : '적은 시계 그대로 셈한다') : `동경 ${a.place.lon.toFixed(1)}°`}</small>` : '<small>지도에서 태어난 곳을 짚는다</small>';
        } else if (name === 'confirm') {
          refs = ui.setBar([this.tagsRow(null), [{ kind: 'go', text: STORY.answer.pack, on: () => fin('compute') }]], {});
        }
      };
      this.onChange = render;
      st.camTo(st.rig(name === 'confirm' || name === 'gender' ? 'yard' : 'yardAsk'), .7);
      await this.show({ date: 'scroll', time: 'dial', place: 'map' }[name] || null);
      if (name === 'time' && !a.timeUnknown) calmly(() => st.moodTo(moodAtHour(a.hour + a.minute / 60), .8));
      e.gesture = name === 'gender' ? 1 : 0;
      render(); ui.say(this.errorLine || STORY.ask[name], { hold: true, actor: e }); this.errorLine = null;
    }).then(async (v) => { this.elder.gesture = 0; if (v === 'compute') return this.compute(); return v; });
  }
  // 숫자 자판(빠른 입력이자 키보드·화면낭독기 경로)
  keypad(name) {
    const a = this.answers;
    return this.ui.sheet((sh, close) => {
      const T = { date: ['태어난 날', '숫자로 바로 적습니다.'], time: ['태어난 시각', '24시간으로 적습니다. 모르면 비워 두고 「모름」을 누릅니다.'], gender: ['성별', '큰 운이 흐르는 방향을 셈하는 데만 씁니다.'], place: ['태어난 곳', '가까운 고장을 고릅니다. 해 뜨는 때를 맞추는 데 씁니다.'], abroad: ['나라 밖에서 태어난 곳', '가까운 큰 도시를 고릅니다. 그 고장의 시계와 자리에 맞춰 셈합니다. 목록에 없으면 적은 시계 그대로 셈합니다.'] }[name];
      let h = `<h3>${T[0]}</h3><p class="d">${T[1]}</p>`;
      if (name === 'date') h += `<div class="seg" role="group" aria-label="달력"><button type="button" data-cal="solar">양력</button><button type="button" data-cal="lunar">음력</button><button type="button" data-cal="leap">음력 윤달</button></div><div class="f-row" style="margin-top:14px"><div class="f"><label for="kp-y">년</label><input id="kp-y" inputmode="numeric" maxlength="4" value="${a.year}"></div><div class="f"><label for="kp-m">월</label><input id="kp-m" inputmode="numeric" maxlength="2" value="${a.month}"></div><div class="f"><label for="kp-d">일</label><input id="kp-d" inputmode="numeric" maxlength="2" value="${a.day}"></div></div>`;
      if (name === 'time') h += `<div class="f-row"><div class="f"><label for="kp-h">시 (0~23)</label><input id="kp-h" inputmode="numeric" maxlength="2" value="${a.timeUnknown ? '' : a.hour}"></div><div class="f"><label for="kp-mi">분</label><input id="kp-mi" inputmode="numeric" maxlength="2" value="${a.timeUnknown ? '' : a.minute}"></div></div>`;
      if (name === 'place') h += `<div class="f"><label for="kp-p">고장</label><select id="kp-p"><option value="">모름</option>${CITIES.map(c => `<option value="${c[0]}"${a.place && a.place.name.startsWith(c[0]) ? ' selected' : ''}>${c[0]}</option>`).join('')}</select></div>`;
      if (name === 'abroad') h += `<div class="f"><label for="kp-a">도시</label><select id="kp-a"><option value="">목록에 없음</option>${ABROAD.map(c => `<option value="${c[0]}"${a.place && a.place.abroad && a.place.name === c[0] ? ' selected' : ''}>${c[0]}</option>`).join('')}</select></div>`;
      h += `<p class="err" role="alert"></p><div class="acts"><button type="button" class="btn sub" data-x="cancel">닫기</button>${name === 'time' ? '<button type="button" class="btn sub" data-x="unknown">모름</button>' : ''}<button type="button" class="btn" data-x="ok">넣기</button></div>`;
      sh.innerHTML = h; const q = (s) => sh.querySelector(s), err = q('.err');
      let cal = a.calendar === 'lunar' ? (a.leap ? 'leap' : 'lunar') : 'solar';
      const segs = sh.querySelectorAll('[data-cal]'), paint = () => segs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cal === cal))); segs.forEach(b => b.onclick = () => { cal = b.dataset.cal; paint(); }); paint();
      q('[data-x=cancel]').onclick = () => close(null);
      if (q('[data-x=unknown]')) q('[data-x=unknown]').onclick = () => { a.timeUnknown = true; this.setDial(); close(true); };
      const ok = () => {
        if (name === 'date') { const y = +q('#kp-y').value, m = +q('#kp-m').value, d = +q('#kp-d').value; const lo = cal === 'solar' ? 1950 : 1949; if (!(y >= lo && y <= YEAR_MAX)) { err.textContent = `해는 ${lo}부터 ${YEAR_MAX} 사이로 적어 주세요.`; return; } if (!(m >= 1 && m <= 12)) { err.textContent = '달은 1부터 12 사이로 적어 주세요.'; return; } if (!(d >= 1 && d <= daysIn(y, m, cal !== 'solar'))) { err.textContent = '그 달에 없는 날입니다.'; return; } Object.assign(a, { year: y, month: m, day: d, calendar: cal === 'solar' ? 'solar' : 'lunar', leap: cal === 'leap' }); this.drawScroll(); }
        if (name === 'time') { const hv = q('#kp-h').value.trim(), h2 = +hv, mi = +(q('#kp-mi').value || 0); if (hv === '' || !(h2 >= 0 && h2 <= 23) || !Number.isInteger(h2)) { err.textContent = '시는 0부터 23 사이로 적어 주세요.'; return; } if (!(mi >= 0 && mi <= 59) || !Number.isInteger(mi)) { err.textContent = '분은 0부터 59 사이로 적어 주세요.'; return; } Object.assign(a, { hour: h2, minute: mi, timeUnknown: false }); this.setDial(); calmly(() => this.stage.applyMood(moodAtHour(h2 + mi / 60))); }
        if (name === 'abroad') { const c = ABROAD.find(x => x[0] === q('#kp-a').value); a.place = c ? { name: c[0], lon: c[1], lat: null, tz: c[2], abroad: true } : { name: '나라 밖', lon: null, lat: null, tz: null, abroad: true }; this.placeTouched = true; this.drawMap(); }
        if (name === 'place') { const c = CITIES.find(x => x[0] === q('#kp-p').value); a.place = c ? { name: c[0], lon: c[1], lat: c[2] } : null; this.placeTouched = true; this.drawMap(); }
        close(true);
      };
      q('[data-x=ok]').onclick = ok; sh.querySelectorAll('input').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); }));
    });
  }
  // 사주를 셈해 app에 채운다. 실패하면 false
  calc() {
    const { app, answers: a } = this;
    const input = sajuInput(a);
    let r; try { r = app.engines.saju.computeSaju(input); } catch (_) { r = { ok: false, code: 'unknown' }; }
    if (!r || !r.ok) { this.errorLine = STORY.errors[r && r.code] || STORY.errors.unknown; return false; }
    app.saju = r; app.reading = safe(() => app.engines.saju.readSaju(r, { year: new Date().getFullYear(), month: new Date().getMonth() + 1, day: new Date().getDate() }), { headline: '', sections: [] });
    app.bundle = safe(() => app.engines.saju.packBundle(r), []);
    // 기억을 듣기 전에 먼저 짚어 봉한다
    app.untilAge = Math.max(0, new Date().getFullYear() - a.year);
    app.forecast = safe(() => app.engines.saju.forecastPeriods(r, { untilAge: app.untilAge }), []);
    return true;
  }
  // 확인을 누른 뒤에는 답을 얼린 사본으로 바꾼다. 결과와 저장은 이것만 읽고, 두루마리·해시계·지도는 손에서 뗀다.
  seal() { const a = this.answers; this.active = null; this.drag = null; this.unbind && this.unbind(); this.unbind = null; const o = this.objs.scroll; if (o) for (let c = 0; c < 3; c++) { o.off[c] = 0; o.vel[c] = 0; }
    if (!Object.isFrozen(a)) this.answers = this.app.answers = Object.freeze({ ...a, place: a.place ? Object.freeze({ ...a.place }) : null }); }
  // 다시 고칠 때만 새 사본으로 푼다
  thaw() { const a = this.answers; this.answers = this.app.answers = { ...a, place: a.place ? { ...a.place } : null }; if (!this.unbind) this.bindPointer(); }
  async compute() {
    const { app, ui } = this; app.mark && app.mark('calc-start'); if (!this.calc()) return { jump: 'date' }; app.mark && app.mark('calc-end'); this.seal(); app.walking = true; /* 여기부터 결과를 볼 때까지는 창을 닫으려 하면 한 번 묻는다 */ const r = app.saju; app.look = setLook(bornLooks(r)[0] || null); /* 고르기 전의 모습: 태어난 해의 동물 */
    ui.setBar(null); await this.show(null);
    // 보따리 싸는 연출은 화면 아무 데나 누르면 하던 움직임을 바로 끝낸다(말은 ui.say가 따로 넘긴다)
    const cv = this.stage.canvas, hurry = () => { const T = this.stage.tweens; if (T.flush && !document.querySelector('.bubble.wait')) T.flush(); }; cv.addEventListener('pointerdown', hurry);
    try { await this.pack(r); } finally { cv.removeEventListener('pointerdown', hurry); } app.mark && app.mark('pack-end');
    return 'packed';
  }

  // ---------- 어떤 모습으로 갈지: 태어난 해와 달의 띠 동물, 아니면 다른 동물 ----------
  // 고른 것은 app.look에만 담는다(얼려 둔 답과 따로). 겉모습일 뿐 풀이와 점수에는 쓰지 않는다.
  async pickAnimal() {
    const { app, ui, stage: st } = this, e = this.elder, born = bornLooks(app.saju), q = app.query;
    if (q.get('animal')) { app.look = setLook({ animal: q.get('animal'), color: q.get('color') }) || setLook(born[0] || null); return; } /* 시험용: 주소로 정해 두면 묻지 않는다 */
    if (!born.length) { app.look = setLook(null); return; }
    const P0 = st.portrait, at = [0, 0, 1.5], T = st.tweens, nm = (k) => SPECIES[k].name, last = (w) => (w.charCodeAt(w.length - 1) - 0xac00) % 28 > 0;
    let cur = { animal: born[0].animal, color: born[0].color }, h = null, pics = null, other = false, camAt = null, vy = 0, size = null;
    const drop = (a) => { const i = st.actors.indexOf(a); if (i >= 0) st.actors.splice(i, 1); st.world.remove(a.root); a.root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); };
    const stand = (quiet) => { if (h) drop(h); setLook(cur); h = hero({}); h.root.position.set(at[0], at[1], at[2]); { const bx = bodyBox(h.root), mh = Math.max(1, bx.max.y) * 1.08, mw = Math.max(.8, bx.max.x - bx.min.x, bx.max.z - bx.min.z) * 1.08; if (!size) size = { h: mh, w: mw }; else if (mh > size.h + .01 || mw > size.w + .01) { size = { h: Math.max(size.h, mh), w: Math.max(size.w, mw) }; if (camAt) aim(); } } /* 더 큰 동물을 고르면 그만큼 물러나 다시 잡는다 */ /* 귀가 긴 동물도 들어오게 조금 넉넉히 잡는다 */ if (camAt) h.face(camAt.x, camAt.z); h.showPack && h.showPack(true); /* 할아버지가 싸 준 봇짐은 여기서만 보인다 */ st.addActor(h); if (!quiet) { h.hop && h.hop(1); h.feel && h.feel('smile', 1.2); } e.lookAt(new THREE.Vector3(at[0], .9, at[2])); };
    const box = $('div', 'pick'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', '어떤 모습으로 길을 나설지');
    box.innerHTML = `<div class="pk-born">${born.map((o, i) => `<button type="button" class="pk-b" data-i="${i}"><em>${esc(o.tag)}</em>${esc(lookName(o))}</button>`).join('')}</div>
      <div class="kinds" hidden>${ZODIAC.map(k => `<button type="button" class="kind" data-k="${k}"><img alt="" data-k="${k}"><span>${esc(kindName(k))}</span></button>`).join('')}</div>
      <div class="sws" hidden>${COLORS.map(c => `<button type="button" class="sw" data-c="${c}" aria-label="${esc(STEM_COLORS[c].name)} 빛" style="background:#${STEM_COLORS[c].fur.toString(16).padStart(6, '0')}"><span>${esc(STEM_COLORS[c].name)}</span></button>`).join('')}</div>
      <p class="pk-note">길에서 보이는 모습만 고릅니다. 풀이에는 쓰지 않습니다.</p>
      <div class="pk-row"><button type="button" class="cbtn b2 sm" data-a="more">다른 동물</button><button type="button" class="cbtn" data-a="go">이 모습으로 떠나기</button></div>`;
    const kinds = box.querySelector('.kinds'), sws = box.querySelector('.sws'), bornRow = box.querySelector('.pk-born'), more = box.querySelector('[data-a=more]');
    const mark = () => { const set = (el, on) => { el.classList.toggle('on', on); el.setAttribute('aria-pressed', String(on)); };
      box.querySelectorAll('.pk-b').forEach(b => { const o = born[+b.dataset.i]; set(b, !other && o.animal === cur.animal && o.color === cur.color); });
      box.querySelectorAll('.kind').forEach(b => set(b, b.dataset.k === cur.animal)); box.querySelectorAll('.sw').forEach(b => set(b, b.dataset.c === cur.color)); ui.announce(`${lookName(cur)} 고름`); };
    // 여기는 내 동물이 주인공이다: 말풍선(또는 머리 줄) 아래부터 고르기 판 위까지의 빈 자리 한가운데에, 발끝부터 귀 끝까지 다 보이게 세운다. 할아버지는 비스듬히 뒤에 둔다.
    const hull = () => { const out = [], R = size.w / 2; for (let i = 0; i < 8; i++) for (const Y of [0, size.h]) out.push([at[0] + Math.cos(i * Math.PI / 4) * R, Y, at[2] + Math.sin(i * Math.PI / 4) * R]); return out; };
    let live = true; /* 고르기가 끝난 뒤에는 늦게 온 부름이 눈을 다시 밀지 못하게 한다 */
    const aim = () => { if (!live || !h) return; const r = st.rig('yard'), bb = ui.bubble.getBoundingClientRect(), shown = ui.bubble.classList.contains('on') && bb.height > 0 && bb.bottom < st.h * .45;
      const y0 = (other ? 60 : Math.max(shown ? bb.bottom : 0, st.h * .29)) + 10, y1 = box.getBoundingClientRect().top - 10, F = Math.max(120, y1 - y0), px = Math.min(F * .92, st.w * .7 * size.h / size.w), tan = Math.tan(r.fov * Math.PI / 360);
      const d = size.h * st.h / (px * 2 * tan), dir = new THREE.Vector3(.5, .14, 1).normalize(), mid = new THREE.Vector3(at[0], size.h / 2.2, at[2]);
      // 어림으로 잡은 거리와 밀기를, 몸의 여덟 모서리를 실제로 비춰 보며 다듬는다(귀·꼬리·깊이까지 빈 자리 안에 들게)
      let dist = d, v1 = st.h / 2 - (y0 + y1) / 2; const tc = new THREE.PerspectiveCamera(r.fov, st.w / st.h, .1, 400), q = new THREE.Vector3();
      for (let i = 0; i < 12; i++) { tc.position.copy(mid).addScaledVector(dir, dist); tc.lookAt(mid); tc.setViewOffset(st.w, st.h, 0, v1, st.w, st.h); tc.updateMatrixWorld(true); tc.updateProjectionMatrix();
        let l = 1e9, t = 1e9, rt = -1e9, bt = -1e9; for (const [X, Y, Z] of hull()) { q.set(X, Y, Z).project(tc); const sx = (q.x * .5 + .5) * st.w, sy = (-q.y * .5 + .5) * st.h; l = Math.min(l, sx); rt = Math.max(rt, sx); t = Math.min(t, sy); bt = Math.max(bt, sy); }
        const big = (bt - t) > F * .94 || (rt - l) > st.w * .8, off = (t + bt) / 2 - (y0 + y1) / 2; if (!big && Math.abs(off) < 3) break; if (big) dist *= 1.07; v1 += off; }
      r.look.copy(mid); r.pos.copy(mid).addScaledVector(dir, dist); camAt = r.pos.clone(); if (h) h.face(camAt.x, camAt.z);
      const v0 = vy, c = st.camera; T.run(app.reduced ? 0 : .6, k => { if (!live) return; vy = lerp(v0, v1, k); c.setViewOffset(st.w, st.h, 0, vy, st.w, st.h); }); /* 화면 가운데가 아니라 빈 자리 가운데에 오게 그림을 위아래로 민다 */
      st.camTo(r, app.reduced ? 0 : .6); };
    this.pickRect = () => { if (!h) return null; const o = {}, v = new THREE.Vector3(); let l = 1e9, t = 1e9, rr = -1e9, bt = -1e9; for (const [X, Y, Z] of hull()) { v.set(X, Y, Z); st.project(v, o); l = Math.min(l, o.x); rr = Math.max(rr, o.x); t = Math.min(t, o.y); bt = Math.max(bt, o.y); } return { l, t, r: rr, b: bt, top: (ui.bubble.classList.contains('on') ? ui.bubble.getBoundingClientRect().bottom : 0), bottom: box.getBoundingClientRect().top, w: st.w }; }; /* 시험용: 내 동물이 화면에서 차지한 네모 */
    const note = () => { box.querySelector('.pk-note').textContent = other ? `${lookName(cur)} · 풀이에는 쓰지 않는 겉모습입니다.` : '길에서 보이는 모습만 고릅니다. 풀이에는 쓰지 않습니다.'; };
    const iya = (w) => (last(w) ? '이야' : '야'), LK = STORY.look, mine = () => LK.other(lookName(cur), last(lookName(cur)) ? '이라' : '라');
    const line = () => { note(); if (other && P0) { ui.hush(); ui.announce(mine()); return; } ui.say(other ? mine() : born.length > 1 ? LK.two(nm(born[0].animal), nm(born[1].animal), iya(nm(born[1].animal))) : LK.one(nm(born[0].animal), iya(nm(born[0].animal))), { actor: e, hold: true }); };
    box.querySelectorAll('.pk-b').forEach(b => { b.onclick = () => { const o = born[+b.dataset.i]; cur = { animal: o.animal, color: o.color }; stand(); mark(); }; });
    box.querySelectorAll('.kind').forEach(b => { b.onclick = () => { cur.animal = b.dataset.k; stand(); mark(); line(); }; });
    box.querySelectorAll('.sw').forEach(b => { b.onclick = () => { cur.color = b.dataset.c; stand(); mark(); line(); }; });
    more.onclick = () => { other = !other; kinds.hidden = sws.hidden = !other; bornRow.hidden = other; more.textContent = other ? '해·달의 동물' : '다른 동물';
      if (other && !pics) { pics = safe(() => facePics(ZODIAC), {}); kinds.querySelectorAll('img').forEach(im => { if (pics[im.dataset.k]) im.src = pics[im.dataset.k]; }); }
      if (!other) cur = { animal: born[0].animal, color: born[0].color }; stand(true); mark(); line(); requestAnimationFrame(aim); setTimeout(() => { if (box.isConnected) aim(); }, 1200); };
    try { ui.setHud(app.hudItems()); ui.layer.append(box); stand(); mark(); line(); aim(); addEventListener('resize', aim); for (const ms of [900, 2200]) setTimeout(() => { if (box.isConnected) aim(); }, ms); /* 말풍선 글이 다 나오면 그 높이에 맞춰 다시 잡는다 */ await new Promise(res => { box.querySelector('[data-a=go]').onclick = res; }); }
    finally { live = false; removeEventListener('resize', aim); this.pickRect = null; st.camera.clearViewOffset(); box.remove(); if (h) drop(h); setLook(cur); } /* 도중에 무슨 일이 나도 고르기 창과 세워 둔 모습은 치운다 */
    app.look = setLook(cur); ui.hush(); e.nod(2); e.feel && e.feel('smile', 2); e.lookAt(st.camera.position); st.camTo(st.rig('pack'), app.reduced ? 0 : .6);
  }
  // ---------- 길에서 부를 이름: 짓지 않아도 되고, 추천 이름을 굴려 볼 수 있다. 창 안에서만 쓴다 ----------
  async pickName() {
    const { app, ui } = this, e = this.elder, N = STORY.name, q = app.query;
    if (q.get('name') != null) { app.name = cleanName(q.get('name')); return; } /* 시험용 */
    const box = $('div', 'pick naming'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', '길에서 부를 이름');
    box.innerHTML = `<label class="pk-l" for="pk-name">${esc(N.label)}</label><div class="pk-in"><input id="pk-name" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"><button type="button" class="cbtn b2 sm" data-a="roll">${esc(N.roll)}</button></div><p class="pk-note">${esc(N.note)}</p><div class="pk-row"><button type="button" class="cbtn b2 sm" data-a="skip">${esc(N.skip)}</button><button type="button" class="cbtn" data-a="ok">${esc(N.ok)}</button></div>`;
    const inp = box.querySelector('input'), ok = box.querySelector('[data-a=ok]'); let k = Math.floor(Math.random() * N.pool.length);
    const fit = () => { const v = cleanName(inp.value); ok.disabled = !v; return v; };
    inp.value = app.name || ''; inp.oninput = () => { const v = inp.value, c = cleanName(v); if ([...v].length > 16) inp.value = c; fit(); }; inp.onkeydown = (ev) => { if (ev.key === 'Enter' && fit()) ok.click(); ev.stopPropagation(); };
    box.querySelector('[data-a=roll]').onclick = () => { k = (k + 1) % N.pool.length; inp.value = N.pool[k]; fit(); ui.announce(`추천 이름 ${N.pool[k]}`); };
    let v; try { ui.layer.append(box); fit(); ui.say(N.ask, { actor: e, hold: true }); v = await new Promise(res => { ok.onclick = () => res(fit()); box.querySelector('[data-a=skip]').onclick = () => res(''); }); } finally { box.remove(); }
    app.name = v; ui.hush(); e.nod(1); await ui.say(v ? N.got(v, josa(v, '이라/라')) : N.none, { actor: e }); ui.hush();
  }
  // ---------- 어느 길로 갈지: 마당 양쪽의 길등 가운데 하나를 고른다 ----------
  async pickRoad() {
    const { app, ui, stage: st } = this, e = this.elder, T = st.tweens, RD = STORY.road, P0 = st.portrait;
    const PL = app.engines.plans, three = !!(PL.deepLetters && PL.deepNature), planOf = (k) => PL[k === 'deep' ? 'deepLetters' : k];
    const posts = (three ? ['full', 'deep', 'short'] : ['full', 'short']).map((k, i, all) => { const o = makeProp('lantern'), mid = all.length === 3 && i === 1, x = mid ? 0 : (i ? 1 : -1) * (P0 ? .62 : 1.45), z = (P0 ? -.25 : 1.0) - (mid ? 1.5 : 0); /* 깊은 길은 가운데 뒤쪽에 세워 이름표가 겹치지 않게 */ o.position.set(x, 0, z); o.scale.setScalar(.01); st.world.add(o); st.registerTicks && st.registerTicks(o); const g = glow(i ? 0xffc27a : 0xffe2a8, 1.5, .0); g.position.set(x, .75, z); st.world.add(g); return { k, o, g, x }; });
    T.run(.7, t => posts.forEach(p => { p.o.scale.setScalar(lerp(.01, P0 ? .8 : 1, ease.out(t))); p.g.material.opacity = t * .5; }));
    e.gesture = 1; await ui.say(three ? RD.ask3 : RD.ask, { actor: e, hold: true }); e.gesture = 0;
    const wrap = $('div'); wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', '어느 길로 갈지'); wrap.style.cssText = 'position:absolute;inset:0;pointer-events:none'; ui.layer.append(wrap);
    const tmp = new THREE.Vector3(), pos = {};
    let picked = await new Promise(res => {
      for (const p of posts) { const el = $('button', 'tgt road', `<span class="hint">${esc(RD[p.k].name)} <em>${esc(roadNote(planOf(p.k)))}</em></span>`); el.type = 'button'; el.dataset.road = p.k; el.style.pointerEvents = 'auto'; el.setAttribute('aria-label', `${RD[p.k].name}, ${roadNote(planOf(p.k))}`); el.onclick = () => res(p.k); p.el = el; wrap.append(el); }
      // 길등 단추의 자리: 말풍선 아래로 내리고, 같은 높이에 걸린 이름표끼리는 옆으로 민다(작은 화면에서 긴 말풍선이 길등을 덮고 이름표가 맞붙던 것)
      let fr = 0, top = 0; const row = [...posts].sort((a, b) => a.x - b.x);
      st.onFrame = () => {
        if (!(fr++ % 15)) { top = ui.bubble.hidden ? 0 : ui.bubble.getBoundingClientRect().bottom; for (const p of posts) { p.bw = p.el.offsetWidth; p.hw = Math.max(p.bw, p.el.firstChild.offsetWidth); p.hh = p.el.firstChild.offsetHeight; } }
        for (const p of posts) { tmp.set(p.x, .62, p.o.position.z); const q = st.project(tmp, pos), m = p.hw / 2 + 4; p.sx = clamp(q.x, Math.min(m, st.w / 2), Math.max(st.w - m, st.w / 2)); p.sy = clamp(q.y, top + 62 + p.hh, Math.max(top + 62 + p.hh, st.h - 70)); }
        const need = (a, b, w) => (w(a) + w(b)) / 2 + 6 - (b.sx - a.sx), wide = (p) => p.hw, slim = (p) => p.bw;
        const push = (w) => { for (let n = 0; n < 8; n++) for (let i = 0; i + 1 < row.length; i++) { const a = row[i], b = row[i + 1]; if (Math.abs(a.sy - b.sy) >= 114 + Math.max(a.hh, b.hh)) continue; const d = need(a, b, w); if (d > 0) { a.sx = Math.max(Math.min(a.hw / 2 + 4, st.w / 2), a.sx - d / 2); b.sx = Math.min(Math.max(st.w - b.hw / 2 - 4, st.w / 2), b.sx + d / 2); } } };
        push(wide);
        if (row.some((a, i) => i + 1 < row.length && Math.abs(a.sy - row[i + 1].sy) < 114 + Math.max(a.hh, row[i + 1].hh) && need(a, row[i + 1], wide) > 1)) { /* 이름표 셋이 한 줄에 다 안 들어가는 좁은 화면: 하나 걸러 한 칸 내려 엇갈려 놓는다 */
          row.forEach((p, i) => { if (i % 2) p.sy = Math.min(p.sy + p.hh + 8, Math.max(p.sy, st.h - 70)); }); push(slim); }
        for (const p of posts) p.el.style.transform = `translate(${Math.round(p.sx)}px,${Math.round(p.sy)}px)`;
      }; st.onFrame();
    });
    st.onFrame = null; wrap.remove(); app.audio.chime(4); const lamp = picked;
    if (picked === 'deep') { await ui.say(RD.deepAsk, { actor: e, hold: true }); picked = await new Promise(res => ui.setBar([[{ kind: 'go', text: RD.deepParts.deepLetters, on: () => res('deepLetters') }], [{ kind: 'ghost', text: RD.deepParts.deepNature, on: () => res('deepNature') }]], {})); ui.setBar(null); } /* 깊은 길은 한 번에 한 도막만 걷는다. 성향 스무 결을 먼저 권한다 */
    app.planName = picked; app.plan = app.engines.plans[picked] || app.engines.plan;
    const win = posts.find(p => p.k === lamp); T.run(.6, t => posts.forEach(p => { if (p !== win) { p.o.scale.setScalar(lerp(P0 ? .8 : 1, .01, t)); p.g.material.opacity = (1 - t) * .5; } else p.g.material.opacity = .5 + t * .4; }));
    e.nod(2); e.feel('smile', 2.5); await ui.say(RD.picked[picked], { actor: e }); ui.hush();
    posts.forEach(p => { st.world.remove(p.o); st.world.remove(p.g); });
  }

  // ---------- 여덟 글자 → 여덟 물건 → 보따리 ----------
  skipIntro() { if (this.quitDraw) this.quitDraw(); this.ui.fast = true; this.stage.tweens.speed = 100; if (this.ui._advance) this.ui._advance(); }
  async pack(r) {
    this.app.mark && this.app.mark('pack-start');
    const { app, ui, stage: st, elder: e } = this, T = st.tweens; ui.fast = false; if (!app.reduced) T.speed = 1;
    ui.setHud(app.hudItems({ skip: () => { ui.fast = true; T.speed = 100; T.flush(); if (ui._advance) ui._advance(); } }));
    ui.hush(); e.lookAt(new THREE.Vector3(0, 1.0, 1.6));
    const dm = (r.dayMaster && r.dayMaster.element) || 'earth';
    st.camTo(st.rig('pack'), 1.4); calmly(() => st.moodTo(mixMood(NIGHT(), moodFor('night'), .45), 1.6)); await st.tintTo(dm, .55, 1.4);
    // 등불 여덟(시각 모름이면 여섯, 빈 자리 둘)
    const bundle = app.bundle, keys = ['year', 'month', 'day', 'hour'], P = st.portrait, sx = P ? .2 : .25, lamps = [];
    const group = new THREE.Group(); st.world.add(group);
    keys.forEach((k, ci) => { const p = r.pillars[k]; ['stem', 'branch'].forEach((part, ri) => {
      const x = (1.5 - ci) * sx, y = (P ? .98 : 1.02) - ri * .21, z = .52 + ri * .05, ent = bundle.find(b => b.pillar === k && b.part === part);
      const ch = p ? (part === 'stem' ? p.stem : p.branch) : null, el = ent ? ent.element : (p ? (part === 'stem' ? p.element : p.branchElement) : null), col = ELEMENT_TINT[el] || 0xffe2b0;
      const L = new THREE.Group(); L.position.set(x, .42, .45); L.scale.setScalar(.01);
      if (ch) { const face = new THREE.Mesh(new THREE.PlaneGeometry(.135, .165), new THREE.MeshBasicMaterial({ map: textTex(ch, { size: 160, color: '#2a1c12', bg: '#fff1cf', w: 160, h: 196, pad: .14 }), fog: false })); const frame = new THREE.Mesh(new THREE.PlaneGeometry(.155, .185), new THREE.MeshBasicMaterial({ color: col, fog: false })); frame.position.z = -.004; const gl = glow(col, .62, .7); gl.position.z = -.02; L.add(gl, frame, face); }
      else { const fr = new THREE.Mesh(new THREE.RingGeometry(.082, .088, 4, 1), new THREE.MeshBasicMaterial({ color: 0xfff1cf, transparent: true, opacity: .4, fog: false, side: THREE.DoubleSide })); fr.rotation.z = Math.PI / 4; fr.scale.set(1, 1.18, 1); L.add(fr); }
      group.add(L); lamps.push({ L, x, y, z, ent, ch, k, part });
    }); });
    app.audio.chime(0);
    await Promise.all(lamps.map((l, i) => T.run(1.1, t => { l.L.position.set(lerp(0, l.x, t), lerp(.42, l.y, t), lerp(.45, l.z, t)); l.L.scale.setScalar(lerp(.01, 1, t)); l.L.lookAt(st.camera.position); }, ease.out).then(() => 0)).map((p, i) => ui.sleep(i * 70).then(() => p)));
    const bob = (t) => lamps.forEach((l, i) => { if (!l.gone) l.L.position.y = l.y + Math.sin(t * 1.5 + i) * .012; }); st.tickers.push(bob);
    const names = keys.filter(k => r.pillars[k]).map(k => `${r.pillars[k].stemKo}${r.pillars[k].branchKo}`).join(' ');
    ui.announce(`떠오른 글자: ${names}`);
    e.lookAt(st.camera.position);
    await ui.say([r.pillars.hour ? STORY.packStart : STORY.packStart6, app.reading.headline, altKind(r) ? STORY.alt[altKind(r)] : null, STORY.packItems], { actor: e });
    // 글자마다 물건이 되어 보자기로 들어간다
    const items = []; let n = 0; e.lookAt(new THREE.Vector3(0, .95, 1.6));
    for (const l of lamps) {
      if (!l.ent) continue; const it = makeItem(l.ent); it.scale.setScalar(.01); it.position.copy(l.L.position); st.world.add(it); items.push(it);
      const ang = n / bundle.length * Math.PI * 2, tx = Math.cos(ang) * .17, tz = .42 + Math.sin(ang) * .17, p0 = l.L.position.clone(); n++;
      ui.caption(`${l.ch} ${l.ent.charKo || ''} — ${l.ent.item.name}`); ui.say(l.ent.line, { hold: true, actor: e });
      app.audio.chime(n);
      await T.run(.42, t => { l.L.scale.setScalar(1 - t * .99); it.scale.setScalar(lerp(.01, 2.1, t)); it.rotation.y = t * 3; }, ease.back); l.gone = true; l.L.visible = false;
      await ui.sleep(ui.fast ? 0 : 950);
      await T.run(.7, t => { it.position.set(lerp(p0.x, tx, t), lerp(p0.y, .45, t) + Math.sin(t * Math.PI) * .22, lerp(p0.z, tz, t)); it.scale.setScalar(lerp(2.1, 1.25, t)); it.rotation.y = 3 + t * 2; }, ease.io);
    }
    ui.caption('');
    // 봉한 봉투
    const env = makeEnvelope(); env.position.set(.1, .95, -.05); env.scale.setScalar(.01); st.world.add(env); e.reach = 1; e.lookAt(st.camera.position);
    await T.run(.5, t => { env.scale.setScalar(t); env.rotation.x = .9 - t * .3; }, ease.back);
    await ui.say(STORY.envelope, { actor: e }); e.reach = 0;
    await T.run(.8, t => { env.position.set(lerp(.1, 0, t), lerp(.95, .47, t) + Math.sin(t * Math.PI) * .12, lerp(-.05, .42, t)); env.rotation.x = lerp(.6, 0, t); env.rotation.y = t * 1.2; }, ease.io);
    // 보자기를 묶는다
    app.audio.chime(9); ui.hush();
    const bm = bundleMesh(); bm.position.set(0, .56, .42); bm.scale.setScalar(.01); st.world.add(bm);
    await T.run(.9, t => { this.cloth.scale.setScalar(1 - t * .8); this.hem.scale.setScalar(1 - t); for (const it of items) { it.position.y = lerp(.45, .56, t); it.scale.setScalar(lerp(1.25, .01, t)); it.position.x *= (1 - t * .1); } env.scale.setScalar(1 - t * .99); bm.scale.setScalar(lerp(.01, .8, t)); bm.rotation.y = t * 6.28; }, ease.io);
    this.cloth.visible = false; this.hem.visible = false; for (const it of items) st.world.remove(it); st.world.remove(env, group);
    const i = st.tickers.indexOf(bob); if (i >= 0) st.tickers.splice(i, 1);
    // 건넨다
    e.reach = 1; e.lookAt(st.camera.position); st.camTo(st.rig('yard'), 1.2);
    await T.run(.9, t => { bm.position.set(0, lerp(.56, .66, t), lerp(.42, .86, t)); }, ease.io);
    await ui.say(app.name ? STORY.name.depart(app.name, josa(app.name, '아/야')) : STORY.depart, { actor: e }); e.reach = 0;
    this.bundleMesh = bm; ui.fast = false; T.speed = app.reduced ? 100 : 1;
    // 떠나기 전에 고칠 수 있다
    const choice = await new Promise(res => { const rf = ui.setBar([[{ kind: 'go', text: '보따리를 메고 길을 떠난다', on: () => res('go') }], [{ kind: 'ghost', text: '태어난 때를 다시 고친다', on: () => res('edit') }]], { readout: '' }); if (rf.readout) { rf.readout.classList.add('leave'); rf.readout.textContent = STORY.leave; } });
    ui.setBar(null);
    if (choice === 'edit') { st.world.remove(bm); this.cloth.visible = this.hem.visible = true; this.cloth.scale.setScalar(1); this.hem.scale.setScalar(1); await st.tintTo(null, 0, .6); calmly(() => st.moodTo(NIGHT(), .8)); const r2 = await this.reedit(); return r2; }
    await this.pickAnimal(); await this.pickName();
    if (!app.planFixed) await this.pickRoad();
    const cam = st.camera.position.clone();
    await T.run(.8, t => { bm.position.lerpVectors(new THREE.Vector3(0, 1.0, .75), new THREE.Vector3(cam.x, cam.y - .5, cam.z - .3), t); bm.scale.setScalar(lerp(1.5, 2.4, t)); }, ease.in);
    app.audio.chime(3);
  }
  async reedit() { this.thaw(); let step = 'confirm'; for (;;) { const r = await this.step(step); if (r === 'packed') return; if (r === 'next') step = 'confirm'; else if (r && r.jump) step = r.jump; } }
}
function safe(f, d) { try { const v = f(); return v == null ? d : v; } catch (_) { return d; } }
