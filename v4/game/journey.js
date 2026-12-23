// 여정: 갈림길에서 행동으로 고르고, 우물에서 어린 날을 떠올리고, 동트는 고개에서 이름을 받는다.
import { THREE, glow, lerp, clamp, ease, canvasTex, FONT_SERIF, at, sc } from './kit.js';
import { moodFor, mixMood } from './stage.js';
import { makePerson } from './people.js';
import { makeMemoryStone, makeEnvelope } from './props.js';
import { STORY } from './story.js';
import { $, esc } from './ui.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const AGE_KO = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두', '열세', '열네', '열다섯', '열여섯', '열일곱', '열여덟', '열아홉', '스무'];
const ageText = (n) => (AGE_KO[n] ? `${AGE_KO[n]} 살 무렵` : `${n}살 무렵`);

export class Journey {
  constructor(app) { this.app = app; this.stage = app.stage; this.ui = app.ui; this.P = app.engines.persona; this.firstChoice = true; }

  hud(scene, R, { onUndo, dots = true } = {}) {
    const { app, ui } = this, s = app.session.state || {}, canUndo = ((app.session.history || []).length) > 0 || !!onUndo;
    ui.setHud([{ icon: 'pause', label: '멈춤', on: () => app.pauseMenu() }, { icon: 'undo', label: '한 걸음 되돌리기', disabled: !canUndo, on: onUndo || (() => {}) }, 'sp', { where: R.name }, 'sp', dots && s.total ? { dots: s.total, at: s.step || 0, label: `${s.total}곳 가운데 ${(s.step || 0) + 1}번째` } : 'sp']);
  }
  async run() {
    const { app, ui, P } = this; let lastRegion = null;
    if (!app.session) app.session = P.createSession({ seed: app.seed, plan: app.engines.plan || STORY.plan, untilAge: app.untilAge });
    for (;;) {
      const scene = P.nextScene(app.session); if (!scene) break;
      const R = STORY.regions[scene.region] || { name: scene.region || '길', stage: '', age: 25 };
      await ui.fade(true); ui.clear();
      if (scene.region !== lastRegion && scene.kind !== 'recall') { lastRegion = scene.region; await ui.titleCard(R.name, R.stage); }
      const out = (scene.kind === 'recall' || scene.kind === 'memory') ? await this.recall(scene, R) : await this.choice(scene, R);
      if (out === 'undo') { app.session = P.undo(app.session); lastRegion = null; }
      if (out === 'home') return 'home';
    }
    await ui.fade(true); ui.clear();
    return 'done';
  }

  // ---------- 갈림길 ----------
  async choice(scene, R) {
    const { app, ui, stage: st, P } = this, T = st.tweens;
    const b = st.buildScene(scene, app.session.state, { age: R.age, seed: app.seed + scene.id.length });
    this.dress(scene, b);
    const pl = st.player, home = b.S.home; pl.root.position.set(home.x, 0, home.z + 2.6);
    st.companions.forEach((c, i) => { c.root.position.z += 2.6; c.walkTo(home.x + (i % 2 ? .9 : -.9), home.z + .6 + i * .3, { speed: 1.5 }); });
    let undo = null; const picked = new Promise(res => { undo = () => res({ undo: true }); this._pick = res; });
    this.hud(scene, R, { onUndo: app.session.state.step > 0 ? undo : null });
    ui.fade(false); await pl.walkTo(home.x, home.z, { speed: 1.6 });
    ui.caption(scene.caption, { coach: this.firstChoice ? STORY.coach : '' });
    const btns = this.targetButtons(scene, b);
    const r = await picked; btns.remove(); this._pick = null;
    if (r.undo) return 'undo';
    this.firstChoice = false; ui.caption('');
    ui.setHud([{ icon: 'pause', label: '멈춤', on: () => app.pauseMenu() }, 'sp', { where: R.name }, 'sp']);
    const ch = r.choice; for (const [id, t] of b.targets) t.marker.state = id === ch.id ? 'chosen' : 'faded';
    app.audio.chime(2);
    await this.act(scene, ch, b);
    app.session = P.applyChoice(app.session, scene.id, ch.id);
    st.dressPlayer(app.session.state.items);
    const cq = ch.consequence || {}; if (cq.caption) await ui.captionWait(cq.caption);
    return 'ok';
  }
  // 고장마다 입히는 판타지
  dress(scene, b) {
    const st = this.stage, hooks = b.hooks;
    if (hooks.shadowWall) { // 주막: 그림자가 주인과 다르게 움직인다
      const black = new THREE.MeshBasicMaterial({ color: 0x1a1208, transparent: true, opacity: .3, fog: false, depthWrite: false });
      for (const a of st.actors.slice()) { if (!a.spec || a.animal) continue; const sh = makePerson(a.role, { pose: 'stand' }); sh.root.traverse(o => { if (o.isMesh) { o.material = black; o.castShadow = false; } if (o.isSprite) o.visible = false; });
        sh.root.scale.set(1.9, 1.9, .02); sh.root.position.set(a.root.position.x + .7, 0, hooks.shadowWall.z + .02); sh.pose = 'wave'; sh.shadowOf = a; st.addActor(sh);
        st.tickers.push(t => { sh.pose = Math.sin(t * .35) > 0 ? 'wave' : 'work'; sh.lookY = Math.sin(t * .6) * .6; }); }
    }
    if (hooks.planks) st.tickers.push(() => { const pz = st.player.root.position.z, base = hooks.planks[0].parent; for (const p of hooks.planks) { const wz = base.position.z + p.position.z, on = pz < wz + 1.25 || p.userData.on; if (on && p.material.opacity < 1) { p.userData.on = true; p.material.opacity = Math.min(1, p.material.opacity + .09); p.position.y = lerp(p.position.y, p.userData.y0, .2); if (p.material.opacity > .5 && !p.userData.rang) { p.userData.rang = true; this.app.audio.tick(); } } } });
  }
  // 눌러서 고르는 자리. 진짜 단추라서 키보드와 화면낭독기로도 고를 수 있다.
  targetButtons(scene, b) {
    const { ui, stage: st } = this, wrap = $('div'); wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', '할 수 있는 일'); ui.layer.append(wrap);
    wrap.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    const els = []; let focus = null, hold = null; const pos = {}, tmp = new THREE.Vector3();
    const preview = (id) => { if (focus === id) return; focus = id; for (const e of els) e.el.classList.toggle('focus', e.id === id); for (const [k, t] of b.targets) t.marker.state = k === id ? 'focus' : 'idle'; const t = b.targets.get(id); if (t) { st.player.lookAt(V(t.pos.x, 1, t.pos.z)); if (t.actor) t.actor.lookAt(st.player.root.position.clone().setY(1.2)); this.app.audio.tick(); if (navigator.vibrate) try { navigator.vibrate(8); } catch (_) {} } };
    const commit = (ch) => { if (this._pick) { if (navigator.vibrate) try { navigator.vibrate(18); } catch (_) {} this._pick({ choice: ch }); } };
    for (const ch of scene.choices || []) {
      const t = b.targets.get(ch.id); if (!t) continue;
      const el = $('button', 'tgt', `<span class="hint">${esc(ch.hint || '')}<em>한 번 더 누르면 간다</em></span>`); el.type = 'button'; el.style.pointerEvents = 'auto'; el.setAttribute('aria-label', ch.label || ch.hint || '고르기');
      el.addEventListener('pointerdown', (e) => { const was = focus === ch.id; preview(ch.id); hold = { id: ch.id, t: 0, was, ch, type: e.pointerType }; e.preventDefault(); });
      const up = () => { if (!hold || hold.id !== ch.id) return; const h = hold; hold = null; t.marker.hold = 0; if (h.type === 'mouse' || h.was) commit(ch); };
      el.addEventListener('pointerup', up); el.addEventListener('pointerleave', () => { if (hold && hold.id === ch.id) { hold = null; t.marker.hold = 0; } });
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') preview(ch.id); });
      el.addEventListener('focus', () => preview(ch.id));
      el.addEventListener('click', (e) => { if (!e.pointerType && e.detail === 0) commit(ch); }); // 키보드·화면 읽기 도구로 누른 경우만
      wrap.append(el); els.push({ el, id: ch.id, t });
    }
    const frame = (dt) => {
      for (const e of els) { tmp.copy(e.t.pos); tmp.y = e.t.h * .5; const p = st.project(tmp, pos); e.el.style.transform = `translate(${Math.round(p.x)}px,${Math.round(p.y)}px)`; }
      if (hold) { hold.t += dt; const t = b.targets.get(hold.id); t.marker.hold = clamp(hold.t / .6); if (hold.t >= .6) { const ch = hold.ch; hold = null; commit(ch); } }
    };
    st.onFrame = frame; frame(0);
    return { remove: () => { st.onFrame = null; wrap.remove(); } };
  }
  // 고른 뒤의 연기. 어느 쪽이든 같은 길이와 같은 정성으로.
  async act(scene, ch, b) {
    const { app, ui, stage: st } = this, T = st.tweens, pl = st.player, t = b.targets.get(ch.id), tp = t.pos, R0 = st.baseRig, sets = (ch.consequence && ch.consequence.sets) || {};
    pl.lookAt(null);
    const dir = V(tp.x - pl.root.position.x, 0, tp.z - pl.root.position.z); const dist = dir.length() || 1; dir.normalize();
    const cam2 = { pos: R0.pos.clone().lerp(V(tp.x * .6, R0.pos.y * .62, tp.z + 5.6), .42), look: R0.look.clone().lerp(V(tp.x, .9, tp.z), .7), fov: R0.fov };
    st.camTo(cam2, 2.6, ease.io);
    const follow = (x, z) => st.companions.forEach((c, i) => c.walkTo(x + (i % 2 ? .8 : -.8), z + 1.1 + i * .3, { speed: 1.4 }));
    const type = t.type, action = ch.action;
    if (type === 'path' && b.hooks.planks && Math.abs(tp.x) < 1) {
      // 디딜 때마다 한 칸씩 생기는 다리
      const z0 = b.hooks.planks[0].parent.position.z; follow(tp.x, z0 + 1.6);
      await pl.walkTo(tp.x, z0 + .2, { speed: 1.5 }); pl.crouch = .35; await ui.sleep(500); pl.crouch = 0;
      const zEnd = z0 - 7.2; st.camTo({ pos: cam2.pos.clone().add(V(0, -.3, -4.6)), look: V(tp.x, .9, zEnd - 1), fov: R0.fov }, 5.2, ease.lin);
      const lift = () => { const k = clamp((z0 - pl.root.position.z) / 11); pl.root.position.y = pl.root.position.z < z0 ? .34 + Math.sin(k * Math.PI) * .28 : 0; }; st.tickers.push(lift);
      await pl.walkTo(tp.x, zEnd, { speed: 1.35 });
    } else if (type === 'path') {
      follow(tp.x, tp.z); await pl.walkTo(tp.x, tp.z, { speed: 1.5 }); pl.look = null;
      const far = V(tp.x + dir.x * 4, 0, tp.z + dir.z * 4 - 1.5); follow(far.x, far.z + 1); pl.lookAt(V(far.x, 1.2, far.z)); await ui.sleep(450); pl.lookAt(null);
      await pl.walkTo(far.x, far.z, { speed: 1.35 });
    } else if (type === 'cast' && t.actor) {
      const a = t.actor; follow(tp.x - dir.x * 1.8, tp.z - dir.z * 1.8);
      await pl.walkTo(tp.x, tp.z, { speed: 1.5, stop: 1.15 });
      a.lookAt(pl.root.position.clone().setY(1.3)); pl.lookAt(a.root.position.clone().setY(1.3 + a.root.position.y)); a.wave = 1; await ui.sleep(500); pl.bow = .5; await ui.sleep(450); pl.bow = 0; a.wave = 0;
      a.say(true); await ui.sleep(700); a.say(false); pl.say(true); await ui.sleep(700); pl.say(false);
      if (sets.companion && a.setPose) { a.setPose('stand'); a.root.position.y = 0; a.look = null; st.companions.push(a); }
    } else if (action === 'wait' || type === 'self') {
      const seat = t.obj && /bench/.test(t.obj.userData.kind || '');
      if (type !== 'self') await pl.walkTo(tp.x + (seat ? 0 : -dir.x * .7), tp.z + (seat ? .15 : -dir.z * .7), { speed: 1.5 });
      pl.root.rotation.y = Math.PI * (seat ? 0 : 1); pl.setPose('sit'); pl.root.position.y = seat ? .36 : 0;
      const m0 = st.mood; await st.moodTo(mixMood(m0, moodFor('night', 'mist'), .25), 1.2); await ui.sleep(500); await st.moodTo(m0, .9);
    } else {
      // 물건: 다가가 몸을 낮추고 살핀다. 얻는 것이 있으면 보따리로 들어온다.
      await pl.walkTo(tp.x, tp.z, { speed: 1.5, stop: .95 }); follow(tp.x - dir.x * 2, tp.z - dir.z * 2);
      pl.lookAt(V(tp.x, .8, tp.z)); pl.reach = 1; if (action === 'pick' || action === 'give') pl.crouch = .5; await ui.sleep(750);
      if (t.obj && (action === 'pick' || (sets.item && action !== 'walk'))) { const o = t.obj, p0 = o.position.clone(), s0 = o.scale.x; await T.run(.7, k => { o.position.lerpVectors(p0, pl.root.position.clone().setY(1.0 * pl.body.scale.y), k); o.position.y += Math.sin(k * Math.PI) * .5; o.scale.setScalar(s0 * (1 - k * .9)); }, ease.io); o.visible = false; }
      else if (t.obj) { const g = glow(0xfff0cc, 2.2, 0); g.position.copy(tp).setY(1.1); st.world.add(g); await T.run(.9, k => { g.material.opacity = Math.sin(k * Math.PI) * .7; }); st.world.remove(g); }
      pl.reach = 0; pl.crouch = 0; await ui.sleep(250);
    }
    if (sets.item) app.audio.chime(5);
  }

  // ---------- 회상 이야기: 우물에 비친 어린 날 ----------
  async recall(scene, R) {
    const { app, ui, stage: st, P } = this, T = st.tweens, M = STORY.memory;
    const b = st.buildScene({ ...scene, place: 'well', time: 'night', weather: 'clear', props: [], cast: [], choices: [] }, { ...app.session.state, weather: 'clear', time: 'night' }, { age: R.age, seed: app.seed + 5 });
    const wp = b.hooks.wellPos || V(0, .5, -3), P0 = st.portrait;
    st.setCam({ pos: wp.clone().add(P0 ? V(0, 5.0, 5.3) : V(0, 3.6, 5.6)), look: wp.clone().add(P0 ? V(0, -.3, .2) : V(0, -.1, -.4)), fov: P0 ? 58 : 38 }); st.baseRig = { pos: st.cam.pos.clone(), look: st.cam.look.clone(), fov: st.cam.fov };
    const pl = st.player; pl.root.position.set(wp.x - (P0 ? 1.0 : 2.0), 0, wp.z + (P0 ? 1.8 : .9)); pl.face(wp.x, wp.z); pl.lookAt(wp.clone()); st.companions.forEach(c => { c.root.visible = false; });
    // 수면 그림
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const water = b.hooks.water; if (water) { water.material.map = tex; water.material.needsUpdate = true; }
    const ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0xdff0ff, transparent: true, opacity: 0, fog: false, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.copy(wp).setY(wp.y + .02); st.world.add(ring);
    const ripple = () => { app.audio.drop(); return T.run(1.1, k => { ring.scale.setScalar(.1 + k * 1.15); ring.material.opacity = (1 - k) * .7; }, ease.out); };
    const paint = (key, label) => { drawWater(cv, key, label); tex.needsUpdate = true; };
    paint('still');
    const box = $('div', 'recall'); ui.layer.append(box); box.style.pointerEvents = 'auto';
    const done = () => { box.remove(); st.world.remove(ring); };
    const hudFor = (onUndo) => this.hud(scene, { name: (scene.recall && scene.recall.title) || R.name }, { onUndo, dots: false });
    hudFor(() => {}); await ui.fade(false);
    const rec = scene.recall || { intro: [scene.caption], items: [] };
    // 여는 글
    if (!this.recallSeen) { this.recallSeen = true; box.innerHTML = `<div class="rq"><p class="rt"></p></div>`; const rt = box.querySelector('.rt'); for (const line of [...new Set([scene.caption].concat(rec.intro || []).filter(Boolean))]) { await this.type(rt, line, box); await this.tapOrWait(box, 1500 + line.length * 60); } }
    let result = 'ok';
    for (;;) {
      const item = P.nextItem ? P.nextItem(app.session, scene.id) : null; if (!item) break;
      const WK = ['play', 'alone', 'alley', 'homework'], WM = { rain_break: 'rain', new_seat: 'homework', new_game: 'play', broken_pencil: 'tear', borrow_again: 'tear', way_home: 'alley', alley: 'alley', late_play: 'play', shadow: 'alone', last_day: 'homework', shell: 'alone' }, wkey = item.memory ? 'stones' : (item.scene || WM[item.id] || WK[((item.index || 1) - 1) % WK.length]);
      paint(wkey);
      st.camTo(item.memory ? { pos: wp.clone().add(P0 ? V(0, 5.9, 6.4) : V(0, 4.9, 7.0)), look: wp.clone().add(P0 ? V(0, -.3, 1.25) : V(0, -.1, 1.5)), fov: st.baseRig.fov } : st.baseRig, .8, ease.io);
      const ans = await new Promise(async (res) => {
        hudFor(() => res({ undo: true }));
        if (item.memory) return this.memoryItem(scene, item, b, box, wp, paint, ripple, res);
        box.innerHTML = `<div class="rq"><p class="rt" tabindex="-1"></p></div><div class="slips" role="group" aria-label="떠오르는 답"></div><div class="rsmall"><button type="button" data-a="unknown">${esc(M.unknown)}</button><button type="button" data-a="skip">넘어가기</button></div>`;
        const rt = box.querySelector('.rt'), sl = box.querySelector('.slips');
        box.querySelectorAll('.rsmall button').forEach(bn => bn.onclick = () => res({ answer: bn.dataset.a }));
        await this.type(rt, item.text, box);
        item.answers.forEach((a, i) => { const bn = $('button', 'slip', esc(a.text)); bn.type = 'button'; bn.style.setProperty('--r', ((i % 2 ? 1 : -1) * (.5 + i * .25)) + 'deg'); bn.style.transitionDelay = (i * 90) + 'ms'; bn.onclick = () => { bn.classList.add('sent'); res({ answer: a.id }); }; sl.append(bn); });
        requestAnimationFrame(() => sl.classList.add('on'));
      });
      if (this._memClean) { this._memClean(); this._memClean = null; }
      if (ans.undo) { const before = app.session; app.session = P.undo(app.session); const ns = P.nextScene(app.session); if (!ns || ns.id !== scene.id) { app.session = before; result = 'undo'; break; } continue; }
      box.querySelectorAll('button').forEach(bn => { bn.disabled = true; });
      app.session = P.answerItem(app.session, scene.id, item.id, ans.answer);
      await ripple(); if (ans.after) { box.innerHTML = ''; await ui.captionWait(ans.after, 1800); }
    }
    done(); return result;
  }
  async type(el, text, tapArea) {
    const ui = this.ui; ui.announce(text); el.textContent = '';
    if (ui.reduced) { el.textContent = text; return; }
    let skip = false; const hurry = () => { skip = true; }; tapArea.addEventListener('pointerdown', hurry, { once: true });
    for (const c of [...text]) { if (skip) break; el.textContent += c; await new Promise(r => setTimeout(r, 30)); }
    el.textContent = text; tapArea.removeEventListener('pointerdown', hurry);
  }
  tapOrWait(el, ms) { return new Promise(res => { let d = false; const fin = () => { if (d) return; d = true; el.removeEventListener('pointerdown', fin); removeEventListener('keydown', fin); res(); }; setTimeout(() => { el.addEventListener('pointerdown', fin); addEventListener('keydown', fin); }, 200); setTimeout(fin, this.ui.reduced ? 400 : ms); }); }
  // 회상의 마지막 물음: 그 무렵 있었던 일을 돌로 놓는다
  memoryItem(scene, item, b, box, wp, paint, ripple, res) {
    const { ui, stage: st, app } = this, M = STORY.memory, T = st.tweens, ages = (item.memory && item.memory.ages) || [scene.ageFrom ?? 4, scene.ageTo ?? 12], lo = Math.max(3, ages[0]), hi = Math.max(lo, Math.min(ages[1], app.untilAge ?? ages[1]));
    const placed = []; let sel = null, age = Math.round((lo + hi) / 2);
    const kinds = Object.keys(M.kinds), stones = {}, tmp = new THREE.Vector3(), pos = {}, P0 = st.portrait;
    kinds.forEach((k, i) => { const m = makeMemoryStone(k), col = i % 3, row = Math.floor(i / 3), sp = P0 ? .98 : 1.25; if (P0) m.position.set(wp.x + (col - 1) * sp, .09, wp.z + 1.75 + row * .95); else m.position.set(wp.x + (i - 2.5) * 1.05, .09, wp.z + 1.9); m.scale.setScalar(1.5); m.castShadow = true; st.world.add(m); stones[k] = m; m.userData.home = m.position.clone(); });
    box.innerHTML = `<div class="rq"><p class="rt"></p></div><div class="stones" role="group" aria-label="있었던 일"></div><div class="rbar"></div>`;
    const rt = box.querySelector('.rt'), wrap = box.querySelector('.stones'), bar = box.querySelector('.rbar'), els = [];
    this.type(rt, item.text || M.pick, box);
    this._memClean = () => { st.onFrame = null; for (const m of Object.values(stones)) st.world.remove(m); };
    const finish = (answer, after) => res({ answer, after });
    const render = () => {
      for (const e of els) e.el.setAttribute('aria-pressed', String(sel === e.k));
      for (const [k, m] of Object.entries(stones)) if (!m.userData.sunk) m.position.y = sel === k ? .5 : .09;
      if (sel) {
        bar.innerHTML = `<div class="age-box"><output>${esc(ageText(age))}</output><label class="sr" for="mem-age">${esc(M.age)}</label><input id="mem-age" type="range" min="${lo}" max="${hi}" step="1" value="${age}"></div><div class="row"><button type="button" class="go">${esc(M.place)}</button></div>`;
        const inp = bar.querySelector('input'), out = bar.querySelector('output'); paint('stones', ageText(age));
        inp.oninput = () => { age = +inp.value; out.textContent = ageText(age); paint('stones', ageText(age)); };
        bar.querySelector('.go').onclick = async () => { const k = sel, m = stones[k]; sel = null; m.userData.sunk = true; placed.push({ kind: k, ageFrom: Math.max(lo, age - 1), ageTo: Math.min(hi, age + 1) }); const p0 = m.position.clone(), ang = placed.length * 1.1; await T.run(.7, t => { m.position.lerpVectors(p0, V(wp.x + Math.cos(ang) * .6, wp.y, wp.z + Math.sin(ang) * .5), t); m.position.y += Math.sin(t * Math.PI) * 1.1; }, ease.io); ripple(); paint('stones'); const n = makeMemoryStone(k); n.scale.setScalar(1.5); n.position.copy(m.userData.home); st.world.add(n); n.castShadow = true; stones[k + placed.length] = m; stones[k] = n; n.userData.home = m.userData.home; ui.announce(`${M.kinds[k]}, ${ageText(age)}에 놓았다`); render(); };
      } else {
        bar.innerHTML = `${placed.length ? `<div class="row"><button type="button" class="go" data-a="done">${esc(M.done)}</button></div>` : ''}<div class="row eq">${placed.length ? '' : `<button type="button" class="chip ghost" data-a="none">${esc(M.none)}</button>`}<button type="button" class="chip ghost" data-a="unknown">${esc(M.unknown)}</button><button type="button" class="chip ghost" data-a="skip">${esc(M.skip)}</button></div>`;
        bar.querySelectorAll('[data-a]').forEach(bn => bn.onclick = () => { const a = bn.dataset.a; if (a === 'done') finish(placed, M.after.stones); else if (a === 'none') finish(placed.length ? placed : [{ kind: 'none', ageFrom: lo, ageTo: hi }], placed.length ? M.after.stones : M.after.none); else finish(placed.length ? placed : a, M.after[a]); });
        paint('stones');
      }
    };
    kinds.forEach(k => { const el = $('button', 'stone-b', `<span>${esc(M.kinds[k])}</span>`); el.type = 'button'; el.setAttribute('aria-pressed', 'false'); el.onclick = () => { sel = sel === k ? null : k; app.audio.tick(); render(); }; wrap.append(el); els.push({ el, k }); });
    st.onFrame = () => { for (const e of els) { const m = stones[e.k]; tmp.copy(m.userData.home); const p = st.project(tmp, pos); e.el.style.transform = `translate(${Math.round(p.x)}px,${Math.round(p.y)}px)`; } };
    st.onFrame(); render();
  }

  // ---------- 끝: 동트는 고개 ----------
  async dawn() {
    const { app, ui, stage: st } = this, T = st.tweens, D = STORY.dawn, R = STORY.regions.dawn, E = app.engines;
    const spec = { place: 'dawn_pass', time: 'dawn', weather: 'clear', cast: [{ id: 'elder', role: 'elder', slot: 'center_far', pose: 'stand' }], props: [], choices: [] };
    await ui.fade(true); ui.clear(); await ui.titleCard(R.name, R.stage);
    const b = st.buildScene(spec, app.session.state, { age: R.age, seed: app.seed + 9 });
    const elder = st.objs['cast:elder'], pl = st.player, home = b.S.home; elder.root.rotation.y = 0;
    st.applyMood(mixMood(moodFor('night'), moodFor('dawn'), .25)); pl.root.position.set(home.x, 0, home.z + 2.5);
    ui.setHud([{ icon: 'pause', label: '멈춤', on: () => app.pauseMenu() }, 'sp', { where: R.name }, 'sp', { icon: 'skip', text: '건너뛰기', label: '끝 장면 건너뛰기', on: () => { ui.fast = true; T.speed = 100; T.flush(); if (ui._advance) ui._advance(); } }]);
    ui.fade(false, { ms: 1200 }); st.moodTo(moodFor('dawn'), app.reduced ? 0 : 7);
    ui.caption(D.caption);
    const ep = elder.root.position; elder.lookAt(V(home.x, 1.3, home.z)); elder.wave = 1;
    st.camTo({ pos: V(ep.x + 1.5, 1.9, ep.z + 5.4), look: V(ep.x - .25, 1.3, ep.z), fov: st.baseRig.fov }, 5);
    st.companions.forEach((c, i) => c.walkTo(ep.x + (i % 2 ? 1.6 : -1.6), ep.z + 2.6, { speed: 1 }));
    await pl.walkTo(ep.x - 1.05, ep.z + 1.45, { speed: .95, stop: .1 }); pl.face(ep.x, ep.z); elder.wave = 0; pl.lookAt(V(ep.x, 1.4, ep.z)); elder.lookAt(pl.root.position.clone().setY(1.3)); ui.caption('');
    // 봉투를 연다: 기억을 듣기 전에 짚어 둔 것과 견준다
    const mem = safe(() => E.persona.memories(app.session), []); app.memories = mem; const asked = this.askedRange();
    const fc = (app.forecast || []), inAsk = fc.filter(f => f.ageFrom <= asked.to), later = fc.filter(f => f.ageFrom > asked.to);
    app.memories = mem; app.compare = safe(() => E.saju.comparePeriods(inAsk, Array.isArray(mem) ? mem : [], { untilAge: Math.min(app.untilAge, asked.to) }), { items: [], hits: 0, misses: 0, unforeseen: 0, chance: null, text: '' }); app.compare.later = later; app.compare.asked = asked; app.compare.answered = Array.isArray(mem) && mem.length > 0;
    await ui.say(D.openLine, { actor: elder });
    if (!ui.fast) { const env = makeEnvelope(); env.position.set(ep.x, 1.25, ep.z + .6); env.rotation.x = 1.1; env.scale.setScalar(.01); st.world.add(env); elder.reach = 1; await T.run(.6, k => env.scale.setScalar(k * 1.6), ease.back); await ui.sleep(300); await this.letter(app.compare, fc); st.world.remove(env); elder.reach = 0; }
    // 이름
    app.persona = safe(() => E.persona.result(app.session), null); app.fusion = safe(() => E.fusion.fuse(app.saju, app.persona), null) || { title: '고개를 넘은 나그네', sameness: [], difference: [], advice: [], cards: [], elderLines: [] };
    const lines = (app.fusion.elderLines || []).slice(0, 5);
    await ui.say(lines.slice(0, -1), { actor: elder });
    st.camTo({ pos: V(ep.x + .9, 1.6, ep.z + 4.9), look: V(ep.x - .4, 1.35, ep.z), fov: st.baseRig.fov }, 2.4); st.tintTo(null, 0, 2);
    const card = $('div', 'name-card', `<small>${esc(D.name)}</small><h2>${esc(app.fusion.title)}</h2>`); ui.root.append(card);
    if (lines.length) await ui.say(lines.slice(-1), { actor: elder }); ui.hush(); app.audio.chime(7);
    await ui.sleep(400); card.classList.add('on'); ui.announce(`${D.name}: ${app.fusion.title}`);
    ui.fast = false; T.speed = app.reduced ? 100 : 1;
    await new Promise(res => ui.setBar([[{ kind: 'go', text: D.toResult, on: res }]], {}));
    card.remove(); ui.clear();
  }
  askedRange() { let to = 0; for (const m of (this.app.memories || [])) to = Math.max(to, m.askedTo || m.ageTo || 0); return { from: 3, to: Math.max(to, 12) }; }
  letter(cmp, forecast) {
    const { ui } = this, KM = STORY.memory.kinds;
    return new Promise(res => {
      const bg = $('div', 'sheet-bg on'), el = $('div', 'letter'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '봉투에 적혀 있던 것');
      const badge = { hit: ['겹침', 'hit'], miss: ['빗나감', 'miss'], unforeseen: ['못 짚음', 'unf'], unknown: ['못 들음', ''], quiet: ['고요', ''] };
      const fById = Object.fromEntries(forecast.map(f => [f.id, f]));
      let rows = '';
      for (const it of cmp.items || []) { const bd = badge[it.type] || ['', '']; const f = fById[it.forecastId]; const mm = (it.memories || []).filter(m => m.kind !== 'none').map(m => KM[m.kind] || m.kind).join(', '); const body = f ? esc(f.line) + (mm ? ` <em>— 들려준 기억: ${esc(mm)}</em>` : '') : `${it.ageFrom}~${it.ageTo}살 무렵: ${esc(mm || '별일 없었다')}`; rows += `<li><b class="${bd[1]}">${bd[0]}</b><span>${body}</span></li>`; }
      if ((cmp.later || []).length) rows += `<li><b>아직</b><span>뒤의 ${cmp.later.length}곳은 아직 묻지 않은 나이라 펴 보지 않았다.</span></li>`;
      if (!rows) rows = '<li><b>빈 봉투</b><span>이번에는 짚어 둔 시기가 없었다.</span></li>';
      el.innerHTML = `<h3>봉투에 적혀 있던 것</h3><p class="d">기억을 듣기 전에 먼저 적어 봉해 둔 것입니다. 들은 뒤에 고치지 않았습니다.</p><ul>${rows}</ul><p class="note">${esc(cmp.text || '')} 이것으로 사주가 맞다거나 틀리다고 가릴 수는 없습니다.</p><div class="acts"><button type="button" class="btn">접어 넣는다</button></div>`;
      ui.root.append(bg, el); requestAnimationFrame(() => el.classList.add('on')); const bn = el.querySelector('.btn'); bn.focus({ preventScroll: true });
      bn.onclick = () => { el.classList.remove('on'); bg.classList.remove('on'); setTimeout(() => { el.remove(); bg.remove(); res(); }, 300); };
    });
  }
}
function safe(f, d) { try { const v = f(); return v == null ? d : v; } catch (_) { return d; } }

// 우물 수면에 흐릿하게 비치는 그 시절
function drawWater(cv, key, label) {
  const g = cv.getContext('2d'), W = cv.width, c = W / 2; g.save(); g.clearRect(0, 0, W, W);
  const base = g.createRadialGradient(c, c * .8, 20, c, c, c); base.addColorStop(0, '#2c5578'); base.addColorStop(.6, '#173450'); base.addColorStop(1, '#0c1d30'); g.fillStyle = base; g.fillRect(0, 0, W, W);
  try { g.filter = 'blur(7px)'; } catch (_) {}
  const blob = (x, y, r, col, a = .5) => { g.globalAlpha = a; g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const rect = (x, y, w, h, col, a = .5) => { g.globalAlpha = a; g.fillStyle = col; g.fillRect(x, y, w, h); };
  if (key === 'rain') { rect(150, 120, 210, 170, '#ffd9a0', .5); rect(250, 120, 8, 170, '#173450', .8); rect(150, 200, 210, 8, '#173450', .8); g.strokeStyle = '#cfe2f4'; g.lineWidth = 5; g.globalAlpha = .45; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(60 + i * 26, 40 + (i * 53) % 120); g.lineTo(44 + i * 26, 120 + (i * 53) % 120); g.stroke(); } blob(200, 380, 26, '#f0c9a0', .5); blob(260, 372, 24, '#f0c9a0', .45); blob(318, 384, 26, '#f0c9a0', .5); }
  else if (key === 'play') { for (let i = 0; i < 6; i++) blob(c + Math.cos(i * 1.047) * 110, c + Math.sin(i * 1.047) * 80, 26, ['#f0c060', '#e98a6a', '#9fd0c0', '#f0c9a0', '#e9a0b0', '#c0d890'][i], .55); blob(c, c, 16, '#fff4d0', .6); }
  else if (key === 'alone') { rect(300, 110, 120, 150, '#ffd9a0', .5); blob(200, 330, 30, '#f0c9a0', .6); g.globalAlpha = .3; g.fillStyle = '#0a1422'; g.beginPath(); g.ellipse(150, 400, 90, 22, -.3, 0, 7); g.fill(); }
  else if (key === 'tear') { blob(210, 270, 34, '#f0c9a0', .6); blob(310, 262, 34, '#e9d0b0', .55); blob(214, 320, 9, '#9fd0f0', .8); blob(206, 350, 6, '#9fd0f0', .7); }
  else if (key === 'homework') { blob(380, 130, 46, '#ffe0a0', .6); rect(150, 300, 190, 30, '#e9d9b0', .6); rect(165, 268, 170, 30, '#c9a090', .6); rect(155, 236, 180, 30, '#a0c0b0', .6); }
  else if (key === 'alley') { g.globalAlpha = .5; g.strokeStyle = '#e9dcc0'; g.lineWidth = 44; g.lineCap = 'round'; g.beginPath(); g.moveTo(c, 460); g.lineTo(c, 300); g.lineTo(130, 110); g.moveTo(c, 300); g.lineTo(390, 120); g.stroke(); blob(c, 400, 20, '#f0c9a0', .7); }
  else if (key === 'stones') { g.globalAlpha = .35; g.strokeStyle = '#cfe6f8'; g.lineWidth = 6; for (const r of [60, 120, 180]) { g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); } }
  else { blob(c - 60, c - 70, 50, '#e8eef8', .35); }
  try { g.filter = 'none'; } catch (_) {} g.globalAlpha = 1;
  if (label) { g.font = `700 64px ${FONT_SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(240,248,255,.92)'; g.shadowColor = 'rgba(0,10,30,.8)'; g.shadowBlur = 18; g.fillText(label, c, c + 4); }
  g.restore();
}
