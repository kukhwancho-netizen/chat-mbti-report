// 무대: 그리기, 빛과 하늘, 카메라, 화질 조절, 그리고 장면 조립기(buildScene).
import { THREE, SKIES, ELEMENT_TINT, makeSky, makeStars, makeRidges, makeMotes, makeFall, makeMist, Tweens, bake, dispose, glow, mat, cyl, at, sc, lerp, clamp, ease, rng, grp } from './kit.js';
import { SKY_WASH, WASH, SHADE0, LAMP0, washOff } from './wash.js';
import { PEN, Pen, PAPER, bendY, INKU, penOff, onDraw, nightOf, drawValues, skyPigments, tele } from './pen.js';
import { ground, recipeFor, pathStrip } from './places.js';
import { makeProp } from './props.js';
import { hero, npc, castOf, sideOf } from './cast.js';

const SLOT_NDC = {
  portrait: { left_near: [-.6, -.3], center_near: [0, -.24], right_near: [.6, -.3], left_far: [-.58, .02], center_far: [0, .1], right_far: [.58, .02], home: [0, -.56] },
  landscape: { left_near: [-.4, -.42], center_near: [0, -.36], right_near: [.4, -.42], left_far: [-.3, -.02], center_far: [0, .05], right_far: [.3, -.02], home: [0, -.7] },
};
const TIERS = [{ pr: 2, shadow: 2048 }, { pr: 1.5, shadow: 1024 }, { pr: 1.25, shadow: 1024 }, { pr: 1, shadow: 0 }, { pr: .8, shadow: 0 }, { pr: .6, shadow: 0 }];
const C = (h) => new THREE.Color(h), LUM = (c) => .2126 * c.r + .7152 * c.g + .0722 * c.b, V2 = new THREE.Vector2();

export function moodFor(time = 'night', weather = 'clear') {
  const b = SKIES[time] || SKIES.night, m = { ...b, sunDir: b.sunDir.slice(), discPos: b.discPos.slice(), ridge: b.ridge.slice(), time, weather };
  const tint = (k, c, t) => { m[k] = C(m[k]).lerp(C(c), t).getHex(); };
  if (weather === 'cloudy') { m.sunI *= .6; m.fogFar *= .8; m.stars *= .3; tint('top', m.mid, .4); m.discSize *= .0; }
  if (weather === 'mist') { m.sunI *= .55; m.fogNear = 3; m.fogFar = 24; tint('fog', time === 'night' ? 0x4a6a94 : 0xd8dde0, .75); tint('hor', m.fog, .7); tint('mid', m.fog, .5); m.stars *= .2; m.hemiI *= 1.15; m.ridge = m.ridge.map(c => C(c).lerp(C(m.fog), .7).getHex()); }
  if (weather === 'rain') { m.sunI *= .45; m.fogNear = 6; m.fogFar = 34; tint('top', 0x1c2430, .5); tint('fog', 0x3a4656, .5); m.stars = 0; m.discSize = 0; }
  if (weather === 'snow') { m.sunI *= .7; m.fogNear = 6; m.fogFar = 38; tint('fog', 0xc8d0dc, .5); m.hemiI *= 1.2; m.stars *= .3; }
  return m;
}
export function mixMood(a, b, t) {
  const m = { ...b }; for (const k of ['top', 'mid', 'hor', 'fog', 'sun', 'hemiSky', 'hemiGround', 'disc']) m[k] = C(a[k]).lerp(C(b[k]), t).getHex();
  for (const k of ['fogNear', 'fogFar', 'sunI', 'hemiI', 'discSize', 'stars']) m[k] = lerp(a[k], b[k], t);
  m.sunDir = a.sunDir.map((v, i) => lerp(v, b.sunDir[i], t)); m.discPos = a.discPos.map((v, i) => lerp(v, b.discPos[i], t)); m.ridge = a.ridge.map((c, i) => C(c).lerp(C(b.ridge[i]), t).getHex());
  m.shade = C(a.shade ?? SHADE0).lerp(C(b.shade ?? SHADE0), t).getHex(); m.light = C(a.light ?? 0xffffff).lerp(C(b.light ?? 0xffffff), t).getHex(); for (const [k, d] of [['layers', 3], ['ridgeH', 1], ['lamp', LAMP0]]) m[k] = lerp(a[k] ?? d, b[k] ?? d, t);
  m.paint = t < 1 ? a.paint ?? b.paint : b.paint; // 세계가 스스로 고른 하늘 물감은 빛이 바뀌는 동안에도 지킨다
  return m;
}
// 해시계를 돌릴 때 하늘이 따라 바뀌도록, 시각에서 하늘을 얻는다.
export function moodAtHour(h) {
  const keys = [[0, 'night'], [4.5, 'night'], [6.2, 'dawn'], [9, 'day'], [16, 'day'], [18.6, 'dusk'], [20.5, 'night'], [24, 'night']];
  let i = 0; while (i < keys.length - 2 && h >= keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], t = clamp((h - a[0]) / (b[0] - a[0]));
  const m = mixMood(moodFor(a[1]), moodFor(b[1]), ease.io(t));
  const ang = (h - 6) / 12 * Math.PI, day = h >= 5.5 && h <= 18.8, a2 = day ? ang : (h < 6 ? h + 6 : h - 18) / 12 * Math.PI;
  m.discPos = [-Math.cos(a2) * .75, Math.max(.04, Math.sin(a2) * .7), -1]; m.sunDir = [-Math.cos(a2) * 8, Math.max(1.2, Math.sin(a2) * 9), -5 + Math.sin(a2) * 6];
  return m;
}

export class Stage {
  constructor(canvas, { reduced = false, lockQuality = null } = {}) {
    this.canvas = canvas; this.reduced = reduced;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    if (WASH.on) r.debug.onShaderError = () => { this.washBad = true; }; // 새 그림의 셰이더가 이 기기에서 안 되면 다음 장부터 예전 모습으로 그린다
    const gl = r.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : 'unknown';
    const coarse = matchMedia('(pointer: coarse)').matches;
    this.tier = lockQuality === 'high' ? 0 : lockQuality === 'low' ? 4 : (/SwiftShader|llvmpipe|Software/i.test(this.gpu) ? 3 : coarse ? 1 : 0); this.locked = !!lockQuality;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(0x000000, 10, 50);
    this.camera = new THREE.PerspectiveCamera(50, 1, .1, 400); this.scene.add(this.camera);
    this.cam = { pos: new THREE.Vector3(0, 3, 9), look: new THREE.Vector3(0, 1, 0), fov: 50, sway: 1 };
    this.sky = makeSky(); this.stars = makeStars(); this.scene.add(this.sky, this.stars);
    this.ridges = makeRidges([0, 0, 0]); this.scene.add(this.ridges);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2); this.sun.castShadow = true; this.scene.add(this.sun, this.sun.target);
    const sc2 = this.sun.shadow.camera; sc2.left = -11; sc2.right = 11; sc2.top = 11; sc2.bottom = -11; sc2.near = 1; sc2.far = 60; this.sun.shadow.bias = -.0012; this.sun.shadow.normalBias = .03;
    this.fill = new THREE.DirectionalLight(0xffe6c8, WASH.on ? .22 : .6); /* 보조 빛이 세면 그늘이 다 걷혀 납작해진다 */ this.scene.add(this.fill, this.fill.target);
    this.world = new THREE.Group(); this.scene.add(this.world);
    this.tweens = new Tweens(); if (reduced) this.tweens.speed = 100;
    this.actors = []; this.tickers = []; this.markers = []; this.lights = [];
    this.mood = moodFor('dusk'); this.tint = { color: C(0), amt: 0 };
    this.t = 0; this.frames = []; this.fps = 0; this.onFrame = null; this.running = false; this.paused = false; this.pointer = { x: 0, y: 0 };
    this.ray = new THREE.Raycaster(); this.tmp = new THREE.Vector3();
    this.applyTier(); this.resize(); this.applyMood(this.mood); onDraw(() => { if (PEN.on) { this.inkMood(); if (this.reduced) this.inkStep(0, true); } });
    addEventListener('resize', () => this.resize());
    addEventListener('pointermove', (e) => { this.pointer.x = (e.clientX / innerWidth) * 2 - 1; this.pointer.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; });
  }
  // 새 셰이더가 실패했을 때 한 번: 재질·하늘·별을 예전 것으로 바꾼다
  penFail() { penOff(); if (this.pen) { this.pen.dispose(); this.pen = null; } this.renderer.info.autoReset = true; this.scene.traverse((o) => { const m = o.material; if (m) for (const x of [].concat(m)) x.needsUpdate = true; }); this.sky.material.fragmentShader = SKY_WASH; this.sky.material.needsUpdate = true; this.applyMood(this.mood); } // 잉크 선이 안 되는 기기: 예전 그림으로 조용히 돌아간다
  // 고른 그림과 하늘 때를 셈의 값으로. 하늘은 뚝 바뀌지 않고 1초 남짓 번져 온다
  inkStep(dt, snap = false) { const w = this.inkWant; if (!w) return; const go = (u, v, s) => { const d = v - u.value; u.value = snap || Math.abs(d) < dt * s ? v : u.value + Math.sign(d) * dt * s; }; go(INKU.uWet, w.wet, 2.4); go(INKU.uDark, w.dark, .85); go(INKU.uStar, w.star, 1); }
  inkMood() { const n = nightOf(this.mood), v = drawValues(PEN.draw, n); this.inkWant = { ...v, star: Math.max(n, v.dark * .6) }; INKU.uMoon.value = n > .5 ? 1 : 0; skyPigments(this.mood); }
  /** 멈춰 있을 때 한 장만 다시 그린다(그림을 바꿨을 때) */
  /** 기기가 그림판을 거두어 가 새로 깔면(phone.js) 펜도 새 그림판에 다시 쥔다 */
  penReady() { if (this.pen && this.pen.r !== this.renderer) { try { this.pen.dispose(); } catch (_) { /* 사라진 그림판의 것 */ } this.pen = null; } if (!this.pen) this.pen = new Pen(this.renderer, WASH.u.uWashTex); }
  redraw() { this.inkStep(0, true); this.penReady(); this.pen.render(this.scene, this.camera, 0); }
  washFail() { this.washBad = false; if (PEN.on) return this.penFail(); if (!WASH.on) return; washOff([this.scene]); this.fill.intensity = .6; this.applyMood(this.mood); }
  washSize() { WASH.u.uPx.value = this.renderer.getPixelRatio(); WASH.u.uVH.value = this.renderer.getDrawingBufferSize(V2).y; }
  get portrait() { return this.w / this.h < .9; }
  applyTier() {
    const q = TIERS[this.tier]; this.renderer.setPixelRatio(q.pr >= 1 ? Math.min(devicePixelRatio || 1, q.pr) : q.pr);
    this.sun.castShadow = q.shadow > 0; if (q.shadow) { this.sun.shadow.mapSize.set(q.shadow, q.shadow); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    this.renderer.shadowMap.needsUpdate = true; this.washSize();
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.w = w; this.h = h;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.washSize(); if (this.onResize) this.onResize();
  }
  applyMood(m) {
    this.mood = m; const u = this.sky.userData.u;
    u.top.value.set(m.top); u.mid.value.set(m.mid); u.hor.value.set(m.hor); u.disc.value.set(m.disc); u.discDir.value.set(...m.discPos).normalize(); u.discSize.value = m.discSize;
    u.tint.value.copy(this.tint.color); u.tintAmt.value = this.tint.amt;
    const fog = C(m.fog).lerp(this.tint.color, this.tint.amt * .22); this.scene.fog.color.copy(fog); this.scene.fog.near = m.fogNear; this.scene.fog.far = m.fogFar; this.renderer.setClearColor(fog);
    if (PEN.on) { this.scene.fog.color.set(PAPER); this.scene.fog.near = 150; this.scene.fog.far = 400; this.renderer.setClearColor(PAPER); this.inkMood(); } // 먼 데는 재질이 종이로 옅어진다
    this.sun.color.set(m.sun).lerp(this.tint.color, this.tint.amt * .3); this.sun.intensity = m.sunI; this.sunDir = m.sunDir;
    this.hemi.color.set(m.hemiSky).lerp(this.tint.color, this.tint.amt * .35); this.hemi.groundColor.set(m.hemiGround); this.hemi.intensity = m.hemiI;
    const su = this.stars.material.uniforms; if (su && su.uOp) su.uOp.value = m.stars; else this.stars.material.opacity = m.stars; this.stars.visible = m.stars > .01 && !PEN.on; // 펜 그림의 별은 하늘이 그린다
    this.ridges.children.forEach((r, i) => r.material.color.set(m.ridge[i]).lerp(this.tint.color, this.tint.amt * .2)); this.ridges.visible = !PEN.on; this.ridges.scale.y = WASH.on ? (m.ridgeH ?? 1) : 1;
    u.uLayers.value = m.layers ?? 3; u.uSeed.value = m.seed ?? 0; // 하늘에 올린 물감의 겹
    const W = WASH.u; W.uShade.value.set(m.shade ?? SHADE0); W.uLight.value.set(m.light ?? 0xffffff).lerp(this.tint.color, this.tint.amt * .12); W.uLamp.value = m.lamp ?? LAMP0; W.uKey.value = Math.max(.2, m.sunI * LUM(this.sun.color)); // 그늘 물감, 고장의 빛, 등불의 힘, 해 밝기(그늘을 가르는 기준)
  }
  moodTo(m, dur = 1.6) { const a = this.mood; let bad = false; return this.tweens.run(dur, k => { if (bad) return; try { this.applyMood(mixMood(a, m, k)); } catch (e) { bad = true; console.warn('하늘 빛을 바꾸지 못함', e); } }); } // 하늘을 못 바꿔도 때는 끝까지 흐른다
  // 오행에 따라 장면의 빛과 색을 물들인다
  tintTo(element, amt = .5, dur = 1.4) { const c0 = this.tint.color.clone(), a0 = this.tint.amt, c1 = element ? C(ELEMENT_TINT[element] || 0xffffff) : c0; return this.tweens.run(dur, k => { this.tint.color.copy(c0).lerp(c1, k); this.tint.amt = lerp(a0, element ? amt : 0, k); this.applyMood(this.mood); }); }

  clear() {
    for (const o of [...this.world.children]) { this.world.remove(o); dispose(o); }
    this.actors = []; this.tickers = []; this.markers = []; this.lights = []; this.player = null; this.hooks = {};
  }
  rig(kind, { big = 1 } = {}) {
    const p = this.portrait; let r;
    if (kind === 'yard') r = p ? { pos: [0, 1.52, 3.15], look: [0, .9, -.2], fov: 50 } : { pos: [0, 1.4, 3.9], look: [0, .98, -.2], fov: 34 };
    else if (kind === 'yardAsk') r = p ? { pos: [0, 1.5, 3.15], look: [0, .8, -.2], fov: 50 } : { pos: [0, 1.4, 3.9], look: [.25, .95, -.2], fov: 34 };
    else if (kind === 'yardWide') r = p ? { pos: [1.2, 2.9, 8.6], look: [0, 1.5, -1.5], fov: 50 } : { pos: [1.8, 2.5, 9.5], look: [0, 1.4, -1.5], fov: 34 };
    else if (kind === 'pack') r = p ? { pos: [0, 1.7, 2.75], look: [0, .98, .1], fov: 50 } : { pos: [0, 1.6, 3.1], look: [0, .8, .1], fov: 34 };
    else if (kind === 'inn') r = p ? { pos: [0, 2.25, 6.5], look: [0, 1.2, -2.5], fov: 58 } : { pos: [0, 2.1, 8.4], look: [0, 1.25, -2], fov: 38 }; // 처마 밑에서 본다
    else if (kind === 'well') r = p ? { pos: [0, 4.3, 5.4], look: [0, .2, -.9], fov: 58 } : { pos: [0, 3.6, 6.2], look: [0, .3, -.6], fov: 38 };
    else { const k = 1 - (big - 1) * .6, zk = 1 - (big - 1) * .34; r = p ? { pos: [0, 3.5 * k, 6.9 * zk], look: [0, .95 + (big - 1) * 1.2, -2.5], fov: 58 } : { pos: [0, 3.6 * k, 9.5 * zk], look: [0, .7 + (big - 1) * 1.3, -2], fov: 38 }; }
    // 펜 그림: 사람은 작게, 하늘은 크게. 언덕 위의 문과 할아버지가 나란히 든다
    const Y = PEN.on && ({ yard: { pos: [.1, 2.5, 5.9], look: [0, 1.75, -1] }, yardAsk: { pos: [.1, 2.4, 5.9], look: [p ? 0 : .6, .95, -1] }, yardWide: { pos: [.4, 2.5, 7.0], look: [0, 2.3, -1.2] }, pack: { pos: [0, 1.95, 3.6], look: [0, 1.05, .1] } })[kind]; if (Y) r = { ...Y, fov: p ? 50 : 40 };
    return { pos: new THREE.Vector3(...r.pos), look: new THREE.Vector3(...r.look), fov: r.fov };
  }
  setCam(r) { this.camRun = null; /* 앞 장면에서 덜 끝난 눈의 움직임이 새로 잡은 눈을 끌고 가지 않게 */ this.cam.pos.copy(r.pos); this.cam.look.copy(r.look); this.cam.fov = r.fov; this.syncCam(0); }
  camTo(r, dur = 1.4, e = ease.io) { const p0 = this.cam.pos.clone(), l0 = this.cam.look.clone(), f0 = this.cam.fov, id = this.camRun = {}; return this.tweens.run(dur, k => { if (this.camRun !== id) return; /* 뒤에 온 움직임이 이긴다 */ this.cam.pos.lerpVectors(p0, r.pos, k); this.cam.look.lerpVectors(l0, r.look, k); this.cam.fov = lerp(f0, r.fov ?? f0, k); }, e); }
  syncCam(t) {
    const c = this.camera, s = this.reduced ? 0 : this.cam.sway;
    c.position.copy(this.cam.pos); c.position.x += Math.sin(t * .31) * .035 * s + this.pointer.x * .1 * s; c.position.y += Math.sin(t * .43) * .025 * s - this.pointer.y * .05 * s;
    if (c.fov !== this.cam.fov) { c.fov = this.cam.fov; c.updateProjectionMatrix(); }
    c.lookAt(this.cam.look); this.fill.position.copy(c.position).setY(c.position.y + 2); this.fill.target.position.copy(this.cam.look);
  }
  slots(rigv) {
    const cam = new THREE.PerspectiveCamera(rigv.fov, this.w / this.h, .1, 400); cam.position.copy(rigv.pos); cam.lookAt(rigv.look); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
    const out = {}, tbl = SLOT_NDC[this.portrait ? 'portrait' : 'landscape'], pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    for (const [k, [x, y]] of Object.entries(tbl)) { this.ray.setFromCamera(new THREE.Vector2(x, y), cam); const v = new THREE.Vector3(); if (!this.ray.ray.intersectPlane(pl, v) || v.distanceTo(rigv.pos) > 22) v.copy(this.ray.ray.origin).addScaledVector(this.ray.ray.direction, 18).setY(0); out[k] = v; }
    return out;
  }
  slotPos(name) { const S = this.S || {}; if (S[name]) return S[name]; const n = String(name || ''); const side = /left/.test(n) ? 'left' : /right/.test(n) ? 'right' : 'center', depth = /far|back/.test(n) ? 'far' : 'near'; return S[side + '_' + depth] || new THREE.Vector3(); }
  addLight(x, y, z, color, intensity = 6, dist = 8) { if (this.lights.length >= (this.tier >= 3 ? 2 : 4)) return null; const l = new THREE.PointLight(color, intensity, dist, 1.4); l.position.set(x, y, z); this.world.add(l); this.lights.push(l); l.userData.i0 = intensity; return l; }
  addActor(a) { this.actors.push(a); this.world.add(a.root); return a; }
  registerTicks(o) { o.traverse(x => { const u = x.userData; if (u.tick) this.tickers.push(u.tick); if (x.isSprite && !u.tick && !u.steam) { const o0 = x.material.opacity, ph = Math.random() * 9; x.material = x.material.clone(); this.tickers.push(t => { x.material.opacity = o0 * (.82 + .18 * Math.sin(t * 3.1 + ph) * Math.sin(t * 1.7 + ph * 2)); }); }
    if (u.steam) { const y0 = x.position.y; x.material = x.material.clone(); this.tickers.push(t => { const k = (t * .35) % 1; x.position.y = y0 + k * .5; x.material.opacity = .26 * Math.sin(k * Math.PI); x.scale.setScalar((x.scale.x > 0 ? .5 : .5) + k * .7); }); }
    if (u.flame) this.tickers.push(t => { x.scale.set(1 + Math.sin(t * 11) * .08, 1 + Math.sin(t * 13 + 1) * .14, 1 + Math.cos(t * 9) * .08); });
    if (u.wave) { const r0 = x.rotation.y; this.tickers.push(t => { x.rotation.y = r0 + Math.sin(t * 1.8 + x.position.x) * .25; }); }
    if (u.bob) { const y0 = x.position.y; this.tickers.push(t => { x.position.y = y0 + Math.sin(t * .9) * .04; x.rotation.z = Math.sin(t * .7) * .03; }); }
    if (u.swing) this.tickers.push(t => { x.rotation.z = Math.sin(t * 1.1) * .08; });
    if (u.float) { const y0 = x.position.y; this.tickers.push(t => { x.position.y = y0 + Math.sin(t * .8) * .12; x.rotation.z = Math.sin(t * .6) * .06; }); } });
  }

  // ---------- 장면 조립기 ----------
  // spec: { place, time, weather, cast[], props[], choices[] }  state: { companions[], items[], weather, time }
  buildScene(spec, state = {}, { rig = 'journey', age = 25, seed = 1, playerAt = null } = {}) {
    this.clear();
    const st = { companions: [], items: [], ...state };
    const big = rig === 'journey' && age <= 9 ? 1.55 : 1; this.big = big;
    const R = this.rig(rig === 'journey' && spec.place === 'inn' ? 'inn' : rig, { big }); this.baseRig = R; this.setCam(R);
    const S = this.S = this.slots(this.rig('journey', { big })); const rnd = rng(seed + (spec.place || '').length * 7);
    const staticG = new THREE.Group(), hooks = this.hooks = { seatY: {} }, self = this;
    const ctx = { S, big, rnd, hooks, spec, state: st,
      ground(c, p) { const g = ground(c, { patch: p }); self.world.add(g); },
      add(...os) { for (const o of os) staticG.add(o); },
      live(o) { self.world.add(o); self.registerTicks(o); return o; },
      liveGroup(g) { const b = bake(g); self.world.add(b); self.registerTicks(b); return b; },
      light(x, y, z, c, i, d) { return self.addLight(x, y, z, c, i, d); } };
    recipeFor(spec.place)(ctx);
    const baked = bake(staticG); this.world.add(baked); this.registerTicks(baked);
    // 하늘·날씨
    const weather = spec.weather || st.weather || 'clear', time = spec.time || st.time || 'night';
    const own = hooks.mood; this.applyMood(own ? { ...moodFor('day', weather), ...own } : moodFor(time, weather)); // 밝게 다시 지은 고장은 제 하늘빛을 가져온다
    if (!this.reduced) {
      if (weather === 'rain' || weather === 'snow') { const f = makeFall(weather, this.tier >= 3 ? 220 : 520); this.world.add(f); this.tickers.push(f.userData.tick); }
      if (weather === 'mist') { const m = makeMist(this.tier >= 3 ? 5 : 9, (!own && time === 'night') ? 0x9fb8dc : 0xe8ecf0, { opacity: .2 }); this.world.add(m); this.tickers.push(m.userData.tick); }
      const motes = makeMotes(this.tier >= 3 ? 16 : 34, { area: [12, 3.2, 12], center: [0, 1.6, -1], color: (!own && time === 'night') ? (weather === 'mist' ? 0xbfd8ff : 0xffdf9a) : 0xfff0c8, size: .08 }); this.world.add(motes); this.tickers.push(motes.userData.tick);
    }
    // 인물과 소품
    const used = {}, propsBySlot = {}, objs = {};
    for (const p of spec.props || []) (propsBySlot[p.slot] = propsBySlot[p.slot] || []).push(p);
    for (const c of spec.cast || []) {
      const a = castOf(spec.id, c); const p = this.slotPos(c.slot).clone(); used[c.slot] = (used[c.slot] || 0) + 1;
      if (c.pose === 'sit' && hooks.seatY[c.slot] == null && this.hooks.platform && this.hooks.platform[c.slot]) hooks.seatY[c.slot] = this.hooks.platform[c.slot];
      a.root.position.set(p.x, (c.pose === 'sit' || c.pose === 'sleep') ? (hooks.seatY[c.slot] || 0) : 0, p.z);
      a.face(0, S.home.z); this.addActor(a); a.spec = c; objs['cast:' + c.id] = a; this.applyLook(a.root, c.look, a);
    }
    for (const p of spec.props || []) {
      const o = (hooks.prop && hooks.prop(p)) || makeProp(p.kind), pos = this.slotPos(p.slot).clone(), n = used[p.slot] || 0; used[p.slot] = n + 1;
      if (n > 0) { const out = Math.sign(pos.x) || 1; pos.x += out * .85 * Math.ceil(n / 2) * (n % 2 ? 1 : -1) * (p.kind === 'table' ? .0 : 1); pos.z += p.kind === 'table' ? .62 : -.25; }
      o.position.set(pos.x, p.kind === 'table' ? (hooks.seatY[p.slot] || 0) : 0, pos.z); if (big > 1 && /pot|lantern|box|basket|cart/.test(p.kind)) o.scale.setScalar(big * .9);
      o.rotation.y = Math.atan2(-pos.x, S.home.z - pos.z) * .6; this.world.add(o); this.registerTicks(o); objs['prop:' + p.id] = o; o.userData.spec = p;
      this.applyLook(o, p.look);
      if (o.userData.light) { const L = o.userData.light; this.addLight(pos.x + L[0], L[1], pos.z + L[2], L[3], L[4], 7); }
    }
    this.objs = objs;
    // 나그네(등에 보따리), 가진 물건, 함께 온 이
    const pl = hero({ age }); /* 주인공은 cast.js의 hero() 하나로 짓는다 */ const home = playerAt || S.home; pl.root.position.set(home.x, 0, home.z); pl.root.rotation.y = PEN.on ? (home.x > .2 ? -.5 : .5) : Math.PI; /* 펜 선 그림에서는 이쪽으로 비스듬히 앉아 기다린다 */ if (hooks.heroK) pl.root.scale.setScalar(hooks.heroK); this.addActor(pl); this.player = pl; pl.items = [];
    this.dressPlayer(st.items);
    this.companions = [];
    (st.companions || []).forEach((cmp, i) => { const role = typeof cmp === 'string' ? cmp : (cmp.role || 'friend'); const a = npc(role, {}); a.root.position.set(home.x + sideOf(home.x, i), 0, home.z + .5 + i * .3); a.root.rotation.y = Math.PI; this.addActor(a); this.companions.push(a); });
    // 선택 대상의 자리
    const targets = new Map();
    for (const ch of spec.choices || []) {
      const tg = ch.target || { type: 'self' }; let pos, actor = null, obj = null;
      if (tg.type === 'cast' && objs['cast:' + tg.id]) { actor = objs['cast:' + tg.id]; pos = actor.root.position.clone(); }
      else if (tg.type === 'prop' && objs['prop:' + tg.id]) { obj = objs['prop:' + tg.id]; pos = obj.position.clone(); }
      else if (tg.type === 'self') pos = new THREE.Vector3(home.x + (this.portrait ? 1.05 : 1.5), 0, home.z - .35); // 나그네에게 가려지지 않게 곁에 둔다
      else { pos = this.slotPos(tg.slot).clone(); if (tg.type === 'path' && !hooks.noPath && !/bridge/.test(spec.place)) { const ps = pathStrip({ x: home.x, z: home.z - 1.6 }, { x: pos.x * 1.9, z: pos.z - 3 }, 1.1, 0xb8a888, pos.x * 10 + 3); this.world.add(ps); } }
      pos.y = 0; const mk = this.addMarker(pos, tg.type === 'self'); targets.set(ch.id, { pos, actor, obj, type: tg.type, marker: mk, choice: ch, h: actor && hooks.prop ? new THREE.Box3().setFromObject(actor.root).max.y + .12 : actor ? 1.75 * (actor.body ? actor.body.scale.y : 1) + (actor.root.position.y || 0) : obj ? Math.min(2.2, new THREE.Box3().setFromObject(obj).max.y + .25) : 1.2 });
    }
    this.targets = targets;
    this.sun.target.position.set(0, 0, -2); this.shadowDirty();
    return { targets, player: pl, S, hooks };
  }
  // 장면 자료의 look: 판타지를 입힌다(집채만 한 것, 떠 있는 것, 빛나는 것, 그림자)
  applyLook(o, look, actor) {
    if (!look) return;
    if (look === 'giant') { o.scale.multiplyScalar(actor ? 2.3 : 2.6); if (actor) o.position.z -= 1.2; }
    if (look === 'tiny') o.scale.multiplyScalar(.5);
    if (look === 'floating') { const y0 = o.position.y + .7, ph = o.position.x; this.tickers.push(t => { o.position.y = y0 + Math.sin(t * .9 + ph) * .14; o.rotation.y += .003; }); o.position.y = y0; }
    if (look === 'glowing') { const g = glow(0xfff0c0, 2.4, .5); g.position.y = .6; o.add(g); this.registerTicks(g); }
    if (look === 'shadow') { const m = new THREE.MeshBasicMaterial({ color: 0x141018, transparent: true, opacity: .55, fog: false }); o.traverse(x => { if (x.isMesh) x.material = m; }); }
  }
  dressPlayer(items = []) {
    const pl = this.player; if (!pl) return; for (const o of pl.items || []) o.parent && o.parent.remove(o); pl.items = []; pl.hold(null);
    if (pl.itemLight) { this.world.remove(pl.itemLight); const i = this.lights.indexOf(pl.itemLight); if (i >= 0) this.lights.splice(i, 1); pl.itemLight = null; }
    let n = 0;
    for (const it of items) {
      const kind = typeof it === 'string' ? it : (it.kind || it.id || 'bag');
      if (/lantern|lamp|torch/.test(kind) && !pl.held) { const l = makeProp('lantern').children[2].clone(true); sc(l, .7 / (pl.body.scale.x || 1)); pl.hold(l); l.position.set(0, -.22, .04); this.registerTicks(l); pl.itemLight = this.addLight(0, 1, 0, 0xffb060, 5, 6); pl.items.push(l); continue; }
      const o = makeProp(kind); const bb = new THREE.Box3().setFromObject(o), s = .2 / Math.max(.2, bb.max.y, bb.max.x - bb.min.x); o.scale.setScalar(s);
      o.position.set((n % 2 ? .2 : -.2), -.12 - Math.floor(n / 2) * .08, -.02); if (pl.bundle) pl.bundle.add(o); pl.items.push(o); n++;
    }
  }
  // 선택할 수 있는 곳을 알리는 신호: 모든 대상이 같은 빛, 같은 크기다.
  addMarker(pos, self = false) {
    const g = new THREE.Group(); g.position.copy(pos); g.position.y = .03;
    const ring = new THREE.Mesh(new THREE.RingGeometry(PEN.on ? .57 : .52, .6, 40), new THREE.MeshBasicMaterial({ color: PEN.on ? 0x4a4548 : 0xfff3d6, transparent: true, opacity: .5, depthWrite: false, fog: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2;
    const fill = new THREE.Mesh(new THREE.CircleGeometry(.52, 40), new THREE.MeshBasicMaterial({ color: 0xfff3d6, transparent: true, opacity: 0, depthWrite: false, fog: false })); fill.rotation.x = -Math.PI / 2; fill.position.y = -.005;
    const beam = glow(0xfff0cc, 1.1, .35); beam.position.y = .5;
    g.add(ring, fill, beam); g.renderOrder = 5; this.world.add(g);
    const mk = { g, ring, fill, beam, state: 'idle', k: 0, hold: 0, ph: this.markers.length * 1.3 };
    this.markers.push(mk); return mk;
  }
  shadowDirty() { const d = this.sunDir || [3, 6, 2]; this.sun.position.set(d[0], d[1], d[2]).normalize().multiplyScalar(26).add(this.sun.target.position); }
  project(v, out = {}) { this.tmp.copy(v); this.tmp.y += bendY(v.x, v.z); this.tmp.project(this.camera); out.x = (this.tmp.x * .5 + .5) * this.w; out.y = (-this.tmp.y * .5 + .5) * this.h; out.visible = this.tmp.z < 1 && this.tmp.z > -1; return out; }
  pick(clientX, clientY, objects) { const r = this.canvas.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera); return objects ? this.ray.intersectObjects(objects, true) : this.ray; }

  start() { if (this.running) return; this.running = true; let last = performance.now(); const loop = (now) => { if (!this.running) return; requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); const raw = now - last; last = now; if (this.paused || this.lost || document.hidden) return; this.frame(dt, raw); }; requestAnimationFrame(loop); }
  frame(dt, raw) {
    this.t += dt; const t = this.t, still = this.reduced;
    this.tweens.tick(dt);
    for (const a of this.actors) a.update(dt, t, still);
    if (!still) for (const f of this.tickers) f(t);
    if (this.player && this.player.itemLight) { const p = this.player.root.position; this.player.itemLight.position.set(p.x + .3, 1, p.z); }
    if (!still) for (const l of this.lights) l.intensity = l.userData.i0 * (.9 + .1 * Math.sin(t * 6.3 + l.position.x * 3) * Math.sin(t * 2.1 + l.position.z));
    for (const m of this.markers) {
      const tgt = m.state === 'focus' ? 1 : m.state === 'chosen' ? 1.3 : m.state === 'faded' ? -1 : 0; m.k = lerp(m.k, tgt, Math.min(1, dt * 9));
      const pulse = still ? .5 : .5 + .5 * Math.sin(t * 2.2 + m.ph), s = 1 + m.k * .22 + pulse * .05 * (1 - Math.abs(m.k));
      m.ring.scale.setScalar(s); m.ring.material.opacity = clamp(.34 + pulse * .2 + m.k * .45); m.fill.material.opacity = clamp(m.k * .14 + m.hold * .5); m.fill.scale.setScalar(m.hold > 0 ? m.hold : s);
      m.beam.material.opacity = clamp(.22 + pulse * .12 + m.k * .3); m.beam.position.y = .5 + (still ? 0 : Math.sin(t * 1.4 + m.ph) * .08); m.g.visible = m.k > -.95;
    }
    this.syncCam(t); if (this.onFrame) this.onFrame(dt, t);
    if (PEN.on) { this.inkStep(dt, still); this.penReady(); this.pen.samples = this.tier > 2 ? 0 : 4; if (!this.pen.render(this.scene, this.camera, still ? 0 : Math.floor(t * 1.6) % 3)) { this.penFail(); this.renderer.render(this.scene, this.camera); } } else this.renderer.render(this.scene, this.camera); if (this.washBad) this.washFail();
    // 화질 자동 조절: 느리면 한 단계씩 낮춘다
    if (raw > 0 && raw < 500) { this.frames.push(raw); if (this.frames.length >= 60) { const avg = this.frames.reduce((a, b) => a + b, 0) / this.frames.length; this.fps = 1000 / avg; this.frames = []; this.fpsLog = (this.fpsLog || []).concat([Math.round(this.fps * 10) / 10]).slice(-40); if (!this.locked && avg > 34 && this.tier < TIERS.length - 1) { this.tier++; this.applyTier(); this.resize(); } } }
  }
}
