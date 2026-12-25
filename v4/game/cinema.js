// 물음마다 바뀌는 컷. 짧은 물음은 지금 지나는 고장 안에서 자리·눈·빛·몸짓을 바꿔 가며 묻고,
// 회상은 우물을 문으로 삼아 물음마다 그 기억의 작은 무대로 들어간다. 같은 답이면 같은 컷이 나온다(무작위를 쓰지 않는다).
// 만든 것은 모두 stage.world에 넣어 두므로 다음 장면을 지을 때 stage.clear()가 치운다. 재질은 Part·소품의 것을 되쓴다.
import { THREE } from './kit.js';
import { Part, G } from './look.js';
import { makeProp } from './props.js';
import { hero, npc } from './cast.js';
import { castOf } from './cinema-story.js';
import { PEN, bendY } from './pen.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h);
export const REGION_PLACE = { market: 'market', bridge: 'bridge', inn: 'inn', stairs: 'stone_stairs', ferry: 'ferry', flood: 'flood_village', starpass: 'star_pass' };
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return h >>> 0; };
// 차례를 섞는다(같은 씨앗이면 같은 차례)
const shuffled = (arr, seed) => { const a = arr.slice(); let h = seed >>> 0; for (let i = a.length - 1; i > 0; i--) { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; const j = h % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- 빛과 때: 아침에서 저녁으로 ----------
export const PHASES = ['morning', 'noon', 'afternoon', 'evening'];
export function tintMood(base, phase) {
  const m = { ...base, sunDir: base.sunDir.slice(), discPos: base.discPos.slice(), ridge: base.ridge.slice() }, q = base.phase ?? 1, mix = (k, c, t) => { m[k] = C(m[k]).lerp(C(c), t * q).getHex(); }, ridge = (c, t) => { m.ridge = m.ridge.map(x => C(x).lerp(C(c), t * q).getHex()); };
  // q: 고장마다 제 하늘빛을 지키는 몫(tints.js의 phase). 때는 해의 자리와 빛의 기로 더 드러난다
  if (base.light != null) { const L = { morning: 0xf4f6ff, afternoon: 0xffe6cc, evening: 0xe6d0ee }[phase], S = { afternoon: 0xe0a8a4, evening: 0xc09cc8 }[phase]; if (L) m.light = C(m.light).lerp(C(L), .3 + .4 * q).getHex(); if (S) m.shade = C(m.shade).lerp(C(S), .3 + .4 * q).getHex(); if (phase === 'evening') m.lamp = Math.max(m.lamp ?? 0, .85); }
  // 아침은 맑은 파랑, 한낮은 밝게, 해 질 녘은 분홍과 주황, 저녁은 보라에 등불. 어느 때나 밝은 느낌은 지킨다
  if (phase === 'morning') { mix('top', 0x6fbdff, .7); mix('mid', 0xc6e6ff, .65); mix('hor', 0xfff6dc, .5); mix('sun', 0xffffff, .7); mix('hemiSky', 0xd8ecff, .55); mix('fog', 0xe2f2ff, .5); ridge(0xbfe0f6, .35); m.sunDir = [-5, 4.2, 3]; m.hemiI *= 1.06; }
  else if (phase === 'noon') { mix('top', 0x8fd0ff, .3); mix('sun', 0xfffbea, .5); m.sunDir = [1.5, 8, 3]; m.sunI *= 1.15; m.hemiI *= 1.08; }
  else if (phase === 'afternoon') { mix('top', 0xffb3c6, .7); mix('mid', 0xffc6a4, .75); mix('hor', 0xffcf86, .8); mix('sun', 0xff9a66, .8); mix('hemiSky', 0xffd0be, .55); mix('hemiGround', 0xffc9a0, .3); mix('fog', 0xffd4bc, .6); ridge(0xf7b0a8, .45); m.sunDir = [6, 3, 2]; }
  else if (phase === 'evening') { mix('top', 0x8a7be0, .8); mix('mid', 0xbf9fec, .7); mix('hor', 0xffc2a2, .65); mix('sun', 0xffc88e, .75); mix('hemiSky', 0xc9b8f6, .6); mix('hemiGround', 0xd9b8e0, .3); mix('fog', 0xc8b4ee, .55); ridge(0xa894e0, .5); m.sunDir = [6.5, 2.6, 1.6]; m.sunI *= .85; m.stars = Math.max(m.stars || 0, .55); }
  return m;
}

// ---------- 물음에 나오는 것 → 이미 있는 소품 ----------
const MADE = {
  apples() { const p = new Part(); p.add(G.rbox(.9, .34, .6, .06), 0xe9b98a, 0, .17, 0); const cs = [0xff8f7c, 0xffb05c, 0xa8d67a, 0xff8f7c, 0xffd35c]; let n = 0; for (let l = 0; l < 3; l++) for (let i = 0; i < 4 - l; i++) for (let j = 0; j < 2 - (l > 1); j++) p.add(G.ball(10), cs[n++ % 5], (i - (3 - l) / 2) * .2, .43 + l * .15, (j - (l > 1 ? 0 : .5)) * .2, .1); return p.mesh({ lift: .2 }); },
  board() { const p = new Part(); for (const x of [-.42, .42]) p.add(G.cyl(.9, 1, 8), 0xd6a37c, x, .6, 0, .035, 1.2, .035); p.add(G.rbox(1.05, .7, .06, .06), 0xe9b98a, 0, 1.0, 0).add(G.rbox(.4, .46, .02, .03), 0xfffaf0, -.24, 1.02, .04, 1, 1, 1, 0, 0, .05).add(G.rbox(.34, .3, .02, .03), 0xffd9c8, .24, 1.1, .04, 1, 1, 1, 0, 0, -.06).add(G.rbox(.3, .14, .02, .03), 0xcfe6ff, .26, .84, .04); return p.mesh({ lift: .2 }); },
};
const HOLD = new Set(['basket', 'food', 'tea', 'bag', 'letter', 'book', 'umbrella', 'lantern', 'flower']); // 손에 드는 것. 나머지는 발치에 놓는다
// ---------- 컷의 틀 ----------
// az: 주인공을 보는 쪽(0이면 화면 앞쪽에서), el: 눈 높이, of: 무엇을 담나, size: 담는 것의 크기(주인공 키의 배수), frac: 빈 자리에서 차지하는 만큼, turn: 주인공이 카메라에 대해 도는 각
// 물건의 앞면이 볼 눈 쪽(대강)
const rig0x = (sh, sign, at) => at.x + Math.sin(sh.az * sign) * 6, rig0z = (sh, sign, at) => at.z + Math.cos(sh.az * sign) * 6;
const SHOTS = {
  face: { az: .32, el: -.03, of: 'head', size: .95, frac: .58, fov: 30, turn: -.22 }, // 얼굴 가까이
  low: { az: .5, el: -.24, of: 'head', size: .95, frac: .5, fov: 40, turn: -.3 }, // 낮게 올려다보기
  shoulder: { az: .5, el: .16, of: 'head', size: .95, frac: .4, fov: 44, turn: Math.PI - .95 }, // 어깨 너머: 앞에 볼 것이 있을 때만. 고개를 돌려 볼이 보인다
  top: { az: .3, el: .76, of: 'body', size: 1.25, frac: .6, fov: 36, turn: -.3 }, // 위에서(45도쯤까지만)
  side: { az: 1.32, el: .13, of: 'body', size: 1.6, frac: .72, fov: 34, turn: -1.2 }, // 옆에서 나란히 걷기
  duo: { az: .12, el: .0, of: 'duo', size: 2.15, frac: .85, fov: 34, turn: -.28 }, // 둘이 나오는 컷
  thing: { az: .78, el: .14, of: 'thing', size: 1.55, frac: .78, fov: 36, turn: 0 }, // 물건 가까이
};
const NARROW = new Set(['bridge', 'inn', 'ferry', 'stone_stairs', 'star_pass', 'flood_village']), LINE = ['c0', 'c1', 'c2', 'c3', 'c4']; // 길이 좁은 고장은 가운데 줄에서만 자리를 옮긴다(다리 밖 물 위나 주막 벽 밖에 서지 않게)
const SPOTS = ['home', 'left_near', 'right_near', 'center_near', 'left_far', 'right_far', 'center_far'];

// 물음 판과 답 단추가 덮지 않는 자리. 세로 화면은 둘 사이, 가로 화면은 판의 옆.
export function freeRect(st, box, side = 1) {
  const W = st.w, H = st.h, rq = box.querySelector('.rq'), sl = box.querySelector('.slips') || box.querySelector('.stonepick') || null, r1 = rq ? rq.getBoundingClientRect() : { left: 0, right: W, bottom: 70 };
  let top = r1.bottom, bot = H; for (const el of [sl, box.querySelector('.rsmall')]) if (el) { const r = el.getBoundingClientRect(); if (r.height > 0) bot = Math.min(bot, r.top); }
  if (W / H >= .9 && r1.left > 220) { const x0 = side > 0 ? r1.right + 24 : 24, x1 = side > 0 ? W - 24 : r1.left - 24; return { x: x0, y: 70, w: x1 - x0, h: H - 110 }; }
  top += 10; bot -= 10; if (bot - top < 70) { const mid = (top + bot) / 2; top = mid - 35; bot = mid + 35; }
  return { x: 14, y: top, w: W - 28, h: bot - top };
}

class Cine {
  again() { if (this.last && !this.dead) this.show(...this.last); } // 화면 크기가 바뀌면 같은 컷을 다시 놓는다(끝난 뒤에는 하지 않는다)
  constructor(journey) { this.j = journey; this.st = journey.stage; this.memo = new Map(); this.prev = null; this.n = 0; this.veil = null; this.log = null; this.t0 = 0; }
  // 넘어갈 때 잠깐 덮는 막. 움직임 줄이기에서는 쓰지 않는다.
  cover(kind = '') { if (this.st.reduced) return; if (!this.veil) { this.veil = document.createElement('div'); this.veil.className = 'cinecut'; this.j.ui.layer.prepend(this.veil); } this.veil.className = 'cinecut on ' + kind; }
  uncover() { if (this.veil) requestAnimationFrame(() => { if (this.veil) this.veil.classList.remove('on'); }); }
  // 답을 누르면 곧바로 몸으로 받고(0.3초), 그 사이에 막이 내려온다
  async react(who, i, n) { const st = this.st; this.t0 = performance.now(); if (who && !st.reduced) { if (i < 0) who.nod && who.nod(1); else if (i <= (n - 1) / 2 - .01) { who.feel('smile', 1); who.hop(.55); } else if (i >= (n - 1) / 2 + .01) { who.feel('surprise', .8); who.nod && who.nod(1); } else { who.nod && who.nod(1); who.hop(.3); } }
    if (st.reduced) return; await this.j.ui.sleep(120); this.cover(this.veilKind || ''); await this.j.ui.sleep(110); }
  // 카메라: 담을 것을 빈 자리 한가운데에, 알맞은 크기로
  aim(subj, size, sh, F, sign, y0 = .18) {
    const st = this.st, fov = sh.fov, px = Math.max(48, sh.frac * Math.min(F.w, F.h)), d = THREE.MathUtils.clamp(size * st.h / (2 * Math.tan(fov * Math.PI / 360) * px), 1.5, 11), az = sh.az * sign;
    const pos = V(subj.x + Math.sin(az) * d * Math.cos(Math.min(1.2, Math.abs(sh.el))), Math.max(y0, subj.y + Math.sin(Math.max(-1.2, Math.min(1.2, sh.el))) * d), subj.z + Math.cos(az) * d * Math.cos(Math.min(1.2, Math.abs(sh.el))));
    return { pos, look: subj.clone(), fov, off: [st.w / 2 - (F.x + F.w / 2), st.h / 2 - (F.y + F.h / 2)], d };
  }
  // 눈과 담을 것 사이에 고장의 무엇이 끼어 있나
  blocked(rig, subj, skip) { const st = this.st, dir = subj.clone().sub(rig.pos), len = dir.length(); st.ray.camera = st.camera; st.ray.set(rig.pos, dir.normalize()); st.ray.far = len - .35; st.ray.near = .05;
    const objs = st.world.children.filter(o => o.visible && !skip.has(o) && !o.isSprite && !o.isLight && !o.isPoints && !(o.userData && o.userData.noBlock)); const hit = st.ray.intersectObjects(objs, true).some(h => h.object.visible && !h.object.isSprite && !h.object.isPoints && !(h.object.userData && h.object.userData.noBlock) && !(h.object.material && h.object.material.transparent)); if (!hit) { st.ray.set(subj, dir.clone().negate()); st.ray.far = len - .1; st.ray.near = .45; const back = st.ray.intersectObjects(objs, true).some(h => h.object.visible && !h.object.isSprite && !h.object.isPoints && !(h.object.userData && h.object.userData.noBlock) && !(h.object.material && h.object.material.transparent)); st.ray.far = Infinity; st.ray.near = 0; return back; }
    st.ray.far = Infinity; st.ray.near = 0; return hit; }
  // 눈에서 상대의 머리까지 사이에 주인공이 끼어 있나
  hides(rig, who, by) { const st = this.st; who.root.updateMatrixWorld(true); const hp = who.head.getWorldPosition(V(0, 0, 0)), dir = hp.clone().sub(rig.pos), len = dir.length(); st.ray.camera = st.camera; st.ray.set(rig.pos, dir.normalize()); st.ray.far = len - .25; st.ray.near = .05; const hit = st.ray.intersectObject(by.root, true).some(h => h.object.visible && !h.object.isSprite); st.ray.far = Infinity; st.ray.near = 0; return hit; }
  set(rig) { const st = this.st; st.cam.sway = 0; st.setCam(rig); st.baseRig = { pos: rig.pos.clone(), look: rig.look.clone(), fov: rig.fov }; st.camera.setViewOffset(st.w, st.h, rig.off[0], rig.off[1], st.w, st.h); st.camera.updateProjectionMatrix(); st.camera.updateMatrixWorld(true); }
  // 땅이 둥글게 휘어 가운데서 먼 것은 그만큼 내려가 보인다. 가려짐은 휘지 않은 자리에서 재고, 눈은 마지막에 담은 것만큼 내린다(눈앞의 땅보다는 위에)
  settle(rig, subj) { const dy = bendY(subj.x, subj.z), g = bendY(rig.pos.x, rig.pos.z); this.flat = rig; this.bent = !dy ? rig : { ...rig, pos: rig.pos.clone().setY(Math.max(rig.pos.y + dy, g + Math.min(rig.pos.y, .45))), look: rig.look.clone().setY(rig.look.y + dy) }; this.set(this.bent); }
  end() { const st = this.st; this.dead = true; this.last = null; if (this.veil) { this.veil.remove(); this.veil = null; } st.camera.clearViewOffset(); st.camera.updateProjectionMatrix(); st.cam.sway = 1; }
  // 시험용 손잡이: 남는 자리에 격자로 눈길을 쏘아 주인공·상대·물건이 먼저 닿는 몫을 세고, 그 자리의 빛깔이 한 가지로 막혔는지 본다
  measure(F) { const st = this.st, objs = st.world.children.filter(o => o.visible && !o.isSprite && !o.isLight && !o.isPoints), mine = (o) => { for (; o; o = o.parent) if (this.skip.has(o)) return true; return false; }; let n = 0, hit = 0; st.ray.camera = st.camera; if (this.flat) this.set(this.flat); // 눈길은 휘지 않은 자리에서, 빛깔은 보이는 그대로 잰다
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = F.x + F.w * (i + .5) / 9, y = F.y + F.h * (j + .5) / 9; st.ray.setFromCamera(new THREE.Vector2(x / st.w * 2 - 1, 1 - y / st.h * 2), st.camera); const h = st.ray.intersectObjects(objs, true).find(h => h.object.visible && !h.object.isSprite && !h.object.isPoints && !(h.object.material && h.object.material.transparent)); n++; if (h && mine(h.object)) hit++; }
    if (this.bent) this.set(this.bent); const gl = st.renderer.getContext(), px = new Uint8Array(4), k = gl.drawingBufferWidth / st.w; let lo = [255, 255, 255], hi = [0, 0, 0]; st.renderer.render(st.scene, st.camera);
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { gl.readPixels(Math.round((F.x + F.w * (i + .5) / 7) * k), Math.round((st.h - (F.y + F.h * (j + .5) / 7)) * k), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], px[c]); hi[c] = Math.max(hi[c], px[c]); } }
    return { share: hit / n, spread: Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) }; }
  note(item, cut, rig, F, subj, clear) { this.j.app.cineProbe = () => this.measure(F); const st = this.st, p = st.project(subj, {}), app = this.j.app; this.n++;
    this.log = { n: this.n, id: item.id, shot: cut.shot, spot: cut.spot, phase: cut.phase, pos: rig.pos.toArray().map(v => +v.toFixed(2)), look: rig.look.toArray().map(v => +v.toFixed(2)), free: F, subject: [Math.round(p.x), Math.round(p.y)], inFree: p.x >= F.x && p.x <= F.x + F.w && p.y >= F.y && p.y <= F.y + F.h, clear, ms: this.t0 ? Math.round(performance.now() - this.t0) : 0, calls: st.renderer.info.render.calls };
    app.cine = this.log; (app.cineLog = app.cineLog || []).push(this.log); if (app.cineLog.length > 400) app.cineLog.shift(); this.t0 = 0; }
}

// ---------- 짧은 물음: 지금 지나는 고장 안에서 ----------
export class QuickCine extends Cine {
  constructor(journey, b, R, place) { super(journey); this.b = b; this.place = place; this.base = this.st.mood; this.things = new Map(); this.mates = new Map(); this.held = null; this.since = 9; const st = this.st; this.pl = st.player; this.k = this.pl.body.scale.y;
    this.rig0 = { pos: st.cam.pos.clone(), look: st.cam.look.clone(), fov: st.cam.fov }; st.companions.forEach(c => { c.root.visible = false; }); this.skip = new Set([this.pl.root, ...st.companions.map(c => c.root)]); }
  thing(kind) { let o = this.things.get(kind); if (!o) { o = MADE[kind] ? MADE[kind]() : makeProp(kind); this.st.world.add(o); this.st.registerTicks(o); this.things.set(kind, o); this.skip.add(o); } return o; }
  mate(role) { let a = this.mates.get(role); if (!a) { a = npc(role, {}); this.st.addActor(a); this.mates.set(role, a); this.skip.add(a.root); } return a; }
  pick(item) {
    let cut = this.memo.get(item.id); if (cut) return cut;
    const h = hash(item.id), prev = this.prev, [who, what, how, feel] = castOf(item), far = !!who && who.startsWith('far:'), role = who && who !== 'empty' ? who.replace('far:', '') : null, n = Math.max(1, item.count || 8), phase = PHASES[Math.min(3, Math.floor(((item.index || 1) - 1) * 4 / n))];
    const hold = what && HOLD.has(what), ahead = far || who === 'empty' || (what && !hold), spot = shuffled(NARROW.has(this.b.spec && this.b.spec.place || this.place) ? LINE : SPOTS, h).find(s => !prev || s !== prev.spot);
    let shots = shuffled(['face', 'low', 'top', 'side'], h ^ 0x9e3779b9);
    if (ahead && this.since >= 5) shots.unshift('shoulder'); // 앞에 볼 것이 있을 때만, 열 컷에 두 번 안쪽
    if (what && !hold && !far) shots.unshift('thing'); if (role && !far) shots.unshift('duo');
    if (((h >>> 9) & 3) === 0 && shots.length > 2) shots.push(shots.shift()); // 가끔은 둘째 눈으로 연다
    shots = shots.filter((s, i) => !(i === 0 && prev && s === prev.shot)).concat(prev && ['face', 'low', 'top', 'side'].includes(prev.shot) ? [prev.shot] : []);
    if ((item.answers || []).length >= 5) shots = ['face', 'low', ...shots.filter(s => s !== 'face' && s !== 'low' && s !== 'shoulder')]; // 답이 다섯이면 남는 자리가 좁다: 물음 판 바로 아래 띠에 얼굴을 잡는다
    cut = { tight: (item.answers || []).length >= 5, spot, shots, sign: h & 1 ? 1 : -1, phase, what, hold, role, far, empty: who === 'empty', act: how, mood: feel, side: (h >>> 5) & 1 ? 1 : -1 };
    this.memo.set(item.id, cut); return cut;
  }
  // 위쪽 단추 바로 앞에 무엇이 크게 걸리지 않나(연, 천막 줄)
  loom() { const st = this.st, objs = st.world.children.filter(o => o.visible && !this.skip.has(o) && !o.isSprite && !o.isLight && !o.isPoints); for (const [x, y] of [[46, 40], [118, 40], [st.w / 2, 40]]) { st.ray.setFromCamera(new THREE.Vector2(x / st.w * 2 - 1, 1 - y / st.h * 2), st.camera); st.ray.far = 3.2; const hit = st.ray.intersectObjects(objs, true).some(h => !h.object.isSprite && !h.object.isPoints); st.ray.far = Infinity; if (hit) return true; } return false; }
  show(item, box) {
    const st = this.st, pl = this.pl, cut = this.pick(item), S = this.b.S, at = cut.spot[0] === 'c' && cut.spot.length === 2 ? S.home.clone().lerp(S.center_near, +cut.spot[1] / 4) : S[cut.spot] || S.home, F = freeRect(st, box, cut.side), k = this.k;
    // 앞 컷의 것을 거둔다
    pl.setAct(null); pl.setPose('stand'); pl.tread = 0; pl.fours = 0; pl.lookAt(null); pl.hold(null); if (this.held) st.world.add(this.held); this.held = null; pl.goal = null; for (const o of this.things.values()) o.visible = false; for (const a of this.mates.values()) { a.root.visible = false; a.tread = 0; a.setAct(null); }
    pl.root.position.set(at.x, 0, at.z); st.applyMood(tintMood(this.base, cut.phase)); st.shadowDirty();
    const mate = cut.role ? this.mate(cut.role) : null, thing = cut.what && !cut.hold ? this.thing(cut.what) : cut.empty ? this.thing('bench') : null; if (thing) thing.scale.setScalar(1);
    let done = null;
    const place = (name, sign) => { const sh = cut.tight && (name === 'face' || name === 'low') ? { ...SHOTS[name], frac: .92, size: 1.05 } : SHOTS[name], az = sh.az * sign, yaw = name === 'thing' ? az - sign * .9 : az + sh.turn * sign; pl.root.rotation.y = yaw; pl.root.updateMatrixWorld(true);
      const head = pl.head.getWorldPosition(V(0, 0, 0)), fw = V(Math.sin(yaw), 0, Math.cos(yaw)), rt = V(Math.cos(yaw), 0, -Math.sin(yaw)), me = V(at.x, 0, at.z); let subj = head, mp = null, tp = null;
      const front = name === 'thing' || name === 'shoulder';
      if (thing) { tp = front ? me.clone().addScaledVector(fw, (cut.empty ? 1.5 : 1.0) * k) : me.clone().addScaledVector(rt, 1.0 * k * sign).addScaledVector(fw, -.35); thing.position.copy(tp); thing.rotation.y = front ? yaw + Math.PI : Math.atan2(rig0x(sh, sign, at) - tp.x, rig0z(sh, sign, at) - tp.z); }
      if (mate) mp = cut.far ? me.clone().addScaledVector(fw, 3.2).addScaledVector(rt, -.9 * sign) : me.clone().addScaledVector(rt, -1.2 * k * sign).addScaledVector(fw, -.1);
      if (sh.of === 'body') subj = V(at.x, head.y * (name === 'side' ? .84 : .62), at.z);
      if (sh.of === 'thing') subj = V((at.x + tp.x) / 2, head.y * .55, (at.z + tp.z) / 2);
      if (sh.of === 'duo') subj = V((at.x + mp.x) / 2, head.y * .8, (at.z + mp.z) / 2);
      const rig = this.aim(subj, sh.size * k, sh, F, sign); return { name, sign, rig, subj, head, mp, tp, yaw }; };
    for (const name of cut.shots) { for (const sign of [cut.sign, -cut.sign]) { const c = place(name, sign); if (this.blocked(c.rig, c.subj, this.skip) || (name !== 'thing' && this.blocked(c.rig, c.head, this.skip)) || (name === 'duo' && this.blocked(c.rig, c.mp.clone().setY(c.head.y), this.skip))) continue; if (mate) { mate.root.position.copy(c.mp); if (this.hides(c.rig, mate, pl)) continue; } this.set(c.rig); if (this.loom()) continue; done = { ...c, clear: true }; break; } if (done) break; }
    if (!done) { done = { ...place('top', 1), clear: false }; }
    this.settle(done.rig, done.subj);
    // 몸짓과 표정
    const { name, rig, subj, yaw, mp, tp } = done;
    if (name === 'side') pl.tread = 1; else if (name === 'thing') { pl.setAct('peek'); pl.lookAt(tp.clone().setY(.4)); } else if (name === 'shoulder') { pl.setAct(cut.act === 'wait' ? null : cut.act === 'talk' ? null : cut.act); pl.lookAt(rig.pos.clone().lerp(mp || tp || rig.pos, .55)); } else { pl.setAct(cut.act); pl.lookAt(mate && !cut.far && name === 'duo' ? rig.pos.clone().lerp(mp.clone().setY(rig.pos.y), .35) : rig.pos); }
    if (thing) thing.visible = true;
    if (cut.hold && name !== 'side') { const o = this.thing(cut.what); o.visible = true; pl.hold(o); o.scale.setScalar(.55); this.held = o; }
    if (mate) { mate.root.visible = true; mate.root.position.copy(mp); mate.face(at.x, at.z); if (cut.far) mate.tread = 1; else { const toCam = Math.atan2(rig.pos.x - mp.x, rig.pos.z - mp.z), toMe = mate.root.rotation.y; let d = toMe - toCam; d = Math.atan2(Math.sin(d), Math.cos(d)); mate.root.rotation.y = toCam + Math.max(-.45, Math.min(.45, d)); /* 얼굴은 눈 쪽으로, 몸은 주인공 쪽으로 조금 */ mate.setAct(cut.role === 'merchant' ? 'talk' : cut.role === 'musician' ? 'laugh' : 'listen'); mate.lookAt && mate.lookAt(pl.head.getWorldPosition(V(0, 0, 0))); } mate.update(0, st.t, st.reduced); }
    if (cut.phase === 'evening') { const l = this.thing('lantern'), rt = V(Math.cos(yaw), 0, -Math.sin(yaw)); l.scale.setScalar(1); l.position.set(at.x, 0, at.z).addScaledVector(rt, .85 * k * done.sign).addScaledVector(V(Math.sin(yaw), 0, Math.cos(yaw)), -.25); l.visible = true; } // 저녁에는 곁에 등불
    pl.feel(cut.mood, cut.mood !== 'calm' ? 999 : 0);
    pl.update(0, st.t, st.reduced); this.last = [item, box]; this.actor = pl;
    this.since = name === 'shoulder' ? 0 : this.since + 1; this.prev = { spot: cut.spot, shot: name }; this.note(item, { ...cut, shot: name }, rig, F, subj, done.clear); if (mate) { const mh = mate.head.getWorldPosition(V(0, 0, 0)), q = st.project(mh, {}); this.log.mate = cut.role; this.log.mateSeen = !this.hides(rig, mate, pl); this.log.mateIn = cut.far || (q.x > 0 && q.x < st.w && q.y > 0 && q.y < st.h); } this.uncover();
  }
  // 돌을 놓는 물음처럼 컷을 쓰지 않는 자리에서는 고장을 보던 눈으로 돌아간다
  leave() { const st = this.st, pl = this.pl; this.last = null; pl.hold(null); if (this.held) st.world.add(this.held); this.held = null; pl.tread = 0; pl.setAct(null); pl.setPose('stand'); pl.lookAt(null); for (const o of this.things.values()) o.visible = false; for (const a of this.mates.values()) a.root.visible = false; st.camera.clearViewOffset(); st.camera.updateProjectionMatrix(); st.cam.sway = 1; st.setCam(this.rig0); st.baseRig = this.rig0; pl.feel('calm', 0); st.applyMood(this.base); st.shadowDirty(); this.uncover(); }
  end() { this.leave(); super.end(); } // 끝나면 고장을 보던 눈·빛·자리로 되돌린다
}

// ---------- 회상: 기억의 작은 무대 ----------
const OFF = V(0, 0, 46); // 우물에서 멀리 떨어진 자리에 세운다(안개가 그 사이를 가린다)
const MEMO_MOOD = { play: 'noon', alley: 'evening', homework: 'afternoon', rain: 'morning', alone: 'evening' };
const STAGE_OF = { play: 'play', alone: 'room', alley: 'alley', homework: 'desk', rain: 'eaves', tear: 'desk' };
const put = (g, o, x, y, z, ry = 0, s = 1) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); g.add(o); return o; };
const floor = (p, c) => p.add(G.disc(28), c, 0, .01, 0, 18, 1, 18); // 바닥은 안개 속까지 넓게 깔아 우물가의 땅이 비치지 않게 한다
const WALL = 0xfff1dc, ROOF = 0xf7a48e, WOOD = 0xe9b98a, PANE = 0xbfe3ff;
const BUILD = {
  // 골목: 양옆의 담과 지붕, 길 끝의 문, 가로등
  alley(g) { const p = new Part(); floor(p, 0xf6dcb4);
    for (const sx of [-1, 1]) { p.add(G.rbox(.5, 1.9, 6.4, .12), WALL, sx * 1.75, .95, -2.2).add(G.rbox(.9, .3, 6.7, .12), ROOF, sx * 1.7, 2.02, -2.2, 1, 1, 1, 0, 0, -sx * .22); for (const z of [-.6, -3.2]) p.add(G.rbox(.06, .5, .6, .05), PANE, sx * 1.48, 1.1, z); }
    p.add(G.rbox(3.2, 2.1, .4, .12), WALL, 0, 1.05, -5.4).add(G.rbox(.8, 1.3, .1, .2), 0xc98a5c, 0, .65, -5.18).add(G.rbox(3.5, .3, .8, .12), ROOF, 0, 2.2, -5.3);
    for (let i = 0; i < 7; i++) p.add(G.disc(8), 0xfff0d2, (i % 2 ? .35 : -.3), .02, 1 - i * .95, .34, 1, .26); p.add(G.disc(12), 0xbfe0f6, -.7, .022, -1.4, .5, 1, .32);
    p.add(G.cyl(.8, 1, 8), 0xd6a37c, 1.2, 1.0, -1.2, .05, 2, .05).add(G.ball(10), 0xfff2b0, 1.2, 2.1, -1.2, .16); g.add(p.mesh({ lift: .24 })); return { at: [0, 0, 0], yaw: 0, pose: 'walk' }; },
  // 교실 책상: 칠판과 창, 책상과 걸상, 책
  desk(g) { const p = new Part(); floor(p, 0xf3d9ae, 4.2); p.add(G.rbox(7, 2.6, .3, .1), 0xfff4e0, 0, 1.3, -2.6).add(G.rbox(2.6, 1.2, .08, .08), 0x8fc9a4, -.9, 1.45, -2.42).add(G.rbox(2.7, .08, .14, .03), WOOD, -.9, .82, -2.38)
      .add(G.rbox(1.3, 1.2, .08, .08), 0xfffaf0, 2.0, 1.45, -2.42).add(G.rbox(1.1, 1.0, .09, .06), PANE, 2.0, 1.45, -2.41).add(G.rbox(.05, 1.0, .1, .02), 0xfffaf0, 2.0, 1.45, -2.4);
    g.add(p.mesh({ lift: .24 })); put(g, makeProp('table'), 0, 0, .55, 0, .8); put(g, makeProp('bench'), 0, 0, -.1, 0, .8); put(g, makeProp('book'), .25, .52, .55, .4, .9); put(g, makeProp('bag'), -.95, 0, .2, .5, .8); put(g, makeProp('table'), -1.9, 0, -.9, 0, .8); put(g, makeProp('table'), 1.9, 0, -.9, 0, .8);
    return { at: [0, 0, -.12], yaw: 0, pose: 'sit', seat: .3 }; },
  // 비 오는 처마: 벽과 처마, 빗줄기, 웅덩이, 우산
  eaves(g) { const p = new Part(); floor(p, 0xcfe0e8); p.add(G.rbox(6.4, 2.3, .4, .12), WALL, 0, 1.15, -1.5).add(G.rbox(7, .22, 2.3, .1), ROOF, 0, 2.3, -.75, 1, 1, 1, .2).add(G.rbox(1.2, 1.0, .08, .08), PANE, 1.7, 1.2, -1.28).add(G.rbox(.9, 1.5, .1, .2), 0xc98a5c, -1.6, .75, -1.27);
    for (const [x, z, r] of [[-1.2, 1.5, .5], [.9, 2.0, .65], [2.1, 1.1, .4]]) p.add(G.disc(12), 0xa9d3ec, x, .022, z, r, 1, r * .62); g.add(p.mesh({ lift: .24 }));
    const rp = new Part(); for (let i = 0; i < 26; i++) { const x = ((i * 37) % 60) / 10 - 3, z = .9 + ((i * 53) % 30) / 10, y = ((i * 29) % 30) / 10; rp.add(G.cyl(1, 1, 4), 0xdaeefc, x, y, z, .012, .34, .012); } const rain = rp.mesh({ shadow: false, lift: .8 }); rain.userData.noBlock = true; rain.userData.tick = (t) => { rain.position.y = -((t * 3.2) % 1) * .9; }; g.add(rain);
    put(g, makeProp('umbrella'), -.9, 0, -.6, .6, .9); put(g, makeProp('bench'), 1.2, 0, -.75, 0, .8); return { at: [0, 0, -.5], yaw: 0, pose: 'stand', act: 'wait' }; },
  // 운동장: 나무, 사방치기, 공, 하늘의 연
  play(g) { const p = new Part(); floor(p, 0xf8e2a8, 5); for (let i = 0; i < 5; i++) p.add(G.rbox(.62, .62, .03, .08), i % 2 ? 0xffd0c2 : 0xcfe6ff, (i % 2 ? .34 : -.34) - 1.5, .03, .9 - i * .66, 1, 1, 1, Math.PI / 2);
    p.add(G.ball(12), 0xff9d8a, 1.2, .2, .6, .2).add(G.ball(8), 0xffffff, 1.2, .28, .74, .09, .05, .09); for (let i = 0; i < 7; i++) p.add(G.cyl(.9, 1, 6), 0xfff1dc, -3.3 + i * 1.1, .28, -3.1, .05, .56, .05); p.add(G.rbox(7, .08, .08, .03), 0xfff1dc, 0, .42, -3.1);
    g.add(p.mesh({ lift: .24 })); put(g, makeProp('tree'), 2.4, 0, -2.2, 0, 1.1); put(g, makeProp('tree'), -2.9, 0, -2.6, 1, .9); put(g, makeProp('kite'), -.6, 2.5, -1.8, .3, 1); return { at: [0, 0, .2], yaw: .3, pose: 'stand', act: 'laugh' }; },
  // 방: 창밖의 달, 이불, 등, 상자
  room(g) { const p = new Part(); floor(p, 0xf1d6ae, 3.8); p.add(G.rbox(6.2, 2.5, .3, .1), 0xfff0dc, 0, 1.25, -2.0).add(G.rbox(1.5, 1.2, .08, .08), 0xfffaf0, .9, 1.45, -1.82).add(G.rbox(1.3, 1.0, .09, .06), 0x9fb6f6, .9, 1.45, -1.81).add(G.ball(10), 0xfff6c8, 1.2, 1.65, -1.78, .16, .16, .03)
      .add(G.rbox(1.5, .16, 2.0, .08), 0xffd0c2, -1.2, .09, -.4).add(G.rbox(1.5, .2, .5, .1), 0xfffaf0, -1.2, .16, -1.2); for (const sx of [-1, 1]) p.add(G.rbox(.3, 2.5, 3.2, .1), 0xfff0dc, sx * 3.0, 1.25, -.5);
    g.add(p.mesh({ lift: .24 })); put(g, makeProp('lantern'), 1.5, 0, -.9, 0, .8); put(g, makeProp('box'), 1.9, 0, .2, .4, .8); put(g, makeProp('book'), .5, .02, .6, .7, .9); return { at: [0, 0, .1], yaw: -.2, pose: 'sit' }; },
};
// 무대마다 돌아가며 쓰는 눈
const MEMO_SHOTS = [{ ...SHOTS.face, frac: .5 }, { az: .7, el: .3, of: 'body', size: 2.0, frac: .9, fov: 40 }, { ...SHOTS.low, frac: .46 }, { az: .2, el: .7, of: 'body', size: 2.0, frac: .85, fov: 40 }, { az: 1.1, el: .12, of: 'body', size: 1.6, frac: .75, fov: 36 }];

export class MemoryCine extends Cine {
  constructor(journey, wellMood) { super(journey); this.well = wellMood; this.veilKind = 'dive'; this.rig0 = { pos: this.st.cam.pos.clone(), look: this.st.cam.look.clone(), fov: this.st.cam.fov }; this.stages = new Map(); this.kid = null; this.cur = null; this.on = false; }
  ensure(key) { let s = this.stages.get(key); if (s) return s; const st = this.st, g = new THREE.Group(); g.position.copy(OFF); const info = BUILD[key](g); st.world.add(g); st.registerTicks(g); s = { g, info, key }; this.stages.set(key, s); return s; }
  pick(item, wkey) { let cut = this.memo.get(item.id); if (cut) return cut; const h = hash(item.id), key = STAGE_OF[wkey] || 'alley', prev = this.prev; let shot = h % MEMO_SHOTS.length; if (prev && prev.shot === shot) shot = (shot + 1 + (h >>> 4) % (MEMO_SHOTS.length - 1)) % MEMO_SHOTS.length;
    const [who, , how, feel] = castOf(item); cut = { key, shot, spot: key, sign: h & 2 ? 1 : -1, phase: MEMO_MOOD[wkey] || 'afternoon', side: h & 4 ? 1 : -1, mood: feel, act: how, role: who && who !== 'empty' ? (who.includes('friend') || who === 'traveler' ? 'child' : who.replace('far:', '')) : null }; this.memo.set(item.id, cut); return cut; }
  show(item, box, wkey) {
    this.on = true; // 무엇이든 바꾸기 전에 표시해 두어, 도중에 어긋나도 leave()가 되돌린다
    const st = this.st, cut = this.pick(item, wkey), s = this.ensure(cut.key), F = freeRect(st, box, cut.side), sh = MEMO_SHOTS[cut.shot], info = s.info;
    if (!this.kid) { this.kid = hero({ age: 8 }); st.addActor(this.kid); this.skip = new Set([this.kid.root]); }
    for (const x of this.stages.values()) x.g.visible = x === s; if (this.mates) for (const a of this.mates.values()) a.root.visible = false; const kid = this.kid; kid.root.visible = true; if (st.player) st.player.root.visible = false;
    kid.setAct(null); kid.setPose('stand'); kid.tread = 0; kid.lookAt(null); kid.root.position.set(OFF.x + info.at[0], info.seat || 0, OFF.z + info.at[2]); kid.root.rotation.y = info.yaw + (sh.of === 'head' ? sh.az * cut.sign * .6 : 0);
    if (cut.role) { if (!this.mates) this.mates = new Map(); let a = this.mates.get(cut.role); if (!a) { a = npc(cut.role, {}); st.addActor(a); this.mates.set(cut.role, a); this.skip.add(a.root); } this.mate = a; a.root.visible = true; a.root.position.set(OFF.x + info.at[0] + 1.05 * cut.sign, 0, OFF.z + info.at[2] - .25); a.face(kid.root.position.x, kid.root.position.z); a.setAct('listen'); } else this.mate = null;
    if (info.pose === 'sit') kid.setPose('sit'); else if (info.pose === 'walk') kid.tread = 1; if (cut.act || info.act) kid.setAct(info.pose === 'sit' ? null : cut.act || info.act); kid.feel(cut.mood === 'calm' ? 'calm' : cut.mood, cut.mood === 'calm' ? 0 : 999);
    // 기억의 빛: 둘레를 안개로 지우고 그때의 때를 입힌다
    const m = tintMood(this.well, cut.phase); m.fogNear = 30; m.fogFar = 60; m.stars = 0; const soft = { morning: 0xdfeefa, noon: 0xfff3da, afternoon: 0xffe8c4, evening: 0xffd9c4 }[cut.phase]; m.fog = soft; m.hor = soft; m.mid = C(soft).lerp(C(0xffffff), .25).getHex(); m.top = C(soft).lerp(C(cut.phase === 'evening' ? 0xb9a6e8 : 0xbfe0ff), .55).getHex(); m.ridge = m.ridge.map(() => soft); m.discSize = 0; m.sunI = Math.max(m.sunI, 1.5); m.hemiI = Math.max(m.hemiI, 1.0); st.applyMood(m); st.shadowDirty();
    kid.root.updateMatrixWorld(true); const head = kid.head.getWorldPosition(V(0, 0, 0)), k = kid.body.scale.y * (PEN.on && (kid.kind === 'snake' || kid.kind === 'rooster') ? .74 : 1) /* 몸이 가는 뱀과 닭은 더 다가가서 담는다 */, wide = PEN.on ? (kid.kind === 'rooster' ? .8 : 1.08) : 1 / .82 /* 둘레까지 담는 컷은 몸 크기를 따라간다 */, subj = sh.of === 'head' ? head : V(OFF.x + info.at[0] * .5, PEN.on ? Math.min(.8, head.y) : .8, OFF.z + info.at[2] * .5 - .3);
    let rig = this.aim(subj, sh.size * (sh.of === 'head' ? k : k * wide), sh, F, cut.sign, .25), clear = !this.blocked(rig, sh.of === 'head' ? head : subj, this.skip);
    if (!clear) { rig = this.aim(subj, sh.size * (sh.of === 'head' ? k : k * wide), sh, F, -cut.sign, .25); clear = !this.blocked(rig, sh.of === 'head' ? head : subj, this.skip); }
    if (!clear) { const s2 = MEMO_SHOTS[3]; rig = this.aim(V(OFF.x, subj.y, OFF.z - .3), s2.size * k * wide, s2, F, 1, .25); clear = !this.blocked(rig, head, this.skip); }
    m.fogNear = rig.d + 2.5; m.fogFar = rig.d + 13; st.applyMood(m); /* 무대는 또렷하게, 그 너머는 안개로 지운다 */
    if (sh.of === 'head') kid.lookAt(rig.pos); this.settle(rig, subj); kid.update(0, st.t, st.reduced);
    this.last = [item, box, wkey]; this.actor = kid; this.on = true; this.cur = s; this.prev = { key: cut.key, shot: cut.shot }; this.note(item, { ...cut, shot: 'memo' + cut.shot }, rig, F, sh.of === 'head' ? head : subj, clear); this.uncover();
  }
  // 우물가로 돌아온다(돌을 놓는 물음과 끝날 때)
  leave() { if (!this.on) return; const st = this.st; this.on = false; this.last = null; for (const x of this.stages.values()) x.g.visible = false; if (this.mates) for (const a of this.mates.values()) a.root.visible = false; if (this.kid) this.kid.root.visible = false; if (st.player) st.player.root.visible = true; st.camera.clearViewOffset(); st.camera.updateProjectionMatrix(); st.cam.sway = 1; st.setCam(this.rig0); st.baseRig = this.rig0; st.applyMood(this.well); st.shadowDirty(); this.uncover(); }
  end() { this.leave(); super.end(); }
}
