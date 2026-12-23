// 글자끼리 엮어 읽는 규칙: 십성의 만남, 오행의 치우침, 창고, 이름 붙은 모양, 운과 원국. 「자세히 보기」(saju-details.js)만 쓴다.
// 문장은 data/saju-weave-text.js, 출처와 택한 기준은 v4/docs/saju-coverage.md.
import * as ch from './saju-chart.js';
const { STEMS, BRANCHES, PILLARS, ELEMENTS, HIDDEN, TEN_GOD_GROUP, mod, tenGod, mainStem, stemEl, branchEl } = ch;
const next = (e, n) => ELEMENTS[(ELEMENTS.indexOf(e) + n) % 5];
const LU = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0];
const listed = idx => PILLARS.filter(p => idx[p] != null);
const nameOf = i => STEMS[i % 10] + BRANCHES[i % 12];

// 겉에 드러난 십성: 하늘 글자(일간 제외)와 땅 글자의 정기
export function godsOf(idx) {
  const day = idx.day % 10, out = [];
  for (const p of listed(idx)) { if (p !== 'day') out.push({ god: tenGod(day, idx[p] % 10), pillar: p, part: 'stem' }); out.push({ god: tenGod(day, mainStem(idx[p] % 12)), pillar: p, part: 'branch' }); }
  return out.map(g => ({ ...g, group: TEN_GOD_GROUP[g.god] }));
}
// 붙어 있음: 같은 기둥의 위아래이거나, 같은 줄의 바로 옆
const near = (a, b) => a.pillar === b.pillar || a.part === b.part && Math.abs(PILLARS.indexOf(a.pillar) - PILLARS.indexOf(b.pillar)) === 1;
// 편관생인은 옛 책의 殺印相生이다. 우리말 소리가 거칠어 이름만 바꿔 부른다.
const PAIRS = [
  ['식신생재', '식신', '재성'], ['상관생재', '상관', '재성'], ['재생관', '재성', '정관'], ['재생살', '재성', '편관'], ['관인상생', '정관', '인성'], ['편관생인', '편관', '인성'], ['식신제살', '식신', '편관'],
  ['상관견관', '상관', '정관'], ['상관패인', '상관', '인성'], ['재극인', '재성', '인성'], ['효신탈식', '편인', '식신'], ['관살혼잡', '정관', '편관'], ['식상혼잡', '식신', '상관'], ['재성혼잡', '정재', '편재'], ['인성혼잡', '정인', '편인']
];
export const PAIR_NAMES = [...PAIRS.map(p => p[0]), '군겁쟁재', '재다신약', '양인가살', '재관쌍미'];
// 두 십성이 모두 겉에 드러나야 묶음으로 본다. share: 십성 무리의 비중(%), label: 강약
export function pairingsOf(idx, share, label) {
  const gods = godsOf(idx), is = x => gods.filter(g => g.god === x || g.group === x), out = [], day = idx.day % 10;
  for (const [name, a, b] of PAIRS) {
    const A = is(a), B = is(b); if (!A.length || !B.length) continue;
    const close = A.flatMap(x => B.filter(y => near(x, y)).map(y => [x, y]))[0]; out.push({ name, members: close ?? [A[0], B[0]], near: !!close });
  }
  const rivals = is('비겁'), wealth = is('재성');
  if (rivals.length >= 3 && wealth.length === 1) out.push({ name: '군겁쟁재', members: [...rivals, ...wealth], near: rivals.some(r => near(r, wealth[0])) });
  if (share.재성 >= 30 && (label === '태약' || label === '신약')) out.push({ name: '재다신약', members: wealth, near: null });
  const blade = day % 2 ? [] : gods.filter(g => g.part === 'branch' && idx[g.pillar] % 12 === LU[day] + 1), kill = is('편관'); // 양인은 양간의 건록 다음 자리
  if (blade.length && kill.length) { const close = blade.flatMap(x => kill.filter(y => near(x, y)).map(y => [x, y]))[0]; out.push({ name: '양인가살', members: close ?? [blade[0], kill[0]], near: !!close }); }
  if (['壬午', '癸巳'].includes(nameOf(idx.day))) out.push({ name: '재관쌍미', members: [{ pillar: 'day', part: 'branch', god: '속 글자' }], near: null });
  return out;
}

// 오행의 치우침: 한 오행이 40% 이상일 때, 글자는 있으나 10%에 못 미치는 오행과의 사이(연해자평 論五行生剋制化의 짝).
// way 0 내가 낳은 것이 묻힘, 1 나를 낳느라 지침, 2 나를 누르려다 되밀림, 3 나에게 눌림, 4 내가 낳은 것이 넉넉해 나갈 길이 됨(20% 이상)
export const overWay = (heavy, other) => [null, 0, 3, 2, 1][mod(ELEMENTS.indexOf(other) - ELEMENTS.indexOf(heavy), 5)];
export function oversOf(el, count) {
  const heavy = ELEMENTS.find(e => el[e] >= 40 && ELEMENTS.every(x => el[x] <= el[e])); if (!heavy) return [];
  const out = ELEMENTS.filter(e => e !== heavy && count[e] && el[e] < 10).map(e => ({ heavy, other: e, way: overWay(heavy, e) }));
  if (el[next(heavy, 1)] >= 20) out.push({ heavy, other: next(heavy, 1), way: 4 });
  return out;
}
// 외딴 오행(우리 기준): 겉에 한 글자뿐이고, 붙어 있는 글자 가운데 낳아 주는 것이 없음
export function lonelyOf(idx) {
  const cells = listed(idx).flatMap(p => [{ pillar: p, part: 'stem', el: stemEl(idx[p] % 10) }, { pillar: p, part: 'branch', el: branchEl(idx[p] % 12) }]);
  return cells.filter(c => cells.filter(x => x.el === c.el).length === 1 && !cells.some(x => x !== c && near(c, x) && next(x.el, 1) === c.el));
}
// 천간 병존: 같은 하늘 글자가 나란히
export function twinsOf(idx) { const ps = listed(idx), out = []; for (let i = 0; i < ps.length;) { let j = i + 1; while (j < ps.length && idx[ps[j]] % 10 === idx[ps[i]] % 10) j++; if (j - i > 1) out.push({ stem: idx[ps[i]] % 10, pillars: ps.slice(i, j) }); i = j; } return out; }
// 창고 글자: 辰은 수, 戌은 화, 丑은 금, 未는 목의 창고. 부딪치면 문이 열린다고 본다
const STORES = { 4: 'water', 10: 'fire', 1: 'metal', 7: 'wood' };
export function storesOf(idx) {
  const me = stemEl(idx.day % 10), ps = listed(idx);
  return [...new Set(ps.map(p => idx[p] % 12))].filter(b => STORES[b]).map(b => { const element = STORES[b]; return { pillars: ps.filter(p => idx[p] % 12 === b), branch: b, element, group: ['비겁', '식상', '재성', '관성', '인성'][mod(ELEMENTS.indexOf(element) - ELEMENTS.indexOf(me), 5)], open: ps.some(q => idx[q] % 12 === (b + 6) % 12) }; });
}
// 순용·역용: 재성·정관·인성·식신은 살려 쓰고, 편관·상관·겁재(양인)는 다스려 쓴다
export const handleOf = god => god === '비견' ? 'own' : ['편관', '상관', '겁재'].includes(god) ? 'turn' : 'go';

// 이름 붙은 모양(잡격). 삼명통회 권6의 표제를 따르고, 「여럿」은 셋 이상으로 센다
const GAP = { 공록: ['癸亥癸丑', '癸丑癸亥', '丁巳丁未', '己未己巳', '戊辰戊午'], 공귀: ['甲申甲戌', '乙未乙酉', '甲寅甲子', '戊申戊午', '辛丑辛卯'] };
export function shapesOf(idx) {
  const ps = listed(idx), ss = ps.map(p => idx[p] % 10), bs = ps.map(p => idx[p] % 12), day = idx.day % 10, dn = nameOf(idx.day), out = [], many = b => bs.filter(x => x === b).length >= 3;
  if (idx.hour != null) {
    const hb = idx.hour % 12, hn = nameOf(idx.hour);
    if (new Set(ss).size === 1) out.push('천원일기');
    if (new Set(bs).size === 1) out.push('지물상동');
    if (ss[0] === ss[2] && ss[1] === ss[3] && ss[0] !== ss[1]) out.push('양간부잡');
    if (hb === LU[day] && ![1, 2, 7].includes(day)) out.push('일록귀시'); // 책이 꼽은 일곱 날(을·병·신은 시의 하늘 글자가 재성·관성이라 다르게 본다)
    if (day === 1 && hn === '丙子') out.push('육을서귀');
    if (day === 7 && hn === '戊子' && bs.filter(b => b === 0).length === 1) out.push('육음조양');
    if (day === 8 && hn === '壬寅') out.push('육임추간');
    if (day === 0 && hn === '乙亥') out.push('육갑추건');
    for (const [n, list] of Object.entries(GAP)) if (list.includes(dn + hn) && !bs.includes(gapOf(idx.day % 12, hb))) out.push(n);
    if (day === 6 && [0, 4, 8].includes(idx.day % 12) && [0, 4, 8].every(b => bs.includes(b))) out.push('정란차');
  }
  if (dn === '壬辰' && many(4)) out.push('임기용배');
  if (['庚子', '壬子'].includes(dn) && many(0) || ['辛亥', '癸亥'].includes(dn) && many(11)) out.push('비천록마');
  return out;
}
export const gapOf = (a, b) => mod(b - a, 12) === 2 ? (a + 1) % 12 : (b + 1) % 12; // 한 칸 건너 두 글자 사이에 낀 글자

// 새로 더한 신살. [이름, 기둥, 근거로 삼은 것]. 천덕합·월덕합은 본문의 천덕·월덕 표에서 짝을 찾는다
const FORTUNE = [[2, 0], [1], [2, 0], [11], [8], [7], [6], [5], [4], [1]];
const VIRTUE = { 2: [[2, 3], [4, 9]], 0: [[8, 9, 4, 5], [2, 7, 0, 5]], 1: [[6, 7], [1, 6]], 3: [[0, 1], [3, 8]] }; // 달의 삼합(나머지 4) → [덕, 수]
export function extraStars(idx) {
  const day = idx.day % 10, mb = idx.month % 12, ps = listed(idx), dn = nameOf(idx.day), [hk, hv] = ch.HEAVEN[mb], out = [], add = (name, p, from) => out.push({ name, pillars: [].concat(p), from });
  for (const p of ps) {
    const s = idx[p] % 10, b = idx[p] % 12;
    if (FORTUNE[day].includes(b)) add('복성귀인', p, '일간');
    if (LU[(day + 2) % 10] === b) add('천주귀인', p, '일간'); // 식신(일간의 둘 뒤)의 건록
    if (hk === 's' ? s === (hv + 5) % 10 : b === mod(1 - hv, 12)) add('천덕합', p, '월지'); // 땅 글자의 짝(육합)은 더해서 1이 되는 자리
    if (s === (ch.MOON_VIRTUE[mb % 4] + 5) % 10) add('월덕합', p, '월지');
  }
  const [deok, su] = VIRTUE[mb % 4], a = ps.filter(p => deok.includes(idx[p] % 10)), b = ps.filter(p => su.includes(idx[p] % 10));
  if (a.length && b.some(p => a.some(q => idx[q] % 10 !== idx[p] % 10))) add('덕수귀인', PILLARS.filter(p => a.includes(p) || b.includes(p)), '월지');
  if (dn === ['戊寅', '甲午', '戊申', '甲子'][Math.floor(mod(mb - 2, 12) / 3)]) add('천사', 'day', '월지');
  if (['甲寅', '丙辰', '戊辰', '庚辰', '壬戌'].includes(dn)) add('일덕', 'day', '일주');
  if (['丁酉', '丁亥', '癸巳', '癸卯'].includes(dn)) add('일귀', 'day', '일주');
  if (idx.hour != null && day % 5 === 0 && ['癸酉', '己巳', '乙丑'].includes(nameOf(idx.hour))) add('금신', 'hour', '일간');
  return out;
}

// ── 운과 원국 ──
// 운의 두 글자가 한 기둥과 맺는 관계. 앞에 있을수록 먼저 읽는다: 같은 간지 → 충 → 합 → 형·파·해
export function touchOf(luck, natal) {
  const types = ch.relationsBetween([{ pillar: 'year', idx: natal }, { pillar: 'month', idx: luck }]).map(r => r.type), out = [];
  if (luck === natal) out.push('같음');
  if (types.some(t => t.endsWith('충'))) out.push('충');
  if (types.some(t => t === '천간합' || t === '육합')) out.push('합');
  if (types.some(t => ['형', '파', '해'].includes(t)) && luck !== natal) out.push('형');
  return { kinds: out, types: types.filter(t => t !== '반합' && t !== '원진') };
}
// 개두: 하늘 글자가 제 땅 글자를 누름. 절각: 땅 글자가 제 하늘 글자를 누름(정기의 오행으로 봄)
export const stackOf = i => { const s = stemEl(i % 10), b = branchEl(i % 12); return next(s, 2) === b ? 'cover' : next(b, 2) === s ? 'cut' : null; };
// 도움 되는 기운(good)과 덜어 낼 기운(bad)이 운의 두 글자에 어떻게 실리는가
export function favorOf(i, good, bad) { const v = e => good.includes(e) ? 1 : e === bad ? -1 : 0, a = v(stemEl(i % 10)), b = v(branchEl(i % 12)); return a * b < 0 ? 'mix' : a + b === 2 ? 'good2' : a + b === 1 ? 'good' : a + b === 0 ? 'calm' : a + b === -1 ? 'heavy' : 'heavy2'; }
// 십 년의 운과 한 해의 운 사이
export function meetOf(a, b) {
  if (a === b) return '같음';
  const { kinds } = touchOf(a, b), x = stemEl(a % 10), y = stemEl(b % 10);
  return kinds.includes('충') ? '충' : kinds.includes('합') ? '합' : next(x, 2) === y || next(y, 2) === x ? '겨룸' : x === y || branchEl(a % 12) === branchEl(b % 12) ? '어울림' : '덤덤';
}
// 한 해의 운과 태어난 날: 같으면 복음, 천간충과 육충이 겹치면 반음
export const dayMeet = (i, day) => i === day ? '복음' : mod(i - day, 12) === 6 && touchOf(i, day).types.includes('천간충') ? '반음' : null;
// 명식에 숨어 있다가 운의 하늘 글자로 드러나는 자리
export const shownBy = (idx, i) => listed(idx).some(p => p !== 'day' && idx[p] % 10 === i % 10) ? [] : listed(idx).filter(p => HIDDEN[idx[p] % 12].some(h => h[0] === i % 10));
