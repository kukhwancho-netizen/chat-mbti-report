// 일생의 길: 변화가 컸을 시기를 먼저 짚고(forecastPeriods), 나중에 들은 기억과 견준다(comparePeriods).
// 규칙과 이유는 v4/docs/saju-life.md. 난수를 쓰지 않는다.
import * as ch from './saju-chart.js';
import { LIFE } from './data/saju-text.js';

export const FIRST_AGE = 4;          // 이보다 어린 때는 스스로 기억하기 어려워 짚지도 견주지도 않는다
export const MAX_SHARE = 1 / 3;      // 짚는 햇수의 합은 산 세월의 1/3까지
export const MAX_PERIODS = 6;
export const MIN_SCORE = 3;
export const MIN_MEMORIES = 3;       // 이보다 적으면 견주지 않는다
const EVENTS = new Set(['move', 'illness', 'bond', 'parting', 'win', 'turn']);

// 해마다 명식과 부딪치거나 묶이는 정도를 점수로 센다. 점수는 시기를 고르는 데만 쓰고 밖에 내보이지 않는다.
// 태어난 해의 글자와 부딪치는 해는 누구에게나 6·18·30·42살에 온다. 입학·취업이 몰린 나이라 공짜로 맞게 되므로 세지 않는다.
const CLASH = { day: 3, month: 2, hour: 1 }, JOIN = { day: 1.5, month: 0.5 };
function yearSigns(result, age) {
  const y = result.years[age], out = [], add = (w, tag, basis) => out.push({ w, tag, basis });
  const idxOf = p => ch.gz(ch.STEMS.indexOf(p.stem), ch.BRANCHES.indexOf(p.branch));
  const yi = idxOf(y), cycle = result.luck.cycles.find(c => c.startYear === y.year);
  if (cycle) {
    add(3, 'turn', [`${cycle.name} 대운이 시작되는 해`]);
    // 여섯째 대운은 언제나 월지와 부딪친다(쉰 살 안팎, 누구나 같음). 그래서 일지와의 충만 센다.
    const hit = ch.relationsBetween([{ pillar: 'luck', idx: idxOf(cycle) }, { pillar: 'day', idx: idxOf(result.pillars.day) }]).find(r => r.type === '육충');
    if (hit) add(1, 'turn', [`대운과 일지의 충 ${hit.charsKo}`]);
  }
  for (const p of ['month', 'day', 'hour']) {
    const q = result.pillars[p]; if (!q) continue;
    for (const r of ch.relationsBetween([{ pillar: 'year', idx: yi }, { pillar: p, idx: idxOf(q) }])) {
      const where = `${ch.PILLAR_KO[p]}${r.part === 'stem' ? '간' : '지'}`;
      if (r.type === '육충') add(CLASH[p], p === 'day' ? 'home' : p === 'month' ? 'work' : 'self', [`${y.name}년과 ${where}의 충 ${r.charsKo}`]);
      if (r.type === '육합' && JOIN[p]) add(JOIN[p], 'people', [`${y.name}년과 ${where}의 합 ${r.charsKo}`]);
      if (p === 'day' && r.type === '천간합') add(1, 'people', [`${y.name}년과 일간의 합 ${r.charsKo}`]);
      if (p === 'day' && r.type === '천간충') add(1, 'self', [`${y.name}년과 일간의 충 ${r.charsKo}`]);
    }
  }
  if (yi === idxOf(result.pillars.day)) add(1.5, 'self', [`${y.name}년이 태어난 날과 같은 간지`]);
  const natal = ['month', 'day', 'hour'].filter(p => result.pillars[p]).map(p => ({ pillar: p, idx: idxOf(result.pillars[p]) }));
  const trio = l => new Set(ch.relationsBetween(l).filter(r => r.type === '삼합').map(r => r.element));
  const before = trio(natal), made = [...trio([...natal, { pillar: 'luck', idx: yi }])].find(e => !before.has(e));
  if (made) add(1.5, 'people', [`${y.name}년이 채우는 ${ch.ELEMENT_KO[made]} 삼합`]);
  return out;
}
// 화면에 보일 이름과 문장은 그 나이의 말로 고른다(문장은 data/saju-text.js의 LIFE). 만 나이 기준.
const lifeBand = ageTo => ageTo <= 6 ? 'early' : ageTo <= 12 ? 'child' : ageTo <= 18 ? 'teen' : ageTo <= 60 ? 'adult' : 'elder';
const validAge = a => Number.isInteger(a) && a >= 0;

export function forecastPeriods(result, { untilAge } = {}) {
  if (!result?.ok || !validAge(untilAge)) return [];
  const last = Math.min(untilAge, 100), budget = Math.floor(last * MAX_SHARE), years = [];
  for (let a = FIRST_AGE; a <= last; a++) { const s = yearSigns(result, a); years.push({ age: a, signs: s, score: s.reduce((t, x) => t + x.w, 0) }); }
  // 이웃한 두 해를 한 시기로 보고, 두 해의 점수 합이 큰 시기부터 고른다. 시기를 통째로 견주므로
  // 첫해나 마지막 해가 더 자주 뽑히지 않고, 견줄 때 쓰는 「아무 데나 놓기」와 같은 자리에서 고르는 셈이 된다.
  // 점수가 같을 때 어린 나이부터 고르면 어린 시절 기억과 겹치기 쉬워진다. 그해 간지·나이·명식을 섞어 어느 나이로도 쏠리지 않는 고정된 순서를 쓴다.
  const no = p => ch.gz(ch.STEMS.indexOf(p.stem), ch.BRANCHES.indexOf(p.branch)), salt = no(result.pillars.day) * 17 + no(result.pillars.month) * 29;
  const tie = age => ch.mod((no(result.years[age]) * 37 + age * 53 + salt) * 71, 1009);
  const spans = [], picks = [];
  for (let i = 0; i + 1 < years.length; i++) { const [p, q] = [years[i], years[i + 1]]; if (Math.max(p.score, q.score) >= MIN_SCORE) spans.push({ from: p.age, to: q.age, score: p.score + q.score, main: q.score > p.score ? q : p }); }
  spans.sort((a, b) => b.score - a.score || tie(a.from) - tie(b.from));
  for (const s of spans) { if (picks.length >= MAX_PERIODS || (picks.length + 1) * 2 > budget) break; if (picks.every(p => s.from > p.to + 1 || s.to < p.from - 1)) picks.push(s); }
  // 같은 이름의 시기가 여럿이면 문장을 돌려 쓰고, 어느 문장부터 쓸지는 태어난 날의 간지로 정한다
  const birth = result.solarDate.year, count = {}, first = no(result.pillars.day);
  return picks.sort((a, b) => a.from - b.from).map((p, n) => {
    const signs = [...p.main.signs].sort((a, b) => b.w - a.w), key = signs[0].tag, band = lifeBand(p.to), [theme, lines] = LIFE[band][key], seen = band + key, k = count[seen] = (count[seen] ?? -1) + 1;
    return { id: `period-${n + 1}`, ageFrom: p.from, ageTo: p.to, yearFrom: birth + p.from, yearTo: birth + p.to, themeKey: key, theme, line: lines[(first + k) % lines.length], basis: signs.flatMap(s => s.basis) };
  });
}

// 길이가 lengths인 시기들을 [lo, hi]에 서로 붙지 않게 놓는 모든 경우를 똑같이 치고, 어울린 수의 분포를 정확히 센다.
// 새 시기가 [s,e]일 때 기억 [a,b]가 새로 닿는지는 바로 앞 시기의 끝만 알면 정해지므로 왼쪽부터 차례로 셀 수 있다.
export function placementDistribution(lengths, spans, lo, hi) {
  const kinds = [...new Set(lengths)].sort((a, b) => a - b), total = kinds.map(k => lengths.filter(x => x === k).length);
  const start = spans.filter(m => m.quiet).length, size = spans.length + 1;
  const memo = new Map();
  // f(이전 끝, 남은 개수) → 앞으로 더해질 변화량의 분포(0번 칸 = -조용한 기억 수)
  const shift = start, f = (end, left) => {
    if (left.every(n => n === 0)) { const v = new Float64Array(size); v[shift] = 1; return v; }
    const key = end + '|' + left.join(); if (memo.has(key)) return memo.get(key);
    const out = new Float64Array(size);
    left.forEach((n, i) => {
      if (!n) return; const len = kinds[i], rest = left.slice(); rest[i]--;
      for (let s = end + 2; s + len - 1 <= hi; s++) {
        const e = s + len - 1; let d = 0;
        for (const m of spans) if (m.from <= e && m.to >= s && !(m.from <= end)) d += m.quiet ? -1 : 1;
        const g = f(e, rest);
        for (let t = 0; t < size; t++) if (g[t]) out[t + d] += g[t];
      }
    });
    memo.set(key, out); return out;
  };
  const v = f(lo - 2, total), sum = v.reduce((a, b) => a + b, 0);
  return sum ? Array.from(v, x => x / sum) : null; // 칸 t = 어울린 기억이 t개일 확률
}
const often = p => p >= 0.95 ? '거의 언제나' : p >= 0.05 ? `열 번에 ${['한', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '아홉'][Math.round(p * 10)]} 번쯤은` : p >= 0.01 ? `백 번에 ${Math.round(p * 100)}번쯤은` : '백 번에 한 번도 안 되게';

export function comparePeriods(forecast, memories, { untilAge } = {}) {
  const last = Math.min(validAge(untilAge) ? untilAge : 0, 100), F = Array.isArray(forecast) ? forecast : [], items = [], spans = [], unknown = [];
  for (const m of Array.isArray(memories) ? memories : []) {
    if (!m || !Number.isFinite(m.ageFrom) || !Number.isFinite(m.ageTo)) continue;
    const from = Math.max(FIRST_AGE, Math.floor(Math.min(m.ageFrom, m.ageTo))), to = Math.min(last, Math.ceil(Math.max(m.ageFrom, m.ageTo)));
    if (to < from) continue; // 너무 어리거나 아직 살지 않은 때
    if (EVENTS.has(m.kind) || m.kind === 'none') spans.push({ from, to, quiet: m.kind === 'none', memory: { kind: m.kind, ageFrom: m.ageFrom, ageTo: m.ageTo } }); else unknown.push({ from, to });
  }
  const touch = (f, m) => f.ageFrom <= m.to && f.ageTo >= m.from;
  let hits = 0, misses = 0, unforeseen = 0;
  for (const f of F) {
    const met = spans.filter(m => !m.quiet && touch(f, m)), base = { forecastId: f.id, ageFrom: f.ageFrom, ageTo: f.ageTo, theme: f.theme };
    if (met.length) { hits++; items.push({ type: 'hit', ...base, memories: met.map(m => m.memory), line: '짚은 시기와 들려준 기억이 겹쳤습니다.' }); }
    else if (unknown.some(m => touch(f, m)) && !spans.some(m => touch(f, m))) items.push({ type: 'unknown', ...base, memories: [], line: '이 무렵 이야기는 듣지 못해 비교하지 않았습니다.' });
    else { misses++; items.push({ type: 'miss', ...base, memories: spans.filter(m => m.quiet && touch(f, m)).map(m => m.memory), line: '짚었지만 큰일로 꼽은 기억이 없습니다.' }); }
  }
  for (const m of spans) {
    if (F.some(f => touch(f, m))) continue;
    if (m.quiet) items.push({ type: 'quiet', ageFrom: m.from, ageTo: m.to, memories: [m.memory], line: '별일 없었다고 했고, 짚은 시기도 없었습니다.' });
    else { unforeseen++; items.push({ type: 'unforeseen', ageFrom: m.from, ageTo: m.to, memories: [m.memory], line: '큰일이 있었지만 미리 짚지 못했습니다.' }); }
  }
  items.sort((a, b) => a.ageFrom - b.ageFrom);
  const events = spans.filter(m => !m.quiet).length, agree = spans.filter(m => F.some(f => touch(f, m)) !== m.quiet).length;
  const enough = spans.length >= MIN_MEMORIES && events >= 1 && F.length >= 1;
  let chance = null, expected = null, text;
  const dist = enough ? placementDistribution(F.map(f => f.ageTo - f.ageFrom + 1), spans, FIRST_AGE, last) : null;
  if (dist) {
    chance = Math.min(1, dist.slice(agree).reduce((a, b) => a + b, 0)); expected = dist.reduce((s, p, t) => s + p * t, 0);
    const head = `들려준 기억 ${spans.length}가지 가운데 ${agree}가지가 짚은 시기와 어울렸습니다.`;
    const luck = `같은 길이의 시기를 아무 데나 놓아도 ${often(chance)} 이만큼 어울립니다.`;
    // 하나도 어울리지 않았으면 우연 이야기를 붙이지 않고 비켜 갔다고만 말한다
    text = agree === 0 ? `들려준 기억 ${spans.length}가지 가운데 짚은 시기와 어울린 것은 없었습니다. 이번에는 짚은 시기와 지나온 일이 서로 비켜 갔습니다.` : `${head} ${luck} ${chance >= 0.3 ? '우연으로도 흔히 나오는 정도입니다.' : chance >= 0.05 ? '우연보다 조금 더 겹쳤지만 기억 몇 가지로 무어라 말할 정도는 아닙니다.' : '드문 겹침이지만 한 사람의 기억만으로 사주가 맞는다고 할 수는 없습니다.'}`;
  } else text = `비교할 만큼 이야기가 모이지 않았습니다. ${F.length ? '겹친 것과 빗나간 것만 그대로 보여 드립니다.' : '산 세월이 짧거나 뚜렷한 시기가 없어 짚은 것이 없습니다.'}`;
  return { items, hits, misses, unforeseen, agree, compared: spans.length, enough: !!dist, chance: chance === null ? null : Math.round(chance * 10000) / 10000, expected: expected === null ? null : Math.round(expected * 100) / 100, text };
}
