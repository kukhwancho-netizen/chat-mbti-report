// 흐름: 초가 마당(태어난 때) → 보따리 → 여정 → 동트는 고개 → 결과.
import { UI, $, esc } from './ui.js';
import { Audio } from './audio.js';
import * as engines from './engines.js';
import { STORY } from './story.js';
import { changedSlots, recallCompare, cleanName } from './labels.js';
import { Save } from './save.js';
import { setLook, bornLooks, sideOf } from './cast.js';
import { showResult } from './result.js';
import { faceFor } from './cards.js';
import { openTrail, pastSheet, keepPast, wipePast } from './trail.js';
import { guardPhone } from './phone.js';
import { PEN, onDraw, setDraw, penOff } from './pen.js';
import { drawCards, dressPage } from './draw.js';
import { gateQuery, isLocalHost, drawRound, roadSeed } from './round.js';
import { keepPulse, retire, VOID } from './pulse.js';
import { ownFoot, openCredits, CREDITS } from './credits.js';

const SAMPLE = { calendar: 'solar', leap: false, year: 1990, month: 5, day: 15, hour: 15, minute: 20, timeUnknown: false, gender: 'F', place: { name: '부산', lon: 129.08, lat: 35.18 } };
const fresh = () => ({ calendar: 'solar', leap: false, year: 1990, month: 6, day: 15, hour: 12, minute: 0, timeUnknown: false, gender: null, place: null });

let opened = null; // 처음 열 때 받은 것. 「처음으로 돌아가기」가 창을 새로 열지 않고 다시 시작하는 데 쓴다(메모리에만)
export async function start({ gl, query, progress, notes = null, carry = null }) {
  opened = { gl, query, notes };
  query = gateQuery(query, location.hostname); /* 시험용 주소 값(at, plan, round …)은 이 기기에서 띄운 주소에서만 읽는다. 공개 주소에서는 nogl·rm·nosw만 남는다 */
  if (carry) { /* 처음으로 돌아온 판: 고른 그림을 그대로 둔다 */ } else if (query.get('look') === 'old') penOff(); else setDraw(query.get('look')); /* 시험용: 그림을 정해 놓고 연다(이 기기에서 띄운 주소에서만). old는 잉크 선이 안 되는 기기의 모습 */
  const reduced = carry ? carry.reduced : query.get('rm') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.body.classList.toggle('rm', reduced);
  document.title = `${STORY.title} — ${STORY.subtitle}`; /* 창 제목도 story.js의 title에서 읽는다 */
  const app = { gl, query, reduced, engines, audio: carry ? carry.audio : new Audio(), answers: fresh(), seed: 1, round: 0, cardSalt: null, offline: carry ? carry.offline : 'none', resumed: false, past: carry ? carry.past : [], walking: false };
  Save.purgeOld(); /* 옛 판이 기기에 남긴 것은 읽지 않고 지운다. 이 판은 기기에 아무것도 남기지 않는다 */
  const leaving = (e) => { if (app.walking) { e.preventDefault(); e.returnValue = ''; } }; addEventListener('beforeunload', leaving); /* 길을 걷는 중에만 묻는다. 첫 화면과 결과를 본 뒤에는 묻지 않는다 */
  app.ui = new UI(document.getElementById('ui'), { reduced });
  app.hudItems = ({ skip } = {}) => [{ icon: 'pause', label: '멈춤', on: () => app.pauseMenu() }, ...(app.past.length && !app.walking ? [{ text: '지난 여정', label: `지난 여정 ${app.past.length}개 보기`, on: () => pastSheet(app) }] : []), 'sp', skip ? { icon: 'skip', text: '건너뛰기', label: '이 대목 건너뛰기', on: skip } : 'sp'];
  app.pauseMenu = () => pauseMenu(app); dressPage();
  // 첫 화면 아래의 작은 글(권리 줄과 「만든 것들」): 첫 인사 동안만 두고, 첫 물음이 시작되면 걷는다(intake.js·flat.js가 firstDone을 부른다)
  let footOff = null; app.firstShow = () => { if (!footOff) footOff = ownFoot(app); }; app.firstDone = () => { if (footOff) { footOff(); footOff = null; } };
  const offDraw = onDraw(() => { if (app.stage && app.stage.paused && app.stage.pen) app.stage.redraw(); }); /* 멈춤 창 뒤의 화면도 고르는 대로 바뀐다 */
  // 받은 엽서(boot.js가 띄운다): 엽서를 보는 동안에는 첫 인사를 시작하지 않고 기다린다. 길을 걷는 중에 온 엽서는 덮지 않는다. 엽서의 내용은 app에 들이지 않는다
  app.noteGate = () => (notes ? notes.gate() : Promise.resolve()); if (notes) notes.busy = () => !!app.walking;
  const pq = query.get('plan'); if (engines.plans[pq]) { app.planName = pq; app.plan = engines.plans[pq]; app.planFixed = true; } // 시험용: 길을 주소로 정한다
  else if (query.get('at')) { app.planName = 'first'; app.plan = engines.plans.first; app.planFixed = true; }
  app.marks = []; app.mark = (name) => { app.marks.push([name, Math.round(performance.now())]); }; app.mark('start'); // 구간별 걸린 시간을 잰다(기기 안에서만 쓴다)
  if (isLocalHost(location.hostname)) window.__app = app; // 시험용 손잡이: 이 기기에서 띄운 주소에서만 붙인다. 공개 주소에서는 창 밖에서 태어난 때·회차·길 씨앗·카드 소금을 들여다볼 손잡이가 없다
  if (gl) {
    const { Stage } = await import('./stage.js');
    try { app.stage = new Stage(document.getElementById('stage'), { reduced, lockQuality: query.get('q') }); } catch (e) { gl = app.gl = false; }
  }
  document.body.classList.toggle('nogl', !gl);
  app.unhook = () => { removeEventListener('beforeunload', leaving); offDraw(); }; /* 처음으로 돌아갈 때 이 판이 걸어 둔 것을 뗀다 */
  if (gl && notes) notes.setPainter(faceFor); /* 엽서에 그린 동물의 얼굴: 3D가 되는 기기에서만, 준비된 뒤에 올라온다 */
  guardPhone(app); /* 휴대폰에서 흔한 탈: 돌린 화면, 다른 앱에 다녀온 뒤, 뒤로 가기로 돌아왔을 때 */
  if (gl) {
    const [{ Intake }, { Journey }] = await Promise.all([import('./intake.js'), import('./journey.js')]);
    app.Intake = Intake; app.Journey = Journey; app.stage.start(); app.pulse = keepPulse(app.stage); /* 그림 부름이 끊겨도 움직임이 시계로 이어진다 */
    progress(96, '');
    loop3d(app);
  } else { const { runFlat } = await import('./flat.js'); app.firstShow(); runFlat(app); }
  setTimeout(() => registerSW(app), 2500); /* 인터넷 없이 열리게 하는 준비는 첫 화면이 뜬 뒤에 한다. 느린 통신에서 화면이 쓸 파일과 다투지 않게 */
}

function prepare(app) { // 시험·미리보기용: 예시 생일로 앞 단계를 건너뛴다(주소에는 단계 이름만 들어간다)
  const E = app.engines, a = app.answers = { ...SAMPLE };
  app.saju = E.saju.computeSaju({ calendar: a.calendar, leapMonth: false, year: a.year, month: a.month, day: a.day, hour: a.hour, minute: a.minute, gender: a.gender, longitude: a.place.lon, timeZone: 'Asia/Seoul', options: { dayBoundary: '23', trueSolarTime: false } });
  app.reading = E.saju.readSaju(app.saju, { year: new Date().getFullYear(), month: new Date().getMonth() + 1, day: new Date().getDate() }); app.bundle = E.saju.packBundle(app.saju); app.name = cleanName(app.query.get('name') || ''); app.look = setLook(app.query.get('animal') ? { animal: app.query.get('animal'), color: app.query.get('color') } : null) || setLook(bornLooks(app.saju)[0] || null); /* 겉모습: 주소에 없으면 태어난 해의 동물 */
  app.untilAge = new Date().getFullYear() - a.year; app.forecast = E.saju.forecastPeriods(app.saju, { untilAge: app.untilAge }) || [];
}
function autoplay(app, upto) { // 예시 답으로 여정을 미리 채운다
  const P = app.engines.persona; let s = P.createSession({ seed: app.seed, plan: app.plan || app.engines.plan || STORY.plan, untilAge: app.untilAge }), sc, n = 0;
  while ((sc = P.nextScene(s)) && (upto == null || n < upto)) { if (sc.kind === 'recall') { let it; while ((it = P.nextItem(s, sc.id))) { const ag = (it.memory && it.memory.ages) || [3, 12], mem = ag[0] <= 5 ? [{ kind: 'move', ageFrom: 8, ageTo: 10 }, { kind: 'bond', ageFrom: 5, ageTo: 6 }] : [{ kind: 'turn', ageFrom: ag[0] + 1, ageTo: Math.min(ag[1], ag[0] + 2) }]; /* 고장마다 물은 나이 안에서 하나씩 */ if (!it.memory) s = P.answerItem(s, sc.id, it.id, it.answers[n % it.answers.length].id); else try { s = P.answerItem(s, sc.id, it.id, mem); } catch (_) { s = P.answerItem(s, sc.id, it.id, 'skip'); } } /* 나이 범위가 다른 고장의 기억은 넘어간다 */ } else s = P.applyChoice(s, sc.id, sc.choices[(n + (app.query.get('pick') | 0)) % sc.choices.length].id); n++; }
  return s;
}
async function loop3d(app) {
  const at = app.query.get('at'), hook = isLocalHost(location.hostname) && globalThis.__bottariTest && globalThis.__bottariTest.resume; /* 시험 손잡이도 이 기기에서 띄운 주소에서만 */
  for (;;) {
    app.session = null; app.met = null; app.saju = null; app.look = setLook(null); app.name = ''; app.persona = null; app.fusion = null; app.reading = null; app.compare = null; app.memories = null; app.forecast = null; app.bundle = null; app.changed = null; app.cardsSeen = false; app.moreOpt = null; app.walking = false; app.keepHold = null; app.ui.clear(); app.ui.fast = false;
    // 회차와 카드 소금: 여정마다 한 번, 태어난 때를 묻기 전에 뽑는다(창의 메모리에만). 시험 길은 회차 0(옛 식). 「더 묻기」「나머지 이어 걷기」는 같은 여정이라 다시 뽑지 않는다
    Object.assign(app, drawRound(app.query, { testRoad: !app.restarted && !!(at || hook) })); app.seed = app.round ? roadSeed(app.round) : 1;
    let journey = new app.Journey(app), out = 'done';
    if (at && !app.restarted) {
      prepare(app); app.seed = roadSeed(app.round, app.answers); app.walking = true;
      if (at === 'pack') { const it = new app.Intake(app); it.build(); app.intake = it; it.done = { date: 1, time: 1, gender: 1, place: 1 }; app.stage.setCam(app.stage.rig('yard')); await app.ui.fade(false); await it.pack(app.saju); it.destroy(); out = await journey.run(); }
      else if (at === 'sweep') { app.plan = app.engines.plans.full; app.planName = 'full'; setupSweep(app); await app.ui.fade(false); await new Promise(() => {}); }
      else if (at === 'journey') out = await journey.run();
      else if (at === 'rest') { app.session = autoplay(app, +(app.query.get('n') || 4)); const sc0 = app.engines.persona.nextScene(app.session), ids = app.plan.map(p => p.region), k = Math.max(1, ids.indexOf(sc0 ? sc0.region : ids[1])); const r0 = await journey.rest(ids[k - 1], ids[k]); out = r0 === 'home' ? 'home' : await journey.run(); }
      else if (/^scene/.test(at)) { app.session = autoplay(app, +at.slice(5) || 0); out = await journey.run(); }
      else if (at === 'dawn' || at === 'result') app.session = autoplay(app);
      if (out !== 'home' && at !== 'result') await journey.dawn();
      if (at === 'result') finish(app);
    } else if (hook && !app.restarted) { // 시험이 메모리로 건네는 상태에서 잇는다(시험 조각을 잇는 길). 제품은 어디에도 남기지 않고 읽지도 않는다
      const it = new app.Intake(app); it.build(); Object.assign(it.answers, hook.answers); if (!it.calc()) throw new Error('test resume: bad answers'); it.seal(); it.destroy();
      app.session = app.engines.persona.restoreSession(hook.session); app.planName = hook.plan; app.plan = engines.plans[hook.plan] || engines.plan; app.planFixed = true; app.look = setLook(hook.look) || app.look; app.name = cleanName(hook.name || ''); app.seed = roadSeed(app.round, app.answers); app.walking = true;
      out = await journey.run(); if (out !== 'home') await journey.dawn();
    } else {
      const it = new app.Intake(app); it.build(); app.intake = it; // 시험용 손잡이
      const base = app.stage.frame.bind(app.stage); app.stage.frame = (dt, raw) => { it.tick(dt); base(dt, raw); };
      await app.noteGate(); /* 받은 엽서를 덮을 때까지 첫 인사를 미룬다(엽서가 없으면 곧바로 지나간다) */ app.firstShow(); /* 첫 화면 아래의 작은 글 */
      try { await it.run(); } finally { app.firstDone(); app.stage.frame = base; it.destroy(); app.intake = null; }
      app.seed = roadSeed(app.round, app.answers);
      out = await journey.run();
      if (out !== 'home') await journey.dawn();
    }
    if (out !== 'home') {
      await app.ui.fade(true, { paper: true }); app.changed = null; app.walkedMore = false; app.wellDone = null;
      for (;;) { app.walking = false; const r = await showResult(app); if (r !== 'more') break; app.walking = true;
        // 조금 더 걷기: 우물로 돌아가 더 떠올리고 결과로 돌아온다
        const before = app.persona, keep = app.session; await app.ui.fade(true); const mo = app.moreOpt || undefined; app.moreOpt = null; try { app.session = mo && mo.well ? app.engines.persona.openWell(app.session, mo.well) : mo && mo.walk ? app.engines.persona.walkOn(app.session, mo.walk) : mo && mo.quick ? app.engines.persona.deepen(app.session, { of: mo.of }) : app.engines.persona.extendSession(app.session, mo); } catch (_) { app.session = keep; app.moreFail = true; /* 결과 머리에 열지 못했다고 알린다 */ await app.ui.fade(true, { paper: true }); continue; } // 깊은 우물(주제 하나) 또는 모르는 자리를 더 묻기
        const more = new app.Journey(app); more.again = true; /* 더 걷기 바퀴: 쉬는 자리에서 떠날 때의 글, 주머니 글, 쪽지, 새 별을 내지 않는다 */
        const o = await more.run(); if (o === 'home') { app.session = keep; out = 'home'; break; }
        finish(app); app.changed = changedSlots(before, app.persona); app.walkedMore = !(mo && mo.well); app.wellDone = mo && mo.well ? mo.well : null; /* 우물은 네 글자를 바꾸지 않으니 「더 걸었다」고 하지 않는다 */ await app.ui.fade(true, { paper: true }); }
      app.walking = false; if (out !== 'home') keepPast(app); /* 끝낸 여정은 이 창이 열려 있는 동안 「지난 여정」에서 다시 본다(메모리에만) */
      await app.ui.fade(false, { ms: 10 }); }
    app.walking = false; app.restarted = true; app.answers = fresh(); app.resumed = false; if (!app.planFixed || app.query.get('at')) { app.plan = null; app.planName = null; app.planFixed = !!engines.plans[app.query.get('plan')]; if (app.planFixed) { app.planName = app.query.get('plan'); app.plan = engines.plans[app.planName]; } } await app.ui.fade(true);
  }
}
// 시험용: 장면 50개를 하나씩 조립해 고를 자리가 다 놓이는지 본다(연기는 하지 않는다)
function setupSweep(app) {
  const P = app.engines.persona, seen = new Map();
  app.sweepList = (tries = 60) => { for (let seed = 1; seed <= tries; seed++) { let s = P.createSession({ seed, plan: app.engines.plans.full, untilAge: 80 }), sc, n = 0; while ((sc = P.nextScene(s))) { if (sc.kind === 'recall') { let it; while ((it = P.nextItem(s, sc.id))) s = P.answerItem(s, sc.id, it.id, it.memory ? 'skip' : it.answers[(seed + n) % it.answers.length].id); } else { if (!seen.has(sc.id)) seen.set(sc.id, { scene: sc, session: s }); s = P.applyChoice(s, sc.id, sc.choices[(seed + n++) % sc.choices.length].id); } } } return [...seen.values()].map(x => ({ id: x.scene.id, region: x.scene.region, place: x.scene.place })); };
  app.sweepBuild = async (id, capText) => { const x = seen.get(id), sc = x.scene, st = app.stage, R = STORY.regions[sc.region] || { name: sc.region, age: 30 }, J = new app.Journey(app); if (app._sw) app._sw.remove(); app.ui.clear(); app.session = x.session;
    const b = st.buildScene(sc, x.session.state, { age: R.age, seed: app.seed + sc.id.length }); J.dress(sc, b); st.camera.updateMatrixWorld(true); const hid0 = J.hiddenBy(b, b.S.home.x).map(p => p.name), sz0 = J.heroSize(1.08), h0 = b.S.home.clone(), spots = [-2.4, -1.4, -.85, -.45, 0, .45, .85, 1.4, 2.4].map(dx => ({ dx, ok: J.inView(h0.x + dx, h0.z, sz0), rect: Object.values(J.heroRect(h0.x + dx, h0.z, sz0)).map(Math.round), hid: J.hiddenBy(b, h0.x + dx, sz0, h0.z).map(p => `${p.name}@${Math.round(p.x)},${Math.round(p.y)}`) })); J.firstChoice = seen.keys().next().value === id; /* 조작 안내는 첫 장면에만 뜬다 */ J.clearView(sc, b); st.player.root.position.set(b.S.home.x, 0, b.S.home.z); st.companions.forEach((c, i) => c.root.position.set(b.S.home.x + sideOf(b.S.home.x, i), 0, b.S.home.z + .6 + i * .3)); J.hud(sc, R, {}); app.ui.caption(capText || sc.caption); app._sw = J.targetButtons(sc, b);
    await new Promise(r => setTimeout(r, 260));
    const pts = [...document.querySelectorAll('.tgt')].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; });
    const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(v => Math.round(v * 10) / 10); }, rects = [...document.querySelectorAll('.tgt')].map(e => ({ name: e.getAttribute('aria-label'), tgt: box(e), label: box(e.querySelector('.hint')) }));
    const capP = app.ui.cap.querySelector('p'), hudBox = box(app.ui.hud); /* 자막 글이 차지한 네모: 넘치거나 누르는 자리를 덮는지 시험이 본다 */
    const rr = (o) => ({ l: Math.round(o.l), t: Math.round(o.t), r: Math.round(o.r), b: Math.round(o.b) }), hm = b.S.home, sz = J.heroSize(), ends = [];
    for (const [tid, t] of b.targets) { if (t.type === 'self' || !t.pos) continue; const gx = J.keepIn(t.pos.x, t.pos.z), dx = gx - hm.x, dz = t.pos.z - hm.z, d = Math.hypot(dx, dz) || 1, k = Math.max(0, d - 1.1) / d; ends.push({ name: tid, ...rr(J.heroRect(hm.x + dx * k, hm.z + dz * k, sz)) }); } /* 고를 것 앞에 가서 서는 자리(1.1 앞에서 멈춘다고 보고 셈한다) */
    const mates = st.companions.map((c) => { return rr(J.rectOf(c)); });
    return { spots: J.hiddenBy(b, hm.x).length ? spots : null, hero: rr(J.heroRect(hm.x, hm.z, sz)), heroEnds: ends, mates, castKinds: st.actors.filter(a => a.spec).map(a => `${a.spec.id}:${a.tag || ''}`), id, region: sc.region, place: sc.place, choices: sc.choices.length, targets: b.targets.size, pts, rects, cap: capP ? box(capP) : null, capLen: (capText || sc.caption || '').length, hudBox, w: st.w, h: st.h, hiddenBefore: hid0, hidden: J.hiddenBy(b, b.S.home.x).map(p => p.name), offscreen: J.viewPoints(b).filter(p => !p.vis || p.x < 0 || p.x > st.w || p.y < 0 || p.y > st.h).map(p => p.name), calls: st.renderer.info.render.calls, tris: st.renderer.info.render.triangles, cast: sc.cast.length, companions: st.companions.length }; };
}
export function finish(app, { stopped = false } = {}) { const E = app.engines; app.memories = E.persona.memories(app.session); app.compare = recallCompare(E, app.forecast, app.memories, app.untilAge); /* 물은 나이 끝은 labels.js의 askedRange 하나로 센다 */ app.persona = E.persona.result(app.session); app.fusion = E.fusion.fuse(app.saju, app.persona, { stopped }); /* stopped: 깊은 길을 쉬는 자리에서 그친 판(고개의 첫 말에만 쓰인다) */ }

function pauseMenu(app) {
  const st = app.stage; if (st) st.paused = true;
  const open = () => app.ui.sheet((sh, close) => {
    const off = { none: '아직 준비되지 않았습니다', loading: '파일을 내려받는 중입니다', ready: '준비됐습니다. 인터넷이 끊겨도 열립니다', unsupported: '이 브라우저에서는 쓸 수 없습니다' }[app.offline], n = app.past.length;
    sh.innerHTML = `<h3>잠깐 멈춤</h3><p class="d">태어난 때와 이름, 고른 길은 이 창 안에서만 쓰입니다. 기기에 남기지 않아, 창을 닫으면 사라집니다. 밖으로 나가는 것은 내가 직접 보내는 결과 그림과 엽서뿐입니다.</p><div class="menu"><button type="button" data-a="go">이어 가기<span></span></button>${app.session ? '<button type="button" data-a="trail">발자취 보기<span></span></button>' : ''}${PEN.on ? `<div class="m-draw"><span>${esc(STORY.draw.menu)}</span><div class="set"></div></div>` : ''}${app.saju ? `<button type="button" data-a="name">${esc(STORY.name.change)}<span>${esc(app.name || '없음')}</span></button>` : ''}<button type="button" data-a="snd">소리<span>${app.audio.on ? '켜짐' : '꺼짐'}</span></button><button type="button" data-a="rm">움직임 줄이기<span>${app.reduced ? '켜짐' : '꺼짐'}</span></button>${n ? `<button type="button" data-a="past">지난 여정<span>${n}개</span></button>` : ''}<button type="button" data-a="home">처음으로 돌아가기<span></span></button><button type="button" data-a="wipe">모두 지우기<span></span></button><button type="button" data-a="credits">${esc(CREDITS.open)}<span></span></button></div><p class="d" style="margin-top:16px">인터넷 없이 쓰기: ${off} (게임 파일만 받아 둡니다)</p>`;
    for (const k of ['go', 'trail', 'name', 'past', 'home', 'wipe', 'credits']) { const b = sh.querySelector(`[data-a=${k}]`); if (b) b.onclick = () => close(k); }
    if (PEN.on) drawCards(sh.querySelector('.m-draw .set'), { say: (t) => app.ui.announce(t) });
    sh.querySelector('[data-a=snd]').onclick = (e) => { app.audio.enable(!app.audio.on); e.currentTarget.querySelector('span').textContent = app.audio.on ? '켜짐' : '꺼짐'; };
    sh.querySelector('[data-a=rm]').onclick = (e) => { app.reduced = !app.reduced; document.body.classList.toggle('rm', app.reduced); app.ui.reduced = app.reduced; if (st) { st.reduced = app.reduced; st.tweens.speed = app.reduced ? 100 : 1; } e.currentTarget.querySelector('span').textContent = app.reduced ? '켜짐' : '꺼짐'; };
  });
  const reopen = () => { app.walking = false; location.replace(location.pathname + (app.query.get('nosw') ? '?nosw=1' : '')); }; /* 창을 새로 연다: 이 창의 메모리에 있던 것이 모두 사라진다 */
  const home = () => { app.walking = false; if (!startOver(app)) reopen(); };
  const loop = async () => { for (;;) { const v = await open();
    if (v === 'trail') { await openTrail(app); continue; }
    if (v === 'past') { await pastSheet(app); continue; }
    if (v === 'name') { await renameSheet(app); continue; }
    if (v === 'credits') { await openCredits(app); continue; }
    if (v === 'wipe') { const yes = await app.ui.sheet((sh, close) => { sh.innerHTML = '<h3>모두 지우기</h3><p class="d">태어난 때, 이름, 지금까지 고른 길, 지난 여정을 이 창에서 모두 지우고 첫 화면으로 돌아갑니다. 기기에는 처음부터 남긴 것이 없습니다.</p><div class="acts"><button type="button" class="btn sub" data-x="n">그만두기</button><button type="button" class="btn" data-x="y">모두 지우기</button></div>'; sh.querySelector('[data-x=n]').onclick = () => close(false); sh.querySelector('[data-x=y]').onclick = () => close(true); }); if (!yes) continue; wipePast(app); Save.purgeOld(); reopen(); return 'home'; }
    if (v === 'home') home(); return v; } };
  return loop().finally(() => { if (st) st.paused = false; });
}
// 처음으로 돌아가기: 창을 새로 열지 않고 무대와 화면만 새로 짓는다. 고른 그림(pen.js의 변수), 소리, 움직임 줄이기, 지난 여정은 이 창의 메모리에 그대로 남는다.
// 태어난 때·이름·고른 길은 옛 판과 함께 버린다. 기기와 주소에는 아무것도 쓰지 않는다. 못 하게 되면 false를 돌려주고, 부른 쪽이 예전처럼 창을 새로 연다.
export function startOver(app) {
  if (!opened || app.dead || document.querySelector('canvas.stage2') || (app.stage && app.stage.lost)) return false; /* 그림판을 새로 깔아 쓰던 창(phone.js)과 그림판을 잃은 채인 창은 새로 연다 */
  const st = app.stage, carry = { audio: app.audio, past: app.past, reduced: app.reduced, offline: app.offline }, gl = !!(opened.gl && app.gl !== false), keepSw = !!app.query.get('nosw');
  try {
    app.walking = false; app.dead = true; if (app.firstDone) app.firstDone(); if (app.unhook) app.unhook(); if (app.pulse && app.pulse.stop) app.pulse.stop();
    if (st) { st.running = false; scrap(st); } if (app.intake) app.intake.destroy(); /* 손에 든 물건(카메라에 붙어 있다)까지 치운 뒤에 뗀다 */
    if (st) { retire(st.tweens); retire(st, { running: false }); }
    retire(app.ui); app.ui = app.stage = app.audio = app.intake = VOID; /* 옛 판에서 기다리던 것들은 여기서 멈춘다 */
    const root = document.getElementById('ui'), fade = document.getElementById('fade'); root.textContent = ''; root.inert = false; fade.className = 'on';
    for (const e of document.querySelectorAll('body > .title-card')) e.remove();
    document.documentElement.style.removeProperty('--tint');
  } catch (_) { return false; }
  /* 주소의 값은 예전(창을 새로 열 때)처럼 nosw만 남긴다: 시험용으로 건너뛴 자리(at)에서가 아니라 진짜 첫 화면에서 다시 시작한다 */
  start({ gl, query: new URLSearchParams(keepSw ? 'nosw=1' : ''), progress: () => {}, notes: opened.notes, carry }).catch(() => location.reload());
  return true;
}
// 옛 무대가 그림판에 올려 둔 것을 치우고, 그림판을 처음 상태로 돌려놓는다(새 무대가 같은 그림판을 이어 쓴다)
function scrap(st) {
  const seen = new Set(), drop = (x) => { if (x && typeof x.dispose === 'function' && !seen.has(x)) { seen.add(x); try { x.dispose(); } catch (_) { /* 이미 치운 것 */ } } };
  try { drop(st.scene.background); drop(st.scene.environment); st.scene.traverse((o) => { drop(o.geometry); drop(o.skeleton); if (o.isInstancedMesh) drop(o); for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v && v.isTexture) drop(v); for (const u of Object.values(m.uniforms || {})) if (u && u.value && u.value.isTexture) drop(u.value); drop(m); } if (o.shadow && o.shadow.map) { drop(o.shadow.map); o.shadow.map = null; } }); } catch (_) { /* 치우다 만 것은 그림판이 닫힐 때 함께 사라진다 */ }
  try { if (st.pen) st.pen.dispose(); st.renderer.resetState(); st.renderer.dispose(); const gl = st.renderer.getContext(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); /* 그림을 올리던 설정이 남아 있으면 새 무대가 첫 그림을 올릴 때 브라우저가 경고한다 */ } catch (_) { /* 위와 같다 */ }
}
// 길에서 부를 이름을 바꾼다(창 안에서만 쓴다)
function renameSheet(app) {
  return app.ui.sheet((sh, close) => {
    sh.innerHTML = `<h3>${esc(STORY.name.change)}</h3><p class="d">${esc(STORY.name.note)}</p><div class="f"><label for="rn">${esc(STORY.name.label)}</label><input id="rn" autocomplete="off" spellcheck="false"></div><div class="acts"><button type="button" class="btn sub" data-x="c">그만두기</button><button type="button" class="btn" data-x="s">바꾸기</button></div>`;
    const i = sh.querySelector('#rn'); i.value = app.name || ''; sh.querySelector('[data-x=c]').onclick = () => close(null); sh.querySelector('[data-x=s]').onclick = () => { app.name = cleanName(i.value); close(true); };
  });
}
// 인터넷 없이도 열리게: 파일을 다 갖춘 것을 확인한 뒤에만 「준비됐다」고 한다
async function registerSW(app) {
  if (app.query.get('nosw') === '1') return;
  if (!('serviceWorker' in navigator) || !window.caches) { app.offline = 'unsupported'; return; }
  try {
    if (app.offline !== 'ready') app.offline = 'loading'; /* 처음으로 돌아온 판은 앞 판에서 알아낸 것을 이어 쓰고 다시 확인한다 */ await navigator.serviceWorker.register('sw.js'); const reg = await navigator.serviceWorker.ready;
    const files = await new Promise((res) => { const h = (e) => { if (e.data && e.data.files) { navigator.serviceWorker.removeEventListener('message', h); res(e.data); } }; navigator.serviceWorker.addEventListener('message', h); reg.active.postMessage('files'); setTimeout(() => res(null), 4000); });
    if (!files) return; const cache = await caches.open(files.version); let ok = true; for (const f of files.files) if (!(await cache.match(f, { ignoreSearch: true }))) { ok = false; break; }
    app.offline = ok ? 'ready' : 'loading'; document.documentElement.dataset.offline = app.offline;
  } catch (_) { app.offline = 'none'; }
}
