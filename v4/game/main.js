// 흐름: 초가 마당(태어난 때) → 보따리 → 여정 → 동트는 고개 → 결과.
import { UI, $, esc } from './ui.js';
import { Audio } from './audio.js';
import * as engines from './engines.js';
import { STORY } from './story.js';
import { changedSlots, recallCompare, cleanName } from './labels.js';
import { Save } from './save.js';
import { setLook, bornLooks } from './cast.js';
import { showResult } from './result.js';

const SAMPLE = { calendar: 'solar', leap: false, year: 1990, month: 5, day: 15, hour: 15, minute: 20, timeUnknown: false, gender: 'F', place: { name: '부산', lon: 129.08, lat: 35.18 } };
const fresh = () => ({ calendar: 'solar', leap: false, year: 1990, month: 6, day: 15, hour: 12, minute: 0, timeUnknown: false, gender: null, place: null });

export async function start({ gl, query, progress }) {
  const reduced = query.get('rm') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) document.body.classList.add('rm');
  const app = { gl, query, reduced, engines, audio: new Audio(), answers: fresh(), seed: 1, offline: 'none', resumed: false };
  app.ui = new UI(document.getElementById('ui'), { reduced });
  app.hudItems = ({ skip } = {}) => [{ icon: 'pause', label: '멈춤', on: () => app.pauseMenu() }, 'sp', skip ? { icon: 'skip', text: '건너뛰기', label: '이 대목 건너뛰기', on: skip } : 'sp'];
  app.pauseMenu = () => pauseMenu(app);
  const pq = query.get('plan'); if (engines.plans[pq]) { app.planName = pq; app.plan = engines.plans[pq]; app.planFixed = true; } // 시험용: 길을 주소로 정한다
  else if (query.get('at')) { app.planName = 'first'; app.plan = engines.plans.first; app.planFixed = true; }
  app.marks = []; app.mark = (name) => { app.marks.push([name, Math.round(performance.now())]); }; app.mark('start'); // 구간별 걸린 시간을 잰다(기기 안에서만 쓴다)
  window.__app = app; // 시험용 손잡이(값은 기기 밖으로 나가지 않는다)
  if (gl) {
    const { Stage } = await import('./stage.js');
    try { app.stage = new Stage(document.getElementById('stage'), { reduced, lockQuality: query.get('q') }); } catch (e) { gl = app.gl = false; }
  }
  if (!gl) document.body.classList.add('nogl');
  registerSW(app);
  if (gl) {
    const [{ Intake }, { Journey }] = await Promise.all([import('./intake.js'), import('./journey.js')]);
    app.Intake = Intake; app.Journey = Journey; app.stage.start();
    progress(96, '');
    loop3d(app);
  } else { const { runFlat } = await import('./flat.js'); runFlat(app); }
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
  const at = app.query.get('at');
  for (;;) {
    app.session = null; app.saju = null; app.look = setLook(null); app.name = ''; app.ui.clear(); app.ui.fast = false;
    let journey = new app.Journey(app), out = 'done';
    if (at && !app.restarted) {
      prepare(app); app.seed = seedOf(app.answers);
      if (at === 'pack') { const it = new app.Intake(app); it.build(); it.done = { date: 1, time: 1, gender: 1, place: 1 }; app.stage.setCam(app.stage.rig('yard')); await app.ui.fade(false); await it.pack(app.saju); it.destroy(); out = await journey.run(); }
      else if (at === 'sweep') { app.plan = app.engines.plans.full; app.planName = 'full'; setupSweep(app); await app.ui.fade(false); await new Promise(() => {}); }
      else if (at === 'journey') out = await journey.run();
      else if (at === 'rest') { app.session = autoplay(app, +(app.query.get('n') || 4)); const sc0 = app.engines.persona.nextScene(app.session), ids = app.plan.map(p => p.region), k = Math.max(1, ids.indexOf(sc0 ? sc0.region : ids[1])); const r0 = await journey.rest(ids[k - 1], ids[k]); out = r0 === 'home' ? 'home' : await journey.run(); }
      else if (/^scene/.test(at)) { app.session = autoplay(app, +at.slice(5) || 0); out = await journey.run(); }
      else if (at === 'dawn' || at === 'result') app.session = autoplay(app);
      if (out !== 'home' && at !== 'result') await journey.dawn();
      if (at === 'result') finish(app);
    } else {
      const it = new app.Intake(app); it.build(); app.intake = it; // 시험용 손잡이
      const base = app.stage.frame.bind(app.stage); app.stage.frame = (dt, raw) => { it.tick(dt); base(dt, raw); };
      try { await it.run(); } finally { app.stage.frame = base; it.destroy(); app.intake = null; }
      app.seed = seedOf(app.answers);
      out = await journey.run();
      if (out !== 'home') await journey.dawn();
    }
    if (out !== 'home') { Save.clear(); // 고개를 넘었으니 남긴 것은 지운다
      await app.ui.fade(true, { paper: true }); app.changed = null; app.walkedMore = false; app.wellDone = null;
      for (;;) { const r = await showResult(app); if (r !== 'more') break;
        // 조금 더 걷기: 우물로 돌아가 더 떠올리고 결과로 돌아온다
        const before = app.persona, keep = app.session; await app.ui.fade(true); const mo = app.moreOpt || undefined; app.moreOpt = null; try { app.session = mo && mo.well ? app.engines.persona.openWell(app.session, mo.well) : app.engines.persona.extendSession(app.session, mo); } catch (_) { app.session = keep; app.moreFail = true; /* 결과 머리에 열지 못했다고 알린다 */ await app.ui.fade(true, { paper: true }); continue; } // 깊은 우물(주제 하나) 또는 모르는 자리를 더 묻기
        const o = await new app.Journey(app).run(); if (o === 'home') { app.session = keep; out = 'home'; break; }
        finish(app); app.changed = changedSlots(before, app.persona); app.walkedMore = !(mo && mo.well); app.wellDone = mo && mo.well ? mo.well : null; /* 우물은 네 글자를 바꾸지 않으니 「더 걸었다」고 하지 않는다 */ await app.ui.fade(true, { paper: true }); }
      await app.ui.fade(false, { ms: 10 }); }
    app.restarted = true; app.answers = fresh(); app.resumed = false; if (!app.planFixed || app.query.get('at')) { app.plan = null; app.planName = null; app.planFixed = !!engines.plans[app.query.get('plan')]; if (app.planFixed) { app.planName = app.query.get('plan'); app.plan = engines.plans[app.planName]; } } await app.ui.fade(true);
  }
}
// 시험용: 장면 50개를 하나씩 조립해 고를 자리가 다 놓이는지 본다(연기는 하지 않는다)
function setupSweep(app) {
  const P = app.engines.persona, seen = new Map();
  app.sweepList = (tries = 60) => { for (let seed = 1; seed <= tries; seed++) { let s = P.createSession({ seed, plan: app.engines.plans.full, untilAge: 80 }), sc, n = 0; while ((sc = P.nextScene(s))) { if (sc.kind === 'recall') { let it; while ((it = P.nextItem(s, sc.id))) s = P.answerItem(s, sc.id, it.id, it.memory ? 'skip' : it.answers[(seed + n) % it.answers.length].id); } else { if (!seen.has(sc.id)) seen.set(sc.id, { scene: sc, session: s }); s = P.applyChoice(s, sc.id, sc.choices[(seed + n++) % sc.choices.length].id); } } } return [...seen.values()].map(x => ({ id: x.scene.id, region: x.scene.region, place: x.scene.place })); };
  app.sweepBuild = async (id, capText) => { const x = seen.get(id), sc = x.scene, st = app.stage, R = STORY.regions[sc.region] || { name: sc.region, age: 30 }, J = new app.Journey(app); if (app._sw) app._sw.remove(); app.ui.clear(); app.session = x.session;
    const b = st.buildScene(sc, x.session.state, { age: R.age, seed: app.seed + sc.id.length }); J.dress(sc, b); const hid0 = J.hiddenBy(b, b.S.home.x).map(p => p.name); J.clearView(sc, b); st.player.root.position.set(b.S.home.x, 0, b.S.home.z); J.hud(sc, R, {}); app.ui.caption(capText || sc.caption); app._sw = J.targetButtons(sc, b);
    await new Promise(r => setTimeout(r, 260));
    const pts = [...document.querySelectorAll('.tgt')].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; });
    const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(v => Math.round(v * 10) / 10); }, rects = [...document.querySelectorAll('.tgt')].map(e => ({ name: e.getAttribute('aria-label'), tgt: box(e), label: box(e.querySelector('.hint')) }));
    const capP = app.ui.cap.querySelector('p'), hudBox = box(app.ui.hud); /* 자막 글이 차지한 네모: 넘치거나 누르는 자리를 덮는지 시험이 본다 */
    return { id, region: sc.region, place: sc.place, choices: sc.choices.length, targets: b.targets.size, pts, rects, cap: capP ? box(capP) : null, capLen: (capText || sc.caption || '').length, hudBox, w: st.w, h: st.h, hiddenBefore: hid0, hidden: J.hiddenBy(b, b.S.home.x).map(p => p.name), offscreen: J.viewPoints(b).filter(p => !p.vis || p.x < 0 || p.x > st.w || p.y < 0 || p.y > st.h).map(p => p.name), calls: st.renderer.info.render.calls, tris: st.renderer.info.render.triangles, cast: sc.cast.length, companions: st.companions.length }; };
}
export function finish(app) { const E = app.engines; app.memories = E.persona.memories(app.session); app.compare = recallCompare(E, app.forecast, app.memories, app.untilAge); /* 물은 나이 끝은 labels.js의 askedRange 하나로 센다 */ app.persona = E.persona.result(app.session); app.fusion = E.fusion.fuse(app.saju, app.persona); }
export function seedOf(a) { return ((a.year * 372 + a.month * 31 + a.day) * 24 + (a.timeUnknown ? 25 : a.hour)) >>> 0; }

function pauseMenu(app) {
  const st = app.stage; if (st) st.paused = true;
  return app.ui.sheet((sh, close) => {
    const off = { none: '아직 준비되지 않았습니다', loading: '파일을 내려받는 중입니다', ready: '준비됐습니다. 인터넷이 끊겨도 열립니다', unsupported: '이 브라우저에서는 쓸 수 없습니다' }[app.offline];
    sh.innerHTML = `<h3>잠깐 멈춤</h3><p class="d">태어난 때와 고른 길은 이 기기 안에서만 쓰이고, 창을 닫으면 남지 않습니다.</p><div class="menu"><button type="button" data-a="go">이어 가기<span></span></button><button type="button" data-a="snd">소리<span>${app.audio.on ? '켜짐' : '꺼짐'}</span></button><button type="button" data-a="rm">움직임 줄이기<span>${app.reduced ? '켜짐' : '꺼짐'}</span></button><button type="button" data-a="home">처음으로 돌아가기<span></span></button>${Save.read() ? '<button type="button" data-a="wipe">이 기기에 남긴 것 지우기<span></span></button>' : ''}</div><p class="d" style="margin-top:16px">인터넷 없이 쓰기: ${off}</p>`;
    sh.querySelector('[data-a=go]').onclick = () => close('go');
    sh.querySelector('[data-a=snd]').onclick = (e) => { app.audio.enable(!app.audio.on); e.currentTarget.querySelector('span').textContent = app.audio.on ? '켜짐' : '꺼짐'; };
    sh.querySelector('[data-a=rm]').onclick = (e) => { app.reduced = !app.reduced; document.body.classList.toggle('rm', app.reduced); app.ui.reduced = app.reduced; if (st) { st.reduced = app.reduced; st.tweens.speed = app.reduced ? 100 : 1; } e.currentTarget.querySelector('span').textContent = app.reduced ? '켜짐' : '꺼짐'; };
    sh.querySelector('[data-a=home]').onclick = () => close('home');
    const wb = sh.querySelector('[data-a=wipe]'); if (wb) wb.onclick = () => { Save.clear(); wb.disabled = true; wb.firstChild.textContent = '지웠습니다. 이 기기에 남은 것이 없습니다'; };
  }).then(v => { if (st) st.paused = false; if (v === 'home') location.replace(location.pathname + (app.query.get('nosw') ? '?nosw=1' : '')); return v; });
}
// 인터넷 없이도 열리게: 파일을 다 갖춘 것을 확인한 뒤에만 「준비됐다」고 한다
async function registerSW(app) {
  if (app.query.get('nosw') === '1') return;
  if (!('serviceWorker' in navigator) || !window.caches) { app.offline = 'unsupported'; return; }
  try {
    app.offline = 'loading'; await navigator.serviceWorker.register('sw.js'); const reg = await navigator.serviceWorker.ready;
    const files = await new Promise((res) => { const h = (e) => { if (e.data && e.data.files) { navigator.serviceWorker.removeEventListener('message', h); res(e.data); } }; navigator.serviceWorker.addEventListener('message', h); reg.active.postMessage('files'); setTimeout(() => res(null), 4000); });
    if (!files) return; const cache = await caches.open(files.version); let ok = true; for (const f of files.files) if (!(await cache.match(f, { ignoreSearch: true }))) { ok = false; break; }
    app.offline = ok ? 'ready' : 'loading'; document.documentElement.dataset.offline = app.offline;
  } catch (_) { app.offline = 'none'; }
}
