// 발자취와 지난 여정. 모두 이 창의 메모리에만 있다. 기기에도 다른 곳에도 남기지 않는다.
import { esc } from './ui.js';
import { STORY } from './story.js';
import { showResult } from './result.js';
import { cleanName } from './labels.js';
import { lookName } from './cast.js';
import { SCENES } from '../engine/scenes.js';
import { keepsOf } from './keeps.js';
import { rowsHtml, keepsStrip } from './keeps-art.js';

const list = (v) => (Array.isArray(v) ? v : []);
const safe = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (_) { return d; } };

/** 지금까지 고른 것과 그 뒷일을 고장별로 묶는다: [{ title, stage, picks:[{moment,text}], recalls:[{label,text}], memories:[글] }] */
export function trailData(app) {
  const E = app.engines.persona, P = app.session ? safe(() => E.result(app.session), null) : null, out = [], by = new Map(), KM = STORY.memory.kinds;
  const at = (title, stage) => { if (!by.has(title)) { const g = { title, stage: stage || '', picks: [], recalls: [], memories: [] }; by.set(title, g); out.push(g); } return by.get(title); };
  if (!P) return out;
  // 고른 것은 화면에서 누른 그 글(label)로, 뒷일은 그때 나온 글(consequence.caption)로 적는다. 엔진이 읽은 한 줄(arc.text)은 그 아래에 둔다.
  const hist = list(app.session.history).filter((h) => h.choiceId);
  list(P.arc).forEach((a, i) => { const h = hist[i], sc = h && SCENES.find((s) => s.id === h.sceneId), ch = sc && list(sc.choices).find((c) => c.id === h.choiceId);
    at(a.regionTitle || a.region, a.stageTitle).picks.push({ moment: ch ? ch.label : (a.moment || ''), text: (ch && ch.consequence && ch.consequence.caption) || '', read: a.text || '' }); });
  for (const r of list(P.recallArc)) at(r.regionTitle || r.region, r.stageTitle).recalls.push({ label: r.label || '', text: r.text || '' });
  for (const m of safe(() => E.memories(app.session), [])) { const R = STORY.regions[m.region]; if (!KM[m.kind]) continue; at(R ? R.name : m.region, R ? R.stage : '').memories.push(`${m.ageFrom === m.ageTo ? `${m.ageFrom}살` : `${m.ageFrom}~${m.ageTo}살`} 무렵 · ${KM[m.kind]}`); }
  return out;
}
export function trailHtml(app) {
  const T = trailData(app);
  if (!T.length) return '<p class="d">아직 고른 것이 없습니다. 길을 걸으면 여기에 적힙니다.</p>';
  return T.map((g) => `<section class="tr"><h4>${esc(g.title)}${g.stage ? `<small>${esc(g.stage)}</small>` : ''}</h4>${g.picks.length ? `<ul>${g.picks.map((p) => `<li><b>${esc(p.moment)}</b><span>${esc(p.text)}</span>${p.read ? `<em>${esc(p.read)}</em>` : ''}</li>`).join('')}</ul>` : ''}${g.recalls.length ? `<p class="tr-k">우물에서 떠올린 것</p><ul>${g.recalls.map((r) => `<li><b>${esc(r.label)}</b><span>${esc(r.text)}</span></li>`).join('')}</ul>` : ''}${g.memories.length ? `<p class="tr-k">우물에 놓은 돌</p><ul>${g.memories.map((m) => `<li><span>${esc(m)}</span></li>`).join('')}</ul>` : ''}</section>`).join('');
}
/** 발자취 맨 위의 두 줄: 올 때부터 들고 있던 것과 길에서 생긴 것(지난 만큼). 지금 걷는 고장의 것은 다음 쉬는 자리에서 나온 뒤에 보인다. */
export function keepRows(app) {
  const history = app.session ? app.session.history : [];
  return rowsHtml(app.bundle, keepsOf(history, { except: app.viewPast ? null : app.keepHold || null }), { names: true });
}
/** 발자취 창. 멈춤 창, 쉼터, 결과에서 연다. */
export function openTrail(app) {
  return app.ui.sheet((sh, close) => {
    sh.classList.add('trail'); sh.setAttribute('aria-label', '발자취');
    sh.innerHTML = `<h3>발자취</h3><p class="d">지금까지 고른 것과 그 뒷일입니다. 이 창 안에만 있고, 창을 닫으면 사라집니다.</p>${keepRows(app)}${trailHtml(app)}<div class="acts"><button type="button" class="btn" data-x="c">닫기</button></div>`;
    sh.querySelector('[data-x=c]').onclick = () => close(null);
  });
}

// ---------- 지난 여정: 창이 열려 있는 동안 끝낸 여정의 결과(열 개까지) ----------
// 그 여정의 회차·길 씨앗·카드 소금도 함께 둔다(메모리에만). 다시 열면 그 여정의 값으로 보이고, 닫으면 하던 판의 값으로 돌아온다.
// 그 길에서 생긴 것은 따로 담아 두지 않는다. 그 여정의 걸어온 기록(session)에서 볼 때마다 다시 셈한다.
const KEYS = ['persona', 'saju', 'fusion', 'reading', 'compare', 'bundle', 'forecast', 'answers', 'look', 'name', 'planName', 'plan', 'untilAge', 'memories', 'session', 'seed', 'round', 'cardSalt', 'changed', 'walkedMore', 'wellDone', 'moreFail', 'cardsSeen'];
export function keepPast(app) {
  if (!app.persona || !app.fusion || app.viewPast) return; app.past = app.past || [];
  const data = {}; for (const k of KEYS) data[k] = app[k]; data.changed = null; data.walkedMore = false; data.wellDone = null; data.moreFail = false; data.cardsSeen = false;
  const d = new Date(), two = (n) => String(n).padStart(2, '0');
  app.past.unshift({ id: (app._pastId = (app._pastId || 0) + 1), title: app.fusion.title || '', who: [cleanName(app.name), lookName(app.look)].filter(Boolean).join(' · '), when: `${two(d.getHours())}:${two(d.getMinutes())}`, data });
  app.past.length = Math.min(app.past.length, 10);
}
/** 지난 여정의 결과를 다시 연다. 보는 동안만 값을 바꿔 끼우고, 닫으면 하던 판으로 돌려놓는다. */
export async function viewPast(app, entry) {
  const keep = {}; for (const k of KEYS) keep[k] = app[k];
  Object.assign(app, entry.data); app.viewPast = true;
  try { await showResult(app); } finally { app.viewPast = false; Object.assign(app, keep); }
}
export function wipePast(app) { app.past = []; }
/** 지난 여정 목록. 하나씩 열거나 지우고, 모두 지울 수 있다. */
export async function pastSheet(app) {
  for (;;) {
    const pick = await app.ui.sheet((sh, close) => {
      const L = list(app.past); sh.setAttribute('aria-label', '지난 여정');
      sh.innerHTML = `<h3>지난 여정</h3><p class="d">이 창을 연 뒤 끝낸 여정입니다. 기기에 남기지 않아, 창을 닫으면 함께 사라집니다.</p>${L.length ? `<ul class="past">${L.map((p) => `<li><div><b>${esc(p.title)}</b><span>${esc([p.who, p.when].filter(Boolean).join(' · '))}</span>${keepsStrip(keepsOf(p.data && p.data.session ? p.data.session.history : []))}</div><button type="button" class="btn sub" data-open="${p.id}">열기</button><button type="button" class="btn sub" data-del="${p.id}" aria-label="${esc(p.title)} 지우기">지우기</button></li>`).join('')}</ul>` : '<p class="d">끝낸 여정이 아직 없습니다.</p>'}<div class="acts">${L.length ? '<button type="button" class="btn sub" data-x="w">모두 지우기</button>' : ''}<button type="button" class="btn" data-x="c">닫기</button></div>`;
      sh.querySelector('[data-x=c]').onclick = () => close(null); const w = sh.querySelector('[data-x=w]'); if (w) w.onclick = () => close({ wipe: true });
      sh.querySelectorAll('[data-open]').forEach((b) => { b.onclick = () => close({ open: +b.dataset.open }); }); sh.querySelectorAll('[data-del]').forEach((b) => { b.onclick = () => close({ del: +b.dataset.del }); });
    });
    if (!pick) return;
    if (pick.wipe) { wipePast(app); continue; }
    if (pick.del) { app.past = list(app.past).filter((p) => p.id !== pick.del); continue; }
    const e = list(app.past).find((p) => p.id === pick.open); if (e) await viewPast(app, e);
  }
}
