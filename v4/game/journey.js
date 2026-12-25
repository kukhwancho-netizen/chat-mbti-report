// 여정: 갈림길에서 행동으로 고르고, 우물에서 어린 날을 떠올리고, 동트는 고개에서 이름을 받는다.
import { THREE, glow, lerp, clamp, ease, canvasTex, FONT_SERIF, at, sc } from './kit.js';
import { moodFor, mixMood } from './stage.js';
import { hero, npc, sideOf, bodyBox } from './cast.js';
import { makeMemoryStone, makeEnvelope, makeItem } from './props.js';
import { STORY, ROOM } from './story.js';
import { twoLines, recallCompare, josa } from './labels.js';
import { openTrail } from './trail.js';
import { doorplate, plateHold, lamps, lampsLabel, layerOf, walkedCount, restLine, stoneAt, pocketLine, dawnTalk } from './layers.js';
import { keepsOf, keepFor } from './keeps.js';
import { doorEye } from './places-room.js';
import { nameHtml, frontOf, lightName, enterRoom } from './room.js';
import { TINTS } from './tints.js';
import { WASH } from './wash.js';
import { keepIcon, noteHtml, rowsHtml, rowsSay } from './keeps-art.js';
import { side } from './round.js';
import { meetNow, playMeet, selvesOf } from './meet.js';
import { makeDoor } from './door.js';
import { PEN, tele, bendY } from './pen.js';
import { thingOf, doorLook } from './worlds.js';
import { $, esc, tie } from './ui.js';
import { soon } from './pulse.js';
import { QuickCine, MemoryCine, REGION_PLACE, tintMood } from './cinema.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const AGE_KO = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두', '열세', '열네', '열다섯', '열여섯', '열일곱', '열여덟', '열아홉', '스무'];
const ageText = (n) => (AGE_KO[n] ? `${AGE_KO[n]} 살 무렵` : `${n}살 무렵`);

const TGT = 64, TGT_GAP = 10; // 누르는 자리의 크기와 서로 사이의 가장 좁은 틈(px). 시험은 44px 이상, 8px 이상으로 잰다
/** 글 판 귀퉁이에 번지는 물감을 그 자리의 색으로(표에 없으면 그대로) */
const dab = (name) => { const t = TINTS[name]; if (t) document.documentElement.style.setProperty('--tint', t.ui); };
export class Journey {
  constructor(app) { this.app = app; this.stage = app.stage; this.ui = app.ui; this.P = app.engines.persona; this.firstChoice = true; this.plated = new Set(); this.met = new Set(); this.again = false; /* again: 결과를 본 뒤의 더 걷기 바퀴(main.js가 켠다) */ }

  hud(scene, R, { onUndo, dots = true } = {}) {
    const { app, ui } = this, s = app.session.state || {}, canUndo = ((app.session.history || []).length) > 0 || !!onUndo;
    dab(scene.region);
    ui.setHud([{ icon: 'pause', label: '멈춤', on: () => app.pauseMenu() }, { icon: 'undo', label: '한 걸음 되돌리기', disabled: !canUndo, on: onUndo || (() => {}) }, 'sp', this.where(scene.region, R.name), 'sp', dots && s.total ? { dots: s.total, at: s.step || 0, label: `${s.total}곳 가운데 ${(s.step || 0) + 1}번째` } : 'sp']);
  }
  // 머리 줄의 고장 이름과 그 아래 등불 점 일곱. 고장에서는 그 겹까지, 쉬는 자리와 동트는 고개에서는 지난 만큼(on) 켜진다
  where(region, name, on = null) { const n = on == null ? layerOf(region, this.road()) : on; return n ? { where: name, lamps: lamps(n), lampsLabel: lampsLabel(n, on == null) } : { where: name }; }
  road() { return this.app.plan || this.app.engines.plan || null; }
  async run() {
    const { app, ui, P } = this; let lastRegion = null, doneRegion = null; if (!this.again) app.met = this.met; /* 이번 판에서 만난 나들(끝 장면이 selvesOf로 읽는다). 창의 메모리에만 있다 */
    if (!app.session) app.session = P.createSession({ seed: app.seed, plan: app.plan || app.engines.plan || STORY.plan, untilAge: app.untilAge });
    for (;;) {
      const scene = P.nextScene(app.session); if (!scene) { if (doneRegion) { await ui.fade(true); ui.clear(); await this.meet(doneRegion); } break; } // 마지막 고장에서도 떠나기 전에 만난다
      const R = STORY.regions[scene.region] || { name: scene.region || '길', stage: '', age: 25 };
      await ui.fade(true); ui.clear();
      // 고장을 마칠 때마다 쉬어 간다(더 걷기와 되돌리기 뒤에는 쉬지 않는다)
      if (doneRegion && scene.region !== doneRegion && !(scene.recall && scene.recall.more)) { const prev = doneRegion; doneRegion = null; await this.meet(prev); if (await this.rest(prev, scene.region) === 'home') return 'home'; await ui.fade(true); ui.clear(); if (this.stopNow) { this.stopNow = false; this.stopped = true; app.session = P.stopHere(app.session); break; } /* 여기까지로 결과 보기: 남은 고장은 걷지 않는다 */ }
      // 문패: 겹(작은 글)과 등불 점, 고장 이름, 때, 들어설 때의 한 줄. 한 줄은 그 고장에 처음 들어설 때만 붙는다(되돌리기 뒤에는 이름만 짧게)
      if (scene.region !== lastRegion && scene.kind !== 'recall') { lastRegion = scene.region; const dp = doorplate(scene.region, { plan: this.road(), scene, history: app.session.history }), first = !this.plated.has(scene.region); this.plated.add(scene.region);
        await ui.titleCard(R.name, R.stage, { layer: dp.layer, lamps: dp.layer ? lamps(dp.on) : null, line: first ? dp.line : '', hold: plateHold(first ? dp.line : '') }); }
      if (scene.kind !== 'recall' && scene.kind !== 'memory') app.keepHold = scene.region; // 이 고장에서 생긴 것은 다음 쉬는 자리(일곱째는 동트는 고개)에서 처음 보인다
      const out = (scene.kind === 'recall' || scene.kind === 'memory') ? await this.recall(scene, R) : await this.choice(scene, R);
      if (out === 'undo') { app.session = P.undo(app.session); lastRegion = null; doneRegion = null; } else if (out !== 'home') doneRegion = scene.region;
      if (out === 'home') return 'home';
    }
    await ui.fade(true); ui.clear();
    return 'done';
  }

  /** 세계를 떠나기 전 그 나이의 나와의 만남(meet.js). 만날 차례가 아니면 아무것도 하지 않는다. 점수와 기록에는 닿지 않는다 */
  async meet(region) { const { app, ui } = this, m = meetNow(region, app.session.history, app.round, { again: this.again, met: this.met }); if (!m) return; this.met.add(m.key); dab(region); await playMeet(this, m, { hero, npc, makeDoor, thingOf, doorLook }); await ui.fade(true); ui.clear(); }

  // ---------- 고장 사이 쉬어 가기 ----------
  // 모닥불 곁에서 쉰다. 지나온 고장만큼 하늘의 별자리에 불이 켜지고, 걷는 사이 걷는 이가 자란다(나중엔 등이 굽는다).
  // 떠나온 고장의 한 줄로 열고, 그 고장에서 생긴 것이 주머니에서 나와 단추 위 쪽지로 남는다.
  // 더 걷기 바퀴(again)에서는 떠날 때의 글, 주머니 글, 쪽지, 새 별을 내지 않는다.
  async rest(prevId, nextId) {
    const { app, ui, stage: st } = this, T = st.tweens, RS = STORY.rest, ids = (app.plan || app.engines.plan || []).map(p => p.region), again = !!this.again;
    const A = STORY.regions[prevId] || { name: '', age: 25 }, B = STORY.regions[nextId] || { name: '', stage: '', age: A.age }, done = Math.max(1, ids.indexOf(prevId) + 1), total = Math.max(ids.length, done);
    dab('camp');
    const b = st.buildScene({ place: 'campfire', region: prevId, time: 'night', weather: 'clear', cast: [], props: [], choices: [] }, { ...app.session.state, weather: 'clear', time: 'night' }, { age: A.age, seed: app.seed + 31 });
    const S = b.S, fz = S.center_near.z - .6, pl = st.player, P0 = st.portrait;
    st.companions.forEach((c, i) => { c.root.position.set(1.5 + i * .7, 0, fz + .5 + i * .3); c.face(0, fz); if (c.setPose) c.setPose('sit'); });
    // 별자리: 고장 하나에 별 하나. 지나온 만큼 켜진다
    const stars = [], sky = new THREE.Group(), lit = again ? total : done - 1; st.world.add(sky); // 더 걷기 바퀴에서는 이미 다 켜져 있다
    const stone = stoneAt(safe(() => this.P.memories(app.session), []), prevId), keep = again ? null : keepFor(app.session.history, prevId);
    for (let i = 0; i < total; i++) { const u = total > 1 ? i / (total - 1) : .5, x = (P0 ? -.5 : 0) + lerp(-1, 1, u) * (P0 ? 2.3 : 4.6), y = (P0 ? 4.3 : 4.2) + Math.sin(u * Math.PI) * (P0 ? 1.1 : .9) + (i % 2 ? .28 : -.1), p = V(x, y, fz - 6);
      const g = glow(0xfff0c0, .5, .3); g.position.copy(p); g.material.fog = false; sky.add(g); stars.push({ g, p, on: i < lit }); if (i < lit) { g.material.opacity = .95; g.scale.setScalar(1.15); }
      if (i > 0) { const a0 = stars[i - 1].p, d = p.clone().sub(a0), ln = new THREE.Mesh(new THREE.PlaneGeometry(d.length(), .028), new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: i < lit ? .5 : .1, fog: false, depthWrite: false })); ln.position.copy(a0).add(d.clone().multiplyScalar(.5)); ln.rotation.z = Math.atan2(d.y, d.x); sky.add(ln); stars[i].ln = ln; } }
    st.setCam({ pos: V(P0 ? -.5 : 0, P0 ? 2.0 : 1.9, fz + (P0 ? 5.6 : 6.4)), look: V(P0 ? -.5 : 0, P0 ? 1.75 : 1.8, fz - 2), fov: P0 ? 58 : 40 }); if (PEN.on) { st.cam.pos.z += 4.6; st.cam.pos.y += .9; st.cam.look.y -= .5; st.setCam(tele(st.cam, 1.6)); } st.baseRig = { pos: st.cam.pos.clone(), look: st.cam.look.clone(), fov: st.cam.fov };
    pl.root.position.set(-4.6, 0, fz + 1.5); ui.setHud([{ icon: 'pause', label: '멈춤', on: () => app.pauseMenu() }, 'sp', this.where(null, '쉬어 가는 자리', again ? walkedCount(app.session.history) : done), 'sp']);
    ui.fade(false); ui.caption(restLine(prevId, { again, sideValue: side(app.round, 'light'), stone, history: app.session.history }));
    // 걸어오는 동안 자란다
    const k0 = pl.body.scale.y, np = hero({ age: B.age }), k1 = np.body.scale.y, same = np.style.ageBand === pl.style.ageBand;
    const stopHurry = this.hurryWalks(); let skip = false; const grow = T.run(3.0, t => { pl.root.scale.setScalar(lerp(1, k1 / k0, skip ? 1 : ease.io(t))); });
    await pl.walkTo(-1.25, fz + .55, { speed: 1.35 }); skip = true; stopHurry(); await Promise.race([grow, ui.sleep(250)]); pl.root.scale.setScalar(k1 / k0);
    // 새 별이 켜진다. 켜지기 전에 두어 번 깜박인다
    const ns = again ? null : stars[done - 1]; if (ns) { await T.run(.55, t => { ns.g.material.opacity = .3 + .5 * Math.abs(Math.sin(t * Math.PI * 2)); }); app.audio.chime(done); await T.run(1.0, t => { ns.g.material.opacity = lerp(.3, 1, t); ns.g.scale.setScalar(lerp(.5, 1.5, ease.out(t))); if (ns.ln) ns.ln.material.opacity = lerp(.1, .55, t); }); T.run(.5, t => ns.g.scale.setScalar(lerp(1.5, 1.15, t))); }
    // 그 나이의 모습으로 바뀐다
    if (!same) { const g = glow(0xfff0cc, 2.2, 0); g.position.copy(pl.root.position).setY(.9 * k1); st.world.add(g); await T.run(.45, t => { g.material.opacity = t * .9; });
      np.root.position.copy(pl.root.position); np.root.rotation.y = pl.root.rotation.y; pl.root.visible = false; const ix = st.actors.indexOf(pl); if (ix >= 0) st.actors.splice(ix, 1); st.world.remove(pl.root); st.addActor(np); st.player = np; np.items = []; st.dressPlayer(app.session.state.items);
      np.feel('smile', 2.4); await T.run(.6, t => { g.material.opacity = (1 - t) * .9; }); st.world.remove(g); ui.caption(app.name ? STORY.name.grown(app.name, josa(app.name, '은/는'), B.stage) : RS.grown(B.stage)); }
    const me = st.player; me.face(0, fz); me.lookAt(V(0, .5, fz)); await ui.sleep(same ? 900 : 2200); ui.caption('');
    // 길에서 생긴 것: 주머니에서 톡 나오고(첫째와 둘째 쉬는 자리에서는 속말 한 줄), 단추 위에 쪽지로 남는다. 쪽지를 누르면 발자취가 열린다
    let note = null;
    if (keep) { const line = pocketLine(done, keep, { stone }), told = line ? ui.captionWait(line, 900) : null; await this.popKeep(keep, me); if (told) await told; app.keepHold = null;
      note = $('button', 'keep-note', noteHtml(keep)); note.type = 'button'; note.setAttribute('aria-label', `${keep.text}. ${RS.trail}`); ui.announce(keep.text); }
    // 쉼터: 이어 걷거나 발자취를 읽는다. 기기에는 아무것도 남기지 않는다.
    const canStop = /^deep/.test(app.planName || '') && this.P.canStop && this.P.stopHere && this.P.canStop(app.session);
    for (;;) { const pick = await new Promise(res => { if (note) note.onclick = () => res('trail'); ui.setBar([note ? [{ el: note }] : [], [{ kind: 'go', text: RS.go, on: () => res('go') }], [{ kind: 'ghost', text: RS.trail, on: () => res('trail') }].concat(canStop ? [{ kind: 'ghost', text: RS.stop, on: () => res('stop') }] : [])], {}); }); ui.setBar(null); if (pick === 'stop') this.stopNow = true; if (pick !== 'trail') break; await openTrail(app); }
    const out = 'go';
    ui.caption(''); st.world.remove(sky); return out;
  }
  // 나오는 순간: 걷는 이의 보따리 쪽에서 작은 것이 톡 나와 한 바퀴 돌고 소리가 하나 난다. 1초 안쪽이고 누르면 바로 넘어간다.
  // 움직임을 줄인 화면과 건너뛰는 중에는 소리만 낸다. 일곱 가지 모두 같은 크기, 같은 움직임, 같은 소리다.
  async popKeep(keep, who) {
    const { app, ui, stage: st } = this; app.audio.pop();
    if (app.reduced || ui.fast || !who) return;
    const p = safe(() => st.project(who.root.position.clone().setY(1.0), {}), null), ok = !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.visible;
    const el = $('div', 'keep-pop', keepIcon(keep.region)); el.style.left = ok ? `${Math.round(p.x)}px` : '50%'; el.style.top = ok ? `${Math.round(p.y)}px` : '56%'; ui.layer.append(el);
    await new Promise(res => { let over = false, tm = 0, arm = 0; const fin = () => { if (over) return; over = true; clearTimeout(tm); clearTimeout(arm); removeEventListener('pointerdown', fin); removeEventListener('keydown', key); res(); };
      const key = (e) => { if (e.key === 'Enter' || e.key === ' ') fin(); }; arm = setTimeout(() => { addEventListener('pointerdown', fin); addEventListener('keydown', key); }, 150); tm = setTimeout(fin, 900); });
    el.remove();
  }

  // ---------- 갈림길 ----------
  async choice(scene, R) {
    const { app, ui, stage: st, P } = this, T = st.tweens;
    app.mark && app.mark('build:' + scene.id);
    const b = st.buildScene(scene, app.session.state, { age: R.age, seed: app.seed + scene.id.length }); app.mark && app.mark('built:' + scene.id);
    this.dress(scene, b);
    this.clearView(scene, b); const stopHurry = this.hurryWalks(); app.lastBuild = b; // 시험용 손잡이
    const pl = st.player, home = b.S.home; pl.root.position.set(home.x, 0, home.z + 2.6);
    st.companions.forEach((c, i) => { c.root.position.z += 2.6; c.walkTo(home.x + sideOf(home.x, i), home.z + .6 + i * .3, { speed: 1.5 }); });
    let undo = null; const picked = new Promise(res => { undo = () => res({ undo: true }); this._pick = res; });
    this.hud(scene, R, { onUndo: app.session.state.step > 0 ? undo : null });
    // 같은 고장의 장면도 들어서는 눈과 빛이 다르다. 고를 것은 늘 보던 자리(baseRig)에서 본다
    const turn = app.session.history.filter(h => !h.itemId).length % 3, base = st.baseRig; st.applyMood(tintMood(st.mood, ['noon', 'afternoon', 'evening'][turn])); st.shadowDirty(); app.entry = { id: scene.id, turn };
    if (!st.reduced) { const d = b.hooks.enter || [V(0, -1.5, -1.6), V(-3.2, .9, .4), V(3.0, -1.2, -.4)][turn]; st.setCam({ pos: base.pos.clone().add(d), look: base.look.clone(), fov: base.fov }); st.baseRig = base; st.camTo(base, .55, ease.out); }
    ui.fade(false); await pl.walkTo(home.x, home.z, { speed: 1.6 });
    ui.caption(scene.caption, { coach: this.firstChoice ? STORY.coach : '' });
    const btns = this.targetButtons(scene, b); app.mark && app.mark('ready:' + scene.id);
    const r = await picked; btns.remove(); this._pick = null;
    if (r.undo) { stopHurry(); return 'undo'; }
    this.quick = !!r.quick;
    this.firstChoice = false; ui.caption('');
    ui.setHud([{ icon: 'pause', label: '멈춤', on: () => app.pauseMenu() }, 'sp', this.where(scene.region, R.name), 'sp']);
    const ch = r.choice; for (const [id, t] of b.targets) t.marker.state = id === ch.id ? 'chosen' : 'faded';
    app.audio.chime(2);
    const cq = ch.consequence || {}; let shown = false;
    await this.act(scene, ch, b, () => { shown = true; if (cq.caption) ui.caption(cq.caption); }); // 결과 자막은 연기와 함께 뜬다
    app.session = P.applyChoice(app.session, scene.id, ch.id);
    st.dressPlayer(app.session.state.items);
    stopHurry(); if (cq.caption) await ui.captionWait(cq.caption, 2600);
    return 'ok';
  }
  // 걷는 도중 아무 데나 누르면 바로 도착한다. 두 번 눌러 골랐으면(quick) 첫 걸음을 건너뛴다. 연기와 결과 글은 그대로 나온다.
  hurryWalks() { const st = this.stage, pl = st.player, walk0 = pl.walkTo; let walking = false; this.quick = false;
    pl.walkTo = async (x, z, o) => { x = this.keepIn(x, z); /* 주인공이 화면 옆으로 잘리는 자리까지는 가지 않는다 */ const from = pl.root.position.clone(), p = walk0(x, z, o); walking = true; if (this.quick) { this.quick = false; pl.rush = true; } await p; walking = false; if (pl.rush) { pl.rush = false; st.companions.forEach(c => { c.rush = false; }); this.whoosh(from, pl.root.position.clone()); } };
    const hit = (e) => { if (!walking || (e.target && e.target.closest && e.target.closest('.hud,.sheet,.sheet-bg'))) return; pl.rush = true; st.companions.forEach(c => { c.rush = true; }); };
    const key = (e) => { if (e.key === 'Enter' && e.shiftKey) hit(e); };
    addEventListener('pointerdown', hit); addEventListener('keydown', key);
    return () => { removeEventListener('pointerdown', hit); removeEventListener('keydown', key); pl.walkTo = walk0; pl.rush = false; this.quick = false; }; }
  // 건너뛴 걸음 자리에 남는 짧은 바람 자국
  whoosh(a, b2) { const st = this.stage, n = 5, gs = []; if (a.distanceTo(b2) < .4) return; for (let i = 0; i < n; i++) { const g = glow(0xfff4dc, .7, 0); g.position.lerpVectors(a, b2, (i + .5) / n).setY(.75); st.world.add(g); gs.push(g); }
    st.tweens.run(.32, t => gs.forEach((g, i) => { const k = clamp(t * 1.6 - i / n * .6); g.material.opacity = Math.sin(k * Math.PI) * .55; g.scale.set(.9 + k, .35, 1); })).then(() => gs.forEach(g => st.world.remove(g))); }
  // 처음 화면에서 봐야 할 것: 장면의 사람들과 고를 대상. 화면에서의 자리(px)를 돌려준다
  viewPoints(b) { const st = this.stage, out = [], seen = new Set(), v = V(0, 0, 0);
    const add = (name, pos, h, kind) => { v.copy(pos).setY(h); const p = st.project(v, {}); out.push({ name, kind, x: p.x, y: p.y, z: pos.z, vis: p.visible }); };
    for (const a of st.actors) { if (a === st.player || !a.root.visible || !a.spec || st.companions.includes(a)) continue; seen.add(a); add('cast:' + a.spec.id, a.root.position, (a.pose === 'sit' ? .75 : 1.3) * (a.body ? a.body.scale.y : 1) + a.root.position.y, 'cast'); }
    for (const [id, t] of b.targets) { if (t.type === 'self' || (t.actor && seen.has(t.actor))) continue; add('target:' + id, t.pos, Math.min(1, t.h * .5), 'target'); }
    return out; }
  // 나그네가 설 자리(x)에서 가려지는 것들
  // 주인공 몸 전체의 크기(귀·보따리까지)와, 그 몸이 (x, z)에 섰을 때 화면에서 차지하는 네모
  // 숨쉬기로 키가 조금씩 흔들리니, 설 자리를 고를 때는 넉넉히(pad) 잡아 나중에 재도 같은 답이 나오게 한다
  heroSize(pad = 1) { const pl = this.stage.player, p = pl.root.position, bx = bodyBox(pl.root); return { hw: Math.max(bx.max.x - p.x, p.x - bx.min.x, .3) * pad, h: Math.max(bx.max.y - p.y, .6) * pad }; }
  // 장면의 기본 자리에서 본 눈(가까이 당겨 찍는 중에도 설 자리는 이 눈으로 잰다)
  viewCam() { const st = this.stage, R = st.baseRig || { pos: st.cam.pos, look: st.cam.look, fov: st.cam.fov }, c = this._vc || (this._vc = new THREE.PerspectiveCamera()); c.fov = R.fov || st.cam.fov; c.aspect = st.w / st.h; c.position.copy(R.pos); c.lookAt(R.look); c.updateMatrixWorld(true); c.updateProjectionMatrix(); return c; }
  heroRect(x, z, sz = this.heroSize(), cam = this.viewCam()) { const st = this.stage, v = V(0, 0, 0); let l = Infinity, t = Infinity, r = -Infinity, bt = -Infinity;
    for (const [X, Y] of [[x - sz.hw, 0], [x + sz.hw, 0], [x - sz.hw, sz.h], [x + sz.hw, sz.h]]) { v.set(X, Y, z).project(cam); const ox = (v.x * .5 + .5) * st.w, oy = (-v.y * .5 + .5) * st.h; l = Math.min(l, ox); r = Math.max(r, ox); t = Math.min(t, oy); bt = Math.max(bt, oy); }
    return { l, t, r, b: bt }; }
  rectOf(a) { const p = a.root.position, bx = bodyBox(a.root); return this.heroRect(p.x, p.z, { hw: Math.max(bx.max.x - p.x, p.x - bx.min.x), h: bx.max.y - p.y }); }
  inView(x, z, sz, m = 6) { const R = this.heroRect(x, z, sz), st = this.stage; return R.l >= m && R.r <= st.w - m && R.t >= 0 && R.b <= st.h * (1 - (this.floorPad || 0)); }
  /** 화면 옆으로 잘리지 않는 가장 가까운 x */
  keepIn(x, z) { const st = this.stage, sz = this.heroSize(), cam = this.viewCam(); for (let i = 0; i < 40; i++) { const R = this.heroRect(x, z, sz, cam); if (R.l >= 14 && R.r <= st.w - 14) break; x += (R.l < 14 ? 1 : -1) * .08; } return x; }
  // 나그네가 설 자리(x)에서 가려지는 것들. 머리만이 아니라 몸 전체의 네모로 본다
  hiddenBy(b, x, sz = this.heroSize(), hz = b.S.home.z, m = 6) { const R = this.heroRect(x, hz, sz);
    return this.viewPoints(b).filter(p => p.z < hz - .3 && p.x > R.l - m && p.x < R.r + m && p.y > R.t - m - 2 && p.y < R.b); }
  // 설 자리를 고른다: 화면에서 잘리지 않고, 고를 것과 사람을 가리지 않는 가장 가까운 곳. 옆으로 비켜도 가려지면 한두 걸음 앞으로(화면 아래로) 나온다.
  clearView(scene, b) { this.stage.camera.updateMatrixWorld(true); /* 방금 놓은 눈으로 잰다(그리기 전이라 앞 장면의 눈이 남아 있을 수 있다) */ const home = b.S.home, sz = this.heroSize(1.08), x0 = this.keepIn(home.x, home.z); let best = [x0, home.z], n = Infinity; this.floorPad = this.firstChoice ? .2 : 0; /* 조작 안내가 함께 뜨는 첫 장면은 자막이 높다. 발이 가리지 않게 화면 아래 다섯에 하나를 비운다 */
    out: for (const [edge, gap] of [[14, 18], [8, 10]]) for (const dz of (this.firstChoice ? [-1.6, -1.1, -.6, 0] : [0, .5, 1])) for (const dx of [0, .3, -.3, .45, -.45, .65, -.65, .75, -.75, .85, -.85, 1.1, -1.1, 1.4, -1.4, 1.95, -1.95, 2.4, -2.4]) { const x = x0 + dx, z = home.z + dz; if (!this.inView(x, z, sz, edge)) continue; /* 먼저 가장자리와 틈을 넉넉히 두고 찾고, 좁은 고장에서 자리가 없으면 틈을 줄여 다시 찾는다 */ const h = this.hiddenBy(b, x, sz, z, gap).length + (edge < 14 ? .2 : 0) + Math.abs(dx) * .01 + Math.abs(dz) * .05; /* 눈이 살짝 흔들려도 가리지 않게 틈을 넉넉히 둔다 */ if (h < n) { n = h; best = [x, z]; } if (h < .5) break out; }
    if (best[0] !== home.x || best[1] !== home.z) { b.S.home = home.clone(); b.S.home.x = best[0]; b.S.home.z = best[1]; } return n; }
  // 고장마다 입히는 판타지
  dress(scene, b) {
    const st = this.stage, hooks = b.hooks;
    if (hooks.eye) { const B = st.baseRig, E = hooks.eye; st.setCam(E.make ? E.make(B, st) : { pos: B.pos.clone().add(E.pos), look: B.look.clone().add(E.look), fov: B.fov }); st.baseRig = { pos: st.cam.pos.clone(), look: st.cam.look.clone(), fov: st.cam.fov }; } // 숲은 장면마다 보는 눈이 조금씩 다르다
    if (hooks.dress) hooks.dress({ J: this, scene, b, st }); /* 세계가 스스로 더 입힐 것 */
    if (scene.place === 'bridge' && !hooks.world) for (const a of st.actors) { if (!a.spec || a.root.position.y > .05) continue; const m = new THREE.Mesh(new THREE.CylinderGeometry(.78, .9, .5, 10), new THREE.MeshLambertMaterial({ color: 0xd9dcec })); m.position.set(a.root.position.x, -.22, a.root.position.z); st.world.add(m); } /* 안개 다리에서 만나는 이의 발밑에 디딜 돌을 둔다 */
    if (hooks.shadowWall) { // 주막: 벽에 비친 그림자가 주인과 다르게 움직인다
      const black = new THREE.MeshBasicMaterial({ color: WASH.on ? 0x8a5c70 : 0xc9966e, fog: false }) /* 비치는 검정은 조각이 겹친 데가 얼룩져서, 벽빛보다 한 단 짙은 한 가지 색으로 칠한다 */, W = hooks.shadowWall;
      const owners = [st.player, ...st.actors.filter(a => a !== st.player && a.spec && !a.animal)].slice(0, 3);
      // 그림자는 그 자리에 있는 동물의 윤곽 그대로다(귀·꼬리까지). 몸의 조각을 검은 한 겹으로 다시 그려 벽에 납작하게 붙이고, 주인과 다르게 기웃거리고 뛴다. 둘까지만 비춘다.
      const outline = (a) => { const g = new THREE.Group(); a.root.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(a.root.matrixWorld).invert(); let n = 0;
        a.root.traverse(o => { if (!o.isMesh || !o.visible || n >= 8 || (o.material && (o.material.side === THREE.BackSide || o.material.transparent))) return; const m = new THREE.Mesh(o.geometry, black); m.matrixAutoUpdate = false; m.matrix.multiplyMatrices(inv, o.matrixWorld); g.add(m); n++; }); return g; };
      owners.slice(0, 2).forEach((a, i, arr) => { const root = new THREE.Group(), lean = new THREE.Group(); lean.add(outline(a)); root.add(lean);
        const k = 1.3; root.scale.set(k, k, .02); root.position.set(lerp(W.x0, W.x1, arr.length > 1 ? i / (arr.length - 1) : .5), .28, W.z + .1); st.world.add(root);
        st.tickers.push(t => { const ph = t * .5 + i * 2.1, m = Math.floor(ph / 3.14) % 3; lean.rotation.z = m === 2 ? Math.sin(ph * 2) * .22 : Math.sin(ph * 1.1) * .06; root.rotation.y = Math.sin(ph * .7) * .5; root.position.y = .28 + Math.abs(Math.sin(ph * 1.3)) * (m === 0 ? .16 : .06); }); });
    }
    if (hooks.planks) st.tickers.push(() => { const pz = st.player.root.position.z, base = hooks.planks[0].parent, tt = performance.now() / 1000; for (const p of hooks.planks) { if (!p.userData.on && p.userData.i > 3 && p.userData.i < 8 && pz > base.position.z + p.position.z + 1.25) { const k = Math.max(0, Math.sin(tt * 1.5 - (p.userData.i - 4) * .8)); p.material.opacity = k * (.5 - (p.userData.i - 4) * .11); p.position.y = p.userData.y0 - .5 + k * .5; } // 고르기 전에도 널이 생겼다 사라지는 것이 보인다
      const wz = base.position.z + p.position.z, on = pz < wz + 1.25 || p.userData.on; if (on && p.material.opacity < 1) { p.userData.on = true; p.material.opacity = Math.min(1, p.material.opacity + .09); p.position.y = lerp(p.position.y, p.userData.y0, .2); if (p.material.opacity > .5 && !p.userData.rang) { p.userData.rang = true; this.app.audio.tick(); } } } });
  }
  // 눌러서 고르는 자리. 진짜 단추라서 키보드와 화면낭독기로도 고를 수 있다.
  targetButtons(scene, b) {
    const { ui, stage: st } = this, wrap = $('div'); wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', '고를 수 있는 행동'); ui.layer.append(wrap);
    wrap.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    const els = []; let focus = null, hold = null, last = { id: null, t: 0 }; const pos = {}, tmp = new THREE.Vector3(), born = performance.now();
    const early = () => performance.now() - born < 400; // 앞 화면에서 누르던 손이 새 장면으로 새지 않게, 뜬 뒤 0.4초는 받지 않는다
    const preview = (id) => { if (focus === id) return; focus = id; for (const e of els) e.el.classList.toggle('focus', e.id === id); for (const [k, t] of b.targets) t.marker.state = k === id ? 'focus' : 'idle'; const t = b.targets.get(id); if (t) { st.player.lookAt(V(t.pos.x, 1, t.pos.z)); if (t.actor) t.actor.lookAt(st.player.root.position.clone().setY(1.2)); this.app.audio.tick(); if (navigator.vibrate) try { navigator.vibrate(8); } catch (_) {} } };
    const commit = (ch, quick = false) => { if (early()) return; if (this._pick) { if (navigator.vibrate) try { navigator.vibrate(18); } catch (_) {} this._pick({ choice: ch, quick }); } };
    for (const ch of scene.choices || []) {
      const t = b.targets.get(ch.id); if (!t) continue;
      const el = $('button', 'tgt', `<span class="hint">${esc(ch.hint || '')} <em>한 번 더 누르면 선택돼요</em></span>`); el.type = 'button'; el.style.pointerEvents = 'auto'; el.setAttribute('aria-label', ch.label || ch.hint || '고르기');
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); if (early()) return; const was = focus === ch.id, now = performance.now(), dbl = last.id === ch.id && now - last.t < 350; last = { id: ch.id, t: now }; preview(ch.id); hold = { id: ch.id, t: 0, was, ch, type: e.pointerType, dbl }; });
      const up = () => { if (!hold || hold.id !== ch.id) return; const h = hold; hold = null; t.marker.hold = 0; if (h.type === 'mouse' || h.was) commit(ch, h.dbl); }; // 빠르게 두 번 누르면 걷기를 건너뛴다
      el.addEventListener('pointerup', up); el.addEventListener('pointerleave', () => { if (hold && hold.id === ch.id) { hold = null; t.marker.hold = 0; } });
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') preview(ch.id); });
      el.addEventListener('focus', () => preview(ch.id));
      el.addEventListener('click', (e) => { if (!e.pointerType && e.detail === 0) commit(ch, e.shiftKey); }); el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); commit(ch, true); } }); // 키보드·화면 읽기 도구로 누른 경우만
      wrap.append(el); els.push({ el, id: ch.id, t, hint: el.firstChild, lw: 90, lh: 26 });
    }
    const frame = (dt) => {
      for (const e of els) { tmp.copy(e.t.pos); tmp.y = e.t.h * .5; const p = st.project(tmp, pos); e.x = p.x; e.y = p.y; }
      // 누르는 자리와 이름표가 겹치지 않게 화면에서 서로 밀어낸다. 한 사람 몫은 네모 둘(누르는 자리, 그 위 이름표)로 본다.
      if (!(tick % 40)) for (const e of els) if (!e.el.classList.contains('focus')) { e.lw = Math.max(40, e.hint.offsetWidth + 4); e.lh = Math.max(20, e.hint.offsetHeight); }
      if (!(tick % 10)) { const cp = ui.cap.classList.contains('on') && ui.cap.querySelector('p'); low = Math.max(150, cp ? st.h - cp.getBoundingClientRect().top + TGT / 2 + 8 : 0); } /* 작은 화면에서 긴 자막이 누르는 자리를 덮지 않게, 자막 위까지만 내려간다 */
      const H = TGT / 2, fit = (e) => { const mx = Math.max(H + 6, e.lw / 2 + 6); e.x = clamp(e.x, Math.min(mx, st.w / 2), Math.max(st.w - mx, st.w / 2)); e.y = clamp(e.y, 110 + e.lh, Math.max(110 + e.lh, st.h - low)); };
      const boxes = (e) => [[e.x - H, e.y - H, e.x + H, e.y + H], [e.x - e.lw / 2, e.y - H + 4 - e.lh, e.x + e.lw / 2, e.y - H + 4]];
      for (const e of els) fit(e);
      for (let n = 0; n < 16; n++) { let hit = false;
        for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) { const a = els[i], c = els[j], A = boxes(a), C = boxes(c); let bx = 0, by = 0;
          for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) { const p = A[u], q = C[v], g = u || v ? TGT_GAP / 2 : TGT_GAP, ox = Math.min(p[2], q[2]) - Math.max(p[0], q[0]) + g, oy = Math.min(p[3], q[3]) - Math.max(p[1], q[1]) + g; if (ox <= 0 || oy <= 0) continue;
            if (ox < oy) { const d = (p[0] + p[2] >= q[0] + q[2] ? 1 : -1) * ox; if (Math.abs(d) > Math.abs(bx)) bx = d; } else { const d = (p[1] + p[3] > q[1] + q[3] || (p[1] + p[3] === q[1] + q[3] && i > j) ? 1 : -1) * oy; if (Math.abs(d) > Math.abs(by)) by = d; } }
          if (!bx && !by) continue; hit = true; a.x += bx * .52; c.x -= bx * .52; a.y += by * .52; c.y -= by * .52; fit(a); fit(c); }
        if (!hit) break; }
      for (const e of els) e.el.style.transform = `translate(${Math.round(e.x)}px,${Math.round(e.y)}px)`;
      if (!(tick++ % 4)) for (const e of els) { const on = e.el.classList.contains('focus'), w2 = on ? e.hint.offsetWidth / 2 + 4 : 0, dx = on ? Math.round(clamp(e.x, Math.min(w2, st.w / 2), Math.max(st.w - w2, st.w / 2)) - e.x) : 0; if (dx !== (e.hx || 0)) { e.hx = dx; e.hint.style.left = dx ? `calc(50% + ${dx}px)` : ''; } } /* 살펴보는 동안 커진 이름표가 화면 밖으로 나가면 이름표만 안으로 민다(누르는 자리는 그대로 둔다: 두 번째 손길이 빗나가지 않게). 자리를 다 잡은 뒤의 x로 잰다 */
      if (hold) { hold.t += dt; const t = b.targets.get(hold.id); t.marker.hold = clamp(hold.t / .6); if (hold.t >= .6) { const ch = hold.ch; hold = null; commit(ch); } }
    };
    // 손을 뗀 자리가 다른 단추 위여도 길게 누르기가 남아 저절로 고르지 않게 한다
    const drop = () => { if (hold) { const t = b.targets.get(hold.id); if (t) t.marker.hold = 0; hold = null; } };
    window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop); window.addEventListener('blur', drop);
    let tick = 0, low = 150; st.onFrame = frame; frame(0);
    return { remove: () => { st.onFrame = null; window.removeEventListener('pointerup', drop); window.removeEventListener('pointercancel', drop); window.removeEventListener('blur', drop); wrap.remove(); } };
  }
  // 고른 뒤의 연기. 어느 쪽이든 같은 길이와 같은 정성으로.
  // 선택의 뜻에 맞는 연기를 고른다. 엔진의 action은 여섯 가지뿐이라 글과 물건 종류를 함께 본다.
  actKind(ch, t) {
    const txt = `${ch.label || ''} ${(ch.consequence && ch.consequence.caption) || ''}`.replace(/비친다|동그라미를 친다/g, '') /* 두드리는 「친다」가 아니다 */, kind = (t.obj && (t.obj.userData.kind || (t.obj.userData.spec && t.obj.userData.spec.kind))) || '', sets = (ch.consequence && ch.consequence.sets) || {};
    if (t.type === 'path') return /배웅|떠나보|손을 흔/.test(txt) ? 'farewell' : 'cross';
    if (t.type === 'self') return 'wait';
    if (t.type === 'cast') return /손을 잡|손잡|업고|부축|끌어|안아/.test(txt) ? 'hold' : /건네|내민|나눠|쥐여|준다|놓고/.test(txt) && ch.action === 'give' ? 'give' : /배웅|떠나보|보내/.test(txt) ? 'farewell' : 'talk';
    if (/drum|bell|flute/.test(kind) || /친다|두드|울린|분다|불어/.test(txt)) return 'strike';
    if (/fire/.test(kind) || /불을 (피|지|붙|살)|불씨|지핀/.test(txt)) return 'kindle';
    if (/rope/.test(kind) || /묶|맨다|매어|동여/.test(txt)) return 'tie';
    if (/bench/.test(kind) || /앉/.test(txt)) return 'sit';
    if (ch.action === 'give') return 'give';
    if (ch.action === 'wait') return 'wait';
    if (ch.action === 'leave') return 'farewell';
    if (sets.item || /줍|집어|챙|담는|꺾|주워/.test(txt)) return 'pick';
    return 'peer';
  }
  async act(scene, ch, b, showCap = () => {}) {
    const { app, ui, stage: st } = this, T = st.tweens, pl = st.player, t = b.targets.get(ch.id), tp = t.pos, R0 = st.baseRig, sets = (ch.consequence && ch.consequence.sets) || {};
    const kind = this.actKind(ch, t), o = t.obj, a = t.actor, Sc = pl.body.scale.y, cast = [...st.actors].filter(x => x !== pl && x.root.visible && !st.companions.includes(x));
    pl.lookAt(null);
    const dir = V(tp.x - pl.root.position.x, 0, tp.z - pl.root.position.z); dir.normalize();
    const follow = (x, z) => st.companions.forEach((c, i) => c.walkTo(x + sideOf(x, i), z + 1.1 + i * .3, { speed: 1.4 }));
    const watch = (mood) => cast.forEach(c => { if (c.lookAt) c.lookAt(pl.root.position.clone().setY(1.2 * Sc)); if (mood && c.feel) c.feel(mood, 2.4); });
    // 그 순간 가까이 들어갔다가 나오는 카메라
    const pull = PEN.on ? clamp((st.portrait ? .72 : .5) / Math.tan(R0.fov * Math.PI / 360), 1, 4.4) : 1; /* 펜 선 그림은 멀리서 당겨 보므로(tele) 가까이 갈 때도 그만큼 물러선다. 그러지 않으면 뒤통수만 보인다. 옆으로도 더 비키되 늘 앞쪽으로 비켜, 무대 뒤의 빈 데가 보이지 않게 한다 */
    const near = (focus, d = 3.1, h = 1.25, sd = 1.15) => { const side = V(-dir.z, 0, dir.x).multiplyScalar(PEN.on ? ((Math.abs(dir.x) < .3 ? pl.root.position.x > 0 : dir.x < 0) ? -sd : sd) * pull * 1.9 : pl.root.position.x > 0 ? -sd : sd); const fy = Math.max(.55, focus.y), dy = PEN.on ? bendY(focus.x, focus.z) : 0; /* 땅이 휘어 내려간 만큼 눈도 내린다 */ return st.camTo({ pos: focus.clone().sub(dir.clone().multiplyScalar(d * pull)).add(side).setY(dy + fy + (Math.max(1.05, h * Sc + .55) - fy) * pull), look: focus.clone().setY(dy + fy), fov: R0.fov * .86 }, 1.2, ease.io); };
    const away = (p = pl.root.position) => st.camTo({ pos: R0.pos.clone().lerp(V(p.x * .6, R0.pos.y * .7, p.z + 5.2), .5), look: R0.look.clone().lerp(p.clone().setY(PEN.on ? .7 + bendY(p.x, p.z) : .9), PEN.on ? .94 : .7) /* 펜 그림은 당겨 보므로 덜 따라가면 주인공이 자막 밑으로 빠진다 */, fov: R0.fov }, 1.4, ease.io);
    const spark = async (at2, col = 0xfff0cc, size = 1.6) => { const g = glow(col, size, 0); g.position.copy(at2); st.world.add(g); await T.run(.8, k => { g.material.opacity = Math.sin(k * Math.PI) * .75; g.scale.setScalar(size * (.6 + k * .7)); }); st.world.remove(g); };
    st.camTo({ pos: R0.pos.clone().lerp(V(tp.x * .6, R0.pos.y * .7, tp.z + 5.6), .4), look: R0.look.clone().lerp(V(tp.x, .9, tp.z), .7), fov: R0.fov }, 2.2, ease.io);

    if (kind === 'cross') { // 건너기
      if (b.hooks.planks && Math.abs(tp.x) < 1) {
        const z0 = b.hooks.planks[0].parent.position.z; follow(tp.x, z0 + 1.6);
        await pl.walkTo(tp.x, z0 + .2, { speed: 1.5 }); pl.crouch = .35; near(V(tp.x, .6, z0 - .6), 3.4, 1.4); showCap(); await ui.sleep(700); pl.crouch = 0;
        const zEnd = z0 - 7.2; st.camTo({ pos: V(tp.x + 1.6, 2.1, z0 + 2.6), look: V(tp.x, .9, zEnd - 1), fov: R0.fov }, 4.8, ease.lin);
        const lift = () => { const k = clamp((z0 - pl.root.position.z) / 11); pl.root.position.y = pl.root.position.z < z0 ? .34 + Math.sin(k * Math.PI) * .28 : 0; }; st.tickers.push(lift);
        await pl.walkTo(tp.x, zEnd, { speed: 1.35 });
      } else {
        follow(tp.x, tp.z); await pl.walkTo(tp.x, tp.z, { speed: 1.5 });
        const far = V(tp.x + dir.x * 4, 0, tp.z + dir.z * 4 - 1.5); pl.lookAt(V(far.x, 1.2, far.z)); near(V(tp.x, 1 * Sc, tp.z), 3.2); showCap(); await ui.sleep(900); pl.lookAt(null);
        follow(far.x, far.z + 1); away(far); await pl.walkTo(far.x, far.z, { speed: 1.35 });
      }
    } else if (kind === 'talk' || kind === 'hold' || (kind === 'give' && a) || (kind === 'farewell' && a)) { // 사람에게: 상대가 돌아보고 반응한다
      follow(tp.x - dir.x * 1.8, tp.z - dir.z * 1.8);
      await pl.walkTo(tp.x, tp.z, { speed: 1.5, stop: kind === 'hold' ? .75 : 1.1 });
      const ah = (a.body ? a.body.scale.y : 1) * 1.3 + a.root.position.y, mid = pl.root.position.clone().lerp(a.root.position, .5).setY(Math.max(.9, (1.25 * Sc + ah) / 2));
      a.face && a.face(pl.root.position.x, pl.root.position.z); a.lookAt(pl.root.position.clone().setY(1.3 * Sc)); pl.lookAt(a.root.position.clone().setY(ah)); if (a.feel) a.feel('surprise', .9);
      { const d2 = V(tp.x - pl.root.position.x, 0, tp.z - pl.root.position.z).normalize(); let pp = V(-d2.z, 0, d2.x); if (pp.z < 0) pp.multiplyScalar(-1); pp.lerp(V(0, 0, 1), .35).normalize(); st.camTo({ pos: mid.clone().add(pp.multiplyScalar((st.portrait ? 4.4 : 4.2) * pull)).setY(.82 * Sc + (.38 * Sc + .35) * pull), look: mid.clone().setY(.82 * Sc), fov: R0.fov * (st.portrait ? .9 : .8) }, 1.2, ease.io); } await ui.sleep(500); showCap(); // 두 사람이 다 보이게 옆에서 잡는다
      if (kind === 'talk') { pl.bow = .35; await ui.sleep(400); pl.bow = 0; pl.say(true); pl.gesture = 1; await ui.sleep(900); pl.say(false); pl.gesture = 0; if (a.feel) a.feel('smile', 3); a.nod && a.nod(2); a.say(true); if ('gesture' in a) a.gesture = 1; await ui.sleep(1100); a.say(false); if ('gesture' in a) a.gesture = 0; pl.nod(1); }
      else if (kind === 'hold') { pl.offer = 1; await ui.sleep(500); if ('offer' in a) a.offer = 1; if (a.feel) a.feel('smile', 3); await spark(mid.clone().setY(.95 * Sc), 0xffe2b0, .9); a.nod && a.nod(1); await ui.sleep(500); pl.offer = 0; if ('offer' in a) a.offer = 0; }
      else if (kind === 'give') { pl.offer = 1; await ui.sleep(450); const it = makeItem({ item: { shape: 'pouch' } }); it.scale.setScalar(.9); it.position.copy(pl.root.position).setY(1.0 * Sc); st.world.add(it); const p0 = it.position.clone(), p1 = a.root.position.clone().setY(Math.min(ah - .25, 1.05)); if ('offer' in a) a.offer = 1; await T.run(.7, k => { it.position.lerpVectors(p0, p1, k); it.position.y += Math.sin(k * Math.PI) * .18; }, ease.io); if (a.feel) a.feel('smile', 3); a.nod && a.nod(2); await ui.sleep(600); st.world.remove(it); pl.offer = 0; if ('offer' in a) a.offer = 0; }
      else { pl.wave = 1; if ('wave' in a) a.wave = 1; await ui.sleep(900); const out = V(a.root.position.x + (a.root.position.x > 0 ? 6 : -6), 0, a.root.position.z - 5); a.lookAt(null); a.setPose && a.setPose('stand'); a.walkTo(out.x, out.z, { speed: 1.2 }); await ui.sleep(1500); pl.wave = 0; }
      if (sets.companion && a.setPose && kind !== 'farewell') { a.setPose('stand'); a.root.position.y = 0; a.look = null; st.companions.push(a); }
    } else if (kind === 'wait') { // 기다리기: 그 자리에 앉아 때가 바뀌기를 본다
      const seat = o && /bench/.test(o.userData.kind || '');
      if (t.type !== 'self') await pl.walkTo(tp.x + (seat ? 0 : -dir.x * .7), tp.z + (seat ? .15 : -dir.z * .7), { speed: 1.5 });
      pl.root.rotation.y = Math.PI * (seat ? 0 : 1); pl.setPose('sit'); pl.root.position.y = seat ? .36 : 0; near(pl.root.position.clone().setY(.7), 3.4); showCap(); watch();
      const m0 = st.mood; await st.moodTo(mixMood(m0, moodFor('night', 'mist'), .3), 1.4); await ui.sleep(500); await st.moodTo(m0, 1.0);
    } else { // 물건에게
      const stop = kind === 'sit' ? (o && o.userData.kind === 'tea' ? .95 : .0) /* 찻상은 뚫고 들어가지 않고 곁에 앉는다. 걸상·돗자리·바위는 그 자리에 */ : kind === 'strike' ? .8 : .9;
      await pl.walkTo(tp.x, tp.z + (kind === 'sit' ? .12 : 0), { speed: 1.5, stop }); follow(tp.x - dir.x * 2, tp.z - dir.z * 2 + .6);
      const oh = o ? Math.min(1.1, .35 * (o.scale.y || 1)) : .4, focus = V(tp.x, Math.max(.6, (oh + 1.0 * Sc) / 2), tp.z);
      if (kind !== 'sit') pl.lookAt(V(tp.x, oh, tp.z));
      near(focus, kind === 'sit' ? 3.4 : 2.9); await ui.sleep(350); showCap();
      if (kind === 'strike') { // 치기·불기: 물건이 울리고, 둘레 사람이 돌아본다
        pl.strike = 1; watch('smile'); const body = (o && o.userData.body) || o, s0 = body ? body.scale.clone() : null, r0 = o ? o.rotation.z : 0, t0 = performance.now();
        const beat = () => { const k = (performance.now() - t0) / 1000, p = Math.abs(Math.sin(k * 9)); if (body) body.scale.set(s0.x * (1 + p * .07), s0.y * (1 - p * .05), s0.z * (1 + p * .07)); if (o && o.userData.swing) o.rotation.z = r0 + Math.sin(k * 5) * .12; }; st.tickers.push(beat);
        for (let i = 0; i < 4; i++) { app.audio.drop(); spark(V(tp.x, oh + .5, tp.z + .2), 0xffe6b0, .8 + i * .15); cast.forEach(c => c.nod && c.nod(1)); await ui.sleep(480); }
        pl.strike = 0; const ix = st.tickers.indexOf(beat); if (ix >= 0) st.tickers.splice(ix, 1); if (body) body.scale.copy(s0);
      } else if (kind === 'kindle') { // 불 피우기
        pl.crouch = .6; pl.tie = .8; await ui.sleep(900); const L = st.addLight ? st.addLight(tp.x, .7, tp.z, 0xffa040, 0, 7) : null; const g = glow(0xffb050, 1.2, 0); g.position.set(tp.x, .55, tp.z); st.world.add(g);
        await T.run(1.2, k => { g.material.opacity = k * .8; g.scale.setScalar(1.2 * (.4 + k)); if (L) L.intensity = k * 8; }, ease.out); watch('smile'); pl.tie = 0; pl.crouch = .3; await ui.sleep(700); pl.crouch = 0;
      } else if (kind === 'tie') { // 묶기
        pl.crouch = .45; pl.tie = 1; await ui.sleep(1500); pl.tie = 0; await spark(V(tp.x, oh + .2, tp.z), 0xfff0cc, .9); pl.crouch = 0; pl.nod(1);
      } else if (kind === 'sit') { // 앉기
        pl.root.rotation.y = 0; pl.setPose('sit'); pl.root.position.y = (o && /bench|table/.test(o.userData.kind || '')) ? .34 * (o.scale.y || 1) : 0; watch(); await ui.sleep(1200); cast.forEach(c => { if (c.nod) c.nod(1); if (c.feel) c.feel('smile', 2.5); }); await ui.sleep(900);
      } else if (kind === 'give') { // 건네기·놓아두기: 가진 것을 내려놓는다. 물건은 그 자리에 남는다.
        pl.crouch = .45; pl.offer = 1; await ui.sleep(500); const it = makeItem({ item: { shape: 'pouch' } }); it.scale.setScalar(.8); const p0 = pl.root.position.clone().setY(.8 * Sc), p1 = V(tp.x, oh + .12, tp.z); it.position.copy(p0); st.world.add(it);
        await T.run(.6, k => { it.position.lerpVectors(p0, p1, k); it.position.y += Math.sin(k * Math.PI) * .15; }, ease.io); app.audio.drop(); watch('smile'); cast.forEach(c => c.nod && c.nod(2)); pl.offer = 0; pl.crouch = 0; await ui.sleep(800);
      } else if (kind === 'pick') { // 줍기: 손에 들어 보고 보따리에 넣는다
        pl.crouch = .55; pl.reach = 1; await ui.sleep(650);
        if (o) { const p0 = o.position.clone(), s0 = o.scale.x, p1 = pl.root.position.clone().setY(1.05 * Sc).add(dir.clone().multiplyScalar(.3)); await T.run(.6, k => { o.position.lerpVectors(p0, p1, k); o.scale.setScalar(s0 * (1 - k * .45)); }, ease.io); pl.crouch = 0; pl.nod(1); await ui.sleep(650);
          const p2 = pl.root.position.clone().setY(1.05 * Sc).sub(dir.clone().multiplyScalar(.25)); await T.run(.5, k => { o.position.lerpVectors(p1, p2, k); o.scale.setScalar(s0 * .55 * (1 - k * .9)); }, ease.io); o.visible = false; }
        pl.reach = 0; pl.crouch = 0;
      } else if (kind === 'farewell') { pl.wave = 1; watch(); await ui.sleep(1400); pl.wave = 0; }
      else { // 들여다보기: 몸을 기울여 살핀다. 물건이 빛으로 답한다.
        pl.bow = .7; pl.crouch = .25; await ui.sleep(700); if (o) { const y0 = o.position.y; await Promise.all([spark(V(tp.x, oh + .35, tp.z), 0xfff0cc, 1.4), T.run(.8, k => { o.position.y = y0 + Math.sin(k * Math.PI) * .06; })]); o.position.y = y0; } pl.nod(1); await ui.sleep(500); pl.bow = 0; pl.crouch = 0;
      }
      await ui.sleep(250);
    }
    if (sets.item) app.audio.chime(5);
    away();
  }

  // ---------- 회상 이야기: 우물에 비친 어린 날 ----------
  async recall(scene, R) {
    const { app, ui, stage: st, P } = this, T = st.tweens, M = STORY.memory;
    // 짧은 물음은 우물이 아니라 지금 지나는 고장 안에서 묻는다(물음마다 컷이 바뀐다)
    const first = P.nextItem ? P.nextItem(app.session, scene.id) : null, here = first && first.quick && !first.memory ? REGION_PLACE[scene.region] : null;
    const b = here ? st.buildScene({ ...scene, place: here, time: 'dusk', weather: 'clear', props: [], cast: [], choices: [] }, { ...app.session.state, weather: 'clear', time: 'dusk' }, { age: R.age, seed: app.seed + 5 })
      : st.buildScene({ ...scene, place: 'well', time: 'night', weather: 'clear', props: [], cast: [], choices: [] }, { ...app.session.state, weather: 'clear', time: 'night' }, { age: R.age, seed: app.seed + 5 });
    const wp = b.hooks.wellPos || V(0, .5, -3), P0 = st.portrait;
    if (!here) st.setCam({ pos: wp.clone().add(P0 ? V(0, 5.0, 5.3) : V(0, 3.6, 5.6)), look: wp.clone().add(P0 ? V(0, -.3, .2) : V(0, -.1, -.4)), fov: P0 ? 58 : 38 }); st.baseRig = { pos: st.cam.pos.clone(), look: st.cam.look.clone(), fov: st.cam.fov };
    const pl = st.player; if (here) pl.root.position.set(b.S.home.x, 0, b.S.home.z); else { pl.root.position.set(wp.x - (P0 ? 1.0 : 2.0), 0, wp.z + (P0 ? 1.8 : .9)); pl.face(wp.x, wp.z); pl.lookAt(wp.clone()); } st.companions.forEach(c => { c.root.visible = false; });
    const cine = here ? new QuickCine(this, b, R, here) : new MemoryCine(this, st.mood), again = () => setTimeout(() => cine.again(), 80); window.addEventListener('resize', again);
    { /* 컷 사이의 가림막은 다음 그림 때 걷힌다(cinema.js). 그림 부름이 끊겨 있어도 걷히게 시계로 받친다. 그사이 다시 가렸으면 건드리지 않는다 */
      let covers = 0; const cover = cine.cover.bind(cine), uncover = cine.uncover.bind(cine); cine.cover = (k) => { covers++; cover(k); }; cine.uncover = () => { const n = covers; uncover(); setTimeout(() => { if (n === covers && cine.veil) cine.veil.classList.remove('on'); }, 160); }; } app.cineKind = here ? 'quick' : 'memory';
    // 수면 그림
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; if (app._recallTex) app._recallTex.dispose(); app._recallTex = tex; /* 앞 회상의 수면 그림은 그 장면이 치워진 뒤인 지금 버린다 */
    const water = b.hooks.water; if (water) { water.material.map = tex; water.material.needsUpdate = true; }
    const ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0xdff0ff, transparent: true, opacity: 0, fog: false, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.copy(wp).setY(wp.y + .02); st.world.add(ring);
    const ripple = () => { app.audio.drop(); return T.run(1.1, k => { ring.scale.setScalar(.1 + k * 1.15); ring.material.opacity = (1 - k) * .7; }, ease.out); };
    const paint = (key, label) => { drawWater(cv, key, label); tex.needsUpdate = true; };
    paint('still');
    const box = $('div', 'recall'); ui.layer.append(box); box.style.pointerEvents = 'auto';
    const done = () => { window.removeEventListener('resize', again); cine.end(); box.remove(); st.world.remove(ring); };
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
      if (item.memory) cine.leave();
      if (item.memory && !here) st.camTo(item.memory ? { pos: wp.clone().add(P0 ? V(0, 5.9, 6.4) : V(0, 4.9, 7.0)), look: wp.clone().add(P0 ? V(0, -.3, 1.25) : V(0, -.1, 1.5)), fov: st.baseRig.fov } : st.baseRig, st.reduced ? 0.01 : .8, ease.io);
      const ans = await new Promise(async (res) => {
        hudFor(() => res({ undo: true }));
        if (item.memory) return this.memoryItem(scene, item, b, box, wp, paint, ripple, res);
        box.innerHTML = `<div class="rq${item.quick ? ' fit' : ''}">${(item.stageTitle || item.imagined) ? `<p class="rk">${esc([item.stageTitle, item.imagined ? '그때의 나라면' : ''].filter(Boolean).join(' · '))}</p>` : ''}<p class="rt" tabindex="-1"></p></div><div class="slips" role="group" aria-label="떠오르는 답"></div><div class="rsmall"><button type="button" data-a="unknown">${esc(M.unknown)}</button><button type="button" data-a="skip">넘어가기</button></div>`;
        const rt = box.querySelector('.rt'), sl = box.querySelector('.slips');
        box.querySelectorAll('.rsmall button').forEach(bn => bn.onclick = () => res({ answer: bn.dataset.a }));
        rt.textContent = tie(item.text);
        item.answers.forEach((a, i) => { const ai = i; if (item.quick) i = 0; const bn = $('button', 'slip', esc(a.text)); bn.type = 'button'; bn.style.setProperty('--r', ((i % 2 ? 1 : -1) * (.5 + i * .25)) + 'deg'); bn.style.transitionDelay = (i * 90) + 'ms'; bn.onclick = () => { bn.classList.add('sent'); res({ answer: a.id, i: ai, n: item.answers.length }); }; sl.append(bn); });
        try { cine.show(item, box, wkey); } catch (e) { app.cineErr = String(e && e.stack || e); try { cine.leave(); } catch (_) {} cine.uncover(); } /* 컷이 어긋나면 보던 눈과 자리로 되돌린다 */ /* 글과 답이 다 놓인 크기로 빈 자리를 재고 컷을 놓는다. 컷이 어긋나도 물음은 그대로 묻는다 */
        if (item.quick) ui.announce(item.text); else { sl.inert = true; rt.textContent = ''; await this.type(rt, item.text, box); sl.inert = false; } /* 짧은 물음은 글자 움직임 없이 바로 보인다 */
        soon(() => sl.classList.add('on'));
      });
      if (this._memClean) { this._memClean(); this._memClean = null; }
      if (ans.undo) { const before = app.session; app.session = P.undo(app.session); const ns = P.nextScene(app.session); if (!ns || ns.id !== scene.id) { app.session = before; if (scene.recall && scene.recall.more) continue; result = 'undo'; break; } continue; }
      box.querySelectorAll('button').forEach(bn => { bn.disabled = true; });
      app.session = P.answerItem(app.session, scene.id, item.id, ans.answer);
      if (!item.memory) { if (!here) ripple(); await cine.react(cine.actor, ans.i ?? -1, ans.n || 1); } else await ripple();
      if (ans.after) { box.innerHTML = ''; await ui.captionWait(ans.after, 1800); }
    }
    done(); return result;
  }
  async type(el, text, tapArea) {
    const ui = this.ui; ui.announce(text); text = tie(text); el.textContent = '';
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
    let render = () => {
      for (const e of els) e.el.setAttribute('aria-pressed', String(sel === e.k));
      for (const [k, m] of Object.entries(stones)) if (!m.userData.sunk) m.position.y = sel === k ? .5 : .09;
      if (sel) {
        bar.innerHTML = `<div class="age-box"><output>${esc(ageText(age))}</output> <label class="sr" for="mem-age">${esc(M.age)}</label><input id="mem-age" type="range" min="${lo}" max="${hi}" step="1" value="${age}"></div><div class="row"><button type="button" class="go">${esc(M.place)}</button></div>`;
        const inp = bar.querySelector('input'), out = bar.querySelector('output'); paint('stones', ageText(age));
        inp.oninput = () => { age = +inp.value; out.textContent = ageText(age); paint('stones', ageText(age)); };
        bar.querySelector('.go').onclick = async () => { const k = sel, m = stones[k]; sel = null; m.userData.sunk = true; placed.push({ kind: k, ageFrom: Math.max(lo, age - 1), ageTo: Math.min(hi, age + 1) }); const p0 = m.position.clone(), ang = placed.length * 1.1; await T.run(.7, t => { m.position.lerpVectors(p0, V(wp.x + Math.cos(ang) * .6, wp.y, wp.z + Math.sin(ang) * .5), t); m.position.y += Math.sin(t * Math.PI) * 1.1; }, ease.io); ripple(); paint('stones'); const n = makeMemoryStone(k); n.scale.setScalar(1.5); n.position.copy(m.userData.home); st.world.add(n); n.castShadow = true; stones[k + placed.length] = m; stones[k] = n; n.userData.home = m.userData.home; ui.announce(`${M.kinds[k]}, ${ageText(age)}에 놓았어요`); render(); };
      } else {
        bar.innerHTML = `${placed.length ? `<div class="row"><button type="button" class="go" data-a="done">${esc(M.done)}</button></div>` : ''}<div class="row eq">${placed.length ? '' : `<button type="button" class="chip ghost" data-a="none">${esc(M.none)}</button>`}<button type="button" class="chip ghost" data-a="unknown">${esc(M.unknown)}</button><button type="button" class="chip ghost" data-a="skip">${esc(M.skip)}</button></div>`;
        bar.querySelectorAll('[data-a]').forEach(bn => bn.onclick = () => { const a = bn.dataset.a; if (a === 'done') finish(placed, M.after.stones); else if (a === 'none') finish(placed.length ? placed : [{ kind: 'none', ageFrom: lo, ageTo: hi }], placed.length ? M.after.stones : M.after.none); else finish(placed.length ? placed : a, M.after[a]); });
        paint('stones');
      }
    };
    kinds.forEach(k => { const el = $('button', 'stone-b', `<span>${esc(M.kinds[k])}</span>`); el.type = 'button'; el.setAttribute('aria-pressed', 'false'); el.onclick = () => { sel = sel === k ? null : k; app.audio.tick(); render(); }; wrap.append(el); els.push({ el, k }); });
    // 돌 단추의 자리. 한 돌의 몫은 돌 아랫도리와 그 밑 이름표까지이고, 몫끼리는 겹치지 않는다(이름표를 눌렀는데 아랫줄 돌이 잡히면 안 된다).
    // 화면이 작으면 돌 사이를 벌려 이름표가 나란히 들어가게 하고, 줄 사이가 좁으면 단추 키를 줄인다. 아래 판(나이 고르기, 다 놓았다)에 깔리는 단추는 판 위로 올리거나 잠깐 감춘다.
    let barTop = 1e9, n = 0, sp0 = P0 ? .98 : 1.05; const p2 = {}, base = sp0;
    const frame = () => {
      if (!(n++ % 12)) { const r = bar.getBoundingClientRect(); barTop = r.height > 4 ? r.top : 1e9; }
      const h0 = stones[kinds[0]].userData.home, ppu = Math.abs(st.project(tmp.set(h0.x + 1, h0.y, h0.z), p2).x - st.project(tmp.copy(h0), pos).x) || 88; /* 첫 줄에서 길이 1이 화면의 몇 px인가 */
      const per = P0 ? 3 : kinds.length, sp = clamp(Math.min(104, (st.w - 16) / per) / ppu, base, base * 1.8); /* 좁은 화면에서만 벌린다(넓은 화면의 자리는 그대로) */
      if (Math.abs(sp - sp0) > sp0 * .01) { sp0 = sp; kinds.forEach((k, i) => { const x = wp.x + (P0 ? i % 3 - 1 : i - 2.5) * sp; for (const [id, m] of Object.entries(stones)) if (id === k) { m.userData.home.x = x; if (!m.userData.sunk) m.position.x = x; } }); }
      let dx = 1e9, dy = 1e9;
      for (const e of els) { const p = st.project(tmp.copy(stones[e.k].userData.home), pos); e.x = p.x; e.y = p.y; }
      for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) { const ax = Math.abs(els[i].x - els[j].x), ay = Math.abs(els[i].y - els[j].y); if (ay < 24) dx = Math.min(dx, ax); else if (ax < 40) dy = Math.min(dy, ay); }
      const W = Math.round(clamp(dx - 6, 56, 96)), H = Math.round(clamp(dy - 4, 44, 66)), drop = 26 * clamp(st.h / 844, .7, 1) + 27.5; /* 이름표의 아랫단은 돌 자리에서 이만큼 아래 */
      if (W !== p2.W || H !== p2.H) { p2.W = W; p2.H = H; wrap.style.setProperty('--sw', W + 'px'); wrap.style.setProperty('--sh', H + 'px'); wrap.style.setProperty('--sf', clamp(W / 96 * 13.5, 11.5, 13.5).toFixed(1) + 'px'); }
      for (const e of els) { e.top = e.y + drop - H; e.away = false; }
      const s = sel && els.find(e => e.k === sel);
      if (s) { s.top -= Math.max(0, s.top + H - (barTop - 6)); for (const e of els) if (e !== s) e.away = e.top + H > barTop + 1 || (Math.abs(e.x - s.x) < W && Math.abs(e.top - s.top) < H); }
      else { const over = Math.min(48, Math.max(0, Math.max(...els.map(e => e.top)) + H - (barTop - 6))); if (over) for (const e of els) e.top -= over; }
      for (const e of els) { e.el.style.transform = `translate(${Math.round(e.x)}px,${Math.round(e.top)}px)`; e.el.classList.toggle('away', e.away); }
    };
    const render0 = render; render = () => { render0(); n = 0; frame(); }; /* 아래 판이 바뀌면 곧바로 다시 잰다 */
    st.onFrame = frame; render();
  }

  // ---------- 끝: 동트는 고개 ----------
  async dawn() {
    const { app, ui, stage: st } = this, T = st.tweens, D = STORY.dawn, R = STORY.regions.dawn, E = app.engines;
    dab('dawn');
    const spec = { place: 'dawn_pass', time: 'dawn', weather: 'clear', cast: [{ id: 'elder', role: 'elder', slot: 'center_far', pose: 'stand' }], props: [], choices: [] };
    // 동트는 고개는 겹으로 세지 않는다. 문패에는 겹 번호와 한 줄 없이 지난 만큼의 등불만 켜 둔다
    const walkedN = walkedCount(app.session.history), kept = keepsOf(app.session.history), fresh = app.keepHold, talk = dawnTalk();
    await ui.fade(true); ui.clear(); await ui.titleCard(R.name, R.stage, { lamps: lamps(doorplate('dawn', { walked: walkedN }).on) });
    const b = st.buildScene(spec, app.session.state, { age: R.age, seed: app.seed + 9 });
    const elder = st.objs['cast:elder'], pl = st.player, home = b.S.home; elder.root.rotation.y = 0;
    // 건너뛰기: 걷기까지 넘긴다. rush가 남으면 다음 판에서 순간 이동하니 걷기가 끝나면, 그리고 이 장면이 어떻게 끝나든 끈다.
    let skipped = false, walked = false, onSkip = null; const rushAll = (on) => { pl.rush = on; st.companions.forEach(c => { c.rush = on; }); };
    try {
    const own = PEN.on && b.hooks.mood ? { ...moodFor('day'), ...b.hooks.mood } : moodFor('dawn'), first = mixMood(moodFor('night'), own, PEN.on ? .6 : .25); if (PEN.on) first.discSize = 0; st.applyMood(first); pl.root.position.set(home.x, 0, home.z + 2.5);
    ui.setHud([{ icon: 'pause', label: '멈춤', on: () => app.pauseMenu() }, 'sp', this.where(null, R.name, walkedN), 'sp', { icon: 'skip', text: '건너뛰기', label: '끝 장면 건너뛰기', on: () => { skipped = true; ui.fast = true; T.speed = 100; T.flush(); if (!walked) rushAll(true); else if (st.player !== pl) st.player.rush = true; /* 방에서 걷는 중 */ if (ui._advance) ui._advance(); if (onSkip) onSkip(); } }]);
    if (PEN.on) { st.baseRig = doorEye('far', st.portrait); st.setCam(st.baseRig); }
    ui.fade(false, { ms: 1200 }); st.moodTo(own, app.reduced ? 0 : 7);
    ui.caption(D.caption);
    const ep = elder.root.position; elder.lookAt(V(home.x, 1.3, home.z)); elder.wave = 1;
    st.camTo(PEN.on ? doorEye('near', st.portrait) : { pos: V(ep.x + 1.5, 1.9, ep.z + 5.4), look: V(ep.x - .25, 1.3, ep.z), fov: st.baseRig.fov }, 5);
    st.companions.forEach((c, i) => c.walkTo(ep.x + (i % 2 ? 1.6 : PEN.on ? .2 : -1.6), ep.z + 2.6, { speed: 1 }));
    const walk = pl.walkTo(ep.x + (PEN.on ? 1.05 : -1.05), ep.z + (PEN.on ? .9 : 1.45), { speed: .95, stop: .1 }); if (skipped) rushAll(true); await walk; walked = true; rushAll(false); pl.face(ep.x, ep.z); elder.wave = 0; pl.lookAt(V(ep.x, 1.4, ep.z)); elder.lookAt(pl.root.position.clone().setY(1.3)); ui.caption('');
    // 봉투를 연다: 기억을 듣기 전에 짚어 둔 것과 견준다
    const mem = safe(() => E.persona.memories(app.session), []), fc = (app.forecast || []); app.memories = mem; app.compare = recallCompare(E, fc, mem, app.untilAge);
    // 인사에 물음 하나를 잇고(말풍선은 늘리지 않는다) 속말 한 줄로 받는다. 길에서 생긴 것이 하나도 없으면 묻지 않는다
    const hi = app.name ? STORY.name.dawn(app.name, josa(app.name, '아/야')) : '';
    if (kept.length) { await ui.say([[hi, talk.ask].filter(Boolean).join(' ')], { actor: elder }); ui.hush(); await ui.captionWait(talk.pocket, 1200); await ui.say([D.openLine], { actor: elder }); }
    else await ui.say([hi || null, D.openLine], { actor: elder });
    if (!ui.fast) { const env = makeEnvelope(); env.position.set(ep.x, 1.25, ep.z + .6); env.rotation.x = 1.1; env.scale.setScalar(.01); st.world.add(env); elder.reach = 1; await T.run(.6, k => env.scale.setScalar(k * 1.6), ease.back); await ui.sleep(300); await this.letter(app.compare, fc); st.world.remove(env); elder.reach = 0; }
    // 이름
    app.persona = safe(() => E.persona.result(app.session), null); app.fusion = safe(() => E.fusion.fuse(app.saju, app.persona, { stopped: !!this.stopped }), null) || { title: STORY.dawn.plain, sameness: [], difference: [], advice: [], cards: [], elderLines: [] };
    const lines = (app.fusion.elderLines || []).slice(0, 5);
    await ui.say(lines.slice(0, -1), { actor: elder });
    if (!PEN.on) st.camTo({ pos: V(ep.x + .9, 1.6, ep.z + 4.9), look: V(ep.x - .4, 1.35, ep.z), fov: st.baseRig.fov }, 2.4); st.tintTo(null, 0, 2);
    // 이름 카드: 위에 작은 두 줄(올 때부터 들고 있던 것 / 길에서 생긴 것), 그 아래 이름. 일곱째 것은 여기서 처음 보인다(어느 답이든 같은 자리, 같은 방식)
    app.keepHold = null;
    const card = $('div', 'name-card', `${rowsHtml(app.bundle, kept, { fresh })}<small>${esc(D.name)}</small><h2>${nameHtml(app.fusion.title, frontOf(app))}</h2>`); ui.root.append(card);
    if (lines.length) await ui.say(lines.slice(-1), { actor: elder }); ui.hush();
    await ui.sleep(400); card.classList.add('on'); ui.announce([`${D.name}: ${app.fusion.title}`, rowsSay(app.bundle, kept)].filter(Boolean).join('. '));
    // 이름은 앞쪽부터 켜진다. 덜 걸은 판은 뒤쪽이 흐린 채 문 앞에서 끝난다
    const stopped = !!this.stopped, calm = () => { rushAll(false); ui.fast = false; T.speed = app.reduced ? 100 : 1; };
    await lightName(this, card, { count: kept.length, stopped });
    if (!skipped) { if (stopped) { for (const t of ROOM.shut) await ui.captionWait(t, 1600); await ui.say([ROOM.elderShut], { actor: elder }); ui.hush(); } else await ui.captionWait(ROOM.name, 1200); }
    calm(); const ask = (text) => new Promise(res => { onSkip = () => res(); ui.setBar([[{ kind: 'go', text, on: res }]], {}); }), end = () => new Promise(res => ui.setBar([[{ kind: 'go', text: D.toResult, on: res }]], {}));
    if (!stopped && !skipped) { await ask(ROOM.go); onSkip = null; if (!skipped) { card.remove(); await enterRoom(this, selvesOf(app.session.history, app.round, app.met), { elder, gone: () => skipped, rushAll: (on) => { st.player.rush = on; } }); st.player.rush = false; } calm(); }
    await end(); card.remove(); ui.clear();
    } finally { rushAll(false); if (st.player) st.player.rush = false; ui.fast = false; T.speed = app.reduced ? 100 : 1; }
  }
  letter(cmp, forecast) {
    const { ui } = this, KM = STORY.memory.kinds;
    return new Promise(res => {
      const bg = $('div', 'sheet-bg on'), el = $('div', 'letter'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '봉투에 적혀 있던 것');
      const badge = { hit: ['겹침', 'hit'], miss: ['빗나감', 'miss'], unforeseen: ['못 짚음', 'unf'], unknown: ['못 들음', ''], quiet: ['고요', ''] };
      const fById = Object.fromEntries(forecast.map(f => [f.id, f]));
      let rows = '';
      for (const it of cmp.items || []) { const bd = badge[it.type] || ['', '']; const f = fById[it.forecastId]; const mm = (it.memories || []).filter(m => m.kind !== 'none').map(m => KM[m.kind] || m.kind).join(', '); const a0 = it.ageFrom ?? (f && f.ageFrom), a1 = it.ageTo ?? (f && f.ageTo), ages = `${a1 == null || a0 === a1 ? a0 : `${a0}~${a1}`}살 무렵`, body = f ? `<i class="ag">${ages}</i> ${esc(f.line)}` + (mm ? ` <em>— 들려준 기억: ${esc(mm)}</em>` : '') : `<i class="ag">${ages}</i> ${esc(mm || '별일 없었습니다')}`; rows += `<li><b class="${bd[1]}">${bd[0]}</b><span>${body}</span></li>`; }
      if ((cmp.later || []).length) rows += `<li><b>아직</b><span>뒤의 ${cmp.later.length}곳은 묻지 않은 나이라 펴 보지 않았습니다.</span></li>`;
      if (!rows) rows = '<li><b>빈 봉투</b><span>이번에는 짚어 둔 시기가 없었습니다.</span></li>';
      el.innerHTML = `<h3>봉투에 적혀 있던 것</h3><p class="d">기억을 듣기 전에 먼저 적어 봉해 둔 것입니다. 들은 뒤에 고치지 않았습니다.</p><ul>${rows}</ul><p class="note">${esc(cmp.text || '')} 이것으로 사주가 맞다거나 틀리다고 판단할 수는 없습니다.</p><div class="acts"><button type="button" class="btn">접어 넣기</button></div>`;
      ui.root.append(bg, el); soon(() => el.classList.add('on')); const bn = el.querySelector('.btn'); bn.focus({ preventScroll: true });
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
