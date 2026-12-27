// 결과: 한 화면에 한 가지. 사주(보따리) · 성향(고른 길) · 둘을 겹쳐 본 것을 따로 표시한다.
import { buildCards, cardById, openNoteSheet } from './cards.js';
import { $, esc } from './ui.js';
import { soon } from './pulse.js';
import { THREE } from './kit.js';
import { washCalm } from './wash.js';
import { PEN } from './pen.js';
import { paintPage } from './draw.js';
import { makeItem } from './props.js';
import { STORY, EL_KO } from './story.js';
import { summarize, twoLines, glue, TIER_KO, altKind, dstLine, chanceLine, leanPair } from './labels.js';
import { imageSaver, linkText } from './share.js';
import { stampOwner } from './owner.js';
import { ownHtml, wireOwn } from './credits.js';
import { keptLine } from './keeps.js';
import { trackEvent, makeVclid, buildVesideUrl, createClickGuard } from './analytics.js';

const TRAIT = { newness: ['새로움', '익숙한 쪽', '낯선 쪽'], risk: ['위험 앞에서', '돌아보는 쪽', '내딛는 쪽'], warmth: ['사람의 마음', '거리를 두는 쪽', '다가가는 쪽'], endure: ['끝까지 가기', '쉬어 가는 쪽', '밀고 가는 쪽'], steer: ['스스로 정하기', '묻고 정하는 쪽', '혼자 정하는 쪽'], together: ['함께하기', '따로 하는 쪽', '같이 하는 쪽'], beyond: ['더 넓은 것', '눈앞의 것', '멀리 있는 것'] };
const AXIS = { EI: ['I', 'E', '안으로', '밖으로'], SN: ['N', 'S', '떠오르는 것', '보이는 것'], TF: ['F', 'T', '마음 쓰기', '따져 보기'], JP: ['P', 'J', '열어 두기', '정해 두기'] }; /* [빼기 쪽 글자, 더하기 쪽 글자, 빼기 쪽 말, 더하기 쪽 말]. 엔진의 plus·minus와 같아야 한다 */
const EL_COLOR = { wood: '#5f8f66', fire: '#c9573f', earth: '#b88f4a', metal: '#8f979f', water: '#3f6a94' };
const SRC = { saju: ['보따리(사주)', 's'], choice: ['고른 길', 'c'], both: ['겹쳐 본 것', 'b'], recall: ['떠올린 말', 'r'] };
const chip = (k, t) => `<span class="src ${SRC[k][1]}">${esc(t || SRC[k][0])}</span>`;
const list = (v) => Array.isArray(v) ? v : v ? [v] : [];
const txt = (x) => typeof x === 'string' ? x : (x && (x.text || x.line || x.title || x.label)) || '';
const basis = (x, key, kind) => list(x && x[key]).map(b => chip(kind, txt(b))).join('');

// 왼쪽이 빼기(-1), 오른쪽이 더하기(+1). 아래 눈금(scaleRow)과 엽서의 다섯 칸(card-front.js)과 같은 방향이다
export function range(v, left, right) {
  if (!v) return '';
  const lo = pct(v.low ?? v.lean ?? 0), hi = pct(v.high ?? v.lean ?? 0), at = pct(v.lean ?? 0), none = (v.seen ?? v.n) === 0 || (v.low <= -1 && v.high >= 1);
  const mark = none ? '아직 모름' : (v.tier ? v.tier === 'clear' : v.decided) ? '' : v.tier === 'leaning' ? '조금 기움' : '아직 정하지 않음', say = none || mark === '아직 정하지 않음' ? mark : `${(v.lean ?? 0) >= 0 ? right : left}, ${mark || '뚜렷함'}`;
  return `<div class="rng${v.decided ? ' dec' : ''}${none ? ' none' : ''}" role="img" aria-label="${esc(say)}"><div class="trk"><i class="band" style="left:${lo}%;width:${Math.max(2, hi - lo)}%"></i>${none ? '' : `<i class="dot" style="left:${at}%"></i>`}<i class="mid"></i></div><div class="ends"><span>${esc(left)}</span><em>${mark}</em><span>${esc(right)}</span></div></div>`;
}

// 결과는 카드부터 본다. 「자세한 풀이」를 누르면 네 갈래 풀이로 가고, 거기서 다시 카드로 돌아올 수 있다.
export async function showResult(app) {
  // 결과가 화면을 다 덮는 동안 뒤의 3D 그림은 쉰다(읽는 내내 그리면 기기가 뜨거워진다). 나갈 때는 들어올 때의 상태로 되돌린다: 멈춤 창에서 연 지난 여정은 멈춘 채로, 더 걷기와 처음부터는 다시 움직인다
  const st = app.stage, was = st ? st.paused : false; if (st) st.paused = true;
  try { return await resultPages(app); } finally { if (st) st.paused = was; }
}
async function resultPages(app) {
  for (;;) {
    if (!app.cardsSeen) { const { showCards } = await import('./cards.js'); const r = await showCards(app); app.cardsSeen = true; if (r === 'more') return 'more'; }
    if (!app.deepOf) try { app.deepOf = (await import('../engine/saju-deep.js')).deepOf; } catch (_) { app.deepOf = null; } /* 긴 풀이를 못 받아도 짧은 풀이는 그대로 보인다 */
    const r = await showDetail(app); if (r === 'cards') { app.cardsSeen = false; continue; } return r; /* 더 걷고 돌아오면 달라진 자리를 알리는 풀이부터 보인다 */
  }
}
function showDetail(app) {
  app.mark && app.mark('result-start');
  return new Promise((resolve) => {
    const { saju: S, persona: P, fusion: F, reading: RD, compare: C, bundle: B } = app, a = app.answers, sm = summarize(a);
    const kept = keptLine(app.session ? app.session.history : []); // 결과 머리의 한 줄: 지난 고장만큼의 수. 카드와 짝짓지 않고, 공유 그림과 엽서에는 싣지 않는다
    const root = $('div', 'res'); root.setAttribute('role', 'region'); root.setAttribute('aria-label', '이야기 결과');
    const dayItem = list(B).find(b => b.pillar === 'day' && (b.part === 'stem' || !b.part)) || null, heroPic = dayItem && app.stage ? itemPicture(dayItem) : null;
    const now = new Date(), DT = list((() => { try { return app.engines.saju.details ? app.engines.saju.details(S, { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate(), age: app.untilAge, untilAge: app.untilAge }) : []; } catch (_) { return []; } })()).filter(g => g && list(g.items).length).map(g => ({ ...g, sum: g.summary || (g.items.slice(0, 3).map(x => x.name).join(' · ') + (g.items.length > 3 ? ` 외 ${g.items.length - 3}가지` : '')) }));
    const fold = (gs) => list(gs).filter(g => g && list(g.items).length).map(g => ({ ...g, sum: g.summary || (g.items.slice(0, 3).map(x => x.name).join(' · ') + (g.items.length > 3 ? ` 외 ${g.items.length - 3}가지` : '')) }));
    const PD = fold((() => { try { const f = app.engines.persona.personaDetails; return f ? f(P) : []; } catch (_) { return []; } })()), DETAILS = { saju: DT, choice: PD };
    const HL = list(P && P.highlights).slice(0, 3), MORE = (!app.viewPast && P && P.more && app.engines.persona.extendSession) ? P.more : null;
    const stub = app.engines.usingStub, picks = list(P && P.arc).length, recalls = list(P && P.recallArc).length;
    const type = [...String((P && P.type) || '????')].slice(0, 4);
    // ── 나 ──
    const tUnk = !!(app.answers && app.answers.timeUnknown), dayNote = tUnk ? '닮은 대목과 다른 대목은 낮에 태어났다고 보고 고른 것입니다. 한밤에 났다면 달라질 수 있습니다.' : ''; /* 시각을 모르면 날의 글자도 낮 기준이다 */
    const wellMeta = app.wellDone ? list(app.engines.persona.WELLS).find(w => w.id === app.wellDone) : null, wellNote = app.wellDone ? `<p class="chg" role="status">깊은 우물${wellMeta ? ` 「${esc(wellMeta.title)}」` : ''}에서 떠올린 것을 아래 「깊은 우물」 자리에 더했습니다. 우물은 네 글자를 바꾸지 않습니다.</p>` : '';
    const failNote = app.moreFail ? '<p class="chg" role="status">우물을 열지 못했습니다. 지금까지 답한 것은 그대로입니다. 한 번 더 눌러 보세요.</p>' : ''; app.moreFail = false;
    const CH = list(app.changed), chg = (k) => CH.some(c => c.key === k) ? '<i class="new">달라짐</i>' : '';
    const LT = ['EI', 'SN', 'TF', 'JP'].map((k, i) => { const l = list(P && P.letters).find(x => x.dim === k), v = (P && P.axes && P.axes[k]) || {}, tier = (l && l.tier) || v.tier || (type[i] && type[i] !== '?' ? 'clear' : 'open'), lt = l ? l.letter : (type[i] || '?'), ch = tier === 'open' || !lt || lt === '?' ? '' : lt; return { k, tier: ch ? tier : 'open', ch }; });
    const canAsk = !app.viewPast && !!(P && P.more && P.more.left > 0); // 모르는 칸은 누르면 그쪽을 더 묻는다
    const letters = LT.map(l => l.ch || !canAsk ? `<div class="ltr${l.ch ? (l.tier === 'leaning' ? ' lean' : '') : ' blank'}"><b>${esc(l.ch)}</b><span>${l.ch ? (l.tier === 'leaning' ? '조금 기움' : '뚜렷함') : '아직 모름'}</span>${chg(l.k)}</div>` : `<button type="button" class="ltr blank ask" data-focus="${l.k}" aria-label="아직 모르는 자리. 눌러서 이쪽을 더 묻기"><b></b><span>아직 모름</span><em>눌러서 더 묻기</em></button>`).join(''), lettersSay = LT.map(l => l.ch ? `${l.ch} ${TIER_KO[l.tier]}` : '모름').join(', ');
    const AX = (k) => (P && P.axes && P.axes[k]) || null, axisRows = ['EI', 'SN', 'TF', 'JP'].map(k => { const v = AX(k); return `<div class="row"><h4>${esc((v && v.name) || '')}${chg(k)}</h4>${range(v, `${AXIS[k][0]} ${AXIS[k][2]}`, `${AXIS[k][1]} ${AXIS[k][3]}`)}</div>`; }).join('');
    const TR = (k) => (P && P.traits && P.traits[k]) || null, traitRows = Object.keys(TRAIT).map(k => { const v = TR(k); return `<div class="row"><h4>${esc((v && v.name) || TRAIT[k][0])}${chg(k)}</h4>${range(v, (v && v.minus) || TRAIT[k][1], (v && v.plus) || TRAIT[k][2])}</div>`; }).join('');
    // 말로 떠올린 나 × 길에서 고른 나
    let cmpRows = ''; const src = P && P.sources;
    if (src && src.recall && src.action) for (const [grp, names] of [['axes', AXIS], ['traits', TRAIT]]) for (const k of Object.keys(names)) { const r = src.recall[grp] && src.recall[grp][k], c = src.action[grp] && src.action[grp][k]; if (!r || !c || !((r.seen ?? r.n) > 0) || !((c.seen ?? c.n) > 0)) continue; const nm = ((P[grp] || {})[k] || {}).name || c.name || (grp === 'axes' ? k : names[k][0]), own = (P[grp] || {})[k] || {}, w = leanPair(r, { ...c, plus: grp === 'axes' ? names[k][3] : own.plus || names[k][2], minus: grp === 'axes' ? names[k][2] : own.minus || names[k][1] }); cmpRows += `<li><b class="${w.cls}">${w.badge}</b><span><strong>${esc(nm)}</strong> <br>떠올린 말은 ${esc(w.said)}, 고른 길은 ${esc(w.chose)}</span></li>`; }
    const fuseBlock = (title, arr, note = '') => list(arr).length ? `<section class="pg"><p class="kick">${chip('both')}</p><h2>${title}</h2>${note ? `<p class="fine maybe">${note}</p>` : ''}${list(arr).map(x => `<div class="card"><p>${esc(txt(x))}</p><div class="bs">${basis(x, 'saju', 'saju')}${basis(x, 'choices', 'choice')}${basis(x, 'sajuBasis', 'saju')}${basis(x, 'choiceBasis', 'choice')}</div></div>`).join('')}</section>` : '';
    const notes = list(P && P.notes).filter(n => !/정식|성격검사|심리검사|다시 걸으면/.test(String(n))); // 같은 안내를 두 번 하지 않는다(엔진의 「옅은 글자는 … 다시 걸으면 바뀔 수 있습니다」는 네 글자 아래의 STORY.lettersNote 한 줄로 합쳤다)
    // 깊은 우물: 길을 다 걸은 뒤 주제 하나를 골라 열두 가지를 더 답한다. 연 우물은 아래에 결과를 적는다.
    const WL = list(app.engines.persona.WELLS), opened = list(P && P.wells), openIds = new Set(opened.map(w => w.id)), canWell = WL.length && app.planName !== 'first' && !app.viewPast;
    const wellDone = opened.map(w => `<div class="card long"><h3>${esc(w.title)}</h3>${w.pair ? `<p class="body">${esc(txt(w.pair))}</p>` : ''}${list(w.sides).map(sd => `<p class="hk">${esc(sd.name)} · ${esc(TIER_KO[sd.tier] || '')}${sd.value ? ` · ${esc(sd.value)}` : ''}</p><p>${esc(sd.text || '')}</p>${sd.tip ? `<p class="fine">${esc(sd.tip)}</p>` : ''}`).join('')}</div>`).join('');
    const wellBlock = canWell || wellDone ? `<section class="pg"><p class="kick">${chip('recall')}</p><h2>깊은 우물</h2><p class="lead">알고 싶은 주제만 골라 열두 가지를 더 떠올립니다. 열지 않아도 됩니다.</p>${wellDone}${canWell ? `<div class="wells">${WL.filter(w => !openIds.has(w.id)).map(w => `<button type="button" class="well" data-well="${esc(w.id)}"><b>${esc(w.title)}</b><span>${esc(w.about)}</span><em>${w.count}가지</em></button>`).join('')}</div>` : ''}</section>` : '';
    let NICK = ''; try { const nc = cardById(buildCards(app), 'nickname'); NICK = (nc && (nc.name || (list(nc.front)[0] || {}).big)) || ''; } catch (_) { NICK = ''; } /* 성향 갈래의 첫머리는 별호다 */
    const GR = P && P.grains, grainOn = !!(GR && list(GR.items).length && (GR.asked > 0 || /^deep/.test(app.planName || ''))), canDeep = grainOn && !app.viewPast && !!app.engines.persona.deepen && app.planName !== 'first';
    const ofName = (k) => { const v = (P.axes && P.axes[k]) || (P.traits && P.traits[k]); return (v && v.name) || (AXIS[k] && AXIS[k][0]) || (TRAIT[k] && TRAIT[k][0]) || k; };
    const grainRow = (it) => scaleRow({ ...it, name: it.side === 'plus' ? it.plus : it.side === 'minus' ? it.minus : `${it.minus}일까, ${it.plus}일까`, basis: list(it.basis).map(x => ({ ...x, toward: x.side === 'plus' ? it.plus : x.side === 'minus' ? it.minus : x.side === 'middle' ? '그 사이' : '' })) });
    const grainSec = (bundles, title, lead, part) => { if (!grainOn) return ''; const its = list(GR.items).filter(it => bundles.includes(it.bundle)), groups = [...new Set(its.map(it => it.of))], open = its.filter(it => it.tier === 'open' && it.left > 0).length, also = list(GR.also).filter(x => groups.includes(x.of));
      const rest = /^deep/.test(app.planName || '') && list(GR.rest).find(x => x.part === part); /* 아직 걷지 않은 도막이면 고장마다 짧은 물음으로 이어 걷는다 */
      return `<section class="pg grains"><p class="kick">${chip('choice')}</p><h2>${esc(title)}</h2><p class="lead">${esc(lead)}</p>${groups.map(g => `<h3 class="gr-h">${esc(ofName(g))}</h3><div class="scs">${its.filter(it => it.of === g).map(grainRow).join('')}</div>`).join('')}${also.length ? `<div class="card"><h3>이런 면도 보였습니다</h3><ul>${also.map(x => `<li>${esc(x.name || '')}</li>`).join('')}</ul></div>` : ''}<p class="fine">눈금은 내 답 안에서의 기울기입니다. 다른 사람과 견준 값이 아닙니다. 흐린 결은 이름만 두고 비워 둡니다.</p>${canDeep && (open || rest) ? `<button type="button" class="btn wide" data-quick="${part}"${rest ? ' data-walk="1"' : ''}>${rest ? `나머지 이어 걷기 · ${rest.count}가지` : `흐린 결 더 묻기 · ${Math.min(12, open)}가지`}</button>` : ''}</section>`; };
    const me = `
      <section class="pg hero"><p class="kick">별호</p><h1 tabindex="-1">${twoLines(NICK || F.title).map((l) => `<span class="ln">${esc(glue(l))}</span>`).join(' ')}</h1>${kept ? `<p class="kept" data-note="kept">${esc(kept)}</p>` : ''}${app.walkedMore ? `<p class="chg" role="status">${CH.length ? `조금 더 걸어 달라진 자리: ${CH.map(c => `${esc(c.name)}(${TIER_KO[c.from]} → ${TIER_KO[c.to]})`).join(', ')}` : '조금 더 걸었지만 칸이 바뀔 만큼은 아니었습니다. 근거는 그만큼 더 쌓였습니다.'}</p>` : ''}${wellNote}${failNote}${app.planName === 'first' ? `<p class="pre">${esc(STORY.preview)}</p>` : ''}<p class="scroll-cue" aria-hidden="true">아래로</p></section>
      ${scaleSec('choice', '네 갈래의 눈금', '길에서 고른 것과 우물에서 떠올린 말이 어느 쪽으로 얼마나 기울었는지입니다.', Object.keys(AXIS).map(k => ({ ...(P.axes && P.axes[k]), minus: AXIS[k][2], plus: AXIS[k][3] })))}
      ${grainSec(['axis'], '성향 스무 결', '네 갈래를 다섯 결씩 나누어 본 것입니다. 글자와 다른 쪽으로 나온 결도 그대로 둡니다.', 'letters')}
      <section class="pg"><p class="kick">${chip('choice')}</p><h2>길에서 드러난 네 글자</h2><div class="ltrs" role="group" aria-label="네 글자: ${esc(lettersSay)}">${letters}</div><p class="fine" data-note="road">${esc(STORY.lettersNote)}</p>${LT.some(l => l.tier === 'leaning') ? '<p class="fine">옅은 글자는 그쪽으로 조금 기울었다는 뜻입니다. 아무렇게나 골라도 가끔 이만큼은 기웁니다.</p>' : ''}${axisRows}<p class="fine">길에서 고른 ${picks}번과 우물에서 떠올린 ${recalls}가지로만 본 것입니다. 근거가 모자란 칸은 비워 둡니다. 정식 성격검사 결과가 아닙니다.</p>${notes.length ? `<p class="fine">${notes.map(esc).join(' ')}</p>` : ''}</section>
      <section class="pg"><p class="kick">${chip('choice')}</p><h2>${HL.length ? '두드러진 갈래' : '갈래'}</h2>${HL.length ? HL.map(h => `<div class="card hl${h.tier === 'leaning' ? ' lean' : ''}"><p class="hk">${esc(h.name || '')} · ${esc(h.label || TIER_KO[h.tier] || '')}${chg(h.dim)}</p><h3>${esc(h.title || '')}</h3><p>${esc(h.text || '')}</p></div>`).join('') : '<div class="card empty"><p>아직 두드러진 갈래가 없습니다. 짧은 길에서는 흔한 일입니다.</p></div>'}<details class="fold"><summary>일곱 갈래 모두 보기</summary>${traitRows}<p class="fine">띠가 넓을수록 아직 모르는 것입니다. 길을 더 걸으면 좁아집니다.</p></details></section>
      ${detailList(PD, 'choice', '갈래마다 어떤 걸음과 어떤 말에서 나온 것인지 적어 둔 자리입니다. 열어 보지 않아도 됩니다.')}
      ${MORE ? `<section class="pg"><p class="kick">${chip('recall')}</p><h2>조금 더 걷기</h2><p class="lead">아직 모르는 자리가 있습니다. 우물로 돌아가 ${MORE.count}가지를 더 떠올리면 그 자리가 조금 더 드러날 수 있습니다. 걷지 않아도 됩니다.</p><button type="button" class="btn wide" data-a="more">우물로 돌아가 더 떠올리기</button></section>` : ''}
      ${wellBlock}
      <section class="pg"><p class="kick">${chip('recall')} ${chip('choice')}</p><h2>말로 떠올린 나, 길에서 고른 나</h2>${cmpRows ? `<ul class="cmp">${cmpRows}</ul>` : '<div class="card empty"><p>아직 둘을 비교할 만큼 쌓이지 않았습니다. 같은 갈래를 말로도 떠올리고 길에서도 골라야 비교할 수 있습니다.</p></div>'}<p class="fine">어린 날의 기억과 오늘 밤의 선택이 어긋나도 어느 쪽이 틀린 것은 아닙니다. 그 사이에 달라졌을 수 있습니다.</p></section>
      ${fuseBlock('길 위에서 써 볼 것', F.advice)}
`;
    // ── 사주 ──
    const secs = list(RD && RD.sections);
    const cols = ['hour', 'day', 'month', 'year'].map(k => { const p = S.pillars[k], nm = { hour: '시', day: '일', month: '월', year: '년' }[k]; if (!p) return `<div class="pil blank"><small>${nm}</small><b></b><b></b><span>모름</span></div>`; const it = (B || []).filter(b => b.pillar === k); const be = p.branchElement || (it[1] && it[1].element); return `<div class="pil"><small>${nm}</small><b style="color:${EL_COLOR[p.element] || '#221d18'}">${esc(p.stem)}</b><b style="color:${EL_COLOR[be] || '#221d18'}">${esc(p.branch)}</b><span>${esc(p.stemKo || '')}${esc(p.branchKo || '')}</span></div>`; }).join('');
    const elTotal = Math.max(1, ...Object.values(S.elements || {}));
    const els = ['wood', 'fire', 'earth', 'metal', 'water'].map(k => `<div class="el"><span>${EL_KO[k]}</span><div class="elb"><i style="width:${Math.round(((S.elements || {})[k] || 0) / elTotal * 100)}%;background:${EL_COLOR[k]}"></i></div><em>${Math.round((S.elements || {})[k] || 0)}</em></div>`).join('');
    const yearSecs = secs.filter(s => /year|luck|올해|month|flow/i.test(String(s.id)) || /\d{4}년|올해|이달/.test(String(s.title))), mainSecs = secs.filter(s => !yearSecs.includes(s));
    const deepHtml = (s, low = 0) => { const D = app.deepOf ? app.deepOf(RD && RD.keys, s.id) : []; return D.length ? `<details class="deep"><summary><span><span class="sr">${esc(s.title)} </span>더 자세히 읽기</span></summary>${D.map(d => `${d.title ? `<h${3 + low}>${esc(d.title)}</h${3 + low}>` : ''}${d.parts.map(p => `${d.title ? `<h${4 + low} class="s">${esc(p.name)}</h${4 + low}>` : `<h3 class="s">${esc(p.name)}</h3>`}<p>${esc(p.text)}</p>`).join('')}`).join('')}</details>` : ''; };
    const secHtml = (s) => `<section class="pg"><p class="kick">${chip('saju')}</p><h2>${esc(s.title)}</h2>${moved.has(s.id) ? `<p class="fine maybe">${unk ? '낮에 태어난 것으로 읽은 글입니다. ' : ''}${esc(moved.get(s.id))} 이 글은 달라집니다.</p>` : ''}${paras(s.text)}<div class="bs">${list(s.basis).map(b => chip('saju', txt(b))).join('')}</div>${deepHtml(s)}</section>`;
    const KM = STORY.memory.kinds, badge = { hit: ['겹침', 'hit'], miss: ['빗나감', 'miss'], unforeseen: ['못 짚음', 'unf'], unknown: ['못 들음', ''], quiet: ['고요', ''] };
    const fcById = Object.fromEntries((app.forecast || []).map(f => [f.id, f]));
    const cmpItems = list(C && C.items).map(it => { const bd = badge[it.type] || ['', '']; const f = fcById[it.forecastId], mm = list(it.memories).filter(m => m.kind !== 'none').map(m => KM[m.kind] || m.kind).join(', '); const a0 = it.ageFrom ?? (f && f.ageFrom), a1 = it.ageTo ?? (f && f.ageTo), ages = `${a1 == null || a0 === a1 ? a0 : `${a0}~${a1}`}살 무렵`; return `<li><b class="${bd[1]}">${bd[0]}</b><span><i class="ag">${ages}</i> ${f ? esc(f.line) : ''}${mm ? ` <br><em>들려준 기억: ${esc(mm)}</em>` : ''}</span></li>`; }).join('') + (list(C && C.later).length ? `<li><b>아직</b><span>뒤의 ${C.later.length}곳은 아직 묻지 않은 나이라 비교하지 않았습니다.</span></li>` : '');
    const chanceTxt = chanceLine(C);
    // 달리 읽힐 수 있는 곳: 여덟 글자 바로 아래에 둔다. 시각을 모르면 확정처럼 보이지 않게 먼저 말한다.
    const unk = !S.pillars.hour, alts = list(S.alternatives), unc = list(S.uncertainty), uncText = (c) => { const u = unc.find(x => x && x.code === c); return u ? txt(u) : ''; };
    const gz = (x) => ['year', 'month', 'day', 'hour'].filter(k => x.pillars && x.pillars[k]).map(k => `${x.pillars[k].stemKo || ''}${x.pillars[k].branchKo || ''}`).join(' ');
    const altItems = alts.map(x => `<details class="alt"><summary><span>${esc(x.label || '다르게 보면')}</span> <b>${esc(x.summary || gz(x))}</b></summary><p>${esc(txt(x.reason) || '')}</p>${list(x.differs).length ? `<p>${list(x.differs).map(d => `${esc(d.name)}: ${esc(d.now)} → ${esc(d.other)}`).join(' · ')}</p>` : ''}${list(x.affects).length ? `<p>달라지는 글: ${list(x.affects).map(f => esc((secs.find(q => q.id === f.id) || f).title)).join(', ')}</p>` : ''}</details>`).join('');
    const altLead = unk ? (uncText('hour_unknown_late') || '태어난 시각을 몰라 일주(날의 두 글자)는 그날 낮을 기준으로 적었습니다.') : alts.length ? { term: '절기가 바뀌는 때 가까이에 태어나, 달리 읽힐 수 있습니다.', edge: '시가 바뀌는 때 가까이에 태어나, 달리 읽힐 수 있습니다.', place: '태어난 곳에 따라 시의 두 글자가 달라질 수 있습니다.', school: '시계를 맞추는 방식에 따라 달리 읽는 곳도 있습니다.' }[altKind(S)] : '';
    const edgeNote = S.luck && S.luck.yearEdge && S.luck.yearSure !== false ? '<p class="fine">대운이 시작되는 날이 해가 바뀌는 무렵입니다. 만세력마다 한 해 다르게 적기도 하니, 아래 글에 적힌 대운의 해는 모두 「무렵」으로 읽어 주세요.</p>' : '';
    const luckNote = edgeNote + (S.luck && S.luck.approx && S.luck.range ? `<p class="fine">${esc(S.luck.range.text)}${S.luck.yearSure === false ? ' 아래 글에 적힌 대운의 해는 모두 「무렵」으로 읽어 주세요.' : ''}</p>` : '');
    const sureBlock = (altLead || altItems || luckNote) ? `<div class="sure${unk ? ' unk' : ''}">${altLead ? `<p class="lead">${esc(altLead)}</p>` : ''}${altItems ? `<p class="fine">누르면 이유가 나옵니다.</p>${altItems}` : ''}${luckNote}</div>` : '';
    const dst = dstLine(a, S);
    const moved = new Map(); for (const x of alts) for (const f of list(x.affects)) if (!moved.has(f.id)) moved.set(f.id, x.label);
    const sj = `
      <section class="pg eight"><p class="kick">${chip('saju')}</p><h2>보따리에 든 여덟 글자</h2><div class="pils">${cols}</div>${sureBlock}<p class="fine">${esc(sm.date)} · ${esc(sm.time)} · ${esc(sm.place)}${dst ? ` <br>${esc(dst)}` : ''}</p></section>
      <section class="pg"><p class="kick">${chip('saju')}</p><h2>다섯 기운</h2><div class="els">${els}</div><p class="fine">여덟 글자를 다섯 기운으로 나누어 센 것입니다. 많고 적음에 좋고 나쁨은 없습니다.</p></section>
      ${mainSecs.map(secHtml).join('')}
      ${detailList(DT, 'saju', '사주를 아는 분을 위한 자리입니다. 갈래를 누르면 항목마다 이름, 값, 쉬운 뜻이 나옵니다. 열어 보지 않아도 됩니다.')}
      <section class="pg"><p class="kick">${chip('saju')}</p><h2>어떤 기준으로 계산했나</h2><ul class="plain">${list(S.method && S.method.lines).map(l => `<li>${esc(l)}</li>`).join('')}${list(S.usedClock && S.usedClock.notes).map(l => `<li>${esc(txt(l))}</li>`).join('')}</ul>${list(S.uncertainty).length ? `<h3>확실하지 않은 것</h3><ul class="plain">${list(S.uncertainty).map(l => `<li>${esc(txt(l))}</li>`).join('')}</ul>` : ''}${stub.saju ? '<p class="fine warn">지금은 임시 계산 자료로 보여 드리고 있습니다. 정확하지 않을 수 있습니다.</p>' : ''}</section>`;
    // ── 고른 길 ──
    const ev = list(P && P.evidence), names = (k) => { const v = (P.traits && P.traits[k]) || (P.axes && P.axes[k]); return (v && v.name) || (TRAIT[k] ? TRAIT[k][0] : k); };
    const arcHtml = list(P && P.arc).map((s) => { const R = STORY.regions[s.region] || {}; const moved = [...new Set(ev.filter(e => e.sceneId === s.sceneId).map(e => names(e.dim || e.key)))]; return `<li><small>${esc(`${s.regionTitle || R.name || ''} · ${s.stageTitle || R.stage || ''}`)}</small><strong>${esc(s.label || s.moment || '')}</strong><p>${esc(s.text || s.caption || '')}</p><div class="bs">${moved.map(m => chip('choice', m)).join('')}</div></li>`; }).join('')
      + list(P && P.recallArc).map((s) => `<li class="rc"><small>우물에서 떠올린 말 · ${esc(s.stageTitle || STORY.regions.market.stage)}</small><strong>${esc(s.label)}</strong><p>${esc(s.text)}</p></li>`).join('');
    const path = `<section class="pg"><p class="kick">${chip('choice')} ${chip('recall')}</p><h2>오늘 밤 지나온 길</h2><ol class="arc">${arcHtml || '<li><strong>아직 지나온 길이 없습니다</strong></li>'}</ol><p class="fine">쪽지는 그 선택이 근거가 된 갈래입니다. 어느 선택에도 좋고 나쁨은 없습니다.</p></section>`;
    // ── 올해 ──
    const yr = new Date().getFullYear(), yinfo = list(S.years).find(y => y.year === yr) || list(S.years)[0];
    const year = `<section class="pg"><p class="kick">${chip('saju')}</p><h2>${yr}년</h2>${yinfo && (yinfo.stem || yinfo.ganzhi) ? `<p class="big-gz">${esc(yinfo.ganzhi || (yinfo.stem + yinfo.branch))}<span>${esc(yinfo.name || '')}</span></p>` : ''}${yearSecs.length ? yearSecs.map(s => `<div class="card long"><h3>${esc(s.title)}</h3>${moved.has(s.id) ? `<p class="fine maybe">${unk ? '낮에 태어난 것으로 읽은 글입니다. ' : ''}${esc(moved.get(s.id))} 이 글은 달라집니다.</p>` : ''}${luckNote}${paras(s.text)}<div class="bs">${list(s.basis).map(b => chip('saju', txt(b))).join('')}</div>${deepHtml(s, 1)}</div>`).join('') : '<div class="card empty"><p>올해 흐름은 아직 준비되지 않았습니다.</p></div>'}<p class="fine">${esc(STORY.disclaimer)}</p></section>`;
    // ── 사주가 나와 맞았나: ① 미리 짚은 시기와 내 기억 ② 사주가 말한 성향과 내가 고른 성향 ③ 우연으로도 이만큼 겹칠 확률. 빗나간 것도 같은 크기로 보인다.
    const sameN = list(F.sameness).filter(x => basis(x, 'saju', 'saju') || basis(x, 'sajuBasis', 'saju')).length, diffN = list(F.difference).filter(x => basis(x, 'saju', 'saju') || basis(x, 'sajuBasis', 'saju')).length, openN = LT.filter(l => l.tier === 'open').length;
    const match = `<section class="pg"><p class="kick">${chip('both')}</p><h2>사주가 나와 맞았나</h2><p class="lead">맞은 것과 빗나간 것을 같은 크기로 적습니다. 억지로 맞추지 않았습니다.</p></section>
      <section class="pg"><p class="kick">${chip('saju')} ${chip('recall', '내 기억')}</p><h2>미리 짚은 시기와 내 기억</h2><div class="tri"><div><b>${C ? C.hits : 0}</b><span>겹친 곳</span></div><div><b>${C ? C.misses : 0}</b><span>빗나간 곳</span></div><div><b>${C ? C.unforeseen : 0}</b><span>짚지 못한 일</span></div></div>${cmpItems ? `<ul class="cmp">${cmpItems}</ul>` : '<div class="card empty"><p>비교할 것이 없습니다. 짚어 둔 시기가 없었거나 기억을 놓지 않았습니다.</p></div>'}<p class="body sm">${esc((C && C.text) || '')}</p>${chanceTxt ? `<p class="chance">${chanceTxt}</p>` : ''}<p class="fine">기억을 듣기 전에 봉투에 적어 두고, 들은 뒤에는 고치지 않았습니다. 이것으로 사주가 맞다거나 틀리다고 판단할 수는 없습니다.</p></section>
      <section class="pg"><p class="kick">${chip('saju')} ${chip('choice')}</p><h2>사주가 말한 성향과 내가 고른 성향</h2><div class="tri"><div><b>${sameN}</b><span>닮은 것</span></div><div><b>${diffN}</b><span>다른 것</span></div><div><b>${openN}</b><span>아직 모름</span></div></div><p class="fine">「아직 모름」은 네 글자 가운데 어느 쪽인지 정하지 못한 자리의 수입니다.</p></section>
      ${fuseBlock('닮은 대목', F.sameness, dayNote)}${fuseBlock('다른 대목', F.difference, list(F.sameness).length ? '' : dayNote)}`;
    const TMP = P && P.temperament, CHR = P && P.character, rowsOf = (g) => list(g && g.items).map(it => ({ ...it, minus: (TR(it.dim) || {}).minus, plus: (TR(it.dim) || {}).plus }));
    const temper = `<section class="pg"><p class="kick">${chip('choice')} ${chip('recall')}</p><h2>기질과 성품</h2><p class="lead">타고난 바탕 넷과 살며 기른 힘 셋을 따로 봅니다. 물은 만큼만 말합니다.</p></section>
      ${scaleSec('choice', (TMP && TMP.title) || '타고난 기질', (TMP && TMP.about) || '', rowsOf(TMP), !rowsOf(CHR).some(r => r && r.name))}${TMP && TMP.mix && TMP.mix.text ? `<section class="pg"><div class="card"><h3>${esc(TMP.mix.name || '넷을 겹쳐 읽으면')}</h3><p>${esc(TMP.mix.text)}</p></div></section>` : ''}
      ${scaleSec('choice', (CHR && CHR.title) || '살며 기른 성품', (CHR && CHR.about) || '', rowsOf(CHR))}${CHR && CHR.mix && CHR.mix.text ? `<section class="pg"><div class="card"><h3>${esc(CHR.mix.name || '셋을 겹쳐 읽으면')}</h3><p>${esc(CHR.mix.text)}</p></div></section>` : ''}`;
    const sajuHead = `<section class="pg named">${heroPic ? `<div class="hero-pic"><img src="${heroPic}" alt="${esc(dayItem ? `태어난 날의 물건, ${dayItem.item.name}` : '')}"></div>` : (dayItem ? `<div class="hero-pic han" aria-hidden="true">${esc(dayItem.char)}</div>` : '')}<p class="kick">${esc(STORY.dawn.name)}</p><h2>${twoLines(F.title).map(esc).join(' <br>')}</h2>${(RD && RD.headline) ? `<p class="one">${esc(RD.headline)}</p>` : ''}${dayItem ? `<p class="itm">${chip('saju', `태어난 날의 물건 · ${dayItem.item.name}`)}</p>${tUnk ? '<p class="fine maybe">낮에 태어난 것으로 고른 물건입니다.</p>' : ''}` : ''}<p class="lead">보따리에 든 것과 오늘 밤 고른 길을 엮어 지은 이야기 속 이름입니다. 사람의 됨됨이나 앞날을 정하는 말이 아닙니다.</p></section>`;
    // Copy IDs identify generic text variants only; they never contain a type or personal data.
    const copyId = (P && P.axes && P.axes.JP && P.axes.JP.lean > 0) ? 'habit_01' : (P && P.axes && P.axes.JP && P.axes.JP.lean < 0) ? 'habit_02' : 'habit_03';
    const tips = {
      habit_01: ['계획을 적을 때 날짜와 금액도 함께 확인해 보세요.', '서명하기 전에 바뀐 내용이 있는지 한 번 살펴보세요.', '합의한 내용은 서로 볼 수 있게 남겨 보세요.'],
      habit_02: ['대화를 나눈 뒤 중요한 내용을 짧게 적어 보세요.', '선택할 시간을 두고 날짜와 금액을 살펴보세요.', '궁금한 문장은 편하게 물어보고 확인해 보세요.'],
      habit_03: ['문서를 읽으며 궁금한 부분에 표시해 보세요.', '날짜와 금액을 천천히 확인해 보세요.', '서로 이야기한 내용은 간단히 남겨 보세요.']
    };
    const adLink = (placement, label) => `<a class="veside-link" data-veside="${placement}" href="${buildVesideUrl(placement, copyId, makeVclid())}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    const inlineCard = `<section class="pg veside" data-impression="inline_card"><div class="card"><p class="kick">[비사이드 안내]</p><h2>계약서·돈 문제에서 이 성향이 자주 놓치는 3가지</h2>${adLink('inline_card', '비사이드에서 체크하기')}<p class="fine">오락·참고용이며 법률 판단이 아닙니다.</p></div></section>`;
    const contract = `<section class="pg veside"><div class="card"><p class="kick">[비사이드 안내]</p><h2>계약할 때 내 습관</h2><ul>${tips[copyId].map(t => `<li>${esc(t)}</li>`).join('')}</ul>${adLink('tab_mid', '비사이드에서 계약·분쟁 경위 정리해 보기')}<p class="fine">오락·참고용이며 법률 판단이 아닙니다. 비사이드는 사건 경위 정리 및 정보 탐색 보조 도구입니다.</p></div></section>`;
    const tabs = [['me', '성향 자세히', me + path + inlineCard], ['saju', '사주가 맞았나', sajuHead + match + sj + year], ['contract', '계약할 때 내 습관', contract], ['temper', '기질과 성품', temper + grainSec(['temperament', 'character'], '기질과 성품의 결', '일곱 갈래를 결마다 나누어 본 것입니다.', 'nature')]];
    root.innerHTML = `<header class="res-top"><span class="brand">${esc(STORY.title)}</span><span class="sp"></span><button type="button" class="tb" data-a="cards">카드</button><button type="button" class="tb" data-a="trail">발자취</button><button type="button" class="tb" data-a="share">공유</button><button type="button" class="tb" data-a="again">${app.viewPast ? '닫기' : '처음부터'}</button></header>
      <div class="res-body">${tabs.map(([id, , html], i) => `<div class="panel" id="panel-${id}" role="tabpanel" aria-labelledby="tab-${id}" tabindex="0"${i ? ' hidden' : ''}>${html}<p class="keep">저장하지 않았습니다. 이 창을 닫으면 태어난 때와 고른 길은 남지 않습니다. 내가 보낸 그림과 엽서만 받은 사람에게 남습니다.</p>${ownHtml()}</div>`).join('')}</div>
      <nav class="tabs" role="tablist" aria-label="결과 갈래">${tabs.map(([id, name], i) => `<button type="button" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${i ? 'false' : 'true'}" tabindex="${i ? -1 : 0}"><i></i>${name}</button>`).join('')}</nav>`;
    document.getElementById('ui').append(root); setTimeout(() => document.getElementById('fade').classList.remove('on'), 450);
    trackEvent('mbti_result_view');
    const impressions = new Set();
    const impression = (placement) => { if (!impressions.has(placement)) { impressions.add(placement); trackEvent('veside_ad_impression', { placement, copy_id: copyId }); } };
    const inline = root.querySelector('[data-impression=inline_card]');
    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver((entries) => { if (!root.isConnected) { observer.disconnect(); return; } if (entries.some(entry => entry.isIntersecting)) { impression('inline_card'); observer.disconnect(); } }, { root: root.querySelector('.res-body') });
      observer.observe(inline);
    }
    root.querySelectorAll('[data-veside]').forEach(link => { const guard = createClickGuard(); link.addEventListener('click', event => {
      if (!guard()) { event.preventDefault(); return; }
      const placement = link.dataset.veside, vclid = makeVclid();
      link.href = buildVesideUrl(placement, copyId, vclid);
      trackEvent('veside_ad_click', { placement, copy_id: copyId, vclid });
    }); });
    const h1 = root.querySelector('h1'); if (h1) h1.focus({ preventScroll: true }); wireOwn(root, app);
    root.querySelectorAll('[data-dt]').forEach(bn => bn.onclick = () => openDetail(root, DETAILS[bn.dataset.kind], +bn.dataset.dt, bn));
    const tabEls = [...root.querySelectorAll('[role=tab]')], sel = (i, focus) => { tabEls.forEach((t, j) => { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1; root.querySelector('#' + t.getAttribute('aria-controls')).hidden = i !== j; }); if (focus) tabEls[i].focus(); root.querySelector('.res-body').scrollTop = 0; const pn = root.querySelector('#' + tabEls[i].getAttribute('aria-controls')); pn.scrollTop = 0; if (tabEls[i].id === 'tab-contract') impression('tab_mid'); };
    tabEls.forEach((t, i) => { t.onclick = () => sel(i); t.onkeydown = (e) => { if (e.key === 'ArrowRight') sel((i + 1) % tabEls.length, true); if (e.key === 'ArrowLeft') sel((i + tabEls.length - 1) % tabEls.length, true); }; });
    const mb = root.querySelector('[data-a=more]'); if (mb) mb.onclick = () => { root.remove(); resolve('more'); };
    root.querySelectorAll('[data-quick]').forEach(bn => bn.onclick = () => { app.moreOpt = bn.dataset.walk ? { walk: bn.dataset.quick } : { quick: true, of: bn.dataset.quick }; root.remove(); resolve('more'); });
    root.querySelectorAll('[data-well]').forEach(bn => bn.onclick = () => { app.moreOpt = { well: bn.dataset.well }; root.remove(); resolve('more'); });
    root.querySelectorAll('[data-focus]').forEach(bn => bn.onclick = () => { app.moreOpt = { focus: [bn.dataset.focus] }; root.remove(); resolve('more'); });
    root.querySelector('[data-a=again]').onclick = () => { root.remove(); resolve('again'); };
    root.querySelector('[data-a=cards]').onclick = () => { root.remove(); resolve('cards'); };
    root.querySelector('[data-a=trail]').onclick = async () => { const { openTrail } = await import('./trail.js'); openTrail(app); };
    root.querySelector('[data-a=share]').onclick = () => { trackEvent('mbti_share_click', { share_kind: 'menu' }); shareSheet(app, type); };
    soon(() => { root.classList.add('on'); app.mark && app.mark('result-shown'); });
  });
}

// 공유 이미지: 별명은 여기서만, 원할 때만 적는다. 기기에 저장되는 것은 사용자가 내려받는 그림 한 장뿐이다.
// 자세히 보기(사주·성향 공용): 갈래 목록 → 갈래 하나 → 항목(이름·값·쉬운 뜻). groups: [{ group, sum, items:[{ name, value, meaning, basis[] }] }]
// 눈금 줄 하나: 양쪽 이름, 가운데에서 어느 쪽으로 얼마나(점), 답이 흩어진 너비(띠), 뚜렷·조금·모름, 누르면 왜 그런지. 줄이 스무 개 넘게 늘어서도 휴대폰에서 읽히게 한 줄을 낮게 잡는다.
// row: { name, minus, plus, lean(-1~1, +가 plus 쪽), low, high, tier, text, basis[] }
const pct = (v) => Math.round((Math.max(-1, Math.min(1, +v || 0)) * .5 + .5) * 1000) / 10;
export function scaleRow(r) { const tier = TIER_KO[r.tier] ? r.tier : 'open', lean = +r.lean || 0, side = tier === 'open' ? '' : lean >= 0 ? r.plus : r.minus, lo = pct(r.low ?? lean), hi = pct(r.high ?? lean);
  return `<details class="sc t-${tier}"><summary aria-label="${esc(`${r.name}: ${side ? `${side}, ${TIER_KO[tier]}` : '아직 모름'}`)}"><span class="sc-h"><b>${esc(r.name || '')}</b><i class="sc-t">${esc(TIER_KO[tier])}</i></span><span class="sc-bar" aria-hidden="true"><i class="sc-mid"></i><i class="sc-rng" style="left:${lo}%;width:${Math.max(0, hi - lo)}%"></i><i class="sc-dot" style="left:${pct(lean)}%"></i></span><span class="sc-ends" aria-hidden="true"><em${tier !== 'open' && lean < 0 ? ' class="on"' : ''}>${esc(r.minus || '')}</em><em${tier !== 'open' && lean >= 0 ? ' class="on"' : ''}>${esc(r.plus || '')}</em></span></summary><div class="sc-why"><p>${esc(r.text || '아직 물은 것이 적어 비워 둡니다.')}</p>${list(r.basis).length ? `<ul>${list(r.basis).map(b => `<li>${esc(b.moment || txt(b))}${b.toward ? ` → ${esc(b.toward)}` : ''}</li>`).join('')}</ul>` : ''}</div></details>`; }
function scaleSec(kind, title, lead, rows, guide = true) { rows = list(rows).filter(r => r && r.name); return rows.length ? `<section class="pg"><p class="kick">${chip(kind)}</p><h2>${esc(title)}</h2>${lead ? `<p class="lead">${esc(lead)}</p>` : ''}<div class="scs">${rows.map(scaleRow).join('')}</div>${guide ? '<p class="fine">눈금은 내 답 안에서의 기울기입니다. 다른 사람과 견준 값이 아닙니다. 옅은 띠는 답이 흩어진 너비이고, 줄을 누르면 어느 걸음에서 나왔는지 보입니다.</p>' : ''}</section>` : ''; } /* guide: 눈금 읽는 법. 한 갈래에 눈금 판이 둘이면 뒤쪽 한 곳에만 적는다 */
function detailList(groups, kind, lead) { return groups.length ? `<section class="pg"><p class="kick">${chip(kind)}</p><h2>자세히 보기</h2><p class="lead">${esc(lead)}</p><ul class="dl">${groups.map((g, i) => `<li><button type="button" data-dt="${i}" data-kind="${kind}"><b>${esc(g.group)}</b><span>${esc(g.sum)}</span><em>${g.items.length}</em></button></li>`).join('')}</ul></section>` : ''; }
function openDetail(root, groups, i, from) { const g = groups[i], kind = from.dataset.kind, v = $('div', 'dtl'); v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', `자세히 보기, ${g.group}`);
  v.innerHTML = `<header><button type="button" class="tb" data-x="back">‹ 갈래 목록</button><span class="sp"></span><small>${i + 1} / ${groups.length}</small></header><div class="dtl-body"><p class="kick">${chip(kind)}</p><h2 tabindex="-1">${esc(g.group)}</h2><p class="lead">${esc(g.sum)}</p>${g.items.map(it => `<details><summary><b>${esc(it.name)}</b><span>${esc(txt(it.value) || TIER_KO[it.tier] || '')}</span></summary><p>${esc(it.meaning || '')}</p><div class="bs">${list(it.basis).map(b => chip(kind, txt(b))).join('')}</div></details>`).join('')}</div>`;
  const rest = [...root.children]; rest.forEach(n => { n.inert = true; }); // 열려 있는 동안 뒤쪽 화면으로 초점이 새지 않게 한다
  const close = () => { rest.forEach(n => { n.inert = false; }); v.remove(); removeEventListener('keydown', key); from.focus(); }, key = (e) => { if (e.key === 'Escape') close(); }; addEventListener('keydown', key); v.querySelector('[data-x=back]').onclick = close; root.append(v); v.querySelector('h2').focus({ preventScroll: true }); }
// 긴 글: 첫 문장을 크게, 나머지는 두 문장씩 문단으로 나눈다
function paras(text) { const ss = String(text || '').match(/[^.!?。]+[.!?。]+["”’)]*\s*|[^.!?。]+$/g) || []; if (ss.length < 2) return `<p class="body">${esc(text || '')}</p>`; let h = `<p class="body first">${esc(ss[0].trim())}</p>`; for (let i = 1; i < ss.length; i += 2) h += `<p class="body">${esc(ss.slice(i, i + 2).join('').trim())}</p>`; return h; }
// 태어난 날의 물건을 작은 그림으로 그린다(WebGL이 없으면 글자로 대신한다)
function itemPicture(entry) { let r = null; try { const W = 420; r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(W, W); r.setPixelRatio(1); const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 10); cam.position.set(.5, .42, 1.15); cam.lookAt(0, .03, 0); sc.add(new THREE.HemisphereLight(0xfff4dc, 0x8a7460, 1.5)); const d = new THREE.DirectionalLight(0xffe2b0, 2.2); d.position.set(1.2, 2, 1.5); sc.add(d); const it = makeItem(entry); it.scale.setScalar(2.6); it.rotation.y = -.5; sc.add(it); const box = new THREE.Box3().setFromObject(it), c = box.getCenter(new THREE.Vector3()); it.position.sub(c); const size = box.getSize(new THREE.Vector3()).length(); cam.position.setLength(Math.max(.9, size * 2.15)); cam.lookAt(0, 0, 0); washCalm(r, sc, cam, { key: 1.7 }); return r.domElement.toDataURL('image/png'); } catch (_) { return null; } finally { if (r) { try { r.dispose(); r.forceContextLoss(); } catch (_) {} } } }
function shareSheet(app, type) {
  const link = linkText(app); /* 엽서로 보낼 수 있는 판이면 엽서 단추, 아니면 게임 주소만 보내는 단추(글은 story.js) */
  app.ui.sheet((sh, close) => {
    sh.innerHTML = `<h3>공유하기</h3><p class="d">${esc(STORY.dawn.name)}을 그림 한 장으로 만듭니다. 태어난 날짜와 시각은 그림에 넣지 않습니다.</p><div class="f"><label for="nick">별명 (적지 않아도 됩니다)</label><input id="nick" maxlength="12" autocomplete="off"></div><div class="f-row" style="margin-top:14px"><label class="ck"><input type="checkbox" id="with8"> <span class="ck-t">여덟 글자도 넣기</span> <small>(여덟 글자로 태어난 때를 짐작할 수 있습니다)</small></label></div><div class="acts"><button type="button" class="btn sub" data-x="c">닫기</button><button type="button" class="btn" data-x="s">그림 저장</button></div><div class="linkrow"><button type="button" class="btn sub" data-x="l">${esc(link.label)}</button><small>${esc(link.note)}</small></div>`;
    const nick = sh.querySelector('#nick'), w8 = sh.querySelector('#with8'), saver = imageSaver(sh, close, { draw: () => drawShare(app, nick.value.trim(), w8.checked), name: () => 'bottari.png' }); /* 휴대폰은 공유 창으로, 안 되면 화면에 띄워 길게 눌러 저장(share.js) */
    nick.oninput = w8.onchange = () => saver.prep(); saver.prep();
    sh.querySelector('[data-x=c]').onclick = () => close(null);
    sh.querySelector('[data-x=s]').onclick = () => saver.save();
    sh.querySelector('[data-x=l]').onclick = () => openNoteSheet(app);
  });
}
export function drawShare(app, nick, with8) {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), F = '"Hanja Serif","Gowun Dodum","Apple SD Gothic Neo",sans-serif';
  paintPage(g, W, H, undefined, { sky: .56, land: .38, sun: true, quiet: [110, 130, W - 110, 520] }); const top = PEN.on && PEN.draw === 'night' ? '#fff8e6' : '#3a2c25'; // 고른 그림 그대로
  g.textAlign = 'center'; g.fillStyle = top; g.font = `700 34px ${F}`; g.fillText(nick ? `${nick}, ${STORY.dawn.name}` : STORY.dawn.name, W / 2, 190);
  g.font = `700 76px ${F}`; const lines = twoLines(app.fusion.title); let fs = 76; while (fs > 44 && Math.max(...lines.map(l => g.measureText(l).width)) > W - 160) { fs -= 4; g.font = `700 ${fs}px ${F}`; } lines.forEach((l, i) => g.fillText(l, W / 2, (lines.length > 1 ? 330 : 380) + i * (fs * 1.42)));
  let y = H * .62 + 150; g.fillStyle = '#221d18';
  if (with8 && app.saju) { const ks = ['hour', 'day', 'month', 'year'], x0 = W / 2 - 270; ks.forEach((k, i) => { const p = app.saju.pillars[k], x = x0 + i * 180; g.font = `700 88px ${F}`; g.fillStyle = p ? '#221d18' : '#c9bfad'; g.fillText(p ? p.stem : '·', x, y); g.fillText(p ? p.branch : '·', x, y + 112); }); y += 200; }
  g.fillStyle = '#4a443c'; g.font = `400 32px ${F}`; g.fillText(`길에서 드러난 글자  ${type4(app)}`, W / 2, y + 30);
  g.fillStyle = '#5e564c'; g.font = `400 26px ${F}`; g.fillText(`${STORY.title} · 재미로 보는 이야기입니다`, W / 2, H - 70);
  stampOwner(g, W, H); /* 구석의 권리 줄(이름이 비어 있으면 그리지 않는다) */
  return c;
}
const type4 = (app) => { const L = (app.persona && app.persona.letters) || []; return L.length ? L.map(l => l.tier === 'clear' ? l.letter : l.tier === 'leaning' ? `(${l.letter})` : '○').join(' ') : [...String((app.persona && app.persona.type) || '????')].map(t => t === '?' ? '○' : t).join(' '); };
