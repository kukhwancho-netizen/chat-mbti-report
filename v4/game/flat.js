// WebGL이 없을 때: 같은 이야기를 그림(색 띠)과 단추로 진행한다.
import { STORY, CITIES, ABROAD } from './story.js';
import { $, esc } from './ui.js';
import { summarize, changedSlots, sajuInput, altKind, roadNote } from './labels.js';
import { showResult } from './result.js';
import { Save } from './save.js';
import { seedOf } from './main.js';

const SKY = { yard: 'linear-gradient(#2b3a66,#c47a72 55%,#f8bd72 70%,#8a6a50 70%)', market: 'linear-gradient(#0b1226,#2a3c68 55%,#c98a50 62%,#5a4030 62%)', bridge: 'linear-gradient(#16213d,#4a6a94 60%,#2c4a5a 60%)', inn: 'linear-gradient(#0b1226,#3a2c40 55%,#d99a58 62%,#5a4030 62%)', well: 'linear-gradient(#0b1226,#1d3c5c 60%,#3d4c4c 60%)', dawn: 'linear-gradient(#3c5388,#f0a98c 50%,#ffe2a4 66%,#a08a6a 66%)' };
const daysIn = (y, m, lunar) => lunar ? 30 : new Date(Date.UTC(2000 + (y % 400), m, 0)).getUTCDate();

export async function runFlat(app) {
  const ui = app.ui, still = document.getElementById('still'), E = app.engines, a = app.answers;
  const art = $('div', 'flat-art'); ui.layer.append(art);
  const scene = (key, title) => { still.style.background = SKY[key] || SKY.market; art.textContent = title || ''; };
  const ask = (rows, readout) => new Promise(res => { const refs = ui.setBar(rows.map(r => r.map(it => ({ ...it, on: () => res(it.v) }))), readout != null ? { readout: '' } : {}); if (readout != null) refs.readout.textContent = readout; });
  ui.setHud(app.hudItems()); scene('yard', '해 질 녘 초가 마당'); await ui.fade(false);
  // 쉬었다 간 사람은 할아버지가 알아본다
  let resumed = null; const sv = Save.read();
  if (sv) { await ui.say(STORY.resume.hello((STORY.regions[sv.next] || {}).name || '길'), { hold: true }); const pick = await ask([[{ kind: 'go', text: STORY.resume.go, v: 'go' }], [{ kind: 'ghost', text: STORY.resume.wipe, v: 'wipe' }]]); ui.setBar(null);
    if (pick === 'go') { let ses = null; try { ses = E.persona.restoreSession(sv.session); } catch (_) {} if (ses) { Object.assign(a, sv.answers); resumed = ses; app.planName = sv.plan; app.plan = E.plans[sv.plan] || E.plan; await ui.say(STORY.resume.going); } else { Save.clear(); await ui.say(STORY.resume.broken); } }
    else { Save.clear(); await ui.say(STORY.resume.wiped); } }
  if (!resumed) await ui.say(STORY.intro);
  // 태어난 때: 칸에 적는다
  for (;;) {
    const ok = resumed ? true : await ui.sheet((sh, close) => {
      sh.innerHTML = `<h3>태어난 때</h3><p class="d">${esc(STORY.ask.gender)}</p><div class="seg" role="group" aria-label="달력"><button type="button" data-cal="solar">양력</button><button type="button" data-cal="lunar">음력</button><button type="button" data-cal="leap">음력 윤달</button></div>
        <div class="f-row" style="margin-top:14px"><div class="f"><label for="fy">년</label><input id="fy" inputmode="numeric" value="${a.year}"></div><div class="f"><label for="fm">월</label><input id="fm" inputmode="numeric" value="${a.month}"></div><div class="f"><label for="fd">일</label><input id="fd" inputmode="numeric" value="${a.day}"></div></div>
        <div class="f-row"><div class="f"><label for="fh">시 (0~23, 모르면 비움)</label><input id="fh" inputmode="numeric" value="${a.timeUnknown ? '' : a.hour}"></div><div class="f"><label for="fmi">분</label><input id="fmi" inputmode="numeric" value="${a.timeUnknown ? '' : a.minute}"></div></div>
        <div class="f-row"><div class="f"><label for="fg">성별 (큰 운의 방향 셈에만 씀)</label><select id="fg"><option value="F">여자</option><option value="M">남자</option></select></div><div class="f"><label for="fp">태어난 곳</label><select id="fp"><option value="">모름</option>${CITIES.map(c => `<option>${c[0]}</option>`).join('')}<optgroup label="나라 밖">${ABROAD.map(c => `<option>${c[0]}</option>`).join('')}<option value="나라 밖">나라 밖 · 목록에 없음</option></optgroup></select></div></div>
        <p class="err" role="alert">${esc(app.flatError || '')}</p><div class="acts"><button type="button" class="btn" data-x="ok">보따리를 싸 주시오</button></div>`;
      let cal = a.calendar === 'lunar' ? (a.leap ? 'leap' : 'lunar') : 'solar'; const segs = sh.querySelectorAll('[data-cal]'), paint = () => segs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cal === cal))); segs.forEach(b => b.onclick = () => { cal = b.dataset.cal; paint(); }); paint();
      const q = (s) => sh.querySelector(s), err = q('.err'); if (a.gender) q('#fg').value = a.gender; if (a.place) q('#fp').value = a.place.name;
      q('[data-x=ok]').onclick = () => { const y = +q('#fy').value, m = +q('#fm').value, d = +q('#fd').value, hv = q('#fh').value.trim(), h = +hv, mi = +(q('#fmi').value || 0);
        if (!(y >= (cal === 'solar' ? 1950 : 1949) && y <= 2020)) { err.textContent = '해는 1950부터 2020 사이로 적어 주세요.'; return; } if (!(m >= 1 && m <= 12) || !(d >= 1 && d <= daysIn(y, m, cal !== 'solar'))) { err.textContent = '달력에 없는 날입니다.'; return; }
        if (hv !== '' && (!(h >= 0 && h <= 23) || !(mi >= 0 && mi <= 59))) { err.textContent = '시각은 0시 0분부터 23시 59분 사이로 적어 주세요.'; return; }
        const pv = q('#fp').value, c = CITIES.find(x => x[0] === pv), ab = ABROAD.find(x => x[0] === pv), place = c ? { name: c[0], lon: c[1], lat: c[2] } : ab ? { name: ab[0], lon: ab[1], lat: null, tz: ab[2], abroad: true } : pv === '나라 밖' ? { name: '나라 밖', lon: null, lat: null, tz: null, abroad: true } : null; Object.assign(a, { year: y, month: m, day: d, calendar: cal === 'solar' ? 'solar' : 'lunar', leap: cal === 'leap', timeUnknown: hv === '', hour: hv === '' ? 12 : h, minute: hv === '' ? 0 : mi, gender: q('#fg').value, place }); close(true); };
    });
    if (!ok) continue;
    const r = E.saju.computeSaju(sajuInput(a));
    if (!r || !r.ok) { app.flatError = STORY.errors[r && r.code] || STORY.errors.unknown; await ui.say(app.flatError); continue; }
    app.saju = r; break;
  }
  app.answers = Object.freeze({ ...a, place: a.place ? Object.freeze({ ...a.place }) : null }); // 확인한 답은 얼린 사본으로 넘긴다
  const s = summarize(a); app.reading = E.saju.readSaju(app.saju, { year: new Date().getFullYear(), month: new Date().getMonth() + 1, day: new Date().getDate() }); app.bundle = E.saju.packBundle(app.saju); app.untilAge = new Date().getFullYear() - a.year; app.forecast = E.saju.forecastPeriods(app.saju, { untilAge: app.untilAge }) || []; app.seed = seedOf(a);
  const chars = ['year', 'month', 'day', 'hour'].filter(k => app.saju.pillars[k]).map(k => app.saju.pillars[k].stem + app.saju.pillars[k].branch).join(' ');
  art.textContent = chars; if (!resumed) await ui.say([app.saju.pillars.hour ? STORY.packStart : STORY.packStart6, app.reading.headline, altKind(app.saju) ? STORY.alt[altKind(app.saju)] : null, STORY.packItems].filter(Boolean));
  for (const b of resumed ? [] : app.bundle) { art.textContent = `${b.char}  ${b.item.name}`; await ui.say(b.line, { auto: 2600 }); }
  if (!resumed) { await ui.say([STORY.envelope, STORY.depart]);
    if (!app.planFixed) { await ui.say(STORY.road.ask, { hold: true }); const k = await ask([['full', 'short'].map(k => ({ text: `${STORY.road[k].name} · ${roadNote(E.plans[k])}`, v: k }))]); ui.setBar(null); app.planName = k; app.plan = E.plans[k] || E.plan; await ui.say(STORY.road.picked[k]); } }
  ui.hush();
  // 여정: 자막과 단추
  const P = E.persona; app.session = resumed || P.createSession({ seed: app.seed, plan: app.plan || E.plan || STORY.plan, untilAge: app.untilAge }); let sc, doneRegion = null;
  const walk = async () => {
  while ((sc = P.nextScene(app.session))) {
    const R = STORY.regions[sc.region] || { name: '', stage: '' };
    if (doneRegion && sc.region !== doneRegion && !(sc.recall && sc.recall.more)) { const prev = STORY.regions[doneRegion] || { name: '' }; doneRegion = null; scene('well', '쉬어 가는 자리'); ui.hush(); ui.setHud(app.hudItems()); await ui.say([STORY.rest.passed(prev.name), STORY.rest.grown(R.stage)], { who: '모닥불', hold: true });
      const pick = await ask([[{ kind: 'go', text: STORY.rest.go, v: 'go' }], [{ kind: 'ghost', text: STORY.rest.stay, v: 'stay' }]]); ui.setBar(null);
      if (pick === 'stay') { const yes = await ui.sheet((sh, close) => { sh.innerHTML = `<h3>${esc(STORY.rest.title)}</h3><p class="d">${esc(STORY.rest.note)}</p><div class="acts"><button type="button" class="btn sub" data-x="n">${esc(STORY.rest.nosave)}</button><button type="button" class="btn" data-x="y">${esc(STORY.rest.save)}</button></div>`; sh.querySelector('[data-x=n]').onclick = () => close(false); sh.querySelector('[data-x=y]').onclick = () => close(true); });
        if (yes) { if (Save.write(app, sc.region)) { await ui.say(STORY.rest.saved, { who: '모닥불' }); location.reload(); return 'home'; } await ui.say((STORY.rest.failedWhy && STORY.rest.failedWhy[Save.why]) || STORY.rest.failed, { who: '모닥불' }); } } }
    ui.setHud([{ icon: 'pause', label: '멈춤', on: () => app.pauseMenu() }, { icon: 'undo', label: '한 걸음 되돌리기', disabled: !(app.session.history || []).length, on: () => app._flatUndo && app._flatUndo() }, 'sp', { where: R.name }, 'sp']);
    if (sc.kind === 'recall') {
      scene('well', '기억의 우물'); let it, left = false;
      while ((it = P.nextItem(app.session, sc.id))) {
        ui.caption(''); const M = STORY.memory; let ans;
        if (it.memory) { await ui.say(it.text, { who: '우물', hold: true }); const picked = []; for (;;) { const v = await new Promise(res => { app._flatUndo = () => res('undo'); const kinds = Object.entries(M.kinds).map(([k, t]) => ({ text: t, v: k })); const refs = ui.setBar([kinds.slice(0, 3).map(x => ({ ...x, on: () => res(x.v) })), kinds.slice(3).map(x => ({ ...x, on: () => res(x.v) })), picked.length ? [{ kind: 'go', text: M.done, on: () => res('done') }] : [], [{ kind: 'ghost', text: M.none, on: () => res('none') }, { kind: 'ghost', text: M.unknown, on: () => res('unknown') }, { kind: 'ghost', text: M.skip, on: () => res('skip') }]], { readout: '' }); refs.readout.textContent = picked.length ? `놓은 돌 ${picked.length}개` : ''; });
            if (v === 'undo') { ans = 'undo'; break; } if (v === 'done') { ans = picked; break; } if (v === 'none') { ans = picked.length ? picked : [{ kind: 'none' }]; break; } if (v === 'unknown' || v === 'skip') { ans = picked.length ? picked : v; break; }
            const age = await ui.sheet((sh, close) => { sh.innerHTML = `<h3>${esc(M.kinds[v])}</h3><p class="d">${esc(M.age)}</p><div class="f"><label for="ma">나이</label><input id="ma" inputmode="numeric" value="8"></div><div class="acts"><button type="button" class="btn sub" data-x="c">그만두기</button><button type="button" class="btn" data-x="o">${esc(M.place)}</button></div>`; sh.querySelector('[data-x=c]').onclick = () => close(null); sh.querySelector('[data-x=o]').onclick = () => close(Math.max(it.memory.ages[0], Math.min(it.memory.ages[1], +sh.querySelector('#ma').value || 8))); });
            if (age) picked.push({ kind: v, ageFrom: age, ageTo: age }); } }
        else { await ui.say(it.text, { who: it.imagined ? '우물 · 그때의 나라면' : '우물', hold: true }); ans = await new Promise(res => { app._flatUndo = () => res('undo'); ui.setBar([...it.answers.map(x => [{ text: x.text, on: () => res(x.id) }]), [{ kind: 'ghost', text: M.unknown, on: () => res('unknown') }, { kind: 'ghost', text: '넘어가기', on: () => res('skip') }]], {}); }); }
        if (ans === 'undo') { const before = app.session; app.session = P.undo(app.session); const ns = P.nextScene(app.session); if (!ns || ns.id !== sc.id) { if (sc.recall && sc.recall.more) { app.session = before; continue; } left = true; break; } continue; }
        app.session = P.answerItem(app.session, sc.id, it.id, ans);
      }
      ui.setBar(null); ui.hush(); if (!left) doneRegion = sc.region; continue;
    }
    scene(sc.region, `${R.name} · ${R.stage}`); ui.hush(); ui.caption('');
    await ui.say(sc.caption, { who: R.name, hold: true });
    const pick = await new Promise(res => { app._flatUndo = () => res('undo'); ui.setBar(sc.choices.map(c => [{ text: c.label || c.hint, on: () => res(c) }]), {}); });
    ui.setBar(null);
    if (pick === 'undo') { app.session = P.undo(app.session); continue; }
    app.session = P.applyChoice(app.session, sc.id, pick.id); doneRegion = sc.region;
    if (pick.consequence && pick.consequence.caption) await ui.say(pick.consequence.caption, { who: R.name });
  }
  };
  if ((await walk()) === 'home') return;
  // 동트는 고개
  scene('dawn', '동트는 고개'); ui.setHud(app.hudItems()); ui.hush();
  const { finish } = await import('./main.js'); finish(app); Save.clear();
  await ui.say([STORY.dawn.openLine, app.compare.text, ...(app.fusion.elderLines || [])]);
  art.textContent = app.fusion.title;
  await new Promise(res => ui.setBar([[{ kind: 'go', text: STORY.dawn.toResult, on: res }]], {}));
  ui.clear(); app.changed = null; app.walkedMore = false; app.wellDone = null;
  for (;;) { const r = await showResult(app); if (r !== 'more') break; const before = app.persona, keep = app.session, mo = app.moreOpt || undefined; app.moreOpt = null; try { app.session = mo && mo.well ? P.openWell(app.session, mo.well) : P.extendSession(app.session, mo); } catch (_) { app.session = keep; app.moreFail = true; continue; } scene('well', mo && mo.well ? '깊은 우물' : '기억의 우물'); await walk(); finish(app); app.changed = changedSlots(before, app.persona); app.walkedMore = !(mo && mo.well); app.wellDone = mo && mo.well ? mo.well : null; ui.clear(); }
  location.reload();
}
