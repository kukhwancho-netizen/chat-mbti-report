// 「자세히 보기」: 만세력과 명리 기본서가 다루는 항목을 모두 펼친다.
// 점검표와 출처는 v4/docs/saju-coverage.md, 문장은 data/saju-detail-text.js. 현재 시각을 읽지 않는다.
import * as cal from './saju-calendar.js';
import { withJosa } from './josa.js';
import * as ch from './saju-chart.js';
import * as TEXT from './data/saju-detail-text.js';
import * as MORE from './data/saju-weave-text.js';
import * as W from './saju-weave.js';
import { DAY } from './data/saju-days.js';
import { turnNotice, stageOf, youngOf } from './saju-reading.js';

const { STEMS, STEMS_KO, BRANCHES, BRANCHES_KO, PILLARS, PILLAR_KO, ELEMENTS, ELEMENT_KO, HIDDEN, TEN_GOD_GROUP, mod, tenGod, mainStem, gzKo } = ch;
const GROUPS = ['비겁', '식상', '재성', '관성', '인성'];
const YOUNG_TEXT = youngOf(TEXT), YOUNG_MORE = { ...youngOf(MORE), SEAT: Object.fromEntries(Object.entries(MORE.SEAT).map(([p, v]) => [p, { ...v, ...MORE.YOUNG.SEAT[p] }])) };
/** 표준시를 읽는 말. utcText(-210) → 'UTC-3시간 30분' */
export const utcText = min => { const m = Math.round(Math.abs(min)), h = Math.floor(m / 60), r = m % 60; return `UTC${min < 0 && m ? '-' : '+'}${h}시간${r ? ` ${r}분` : ''}`; };
// IANA 시간대 이름을 한국어로 바꾼다. 현재 시각 대신 태어난 날을 넣어 결정론을 지킨다.
function zoneName(tz, sd) {
  if (tz === 'Asia/Seoul') return '한국 표준시';
  if (tz === 'UTC') return '협정 세계시';
  try {
    const at = new Date(Date.UTC(sd.year, sd.month - 1, sd.day, 12));
    const n = new Intl.DateTimeFormat('ko-KR', { timeZone: tz, timeZoneName: 'longGeneric' }).formatToParts(at).find(p => p.type === 'timeZoneName')?.value;
    if (n && /[가-힣]/.test(n)) return n;
  } catch { /* 지원하지 않는 시간대면 아래 기본 말로 돌린다 */ }
  return '해당 지역 표준시';
}
const groupOf = (day, stem) => TEN_GOD_GROUP[tenGod(day, stem)];
const stemName = s => `${STEMS_KO[s]}(${STEMS[s]})`, branchName = b => `${BRANCHES_KO[b]}(${BRANCHES[b]})`;
const elName = e => `${ELEMENT_KO[e]}(${{ wood: '木', fire: '火', earth: '土', metal: '金', water: '水' }[e]})`;
const gzName = i => `${gzKo(i)}(${STEMS[i % 10]}${BRANCHES[i % 12]})`;
const next = (e, n) => ELEMENTS[(ELEMENTS.indexOf(e) + n) % 5];

// ── 규칙(시험에서 따로 부른다) ──
export const soundOf = idx => { const [name, element, image] = TEXT.NAYIN[idx >> 1]; return { name, element, image }; };
// 왕상휴수사: 달을 다스리는 오행이 왕, 왕이 낳는 것이 상, 왕을 낳은 것이 휴, 왕을 누르는 것이 수, 왕이 누르는 것이 사
export const phaseOf = (monthBranch, element) => ['왕', '상', '사', '수', '휴'][mod(ELEMENTS.indexOf(element) - ELEMENTS.indexOf(ch.branchEl(monthBranch)), 5)];
const TRIO_START = { 0: 8, 1: 5, 2: 2, 3: 11 };
export const TWELVE_NAMES = ['지살', '연살', '월살', '망신살', '장성살', '반안살', '역마살', '육해살', '화개살', '겁살', '재살', '천살'];
export const twelveStar = (base, b) => TWELVE_NAMES[mod(b - TRIO_START[mod(base, 4)], 12)];
export const conceptionOf = month => ch.gz((month % 10 + 1) % 10, (month % 12 + 3) % 12);
// 명궁: 정월을 자(子)에 두고 거꾸로 세어 태어난 달 자리에 태어난 시를 얹고, 바로 세어 묘(卯)를 만나는 곳. 신궁은 유(酉)를 만나는 곳.
export function palaceOf(yearStem, monthBranch, hourBranch) {
  const start = mod(-mod(monthBranch - 2, 12), 12), at = goal => ch.monthGz(yearStem, mod(start + goal - hourBranch, 12));
  return { life: at(3), body: at(9) };
}
export const childLuck = (hour, forward, age) => mod(hour + (forward ? age : -age), 60);
export const samjaeBranches = b => { const s = mod(TRIO_START[mod(b, 4)] + 6, 12); return [s, (s + 1) % 12, (s + 2) % 12]; };

// 합화: 옆자리에 있고, 달이 바뀔 오행을 돕고, 끼어드는 글자가 없을 때. 달과 방해 글자는 삼명통회의 十干化氣.
const FUSE = { 0: { el: 'earth', months: [4, 10, 1, 7, 6], block: 4 }, 1: { el: 'metal', months: [5, 9, 1, 8], block: 0 }, 2: { el: 'water', months: [8, 0, 4, 11], block: 3 }, 3: { el: 'wood', months: [11, 3, 7, 2], block: 2 }, 4: { el: 'fire', months: [2, 6, 10, 5], block: 5 } };
export function fusionsOf(idx) {
  const list = PILLARS.filter(p => idx[p] != null), out = [];
  list.forEach((p, i) => list.slice(i + 1).forEach((q, k) => {
    const a = idx[p] % 10, b = idx[q] % 10; if (mod(a - b, 10) !== 5) return;
    const lo = Math.min(a, b), rule = FUSE[lo], stems = list.map(x => idx[x] % 10);
    const near = k === 0, month = rule.months.includes(idx.month % 12), rival = stems.filter(s => s === lo).length + stems.filter(s => s === lo + 5).length > 2, blocked = stems.includes(rule.block);
    out.push({ pillars: [p, q], stems: [a, b], element: rule.el, near, month, rival, blocked, ok: near && month && !rival && !blocked, day: p === 'day' || q === 'day' });
  }));
  return out;
}

// 격국(정격): 왕지(子午卯酉)는 정기로, 나머지는 천간에 드러난 지장간(정기 먼저, 없으면 더 무거운 것)으로 정한다.
// 월지 정기가 비견·겁재면 건록격·양인격(겁재격). 다만 토의 달(辰戌丑未)은 드러난 다른 글자를 먼저 쓴다.
const FRAME_OF = { 비견: '건록격', 겁재: '겁재격' };
export function frameOf(idx) {
  const day = idx.day % 10, mb = idx.month % 12, main = mainStem(mb), shown = PILLARS.filter(p => p !== 'day' && idx[p] != null).map(p => idx[p] % 10);
  const weight = s => ch.weigh(idx).filter(i => i.stem === s && !i.self).reduce((t, i) => t + i.w, 0), own = s => groupOf(day, s) === '비겁';
  const out = HIDDEN[mb].map(h => h[0]).filter(s => shown.includes(s) && !own(s)), store = mb % 3 === 1;
  let stem = main, how = '정기';
  if (mb % 3 !== 0 && !(own(main) && !store)) {
    if (!shown.includes(main) || own(main)) { const best = out.filter(s => s !== main).sort((a, b) => weight(b) - weight(a))[0]; if (best !== undefined) { stem = best; how = '투출'; } }
    else how = '정기 투출';
  }
  const god = tenGod(day, stem);
  return { name: god === '겁재' && day % 2 === 0 && [3, 6, 9, 0].includes(mb) ? '양인격' : FRAME_OF[god] ?? god + '격', god, stem, how, others: out.filter(s => s !== stem).map(s => tenGod(day, s)) };
}
// 격의 상신과 성패. 격마다 반기는 것(friends, 앞에 적은 것부터)과 꺼리는 것(foes)은 삼명통회 권5의 표제(喜·忌·引)와 본문을 따른다.
// [무엇, 그것을 해치는 것, 해치는 것을 막아 주는 것]. 건록격은 견줄 원문을 찾지 못한 널리 알려진 셈이다.
const PATTERN = {
  정관: { friends: [['재성'], ['인성']], foes: [['상관', ['인성', '재성']], ['편관', ['식신']]] }, 편관: { friends: [['식신', '인성', ['재성']], ['인성', '재성', ['비겁']], ['겁재']], foes: [['정관', ['식상']]] },
  정재: { friends: [['식상'], ['관성']], foes: [['비겁', ['식상', '관성']]] }, 편재: { friends: [['식상'], ['관성']], foes: [['비겁', ['식상', '관성']]] },
  정인: { friends: [['관성']], foes: [['재성', ['비겁']]] }, 편인: { friends: [['관성']], foes: [['재성', ['비겁']]] },
  식신: { friends: [['재성']], foes: [['편인', ['재성']]] }, 상관: { friends: [['재성'], ['인성', '재성', ['비겁']]], foes: [['정관', ['인성', '재성']]] },
  겁재: { friends: [['관성', '식상', ['인성', '재성']], ['식상']], foes: [] }, 비견: { friends: [['관성', '상관', ['인성']], ['식상'], ['재성']], foes: [] }
};
export function outcomeOf(idx, god, label) {
  const day = idx.day % 10, ps = PILLARS.filter(p => idx[p] != null), gods = [...ps.filter(p => p !== 'day').map(p => tenGod(day, idx[p] % 10)), ...ps.map(p => tenGod(day, mainStem(idx[p] % 12)))];
  const has = x => gods.some(g => g === x || TEN_GOD_GROUP[g] === x), { friends, foes } = PATTERN[god], friend = friends.find(f => has(f[0]));
  const threats = [...foes, ...(friend?.[1] ? [[friend[1], friend[2]]] : [])].filter(([x]) => has(x)).map(([x, cures]) => ({ god: x, cure: cures.find(has) ?? null }));
  // 일간이 많이 약하면 격을 감당하기 어렵다고 본다(나를 돕는 인성이 상신이거나 인수격이면 따지지 않음)
  const weak = label === '태약' && friend?.[0] !== '인성' && TEN_GOD_GROUP[god] !== '인성', open = threats.filter(t => !t.cure);
  return { friend: friend?.[0] ?? null, wanted: friends.map(f => f[0]), threats, weak, state: open.length || weak ? 'shaken' : !friend ? 'open' : threats.length ? 'saved' : 'set' };
}
// 합과 충이 겹칠 때의 차례(우리가 택한 기준): 세 글자가 다 모인 방합·삼합 → 나란히 붙은 육합 → 나란히 붙은 반합 → 떨어진 육합.
// 앞의 둘은 떨어진 충을 풀고, 붙은 충은 방합·삼합만 푼다. 나머지는 누그러뜨리며, 떨어진 육합은 붙은 충을 건드리지 못한다.
export function clashRelief(list) {
  const rank = r => r.type === '방합' || r.type === '삼합' ? 0 : r.type === '육합' && r.adjacent ? 1 : r.type === '반합' && r.adjacent ? 2 : r.type === '육합' ? 3 : 9;
  return list.filter(r => r.type === '육충').map(clash => {
    const by = list.filter(r => rank(r) < 9 && r.members.some(m => clash.members.some(n => n.pillar === m.pillar))).sort((a, b) => rank(a) - rank(b))[0] ?? null, k = by ? rank(by) : 9;
    return { clash, by, effect: k === 0 || k === 1 && !clash.adjacent ? 'free' : k <= 2 || k === 3 && !clash.adjacent ? 'soft' : 'stay' };
  });
}
// 외격 후보. 일행득기는 적천수천미의 조건(방·국이 갖춰지고 누르는 글자가 없음), 화격은 위 합화 조건, 종격은 아래 우리 기준
// (따르는 기운이 30% 이상이고 하늘 글자로 드러나거나 땅에서 방합·삼합을 이루며, 땅의 글자 정기 가운데 비겁·인성이 없을 때).
const FULL = { wood: [[2, 3, 4], [11, 3, 7]], fire: [[5, 6, 7], [2, 6, 10]], metal: [[8, 9, 10], [5, 9, 1]], water: [[11, 0, 1], [8, 0, 4]] };
const SOLO = { wood: '곡직격', fire: '염상격', earth: '가색격', metal: '종혁격', water: '윤하격' };
export function specialOf(idx, bal, strength) {
  const day = idx.day % 10, me = ch.stemEl(day), mb = idx.month % 12, ps = PILLARS.filter(p => idx[p] != null), bs = ps.map(p => idx[p] % 12), ss = ps.map(p => idx[p] % 10), out = [];
  const foe = next(me, 3), sets = me === 'earth' ? [[1, 4, 7, 10]] : FULL[me], full = sets.find(s => s.every(b => bs.includes(b)));
  if (full && !ss.some(s => ch.stemEl(s) === foe) && !bs.some(b => ch.branchEl(b) === foe && !full.includes(b))) out.push({ name: SOLO[me], element: me, basis: [`땅의 글자 ${full.map(b => BRANCHES_KO[b]).join('·')}`, `${elName(foe)} 글자 없음`] });
  for (const f of fusionsOf(idx)) if (f.day && f.ok && !out.length) out.push({ name: '화격', element: f.element, basis: [`${f.stems.map(s => STEMS_KO[s]).join('·')} 합`, `태어난 달 ${branchName(mb)}`] });
  if (out.length) return out;
  const g = s => groupOf(day, s), helps = x => x === '비겁' || x === '인성', shown = ps.filter(p => p !== 'day').map(p => g(idx[p] % 10)), roots = bs.map(b => g(mainStem(b)));
  const STEP = { 식상: 1, 재성: 2, 관성: 3 }, gathered = x => FULL[next(me, STEP[x])]?.some(f => f.every(b => bs.includes(b)));
  const lead = GROUPS.filter(x => !helps(x) && bal.groups[x] >= 30 && (shown.includes(x) || gathered(x))).sort((a, b) => bal.groups[b] - bal.groups[a])[0];
  if (lead && !roots.some(helps)) {
    out.push({ name: { 식상: '종아격', 재성: '종재격', 관성: '종살격' }[lead], element: next(me, STEP[lead]), basis: ['땅의 글자들의 본래 기운 가운데 일간을 받쳐 주는 것 없음', `${lead} ${bal.groups[lead]}%, ${shown.includes(lead) ? '하늘 글자로 드러남' : '땅의 세 글자가 모임'}`] });
  } else if (strength.score >= 70 && helps(g(mainStem(mb))) && !shown.includes('관성') && !roots.includes('관성') && shown.concat(roots).filter(x => !helps(x)).length <= 1) {
    const like = bal.groups.인성 > bal.groups.비겁; out.push({ name: like ? '종강격' : '종왕격', element: like ? next(me, 4) : me, basis: [`일간을 돕는 기운 ${strength.score}%`, '관성 글자 없음'] });
  }
  return out;
}
// 조후: 일간과 태어난 달에 따라 먼저 찾는 천간. 궁통보감 본문이 적은 차례대로 앞의 둘까지만 적었다(0번 칸은 子月). 뒤에 간추린 표와 다른 칸은 docs/saju-coverage.md.
const CLIMATE = [
  ['정경', '경정', '병계', '경정', '경임', '계정', '계정', '정경', '정경', '정병', '정임', '경정'], ['병', '병', '병계', '병계', '계병', '계병', '계병', '계병', '병기', '계병', '계신', '병무'],
  ['임무', '임갑', '임경', '임', '임갑', '임경', '임경', '임경', '임무', '임계', '갑임', '갑무'], ['갑경', '갑경', '경갑', '경갑', '갑경', '갑경', '임경', '갑임', '갑경', '갑경', '갑경', '갑경'],
  ['병갑', '병갑', '병갑', '병갑', '갑병', '갑병', '임갑', '계병', '병계', '병계', '갑계', '갑병'], ['병갑', '병갑', '병', '갑계', '병계', '계병', '계병', '계병', '계병', '계병', '갑계', '병갑'],
  ['정갑', '병정', '병갑', '정갑', '갑정', '임무', '임계', '정갑', '정갑', '정갑', '갑임', '정병'], ['임병', '병임', '기임', '임갑', '임갑', '임갑', '기임', '임경', '임', '임', '임갑', '임병'],
  ['무병', '병갑', '경병', '무신', '갑경', '임신', '계경', '신갑', '무정', '갑', '갑병', '무경'], ['병신', '병임', '신병', '경신', '병신', '신경', '경신', '경신', '정', '신병', '신갑', '경신']
];
export const climateOf = (day, monthBranch) => [...CLIMATE[day][monthBranch]].map(c => STEMS_KO.indexOf(c));
// 통관: 맞서는 두 기운이 모두 짙고(각 30% 이상) 사이를 잇는 기운이 옅을 때(12% 미만) 그 사이의 기운
export function bridgeOf(el) {
  for (const a of ELEMENTS) { const b = next(a, 2), mid = next(a, 1); if (el[a] >= 30 && el[b] >= 30 && el[mid] < 12) return { from: a, to: b, mid }; }
  return null;
}
// 병약: 한 기운이 45%를 넘으면 그것을 덜어 낼 것으로, 그것을 누르는 기운을 덜어 주는 것으로 본다
export function excessOf(el) { const e = ELEMENTS.reduce((a, b) => el[b] > el[a] ? b : a); return el[e] > 45 ? { heavy: e, cure: next(e, 3) } : null; }

// 신살(본문 starsOf에 없는 것). [이름, 기둥, 근거]
const LU = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0], CHARM = [6, 6, 2, 7, 4, 4, 10, 9, 0, 8], SECRET = [11, 10, 8, 7, 8, 7, 5, 4, 2, 1], LETTERS = [11, 0, 2, 3, 2, 3, 5, 6, 8, 9];
const LEARN = { wood: 11, fire: 2, earth: 8, metal: 5, water: 8 }; // 오행이 새로 돋는(장생) 자리. 토는 수와 같이(삼명통회 권3 官貴學)
const POLE = [[0, 6], [0, 6], [3, 9], [3, 9], [1, 4, 7, 10], [1, 4, 7, 10], [2, 11], [2, 11], [5, 8], [5, 8]];
const OFFICER = day => [7, 6, 9, 8, 1, 0, 3, 2, 5, 4][day]; // 정관이 되는 천간
const LONE = { 0: [2, 10], 1: [5, 1], 2: [8, 4], 3: [11, 7] }, MOON_SKY = [2, 0, 8, 6];
const isDay = (idx, list) => list.split(' ').includes(STEMS[idx.day % 10] + BRANCHES[idx.day % 12]);
export const GHOST = { 0: 9, 9: 0, 1: 6, 6: 1, 2: 7, 7: 2, 3: 8, 8: 3, 4: 11, 11: 4, 5: 10, 10: 5 };
export function moreStars(idx) {
  const day = idx.day % 10, mb = idx.month % 12, yb = idx.year % 12, ps = PILLARS.filter(p => idx[p] != null), out = [], add = (name, p, basis) => out.push({ name, pillars: [].concat(p), basis });
  const season = Math.floor(mod(yb + 1, 12) / 3), me = `일간 ${stemName(day)}`;
  for (const p of ps) {
    const s = idx[p] % 10, b = idx[p] % 12;
    if (ch.lifeStage(day, b) === '장생') add('학당귀인', p, me);
    if (LETTERS[day] === b) add('문곡귀인', p, me);
    if (POLE[day].includes(b)) add('태극귀인', p, me);
    if (LU[OFFICER(day)] === b) add('천복귀인', p, me);
    if (LEARN[ch.stemEl(OFFICER(day))] === b) add('관귀학관', p, me);
    if (SECRET[day] === b) add('암록', p, me);
    if (CHARM[day] === b) add('홍염', p, me);
    if (s === MOON_SKY[mod(mb, 4)]) add('월공', p, `월지 ${branchName(mb)}`);
    if (p !== 'month' && b === mod(mb - 1, 12)) add('천의성', p, `월지 ${branchName(mb)}`);
    if (p !== 'year' && LONE[season][0] === b) add('고신', p, `년지 ${branchName(yb)}`);
    if (p !== 'year' && LONE[season][1] === b) add('과숙', p, `년지 ${branchName(yb)}`);
    if (b === 10 || b === 11) add('천문성', p, `${PILLAR_KO[p]}지 ${branchName(b)}`);
  }
  const has = b => ps.filter(p => idx[p] % 12 === b);
  if (has(10).length && has(11).length) add('천라', [...has(10), ...has(11)], '술(戌)과 해(亥)가 함께 있음');
  if (has(4).length && has(5).length) add('지망', [...has(4), ...has(5)], '진(辰)과 사(巳)가 함께 있음');
  for (const p of ['month', 'hour']) if (idx[p] != null && GHOST[idx[p] % 12] === idx.day % 12) add('귀문관', PILLARS.filter(x => x === p || x === 'day'), `${PILLAR_KO[p]}지와 일지 ${branchName(idx.day % 12)}`);
  const run = ps.map(p => STEMS[idx[p] % 10]).join(''); for (const t of ['甲戊庚', '乙丙丁', '壬癸辛', '辛壬癸']) if (run.includes(t) || run.includes([...t].reverse().join(''))) { const at = Math.max(run.indexOf(t), run.indexOf([...t].reverse().join(''))); add('삼기', ps.slice(at, at + 3), `나란한 세 천간 ${[...t].map(c => STEMS_KO[STEMS.indexOf(c)]).join('·')}`); }
  const pins = ps.flatMap(p => [STEMS[idx[p] % 10], BRANCHES[idx[p] % 12]].filter(c => '甲辛卯午申'.includes(c)).map(() => p)); if (pins.length >= 3) add('현침', [...new Set(pins)], `갑·신·묘·오·신 글자 ${pins.length}개`);
  const dayText = `일주 ${gzName(idx.day)}`;
  if (isDay(idx, '乙巳 丁巳 辛亥 戊申 甲寅 丙午 戊午 壬子')) add('고란', 'day', dayText);
  if (isDay(idx, '丙子 丁丑 戊寅 辛卯 壬辰 癸巳 丙午 丁未 戊申 辛酉 壬戌 癸亥')) add('음양차착', 'day', dayText);
  if (ch.voidBranches(idx.day).includes(LU[day])) add('십악대패', 'day', `${dayText}, 건록 자리 ${withJosa(branchName(LU[day]), '이/가')} 공망`);
  if (tenGod(day, mainStem(idx.day % 12)) === '편인') add('효신', 'day', dayText);
  return out;
}
// 일간과 앉은 자리 정기의 합(자좌합)과 지지 정기끼리의 숨은 합
export const seatPact = day => mod(day % 10 - mainStem(day % 12), 10) === 5;
const HIDDEN_PACT = [[2, 6], [0, 5], [5, 9], [3, 8], [6, 11]];
export function hiddenPacts(idx) { const ps = PILLARS.filter(p => idx[p] != null), out = []; ps.forEach((p, i) => ps.slice(i + 1).forEach(q => { const k = [idx[p] % 12, idx[q] % 12].sort((a, b) => a - b); if (HIDDEN_PACT.some(h => h[0] === k[0] && h[1] === k[1])) out.push({ pillars: [p, q], branches: k }); })); return out; }

// ── 펼치기 ──
// year·month·day: 풀이하는 날(세운·월운·일진). age 또는 untilAge: 올해 나이(올해 연도 - 태어난 해). 안 주면 year로 센다.
export function details(result, options) {
  if (!result?.ok) return [];
  const { year = null, month = null, day = null, age = null, untilAge = null } = options ?? {};
  const young = stageOf(result, { year, age, untilAge }) !== 'adult', T = young ? YOUNG_TEXT : TEXT, M = young ? YOUNG_MORE : MORE, STARS = { ...T.STAR, ...M.STAR_MORE };
  const idx = Object.fromEntries(PILLARS.map(p => [p, result.pillars[p] ? ch.gz(STEMS.indexOf(result.pillars[p].stem), BRANCHES.indexOf(result.pillars[p].branch)) : null]));
  const ps = PILLARS.filter(p => idx[p] !== null), dayStem = idx.day % 10, me = ch.stemEl(dayStem), mb = idx.month % 12, G = result.tenGods, E = result.elements, noHour = idx.hour === null, gender = result.input.gender;
  const groups = [], open = name => { const g = { group: name, items: [] }; groups.push(g); return (n, value, meaning, ...basis) => g.items.push({ name: n, value: String(value), meaning, basis: basis.flat().filter(Boolean) }); };
  const meBasis = `일간 ${stemName(dayStem)}`, monthBasis = `월지 ${branchName(mb)}`, blind = noHour && '태어난 시각을 몰라 시주를 빼고 봄', gzBasis = p => `${PILLAR_KO[p]}주 ${gzName(idx[p])}`;
  const place = (p, part) => PILLAR_KO[p] + (part === 'stem' ? '간' : '지');
  let add;

  // 1. 만세력
  add = open('만세력');
  const sd = result.solarDate, S = result.season;
  add('양력', `${sd.year}년 ${sd.month}월 ${sd.day}일`, '지금 달력으로 적은 태어난 날입니다.', result.input.calendar === 'lunar' ? '음력에서 바꿈' : '넣어 준 날짜');
  add('음력', result.lunarDate.label.replace('음력 ', ''), result.lunarDate.leap ? '달의 모양을 따라 센 날짜입니다. 한 해에 달이 한 번 더 든 윤달에 태어났습니다.' : '달의 모양을 따라 센 날짜입니다. 윤달은 계절과 맞추려고 끼워 넣는 달인데, 태어난 달은 윤달이 아닙니다.', '한국천문연구원 음력 자료');
  const isKorea = result.method.timeZone === 'Asia/Seoul';
  add('표준시', utcText(result.method.utcOffset), isKorea ? '태어난 때 그곳에서 쓰던 시계의 기준입니다. 우리나라는 1954년부터 1961년 여름까지 지금보다 30분 늦은 시계를 썼습니다.' : '태어난 때 그곳에서 쓰던 시계의 기준입니다.', zoneName(result.method.timeZone, sd));
  add('서머타임', result.method.dst ? '시행 중' : '없음', result.method.dst ? (noHour ? '여름에 시계를 한 시간 당겨 쓰던 때입니다. 태어난 시각을 몰라 시주는 정하지 않았고, 시각에 따라 달라지는 후보를 볼 때만 한 시간을 뺐습니다.' : '여름에 시계를 한 시간 당겨 쓰던 때라, 한 시간을 빼고 시주를 정했습니다.') : '시계를 한 시간 당겨 쓰던 기간이 아니어서 뺄 것이 없습니다.', `태어난 날 ${sd.iso}`);
  add('시각 보정', noHour ? '시각을 모름' : result.usedClock.corrected === result.usedClock.kst ? '하지 않음' : result.usedClock.corrected.slice(11), '시계의 시각과 그곳의 해 위치는 조금 다릅니다. 태어난 곳을 넣으면 그 차이를 맞춰 시주를 정합니다.', result.usedClock.notes.length ? result.usedClock.notes : '태어난 곳을 넣지 않음');
  add('하루가 바뀌는 때', result.method.dayBoundary === '23' ? '밤 11시' : '자정(야자시·조자시 나눔)', result.method.dayBoundary === '23' ? '자시가 시작되는 밤 11시에 다음 날로 봅니다. 자정에 바뀐다고 보는 책도 있어, 결과가 갈리면 다른 후보를 함께 드립니다.' : '자정에 날이 바뀐다고 봅니다. 밤 11시대는 그날의 야자시, 자정 뒤는 다음 날의 조자시로 나눕니다.', '고른 계산 방식');
  add('절기', `${S.term} ${S.termKst.replace('T', ' ')}`, '사주의 달은 음력 초하루가 아니라 절기가 드는 시각에 바뀝니다. 이 절기부터 태어난 달이 시작되었습니다.', '지금 표준시 기준');
  add('다음 절기', `${S.nextTerm} ${S.nextTermKst.replace('T', ' ')}`, '이 시각이 지나면 다음 달의 기둥으로 넘어갑니다. 대운이 시작되는 나이도 이 거리로 셉니다.', '지금 표준시 기준');
  add('세차(년주)', gzName(idx.year), '태어난 해의 이름입니다. 1월 1일이 아니라 입춘이 드는 시각에 바뀝니다.', gzBasis('year'));
  add('월건(월주)', gzName(idx.month), '태어난 달의 이름입니다. 여덟 글자 가운데 계절을 알려 주어 힘이 가장 크게 실립니다.', gzBasis('month'));
  add('일진(일주)', gzName(idx.day), '태어난 날의 이름입니다. 60일마다 같은 이름이 돌아오며, 앞 글자가 나를 뜻합니다.', gzBasis('day'));
  if (!noHour) add('시주', gzName(idx.hour), '태어난 시의 이름입니다. 하루를 열둘로 나누고, 앞 글자는 태어난 날의 천간에 따라 정해집니다.', gzBasis('hour'));
  add('띠', T.BRANCH[idx.year % 12][0], '년주의 땅 글자를 동물로 부른 이름입니다. 사주에서는 설날이 아니라 입춘에 바뀐다고 봅니다.', `년지 ${branchName(idx.year % 12)}`);

  // 2. 여덟 글자
  add = open('여덟 글자');
  for (const p of ps) {
    const s = idx[p] % 10, b = idx[p] % 12;
    add(place(p, 'stem'), stemName(s), T.STEM[s], `${s % 2 ? '음' : '양'}의 ${elName(ch.stemEl(s))}`);
    add(place(p, 'branch'), branchName(b), T.BRANCH[b][1], `${T.BRANCH[b][0]}, ${b % 2 ? '음' : '양'}의 ${elName(ch.branchEl(b))}`);
  }
  { const b = idx.day % 12, g = tenGod(dayStem, mainStem(b)), s = ch.lifeStage(dayStem, b); add('일주', gzName(idx.day), DAY[idx.day], `앉은 자리의 십성 ${g}`, `십이운성 ${s}`); }
  for (const p of ps) { const n = soundOf(idx[p]); add(`${PILLAR_KO[p]}주 납음`, n.name, `두 글자를 묶어 소리로 붙인 별명으로, ${n.image}에 견줍니다. 요즘 풀이에서는 참고로만 씁니다.`, `${gzBasis(p)}, 소리 오행 ${elName(n.element)}`); }
  for (const p of ps) add(`${PILLAR_KO[p]}지 지장간`, HIDDEN[idx[p] % 12].map(([s, d, r]) => `${r} ${STEMS_KO[s]} ${d}일`).join(', '), '땅의 글자 속에 숨은 하늘 글자입니다. 여기는 앞 달에서 넘어온 기운, 중기는 사이의 기운, 정기는 그 글자의 본래 기운입니다.', `${place(p, 'branch')} ${branchName(idx[p] % 12)}`, HIDDEN[idx[p] % 12].map(h => `${STEMS_KO[h[0]]} ${tenGod(dayStem, h[0])}`));
  for (const t of W.twinsOf(idx)) add('천간 병존', `${stemName(t.stem)} ${t.pillars.length}개`, `같은 하늘 글자가 나란히 놓였습니다. ${M.TWIN[t.stem]}`, t.pillars.map(p => place(p, 'stem')).join('·'));
  add('월률분야(사령)', `${S.commanderKo}(${S.commander})`, '태어난 날에 그 달을 맡고 있던 숨은 글자입니다. 절기에서 며칠 지났는지로 정합니다.', monthBasis, `${S.term} ${S.termKst.slice(0, 10)}`);

  // 3. 음양과 오행
  add = open('음양과 오행');
  const chars = ps.flatMap(p => [idx[p] % 10 % 2, idx[p] % 12 % 2]), yang = chars.filter(x => !x).length, yin = chars.length - yang;
  add('음양', `양 ${yang}, 음 ${yin}`, T.YINYANG[yang - yin >= 4 ? '양' : yin - yang >= 4 ? '음' : '고름'], `글자 ${chars.length}개`);
  for (const e of ELEMENTS) { const t = T.ELEMENT[e], n = result.elementCount[e]; add(elName(e), `${E[e]}%, 글자 ${n}개`, `${t.word}입니다. ${E[e] >= 30 ? '짙은 편이라 ' + t.much : E[e] < 8 ? '옅은 편이라 ' + t.little : '모자라거나 넘치지 않아 필요할 때 꺼내 쓰는 편으로 읽습니다.'}`, '지장간까지 나눠 센 비중', blind); }
  const birthWay = ELEMENTS.filter(e => result.elementCount[e] && result.elementCount[next(e, 1)]), holdWay = ELEMENTS.filter(e => result.elementCount[e] && result.elementCount[next(e, 2)]);
  add('상생', birthWay.length ? birthWay.map(e => `${ELEMENT_KO[e]}생${ELEMENT_KO[next(e, 1)]}`).join(', ') : '없음', '한 기운이 다음 기운을 낳아 이어 주는 관계입니다. 이어진 길이 길수록 힘이 막힘없이 돈다고 봅니다.', '드러난 글자의 오행', blind);
  add('상극', holdWay.length ? holdWay.map(e => `${ELEMENT_KO[e]}극${ELEMENT_KO[next(e, 2)]}`).join(', ') : '없음', '한 기운이 다른 기운을 눌러 넘치지 않게 잡아 주는 관계입니다. 나쁜 것이 아니라 모양을 잡아 주는 힘으로 봅니다.', '드러난 글자의 오행', blind);
  for (const o of W.oversOf(E, result.elementCount)) { const [n, look] = M.OVER[o.heavy][o.way]; add('오행의 치우침', n, `${look}에 견줍니다. ${M.OVER_WAY[o.way]}`, `${ELEMENT_KO[o.heavy]} ${E[o.heavy]}%`, `${ELEMENT_KO[o.other]} ${E[o.other]}%`, blind); }
  const lonely = W.lonelyOf(idx); if (lonely.length) add('외딴 오행', lonely.map(c => elName(c.el)).join(', '), M.LONELY, lonely.map(c => place(c.pillar, c.part)), blind);
  const cold = [11, 0, 1].includes(mb), hot = [5, 6, 7].includes(mb);
  add('춥고 더움(한난조습)', cold && E.fire < 20 ? '차고 축축한 쪽' : hot && E.water < 20 ? '덥고 마른 쪽' : '고른 편', cold && E.fire < 20 ? '겨울에 태어났고 불기운이 넉넉하지 않아, 따뜻하게 해 주는 것을 반깁니다.' : hot && E.water < 20 ? '여름에 태어났고 물기운이 넉넉하지 않아, 식혀 주는 것을 반깁니다.' : '계절의 추위와 더위가 한쪽으로 치우치지 않은 편으로 읽습니다.', monthBasis, `화 ${E.fire}%, 수 ${E.water}%`);

  // 4. 십성
  add = open('십성');
  const seat = {}, hid = {}; for (const p of ps) { if (p !== 'day') (seat[tenGod(dayStem, idx[p] % 10)] ??= []).push(place(p, 'stem')); (seat[tenGod(dayStem, mainStem(idx[p] % 12))] ??= []).push(place(p, 'branch')); for (const [s, , r] of HIDDEN[idx[p] % 12]) if (r !== '정기') (hid[tenGod(dayStem, s)] ??= []).push(place(p, 'branch')); }
  for (const g of Object.keys(T.GOD)) { const w = result.tenGodDetail[g] ?? 0, [mean, much, none] = T.GOD[g]; add(g, seat[g] ? `${seat[g].join('·')} (${w}점)` : hid[g] ? `숨어 있음 (${w}점)` : noHour ? '여섯 글자에는 없음' : '없음', `${mean} ${w >= 25 ? much : seat[g] ? '알맞게 있어 필요할 때 꺼내 쓰는 힘으로 봅니다.' : hid[g] ? T.GOD_HIDDEN : noHour ? '태어난 시각을 알면 시주에서 나타날 수도 있습니다.' : none}`, meBasis, seat[g] ?? (hid[g] ? [...new Set(hid[g])].map(x => x + ' 지장간') : []), blind); }
  for (const p of ps) {
    const s = p === 'day' ? null : tenGod(dayStem, idx[p] % 10), b = tenGod(dayStem, mainStem(idx[p] % 12)), same = s === b; // 위아래가 같은 십성이면 같은 말을 되풀이하지 않게 한 항목으로 묶는다
    if (s) add(`${same ? PILLAR_KO[p] + '주' : place(p, 'stem')}의 십성`, s, `${T.PLACE[p]} ${M.SEAT[p][s]}${same ? ' ' + M.SEAT_PART.both : ''}`, gzBasis(p));
    if (!same) add(`${place(p, 'branch')}의 십성`, b, `${s ? M.SEAT_PART.branch : T.PLACE[p]} ${M.SEAT[p][b]}`, gzBasis(p));
  }
  const pairs = W.pairingsOf(idx, G, result.strength.certain ? result.strength.label : null), at = m => place(m.pillar, m.part);
  for (const x of pairs) add(`십성의 만남: ${x.name}`, x.near === null ? '갖추어짐' : x.near ? '나란히 붙음' : '떨어져 있음', `${M.PAIR[x.name]}${x.near === false ? ' 떨어져 있어 힘은 옅게 봅니다.' : ''}`, x.members.length ? x.members.map(m => `${at(m)} ${m.god}`) : `재성 ${G.재성}%`, x.name === '재다신약' ? `강약 ${result.strength.label}` : null, blind);
  add('보이지 않는 만남', W.PAIR_NAMES.filter(n => !pairs.some(x => x.name === n)).join(', '), M.PAIR_ABSENT, '겉에 드러난 십성을 모두 견줌', blind);
  add('채움과 내보냄', `인성 ${G.인성}%, 식상 ${G.식상}%`, M.FLOW_INOUT[G.인성 - G.식상 >= 15 ? 'in' : G.식상 - G.인성 >= 15 ? 'out' : 'even'], meBasis, blind);
  for (const g of GROUPS) { const w = G[g], shown = Object.keys(seat).some(x => TEN_GOD_GROUP[x] === g); add(`육친: ${g}`, T.KIN[g][gender] ?? T.KIN[g].any, `${T.KIN_AMOUNT[w >= 30 ? 'rich' : w >= 10 ? 'mid' : shown || w > 0 ? 'thin' : 'none']}${!young && (g === '관성' || g === '재성') ? ' ' + T.KIN_NOTE : ''}`, `${g} ${w}%`, gender || young ? null : '성별을 몰라 함께 적음', blind); }

  // 5. 힘
  add = open('힘의 세기');
  const st = result.strength, WHY = { 득령: ['태어난 달이 나를 돕는지 보는 것입니다.', '얻음', '얻지 못함'], 득지: ['내가 앉은 자리가 나를 받쳐 주는지 보는 것입니다.', '얻음', '얻지 못함'], 득세: ['나머지 글자 가운데 내 편이 많은지 보는 것입니다.', '얻음', '얻지 못함'], 통근: ['하늘 글자인 내가 땅의 글자에 뿌리를 두었는지 보는 것입니다.', '뿌리 있음', '뿌리 없음'] };
  for (const r of st.reasons) add(r.key, WHY[r.key][r.ok ? 1 : 2], `${WHY[r.key][0]} ${r.text}`, meBasis, r.basis.map(c => branchName(BRANCHES.indexOf(c))), r.key === '득세' || r.key === '통근' ? blind : null);
  const outs = HIDDEN[mb].map(([s, , r]) => [s, r, ps.filter(p => p !== 'day' && idx[p] % 10 === s)]).filter(x => x[2].length);
  add('투출', outs.length ? outs.map(([s, r, at]) => `${r} ${STEMS_KO[s]} → ${at.map(p => place(p, 'stem')).join('·')}`).join(', ') : '없음', outs.length ? '태어난 달 속에 숨은 글자가 하늘 글자로 드러났습니다. 드러난 만큼 겉으로 쓰기 쉬운 힘으로 봅니다.' : '태어난 달 속의 글자가 하늘 글자로 드러나지 않았습니다. 겉보다 속에 간직한 힘으로 봅니다.', monthBasis, blind);
  for (const e of ELEMENTS) add(`왕상휴수사: ${elName(e)}`, `${phaseOf(mb, e)}(${{ 왕: '旺', 상: '相', 휴: '休', 수: '囚', 사: '死' }[phaseOf(mb, e)]})`, T.PHASE[phaseOf(mb, e)], monthBasis);
  for (const p of ps) add(`십이운성: ${place(p, 'branch')}`, ch.lifeStage(dayStem, idx[p] % 12), T.STAGE[ch.lifeStage(dayStem, idx[p] % 12)], meBasis, `${place(p, 'branch')} ${branchName(idx[p] % 12)}`);
  for (const p of ps) if (p !== 'day') { const s = idx[p] % 10, g = ch.lifeStage(s, idx[p] % 12); add(`${place(p, 'stem')}의 앉은 자리`, g, `그 하늘 글자가 제 땅 글자 위에서 어떤 단계인지 본 것입니다. ${T.STAGE[g]}`, gzBasis(p)); }
  add('강약', st.certain ? `${st.label} (${st.score}점)` : st.possible.join('·') + ' 가운데 하나', `나와 나를 돕는 기운이 전체에서 차지하는 몫입니다. ${{ 태약: '많이 적은 편이라 채우고 기대는 힘을 먼저 봅니다.', 신약: '적은 편이라 함께할 사람과 쉬는 시간이 힘이 된다고 봅니다.', 중화: '치우치지 않아 때에 맞춰 움직이기 좋다고 봅니다.', 신강: '넉넉한 편이라 힘을 쏟을 일이 있을 때 편하다고 봅니다.', 태강: '아주 넉넉해 밖으로 풀어낼 일을 먼저 찾으라고 봅니다.' }[st.label]}`, st.reasons.map(r => `${r.key} ${r.ok ? '○' : '×'}`), blind);

  // 6. 글자 사이
  add = open('글자 사이의 관계');
  const reliefs = clashRelief(result.interactions);
  for (const r of result.interactions) {
    const where = r.members.map(m => place(m.pillar, r.part)), eased = reliefs.find(x => x.clash === r);
    add(r.type, `${r.charsKo}(${r.chars})`, `${r.text}${r.element && r.type !== '천간합' ? ` ${ELEMENT_KO[r.element]}의 기운 쪽으로 모인다고 봅니다.` : ''}${eased?.by ? ' ' + T.RELIEF[eased.effect] : ''}${r.type === '형' && r.members[0].char === r.members[1].char ? ' 같은 글자끼리 만난 자형입니다.' : ''}`, where.join('·'), r.members.length === 2 ? (r.adjacent ? '나란히 붙어 있음' : '떨어져 있어 약하게 봄') : null);
  }
  for (const x of reliefs) if (x.by) add('합과 충의 차례', { free: '합이 충을 풂', soft: '합이 충을 누그러뜨림', stay: '충이 먼저' }[x.effect], T.RELIEF_NOTE, `육충 ${x.clash.charsKo} (${x.clash.adjacent ? '붙음' : '떨어짐'})`, `${x.by.type} ${x.by.charsKo}${x.by.members.length === 2 ? ` (${x.by.adjacent ? '붙음' : '떨어짐'})` : ''}`);
  for (const [name, set] of [['인사신 삼형', [2, 5, 8]], ['축술미 삼형', [1, 10, 7]]]) if (set.every(b => ps.some(p => idx[p] % 12 === b))) add('삼형', name, '서로 다듬으려는 세 글자가 모두 모였습니다. 일을 고치고 바로잡는 데 힘을 쓰게 된다고 봅니다.', set.map(branchName));
  for (const f of fusionsOf(idx)) { const why = [!f.near && '떨어져 있고', !f.month && '태어난 달이 돕지 않고', f.rival && '짝을 두고 겨루는 글자가 있고', f.blocked && '끼어드는 글자가 있고'].filter(Boolean); add('합화', f.ok ? `${withJosa(elName(f.element), '으로/로')} 바뀜` : '묶이기만 함', f.ok ? '두 하늘 글자가 묶여 새 기운으로 바뀌는 조건을 갖추었다고 봅니다.' : `두 하늘 글자가 묶이지만 새 기운으로 바뀌지는 않는다고 봅니다. ${why.join(', ').replace(/고$/, '기')} 때문입니다.`, `${f.stems.map(stemName).join('·')}`, f.pillars.map(p => place(p, 'stem')).join('·'), monthBasis); }
  if (seatPact(idx.day)) add('자좌합', gzName(idx.day), '나와 내가 앉은 자리의 속 글자가 합을 이룹니다. 가까운 사람에게 마음이 자연스레 기운다고 봅니다.', `일지 속 ${stemName(mainStem(idx.day % 12))}`);
  for (const h of hiddenPacts(idx)) add('암합', h.branches.map(b => BRANCHES_KO[b]).join(''), '땅의 글자 속에서 조용히 맺은 합입니다. 겉으로 드러내지 않는 친밀함으로 봅니다.', h.pillars.map(p => place(p, 'branch')).join('·'));
  // 합이 충을 풀었다고 읽은 글자에는 「부딪쳐 문이 열렸다」를 덧붙이지 않는다
  const eased = b => { const own = result.interactions.filter(r => r.type === '육충' && r.members.some(m => idx[m.pillar] % 12 === b)); return own.length > 0 && own.every(r => { const x = reliefs.find(y => y.clash === r); return x?.by && x.effect === 'free'; }); };
  for (const s of W.storesOf(idx)) add('창고 글자(묘고)', `${branchName(s.branch)}, ${ELEMENT_KO[s.element]}의 창고`, `${M.STORE[s.group]}${s.open && !eased(s.branch) ? ' ' + M.STORE_OPEN : ''}`, s.pillars.map(p => place(p, 'branch')).join('·'), `넣어 둔 기운 ${s.group}`);
  const v = ch.voidBranches(idx.day), vy = ch.voidBranches(idx.year), hit = ps.filter(p => p !== 'day' && v.includes(idx[p] % 12));
  add('공망(일주 기준)', v.map(b => BRANCHES_KO[b]).join('·'), hit.length ? `${hit.map(p => place(p, 'branch')).join('·')}에 듭니다. 비어 있어 욕심을 덜고 여유 있게 대하는 자리로 봅니다.` : '열 천간과 열두 지지를 짝지을 때 남는 두 글자입니다. 이 명식에는 들어 있지 않습니다.', gzBasis('day'), blind);
  const hitY = ps.filter(p => p !== 'year' && vy.includes(idx[p] % 12)); add('공망(년주 기준)', vy.map(b => BRANCHES_KO[b]).join('·'), `예전에 쓰던 기준으로, 지금은 일주 기준을 먼저 봅니다. ${hitY.length ? hitY.map(p => place(p, 'branch')).join('·') + '에 듭니다.' : '이 명식에는 들어 있지 않습니다.'}`, gzBasis('year'), blind);

  // 7. 격국과 용신
  add = open('격국과 용신');
  const bal = ch.balance(idx), fr = frameOf(idx), sp = specialOf(idx, bal, st);
  add('격국', fr.name, `태어난 달을 바탕으로 정한 사주의 기본 틀입니다. ${T.FRAME[fr.name]}`, monthBasis, `${stemName(fr.stem)} ${fr.god}`, fr.how === '정기' ? '월지의 본래 기운으로 정함' : '하늘 글자로 드러난 기운으로 정함', blind);
  if (fr.others.length) add('다르게 볼 수 있는 격', [...new Set(fr.others)].map(g => g + '격').join(', '), '태어난 달에서 드러난 글자가 하나 더 있어, 책에 따라 이 틀로 읽기도 합니다.', monthBasis);
  const oc = outcomeOf(idx, fr.god, st.certain ? st.label : null), later = noHour ? ' 태어난 시각을 알면 달라질 수 있습니다.' : '';
  add('상신', oc.friend ?? '드러나지 않음', `${oc.friend ? `격을 살려 주는 글자를 상신이라 합니다. 이 틀에서는 ${T.FRIEND[TEN_GOD_GROUP[oc.friend] ?? oc.friend]} 그 일을 한다고 봅니다.` : '격을 살려 주는 글자를 상신이라 합니다. 이 틀이 반기는 글자가 겉으로 드러나지 않아, 운에서 오는 때를 살핀다고 봅니다.'}${later}`, `${withJosa(fr.name, '이/가')} 반기는 것: ${oc.wanted.join(', ')}`, blind);
  add('격의 성패', { set: '갖추어짐(성격)', saved: '흔들리다 바로 섬(구응)', shaken: '흔들림(파격)', open: '아직 채울 것이 있음' }[oc.state], `${T.OUTCOME[oc.state]}${later}`, oc.threats.map(t => t.cure ? `${withJosa(t.god, '을/를')} ${withJosa(t.cure, '이/가')} 막아 줌` : `꺼리는 ${t.god} 드러남`), oc.weak ? '일간의 힘이 많이 모자람' : null, `상신 ${oc.friend ?? '없음'}`, T.OUTCOME_VIEW, blind);
  add('틀을 쓰는 방법', { go: '살려 씀(순용)', turn: '다스려 씀(역용)', own: '따로 찾음' }[W.handleOf(fr.god)], M.HANDLE[W.handleOf(fr.god)], `격국 ${fr.name}`);
  if (sp.length) for (const x of sp) add('외격 후보', x.name === '화격' ? `화격(${elName(x.element)})` : x.name, `${T.SPECIAL[x.name]} ${T.SPECIAL_NOTE}`, x.basis, blind); else add('외격', '해당 없음', T.SPECIAL_NONE, meBasis, blind);
  const shapes = W.shapesOf(idx); for (const n of shapes) add('이름 붙은 모양', n, `${M.SHAPE[n]} ${M.SHAPE_NOTE}`, gzBasis('day'), noHour ? null : gzBasis('hour')); if (!shapes.length) add('이름 붙은 모양', '해당 없음', M.SHAPE_NONE, gzBasis('day'), blind);
  const fv = result.favorable, main = fv[0], WORDS = { 억부: '넘치는 것은 덜고 모자란 것은 채우는 방법', 조후: '춥고 더운 계절을 고르게 하는 방법', 균형: '나를 뺀 나머지에서 가장 옅은 것을 채우는 방법' };
  fv.forEach((f, i) => add(i ? '함께 보는 기운(희신)' : '도움 되는 기운(용신)', `${elName(f.element)} ${f.group}`, f.reason, `${f.method}: ${f.method.split('·').map(m => WORDS[m]).join(', ')}`, st.certain ? null : '시각에 따라 달라질 수 있음'));
  const against = next(main.element, 3); add('덜어 낼 기운(기신)', elName(against), `도움 되는 ${withJosa(ELEMENT_KO[main.element], '을/를')} 누르는 기운입니다. 나쁜 기운이 아니라 쓸 때를 골라 쓰라는 뜻으로 봅니다.`, `용신 ${elName(main.element)}`);
  const told = new Set([...fv.map(f => f.element), against]), helper = next(against, 4); for (const e of [helper, ...ELEMENTS.filter(x => x !== helper)]) if (!told.has(e)) add(e === helper ? '기신을 키우는 기운(구신)' : '덤덤한 기운(한신)', elName(e), e === helper ? `덜어 낼 기운인 ${withJosa(ELEMENT_KO[against], '을/를')} 낳는 기운입니다. 멀리하라는 뜻이 아니라 한꺼번에 몰리지 않게 살피라는 뜻으로 봅니다.` : '돕지도 막지도 않는 기운입니다. 있는 그대로 두어도 되는 쪽으로 봅니다.', `기신 ${elName(against)}`);
  const cl = climateOf(dayStem, mb), seen = cl.map(s => ps.some(p => p !== 'day' && idx[p] % 10 === s) ? '드러남' : ps.some(p => HIDDEN[idx[p] % 12].some(h => h[0] === s)) ? '속에 있음' : '없음');
  add('조후용신', cl.map(stemName).join(', '), `태어난 계절의 춥고 더움, 마르고 젖음을 고르게 해 주는 글자입니다. ${seen[0] === '없음' ? '이 명식에는 먼저 찾는 글자가 없어, 생활에서 채워 주면 좋다고 봅니다.' : '이 명식에 먼저 찾는 글자가 있어 계절의 치우침을 덜어 준다고 봅니다.'}`, meBasis, monthBasis, cl.map((s, i) => `${STEMS_KO[s]} ${seen[i]}`), blind);
  add('조후의 까닭', `${stemName(dayStem)} 일간, ${branchName(mb)}월`, `${M.MONTH[mb]} ${cl.map(s => M.WHY[dayStem][STEMS_KO[s]]).join(' ')}`, '계절에 맞추어 예부터 꼽아 온 순서', cl.map(stemName));
  const br = bridgeOf(E), ex = excessOf(E);
  add('통관용신', br ? elName(br.mid) : '해당 없음', br ? `${withJosa(ELEMENT_KO[br.from], '과/와')} ${ELEMENT_KO[br.to]}의 두 기운이 맞서 있어, 사이를 이어 주는 기운을 봅니다.` : '두 기운이 팽팽히 맞설 때 사이를 이어 주는 기운을 찾는 방법입니다. 이 명식은 그런 모양이 아닙니다.', br ? [`${ELEMENT_KO[br.from]} ${E[br.from]}%`, `${ELEMENT_KO[br.to]} ${E[br.to]}%`] : '오행 비중', blind);
  add('병약용신', ex ? elName(ex.cure) : '해당 없음', ex ? `${ELEMENT_KO[ex.heavy]}의 기운이 유난히 짙어, 그것을 덜어 주는 기운을 봅니다. 몸의 병이 아니라 치우침을 이르는 옛말입니다.` : '한 기운이 지나치게 짙을 때 덜어 주는 기운을 찾는 방법입니다. 몸의 병과는 상관없는 말이며, 이 명식은 그만큼 치우치지 않았습니다.', ex ? `${ELEMENT_KO[ex.heavy]} ${E[ex.heavy]}%` : '오행 비중', blind);

  // 8. 신살
  add = open('신살');
  for (const p of ps) { const y = twelveStar(idx.year % 12, idx[p] % 12), d = twelveStar(idx.day % 12, idx[p] % 12); add(`십이신살: ${place(p, 'branch')}`, y === d ? y : `${y} (일지로 보면 ${d})`, T.TWELVE[y], `년지 ${branchName(idx.year % 12)}`, `${place(p, 'branch')} ${branchName(idx[p] % 12)}`); }
  const found = new Map(), put = (name, w, b) => { const o = found.get(name) ?? found.set(name, { w: new Set(), b: new Set() }).get(name); [].concat(w).forEach(x => o.w.add(x)); [].concat(b).forEach(x => o.b.add(x)); };
  for (const s of result.stars) put(s.name, place(s.pillar, s.part), s.from.map(x => ({ 일간: meBasis, 월지: monthBasis, 일지: `일지 ${branchName(idx.day % 12)}`, 년지: `년지 ${branchName(idx.year % 12)}` })[x] ?? gzBasis(s.pillar)));
  for (const s of moreStars(idx)) put(s.name, s.pillars.map(p => PILLAR_KO[p] + '주'), s.basis);
  const FROM = { 일간: meBasis, 월지: monthBasis, 일주: gzBasis('day') }; for (const s of W.extraStars(idx)) put(s.name, s.pillars.map(p => PILLAR_KO[p] + '주'), FROM[s.from]);
  for (const name of Object.keys(STARS)) if (found.has(name)) { const o = found.get(name); add(name, [...o.w].join('·'), STARS[name], [...o.b]); }
  add('보이지 않는 별', Object.keys(STARS).filter(n => !found.has(n)).join(', '), T.STAR_ABSENT, `글자 ${chars.length}개를 모두 견줌`, blind);

  // 9. 태원·명궁·신궁
  add = open('태원·명궁·신궁');
  add('태원', gzName(conceptionOf(idx.month)), '어머니 배 속에 든 달을 짐작해 잡은 기둥입니다. 타고난 바탕을 살필 때 참고로 봅니다.', gzBasis('month'), '월간의 다음 글자, 월지에서 세 칸 뒤');
  if (!noHour) { const pl = palaceOf(idx.year % 10, mb, idx.hour % 12); add('명궁', gzName(pl.life), '태어난 달과 시로 찾는 마음의 자리입니다. 여덟 글자에 곁들여 참고로 봅니다.', monthBasis, `시지 ${branchName(idx.hour % 12)}`); add('신궁', gzName(pl.body), '명궁의 맞은편으로, 몸을 움직여 일하는 자리로 봅니다. 찾는 방법이 책마다 달라 참고로만 봅니다.', monthBasis, `시지 ${branchName(idx.hour % 12)}`); }

  // 10. 운
  add = open('운의 흐름');
  const natal = ps.map(p => ({ pillar: p, idx: idx[p] }));
  const ties = i => ch.relationsBetween([...natal, { pillar: 'luck', idx: i }]).filter(r => r.members.some(m => m.pillar === 'luck') && ['천간합', '천간충', '육합', '육충', '삼합', '형'].includes(r.type)).map(r => `${withJosa(r.members.filter(m => m.pillar !== 'luck').map(m => place(m.pillar, r.part)).join('·'), '과/와')} ${r.type}`);
  const flow = (name, i, value, extra) => { const s = tenGod(dayStem, i % 10), b = tenGod(dayStem, mainStem(i % 12)), t = ties(i); add(name, value, `${T.LUCK[s]} 때로 읽습니다. ${s === b ? '' : `바탕에는 ${T.LUCK[b]} 기운이 깔려 있습니다. `}${t.some(x => /충$/.test(x)) ? '익숙한 것을 바꿔 보기 좋은 때로도 봅니다.' : t.some(x => /합$/.test(x)) ? '사람이나 일이 묶이기 쉬운 때로도 봅니다.' : ''}`.trim(), `${s} / ${b}`, `십이운성 ${ch.lifeStage(dayStem, i % 12)}`, t, extra); };
  const L = result.luck, forward = L.direction === 'forward';
  if (L.direction) {
    add('대운수', `${L.startAge}`, `이 나이 무렵부터 십 년마다 큰 흐름이 바뀐다고 봅니다. 가까운 절기까지의 날수를 셋으로 나눠 세며, 계산한 날은 ${L.startDate} 무렵입니다.`, `${L.directionKo}`, `${L.towardTerm.name} ${L.towardTerm.kst.slice(0, 10)}까지`);
    for (const c of L.cycles) { const i = ch.gz(STEMS.indexOf(c.stem), BRANCHES.indexOf(c.branch)); flow(`대운 ${c.index}`, i, `${c.age}~${c.endAge}살 ${gzName(i)}`, `${c.startYear}년부터`); }
    if (!noHour) add('소운', Array.from({ length: Math.min(L.startAge, 10) }, (_, n) => `${n + 1}세 ${gzKo(childLuck(idx.hour, forward, n + 1))}`).join(', '), '첫 대운이 오기 전 어린 시절에 한 해씩 짚는 작은 운입니다. 태어난 해를 한 살로 셉니다.', gzBasis('hour'), L.directionKo);
  }
  // 운 하나를 원국과 견준다(지금 대운과 올해만)
  const good = fv.map(f => f.element), foes = PATTERN[fr.god].foes.map(f => f[0]), fits = (list, i) => list.some(x => [tenGod(dayStem, i % 10), tenGod(dayStem, mainStem(i % 12))].some(g => g === x || TEN_GOD_GROUP[g] === x));
  const weave = (name, i) => {
    let met = 0;
    for (const p of ps) { const t = W.touchOf(i, idx[p]); if (!t.kinds.length) continue; met++; add(`${withJosa(name, '과/와')} ${PILLAR_KO[p]}주`, t.kinds[0] === '같음' ? '같은 글자' : [...new Set(t.types)].join('·'), M.LUCK_SEAT[p][t.kinds[0]], `운 ${gzName(i)}`, gzBasis(p)); }
    if (!met) add(`${withJosa(name, '과/와')} 네 기둥`, '얽힘 없음', M.LUCK_QUIET, `운 ${gzName(i)}`, blind);
    for (const r of ch.relationsBetween([...natal, { pillar: 'luck', idx: i }])) if ((r.type === '삼합' || r.type === '방합') && r.members.some(m => m.pillar === 'luck')) add(`${withJosa(name, '이/가')} 채우는 합`, `${r.type} ${r.charsKo}, ${elName(r.element)}`, M.LUCK_GATHER, r.members.map(m => m.pillar === 'luck' ? '운의 글자' : place(m.pillar, 'branch')).join('·'));
    const f = W.favorOf(i, good, against); add(`${withJosa(name, '과/와')} 도움 되는 기운`, { good2: '모두 도움', good: '하나가 도움', mix: '섞임', calm: '덤덤함', heavy: '하나를 덜기', heavy2: '모두 덜기' }[f], M.LUCK_FAVOR[f], `도움 되는 기운 ${good.map(elName).join(', ')}`, `덜어 낼 기운 ${elName(against)}`, st.certain ? null : '시각에 따라 달라질 수 있음');
    const wantsIt = fits(oc.wanted, i), hatesIt = fits(foes, i); if (wantsIt || hatesIt) add(`${withJosa(name, '과/와')} 사주의 틀`, wantsIt && hatesIt ? '반김과 꺼림' : wantsIt ? '반기는 글자' : '꺼리는 글자', M.LUCK_FRAME[wantsIt && hatesIt ? 'both' : wantsIt ? 'friend' : 'foe'], `격국 ${fr.name}`, `운의 십성 ${tenGod(dayStem, i % 10)} / ${tenGod(dayStem, mainStem(i % 12))}`, blind);
    const show = W.shownBy(idx, i); if (show.length) add(`${withJosa(name, '이/가')} 드러내는 글자`, `${stemName(i % 10)} ${tenGod(dayStem, i % 10)}`, M.LUCK_SHOW, show.map(p => place(p, 'branch') + ' 지장간').join(', '));
    if (['비견', '겁재'].includes(tenGod(dayStem, mainStem(i % 12)))) add(`${withJosa(name, '과/와')} 나의 뿌리`, branchName(i % 12), M.LUCK_ROOT, meBasis);
    const stack = W.stackOf(i); if (stack) add(`${name}의 위아래`, stack === 'cover' ? '개두' : '절각', M.LUCK_STACK[stack], `운 ${gzName(i)}`);
  };
  // 해와 달은 readSaju와 같은 규칙(입춘·절기)으로 정한다
  let yi = null;
  if (Number.isInteger(year)) {
    const now = cal.sajuTime(year, month, day), dated = now.month !== null; yi = ch.yearGz(now.year);
    if (now.before) add('해가 바뀌는 때', `${now.spring} 입춘`, turnNotice({ year, month, day }, now), '사주의 한 해는 입춘부터 시작');
    flow('세운', yi, `${now.year}년 ${gzName(yi)}`, '입춘부터 다음 입춘까지');
    const turn = L.cycles.findLast(c => c.startYear <= year); // 지금 대운은 readSaju와 같이 넣어 준 연도로 고른다(입춘으로 앞당기지 않음)
    if (turn) { const ci = ch.gz(STEMS.indexOf(turn.stem), BRANCHES.indexOf(turn.branch)), m = W.meetOf(ci, yi); weave('지금 대운', ci); add('지금 대운과 세운', { 같음: '같은 글자', 충: '부딪침', 합: '손잡음', 겨룸: '겨룸', 어울림: '어울림', 덤덤: '얽힘 없음' }[m], M.LUCK_MEET[m], `대운 ${gzName(ci)}`, `세운 ${gzName(yi)}`); }
    weave('세운', yi); const dm = W.dayMeet(yi, idx.day); if (dm) add('세운과 태어난 날', dm, M.LUCK_DAY[dm], `세운 ${gzName(yi)}`, gzBasis('day'));
    { const star = twelveStar(idx.year % 12, yi % 12); add('세운의 십이신살', star, T.TWELVE[star], `년지 ${branchName(idx.year % 12)}`, `세운 ${gzName(yi)}`); }
    if (now.before) flow('다가오는 세운', ch.yearGz(now.year + 1), `${now.year + 1}년 ${gzName(ch.yearGz(now.year + 1))}`, `${now.spring} 입춘부터`);
    if (dated) { const mi = ch.monthGz(yi % 10, now.month); flow('월운', mi, `${year}년 ${month}월 ${gzName(mi)}`, now.term ? `${now.term}부터` : '그 달의 절기부터'); }
    if (now.day) { const di = mod(cal.jdn(year, month, day) + 49, 60); flow('일진', di, `${year}년 ${month}월 ${day}일 ${gzName(di)}`, '정오 기준'); }
  }
  const sj = samjaeBranches(idx.year % 12), now = yi === null ? -1 : sj.indexOf(yi % 12);
  add('삼재', sj.map(b => BRANCHES_KO[b]).join('·') + '년', `띠를 기준으로 열두 해마다 세 해를 조심하던 풍습입니다. ${now < 0 ? '사주 풀이의 근거로 삼지는 않습니다.' : `올해는 그 ${['첫', '둘째', '셋째'][now]} 해(${['들', '눌', '날'][now]}삼재)이지만 사주 풀이의 근거로 삼지는 않습니다.`}`, `년지 ${branchName(idx.year % 12)}`);

  // 11. 생활에 견주기
  add = open('생활에 비추어 보기');
  const top = GROUPS.reduce((a, b) => G[b] > G[a] ? b : a), mg = TEN_GOD_GROUP[tenGod(dayStem, mainStem(mb))], fg = TEN_GOD_GROUP[fr.god], power = ['태약', '신약'].includes(st.label) ? 'weak' : ['신강', '태강'].includes(st.label) ? 'strong' : 'mid', learn = ['인성', '식상', '관성'].reduce((a, b) => G[b] > G[a] ? b : a);
  add('성격', `${stemName(dayStem)}, ${top} 중심`, `${T.STEM[dayStem].split('. ')[1]} 가장 짙은 것은 ${withJosa(top, '이라/라')} ${withJosa(T.TASK[top], '을/를')} 할 때 제 모습이 잘 드러난다고 읽습니다.`, meBasis, `${top} ${G[top]}%`, blind);
  add('공부', learn, T.STUDY[G[learn] > 5 ? learn : top], `${learn} ${G[learn]}%`, blind);
  add(young ? '잘 맞는 활동' : '일과 직업', fg, `${withJosa(T.TASK[fg], '이/가')} 어울리는 틀입니다. ${(young ? T.FIELD[main.element] : T.ELEMENT[main.element].field)}도 힘이 된다고 읽습니다.`, `격국 ${fr.name}`, `도움 되는 기운 ${elName(main.element)}`, blind);
  const w = ['편재', '정재'].filter(g => seat[g]), wk = w.length === 2 ? '둘다' : w[0] ?? (hid.편재 || hid.정재 ? '속' : '없음');
  add(young ? '용돈' : '재물', w.length ? w.join('·') : wk === '속' ? '속에 있음' : '드러나지 않음', `${T.WEALTH[wk]} ${T.WEALTH_POWER[power]}`, `재성 ${G.재성}%`, `강약 ${st.possible.join('·')}`, blind);
  const dg = tenGod(dayStem, mainStem(idx.day % 12)); add(young ? '친구 사이' : '관계와 배우자', dg, `${T.PARTNER[dg]} ${result.interactions.some(r => r.type === '육충' && r.members.some(m => m.pillar === 'day')) ? '서로 다른 생활 습관을 맞추는 이야기를 자주 나누면 좋습니다.' : result.interactions.some(r => r.type === '육합' && r.members.some(m => m.pillar === 'day')) ? '맞춰 가는 일을 크게 힘들어하지 않는 편으로 읽습니다.' : ''}`.trim(), `일지 ${branchName(idx.day % 12)}`);
  add('가족', mg, `${T.HOME[mg]} 태어난 달의 글자가 보여 주는 모습일 뿐, 실제 집안 형편을 말하는 것은 아닙니다.`, monthBasis);
  const heavy = ELEMENTS.reduce((a, b) => E[b] > E[a] ? b : a), light = ELEMENTS.reduce((a, b) => E[b] < E[a] ? b : a);
  add('건강을 돌보는 습관', `${withJosa(ELEMENT_KO[light], '을/를')} 채우는 습관`, `가장 옅은 기운을 채운다는 뜻으로 고른 습관입니다. ${T.ELEMENT[light].habit} 몸의 이상을 알려 주는 말은 아닙니다.`, `${elName(light)} ${E[light]}%`, `${elName(heavy)} ${E[heavy]}%`, blind);
  const me2 = T.ELEMENT[main.element]; add('가까이하면 좋은 것', `${me2.way}, ${me2.color}, 숫자 ${me2.number}`, `도움 되는 기운과 짝지어 온 방향·색·숫자입니다. 계절로는 ${me2.season}에 해당하며, 기분 좋게 골라 쓰는 정도로 보면 됩니다.`, `도움 되는 기운 ${elName(main.element)}`);
  return groups;
}
