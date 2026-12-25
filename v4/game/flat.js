// WebGL이 없을 때: 같은 이야기를 그림(색 띠)과 단추로 진행한다.
import { STORY, ROOM, CITIES, ABROAD } from './story.js';
import { $, esc } from './ui.js';
import { summarize, changedSlots, sajuInput, altKind, roadNote } from './labels.js';
import { showResult } from './result.js';
import { openTrail } from './trail.js';
import { drawRound, roadSeed, side } from './round.js';
import { doorplate, lamps, lampsLabel, layerOf, restLine, stoneAt, pocketLine, dawnTalk } from './layers.js';
import { keepsOf, keepFor } from './keeps.js';
import { meetNow, headOf, selvesOf, MEETINGS } from './meet.js';
import { toldOf } from './room.js';
import { PEN } from './pen.js';
import { askDraw } from './draw.js';
import { noteHtml, rowsHtml, rowsSay } from './keeps-art.js';

const wash = (a, b, c) => `radial-gradient(90% 50% at 16% 4%,${a},transparent 74%),radial-gradient(80% 46% at 96% 34%,${b},transparent 74%),radial-gradient(110% 44% at 50% 104%,${c},transparent 76%),#fff5e2`; // 종이에 번진 물감 세 방울
const SKY = { yard: wash('#a9a2d4', '#ffcf96', '#b4c8b0'), market: wash('#bcd69a', '#ffdc94', '#e8b892'), bridge: wash('#f8b0b4', '#ffd8a8', '#b4dcb8'), inn: wash('#b49cd0', '#f8b888', '#f2b080'), well: wash('#a4d4e0', '#ffe0a8', '#b4dcc0'), dawn: wash('#b8cdf0', '#ffc0a8', '#ffe2a0') };
const daysIn = (y, m, lunar) => lunar ? 30 : new Date(Date.UTC(2000 + (y % 400), m, 0)).getUTCDate();

export async function runFlat(app) {
  const ui = app.ui, still = document.getElementById('still'), E = app.engines, a = app.answers;
  Object.assign(app, drawRound(app.query)); app.seed = app.round ? roadSeed(app.round) : 1; /* 회차와 카드 소금: 태어난 때를 묻기 전에 한 번 뽑는다(창의 메모리에만). 글자 화면은 다시 걸을 때 처음부터 새로 시작해(main.js의 startOver) 새로 뽑는다 */
  const art = $('div', 'flat-art'); ui.layer.append(art);
  const scene = (key, title) => { still.style.background = PEN.on ? '' : SKY[key] || SKY.market; art.textContent = title || ''; };
  const ask = (rows, readout) => new Promise(res => { const refs = ui.setBar(rows.map(r => r.map(it => ({ ...it, on: () => res(it.v) }))), readout != null ? { readout: '' } : {}); if (readout != null) refs.readout.textContent = readout; });
  ui.setHud(app.hudItems()); scene('yard', '밤, 작은 문 앞'); await ui.fade(false);
  const resumed = null; /* 이어 하기는 없다: 기기에 남기지 않는다 */
  await app.noteGate(); /* 받은 엽서를 덮을 때까지 첫 인사를 미룬다(엽서가 없으면 곧바로 지나간다) */
  if (!resumed) { await ui.say(STORY.dream[0], { who: '꿈' }); ui.hush(); await askDraw(app); await ui.say(STORY.dream[1], { who: '꿈' }); await ui.say(STORY.introFor((app.plan || []).length)); }
  if (app.firstDone) app.firstDone(); /* 첫 화면 아래의 작은 글(권리 줄)은 첫 물음부터 걷는다 */
  // 태어난 때: 칸에 적는다
  for (;;) {
    const ok = resumed ? true : await ui.sheet((sh, close) => {
      sh.innerHTML = `<h3>태어난 때</h3><p class="d">태어난 날과 시각, 성별, 태어난 곳을 적습니다. <br>${esc(STORY.yearRange)}</p><p class="ask-note">${esc(STORY.askNote)}</p><div class="seg" role="group" aria-label="달력"><button type="button" data-cal="solar">양력</button><button type="button" data-cal="lunar">음력</button><button type="button" data-cal="leap">음력 윤달</button></div>
        <div class="f-row" style="margin-top:14px"><div class="f"><label for="fy">년</label><input id="fy" inputmode="numeric" value="${a.year}"></div><div class="f"><label for="fm">월</label><input id="fm" inputmode="numeric" value="${a.month}"></div><div class="f"><label for="fd">일</label><input id="fd" inputmode="numeric" value="${a.day}"></div></div>
        <div class="f-row"><div class="f"><label for="fh">시 (0~23, 모르면 비워 두세요)</label><input id="fh" inputmode="numeric" value="${a.timeUnknown ? '' : a.hour}"></div><div class="f"><label for="fmi">분</label><input id="fmi" inputmode="numeric" value="${a.timeUnknown ? '' : a.minute}"></div></div>
        <div class="f-row"><div class="f"><label for="fg">성별 (큰 운의 방향과 가족 풀이에 쓰여요)</label><select id="fg"><option value="F">여자</option><option value="M">남자</option></select></div><div class="f"><label for="fp">태어난 곳</label><select id="fp"><option value="">모름</option>${CITIES.map(c => `<option>${c[0]}</option>`).join('')}<optgroup label="나라 밖">${ABROAD.map(c => `<option>${c[0]}</option>`).join('')}<option value="나라 밖">나라 밖 · 목록에 없음</option></optgroup></select></div></div>
        <p class="err" role="alert">${esc(app.flatError || '')}</p><div class="acts"><button type="button" class="btn" data-x="ok">${esc(STORY.answer.pack)}</button></div>`;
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
  const s = summarize(a); app.reading = E.saju.readSaju(app.saju, { year: new Date().getFullYear(), month: new Date().getMonth() + 1, day: new Date().getDate() }); app.bundle = E.saju.packBundle(app.saju); app.untilAge = new Date().getFullYear() - a.year; app.forecast = E.saju.forecastPeriods(app.saju, { untilAge: app.untilAge }) || []; app.seed = roadSeed(app.round, a);
  const chars = ['year', 'month', 'day', 'hour'].filter(k => app.saju.pillars[k]).map(k => app.saju.pillars[k].stem + app.saju.pillars[k].branch).join(' ');
  art.textContent = chars; if (!resumed) await ui.say([app.saju.pillars.hour ? STORY.packStart : STORY.packStart6, app.reading.headline, altKind(app.saju) ? STORY.alt[altKind(app.saju)] : null, STORY.packItems].filter(Boolean));
  for (const b of resumed ? [] : app.bundle) { art.textContent = `${b.char}  ${b.item.name}`; await ui.say(b.line, { auto: 2600 }); }
  if (!resumed) { await ui.say([STORY.envelope, STORY.depart]);
    if (!app.planFixed) { await ui.say(E.plans.deepLetters ? STORY.road.ask3 : STORY.road.ask, { hold: true }); let k = await ask([['full', 'short'].concat(E.plans.deepLetters ? ['deep'] : []).map(k => ({ text: `${STORY.road[k].name} · ${roadNote(E.plans[k === 'deep' ? 'deepLetters' : k])}`, v: k }))]); ui.setBar(null); if (k === 'deep') { await ui.say(STORY.road.deepAsk, { hold: true }); k = await ask([[{ kind: 'go', text: STORY.road.deepParts.deepLetters, v: 'deepLetters' }], [{ kind: 'ghost', text: STORY.road.deepParts.deepNature, v: 'deepNature' }]]); ui.setBar(null); } app.planName = k; app.plan = E.plans[k] || E.plan; await ui.say(STORY.road.picked[k]); } }
  ui.hush();
  // 여정: 자막과 단추
  app.walking = true; const P = E.persona; app.session = resumed || P.createSession({ seed: app.seed, plan: app.plan || E.plan || STORY.plan, untilAge: app.untilAge }); let sc, doneRegion = null, stopped = false; /* stopped: 쉬는 자리에서 「여기까지로 결과 보기」를 골랐다 */
  // again: 결과를 본 뒤의 더 걷기 바퀴. 쉬는 자리에서 떠날 때의 글, 주머니 글, 쪽지를 내지 않는다
  const plated = new Set(), road = () => app.plan || E.plan || null, mem = () => { try { return P.memories(app.session) || []; } catch (_) { return []; } };
  const met = app.met = new Set() /* 이번 판에서 만난 나들. 창의 메모리에만 있다 */, meet = async (region, again) => { const m = meetNow(region, app.session.history, app.round, { again, met }); if (!m) return; met.add(m.key); scene(region, STORY.regions[region].name); ui.setHud(app.hudItems()); const H = headOf(region); const lines = [H.open, `${H.found} ${m.line}`.trim()].filter(Boolean); if (lines.length) await ui.say(lines, { who: MEETINGS[region].where || STORY.regions[region].name }); if (m.say) await ui.say(m.say, { who: H.who }); ui.hush(); }; // 세계를 떠나기 전 그 나이의 나와의 만남
  const walk = async (again = false) => {
  while ((sc = P.nextScene(app.session))) {
    const R = STORY.regions[sc.region] || { name: '', stage: '' };
    if (doneRegion && sc.region !== doneRegion && !(sc.recall && sc.recall.more)) { const prevId = doneRegion; await meet(prevId, again); const nth = layerOf(prevId, road()), stone = stoneAt(mem(), prevId), keep = again ? null : keepFor(app.session.history, prevId); doneRegion = null; scene('well', '쉬어 가는 자리'); ui.hush(); ui.setHud(app.hudItems());
      // 떠나온 고장의 한 줄, 걷는 사이 자란 것, 주머니 속말(첫째와 둘째 쉬는 자리). 생긴 것은 단추 위 쪽지로 남는다
      await ui.say([restLine(prevId, { again, sideValue: side(app.round, 'light'), stone, history: app.session.history }), STORY.rest.grown(R.stage), keep ? pocketLine(nth, keep, { stone }) : ''].filter(Boolean), { who: '모닥불', hold: true });
      const note = keep ? $('div', 'keep-note', noteHtml(keep)) : null; if (note) { app.keepHold = null; ui.announce(keep.text); }
      const stop = /^deep/.test(app.planName || '') && P.canStop && P.stopHere && P.canStop(app.session); let pick; for (;;) { pick = await ask([note ? [{ el: note }] : [], [{ kind: 'go', text: STORY.rest.go, v: 'go' }], [{ kind: 'ghost', text: STORY.rest.trail, v: 'trail' }].concat(stop ? [{ kind: 'ghost', text: STORY.rest.stop, v: 'stop' }] : [])]); ui.setBar(null); if (pick !== 'trail') break; await openTrail(app); }
      if (pick === 'stop') { app.session = P.stopHere(app.session); stopped = true; break; } /* 여기까지로 결과 보기 */ }
    const ln = layerOf(sc.region, road());
    ui.setHud([{ icon: 'pause', label: '멈춤', on: () => app.pauseMenu() }, { icon: 'undo', label: '한 걸음 되돌리기', disabled: !(app.session.history || []).length, on: () => app._flatUndo && app._flatUndo() }, 'sp', ln ? { where: R.name, lamps: lamps(ln), lampsLabel: lampsLabel(ln) } : { where: R.name }, 'sp']);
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
    // 고장에 처음 들어설 때: 문 번호를 이름 앞에 적고, 들어설 때의 한 줄을 장면 글 앞에 한 번 말한다
    const dp = doorplate(sc.region, { plan: road(), scene: sc, history: app.session.history }), first = !plated.has(sc.region); plated.add(sc.region); app.keepHold = sc.region;
    scene(sc.region, [dp.layer, R.name, R.stage].filter(Boolean).join(' · ')); ui.hush(); ui.caption('');
    await ui.say([first ? dp.line : '', sc.caption].filter(Boolean), { who: R.name, hold: true });
    const pick = await new Promise(res => { app._flatUndo = () => res('undo'); ui.setBar(sc.choices.map(c => [{ text: c.label || c.hint, on: () => res(c) }]), {}); });
    ui.setBar(null);
    if (pick === 'undo') { app.session = P.undo(app.session); continue; }
    app.session = P.applyChoice(app.session, sc.id, pick.id); doneRegion = sc.region;
    if (pick.consequence && pick.consequence.caption) await ui.say(pick.consequence.caption, { who: R.name });
  }
  if (!sc && doneRegion) await meet(doneRegion, again); doneRegion = null; // 마지막 고장에서도 떠나기 전에 만난다. 비워 두어야 결과 뒤의 더 걷기가 앞 고장의 쉬는 자리로 열리지 않는다
  };
  if ((await walk()) === 'home') return;
  // 이름이 적힌 문 앞
  scene('dawn', STORY.regions.dawn.name); ui.setHud(app.hudItems()); ui.hush();
  const { finish } = await import('./main.js'); finish(app, { stopped });
  // 물음 하나와 속말 한 줄(길에서 생긴 것이 있을 때만), 끝에는 두 줄(올 때부터 들고 있던 것 / 길에서 생긴 것)을 이름 아래에 둔다
  const kept = keepsOf(app.session.history), talk = dawnTalk(); app.keepHold = null;
  if (kept.length) { await ui.say(talk.ask); ui.caption(talk.pocket); }
  await ui.say(STORY.dawn.openLine); ui.caption('');
  await ui.say([app.compare.text, ...(app.fusion.elderLines || [])]);
  art.textContent = app.fusion.title;
  const rows = rowsHtml(app.bundle, kept), rowsEl = rows ? $('div', 'kr-wrap', rows) : null; if (rowsEl) ui.announce(rowsSay(app.bundle, kept));
  // 덜 걸은 판은 문 앞에서 끝나고, 끝까지 걸은 판은 문을 열고 내 방에 앉는다(room.js와 같은 차례)
  const last = (rows) => new Promise(res => ui.setBar([...rows, [{ kind: 'go', text: STORY.dawn.toResult, on: res }]], {})), rowBar = rowsEl ? [{ el: rowsEl }] : [];
  if (stopped) { for (const t of ROOM.shut) await ui.captionWait(t, 1600); await ui.say(ROOM.elderShut); ui.hush(); await last([rowBar]); }
  else {
    await ui.captionWait(ROOM.name, 1200); const go = await new Promise(res => ui.setBar([rowBar, [{ kind: 'go', text: ROOM.go, on: () => res(true) }], [{ kind: 'ghost', text: STORY.dawn.toResult, on: () => res(false) }]], {}));
    if (go) { ui.setBar(null); await ui.say(ROOM.elder); ui.hush(); art.textContent = ''; const all = selvesOf(app.session.history, app.round, app.met); for (const t of [...ROOM.open, all.length && (all.length > 1 ? ROOM.many : ROOM.one)]) if (t) await ui.captionWait(t, 2200);
      for (const m of toldOf(all)) { await ui.captionWait(ROOM.selves[m.region].line, 1800); if (m === all[0]) { await ui.say(ROOM.selves[m.region].say, { who: '나' }); ui.hush(); } }
      await ui.captionWait(ROOM.chair, 1500); ui.caption(ROOM.sit); await last([]); }
  }
  ui.clear(); app.changed = null; app.walkedMore = false; app.wellDone = null; app.walking = false;
  for (;;) { const r = await showResult(app); if (r !== 'more') break; const before = app.persona, keep = app.session, mo = app.moreOpt || undefined; app.moreOpt = null; try { app.session = mo && mo.well ? P.openWell(app.session, mo.well) : mo && mo.walk ? P.walkOn(app.session, mo.walk) : mo && mo.quick ? P.deepen(app.session, { of: mo.of }) : P.extendSession(app.session, mo); } catch (_) { app.session = keep; app.moreFail = true; continue; } scene('well', mo && mo.well ? '깊은 우물' : '기억의 우물'); await walk(true); finish(app); app.changed = changedSlots(before, app.persona); app.walkedMore = !(mo && mo.well); app.wellDone = mo && mo.well ? mo.well : null; ui.clear(); }
  const again = await import('./main.js'); if (!again.startOver(app)) location.reload(); /* 고른 그림은 이 창에 그대로 두고 처음부터 다시 */
}
