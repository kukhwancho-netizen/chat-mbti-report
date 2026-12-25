// 글자 규칙: 십성, 지장간, 12운성, 오행 비중, 강약, 합충형파해, 신살, 공망
export const STEMS = [...'甲乙丙丁戊己庚辛壬癸'], STEMS_KO = [...'갑을병정무기경신임계'];
export const BRANCHES = [...'子丑寅卯辰巳午未申酉戌亥'], BRANCHES_KO = [...'자축인묘진사오미신유술해'];
export const ELEMENTS = ['wood', 'fire', 'earth', 'metal', 'water'];
export const ELEMENT_KO = { wood: '목', fire: '화', earth: '토', metal: '금', water: '수' };
export const PILLAR_KO = { year: '년', month: '월', day: '일', hour: '시' };
export const PILLARS = ['year', 'month', 'day', 'hour'];
const BRANCH_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
export const stemEl = s => ELEMENTS[s >> 1];
export const branchEl = b => ELEMENTS[BRANCH_EL[b]];
export const mod = (n, m) => ((n % m) + m) % m;

// 지장간(월률분야). [천간, 날수, 자리]. 유파마다 날수가 조금씩 다르며 합이 30일인 흔한 표를 쓴다.
export const HIDDEN = [
  [[8, 10, '여기'], [9, 20, '정기']], [[9, 9, '여기'], [7, 3, '중기'], [5, 18, '정기']], [[4, 7, '여기'], [2, 7, '중기'], [0, 16, '정기']],
  [[0, 10, '여기'], [1, 20, '정기']], [[1, 9, '여기'], [9, 3, '중기'], [4, 18, '정기']], [[4, 7, '여기'], [6, 7, '중기'], [2, 16, '정기']],
  [[2, 10, '여기'], [5, 9, '중기'], [3, 11, '정기']], [[3, 9, '여기'], [1, 3, '중기'], [5, 18, '정기']], [[4, 7, '여기'], [8, 7, '중기'], [6, 16, '정기']],
  [[6, 10, '여기'], [7, 20, '정기']], [[7, 9, '여기'], [3, 3, '중기'], [4, 18, '정기']], [[4, 7, '여기'], [0, 7, '중기'], [8, 16, '정기']]
];
export const mainStem = b => HIDDEN[b].at(-1)[0];

export const TEN_GOD_GROUP = { 비견: '비겁', 겁재: '비겁', 식신: '식상', 상관: '식상', 편재: '재성', 정재: '재성', 편관: '관성', 정관: '관성', 편인: '인성', 정인: '인성' };
const GODS = [['비견', '겁재'], ['식신', '상관'], ['편재', '정재'], ['편관', '정관'], ['편인', '정인']];
export const tenGod = (day, other) => GODS[mod((other >> 1) - (day >> 1), 5)][(day ^ other) & 1];

// 12운성: 양간 순행·음간 역행, 화토동법
export const LIFE_STAGES = ['장생', '목욕', '관대', '건록', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'];
const BIRTH_AT = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3];
export const lifeStage = (stem, branch) => LIFE_STAGES[mod(stem % 2 ? BIRTH_AT[stem] - branch : branch - BIRTH_AT[stem], 12)];

export const gz = (s, b) => { let i = s; while (i % 12 !== b) i += 10; return i; };
export const gzKo = i => STEMS_KO[i % 10] + BRANCHES_KO[i % 12];
export const yearGz = y => mod(y - 4, 60);
export const monthGz = (yearStem, branch) => gz((yearStem % 5 * 2 + 2 + mod(branch - 2, 12)) % 10, branch);

export function describe(idx, dayStem, isDay = false) {
  const s = idx % 10, b = idx % 12, m = mainStem(b);
  return {
    stem: STEMS[s], branch: BRANCHES[b], stemKo: STEMS_KO[s], branchKo: BRANCHES_KO[b], name: gzKo(idx), element: stemEl(s), branchElement: branchEl(b),
    yinYang: s % 2 ? '음' : '양', tenGod: isDay ? '일간' : tenGod(dayStem, s), branchTenGod: tenGod(dayStem, m), lifeStage: lifeStage(dayStem, b)
  };
}
export function describeFull(idx, dayStem, isDay) {
  return { ...describe(idx, dayStem, isDay), hiddenStems: HIDDEN[idx % 12].map(([s, days, role]) => ({ stem: STEMS[s], stemKo: STEMS_KO[s], element: stemEl(s), tenGod: tenGod(dayStem, s), role, days })) };
}

// 오행 비중. 월지 30, 일지·시지 15, 나머지 10. 지지 점수는 지장간 날수대로 나눈다.
export const WEIGHTS = { yearStem: 10, yearBranch: 10, monthStem: 10, monthBranch: 30, dayStem: 10, dayBranch: 15, hourStem: 10, hourBranch: 15 };
export function weigh(idx) {
  const items = [];
  for (const p of PILLARS) {
    if (idx[p] == null) continue;
    items.push({ pillar: p, part: 'stem', stem: idx[p] % 10, w: WEIGHTS[p + 'Stem'], self: p === 'day' });
    for (const [s, days] of HIDDEN[idx[p] % 12]) items.push({ pillar: p, part: 'branch', stem: s, w: WEIGHTS[p + 'Branch'] * days / 30 });
  }
  return items;
}
const percent = (obj, keys) => {
  const total = keys.reduce((s, k) => s + obj[k], 0), raw = keys.map(k => obj[k] / total * 1000), low = raw.map(Math.floor);
  let left = 1000 - low.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - low[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, i]) => { if (left-- > 0) low[i]++; });
  return Object.fromEntries(keys.map((k, i) => [k, low[i] / 10]));
};
export function balance(idx) {
  const day = idx.day % 10, el = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 }, god = { 비겁: 0, 식상: 0, 재성: 0, 관성: 0, 인성: 0 };
  const detail = {};
  for (const it of weigh(idx)) {
    el[stemEl(it.stem)] += it.w;
    if (it.self) continue;
    const g = tenGod(day, it.stem);
    god[TEN_GOD_GROUP[g]] += it.w; detail[g] = (detail[g] ?? 0) + it.w;
  }
  const count = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  for (const p of PILLARS) if (idx[p] != null) { count[stemEl(idx[p] % 10)]++; count[branchEl(idx[p] % 12)]++; }
  return { elements: percent(el, ELEMENTS), groups: percent(god, Object.keys(god)), count, detail };
}

export const STRENGTH_CUTS = { veryWeak: 20, weak: 43, strong: 57, veryStrong: 80 };
const has = (g) => g === '비겁' || g === '인성';
export function strengthOf(idx, bal) {
  const day = idx.day % 10, score = Math.round((bal.groups.비겁 + bal.groups.인성) * 10) / 10, C = STRENGTH_CUTS;
  const label = score < C.veryWeak ? '태약' : score < C.weak ? '신약' : score <= C.strong ? '중화' : score <= C.veryStrong ? '신강' : '태강';
  const g = b => TEN_GOD_GROUP[tenGod(day, mainStem(b))];
  const mb = idx.month % 12, db = idx.day % 12, others = PILLARS.filter(p => p !== 'month' && p !== 'day' && idx[p] != null);
  const roots = PILLARS.filter(p => idx[p] != null && HIDDEN[idx[p] % 12].some(h => h[0] >> 1 === day >> 1));
  let side = PILLARS.filter(p => p !== 'day' && idx[p] != null && has(TEN_GOD_GROUP[tenGod(day, idx[p] % 10)])).length + others.filter(p => has(g(idx[p] % 12))).length;
  const slots = PILLARS.filter(p => p !== 'day' && idx[p] != null).length + others.length;
  const command = has(g(mb)), ground = has(g(db)), crowd = side * 2 > slots;
  return {
    score, label, command, ground, crowd, roots,
    reasons: [
      { key: '득령', ok: command, basis: [BRANCHES[mb]], text: `태어난 달 ${BRANCHES_KO[mb]}(${BRANCHES[mb]})의 기운이 일간을 ${command ? '돕습니다' : '돕는 쪽은 아닙니다'}.` },
      { key: '득지', ok: ground, basis: [BRANCHES[db]], text: `일간이 앉은 자리 ${BRANCHES_KO[db]}(${BRANCHES[db]})${ground ? '에서 받쳐 줍니다' : '에서는 힘을 내어 주는 편입니다'}.` },
      { key: '득세', ok: crowd, basis: [], text: `나머지 ${slots}글자 가운데 ${side}글자가 일간 편입니다.` },
      { key: '통근', ok: roots.length > 0, basis: roots.map(p => BRANCHES[idx[p] % 12]), text: roots.length ? `${roots.map(p => PILLAR_KO[p] + '지').join('·')}에 같은 오행의 뿌리가 있습니다.` : '땅의 글자에 같은 오행의 뿌리가 없습니다.' }
    ]
  };
}

// 도움이 되는 기운 후보. 억부(강약의 균형)를 먼저, 조후(계절의 춥고 더움)를 다음으로 본다.
export function favorableOf(idx, bal, str) {
  const day = idx.day % 10, base = day >> 1, G = bal.groups, mb = idx.month % 12;
  const el = { 비겁: ELEMENTS[base], 식상: ELEMENTS[(base + 1) % 5], 재성: ELEMENTS[(base + 2) % 5], 관성: ELEMENTS[(base + 3) % 5], 인성: ELEMENTS[(base + 4) % 5] };
  const out = [], add = (g, method, reason) => { const e = el[g]; const o = out.find(x => x.element === e); if (o) { if (o.method !== method) { o.method += '·' + method; o.reason += ' ' + reason; } } else out.push({ element: e, elementKo: ELEMENT_KO[e], group: g, method, reason }); };
  const top = (...k) => k.reduce((a, b) => G[b] > G[a] ? b : a);
  if (str.label === '신약' || str.label === '태약') {
    const t = top('관성', '식상', '재성');
    if (t === '재성') { add('비겁', '억부', '다룰 일이 많은 명식이라 함께 들어 줄 같은 편의 기운을 먼저 봅니다.'); add('인성', '억부', '그다음은 숨을 고르게 해 주는 배움의 기운입니다.'); }
    else { add('인성', '억부', t === '관성' ? '눌리는 기운을 배움으로 바꿔 주는 인성을 먼저 봅니다.' : '내보내는 기운이 많아 채워 주는 인성을 먼저 봅니다.'); add('비겁', '억부', '그다음은 곁에서 거드는 같은 편의 기운입니다.'); }
  } else if (str.label === '신강' || str.label === '태강') {
    if (G.인성 > G.비겁) { add('재성', '억부', '받아들이는 기운이 많아 현실에서 써 보게 하는 재성을 먼저 봅니다.'); add('식상', '억부', '그다음은 배운 것을 밖으로 꺼내는 식상입니다.'); }
    else { add(G.관성 >= 10 ? '관성' : '식상', '억부', G.관성 >= 10 ? '내 힘이 넉넉해 방향을 잡아 주는 관성을 먼저 봅니다.' : '내 힘이 넉넉해 밖으로 풀어내는 식상을 먼저 봅니다.'); add(G.관성 >= 10 ? '식상' : '재성', '억부', G.관성 >= 10 ? '그다음은 힘을 풀어내는 식상입니다.' : '그다음은 쏟을 곳을 만들어 주는 재성입니다.'); }
  } else {
    const low = Object.keys(G).reduce((a, b) => G[b] < G[a] ? b : a);
    add(low, '균형', '한쪽으로 크게 기울지 않아 태어난 날의 글자를 뺀 나머지에서 가장 옅은 기운을 채워 주는 쪽을 봅니다.');
  }
  const want = [11, 0, 1].includes(mb) ? 1 : [5, 6, 7].includes(mb) ? 4 : null;
  if (want !== null) add(Object.keys(el).find(k => el[k] === ELEMENTS[want]), '조후', want === 1 ? '겨울에 태어나 따뜻한 화의 기운도 함께 살핍니다.' : '여름에 태어나 식혀 주는 수의 기운도 함께 살핍니다.');
  return out.map((o, i) => ({ ...o, rank: i + 1 }));
}

// ── 글자 사이의 관계 ──
const PAIRS = {
  천간합: { '0,5': 'earth', '1,6': 'metal', '2,7': 'water', '3,8': 'wood', '4,9': 'fire' },
  천간충: { '0,6': 0, '1,7': 0, '2,8': 0, '3,9': 0 },
  육합: { '0,1': 'earth', '2,11': 'wood', '3,10': 'fire', '4,9': 'metal', '5,8': 'water', '6,7': 'fire' },
  육충: { '0,6': 0, '1,7': 0, '2,8': 0, '3,9': 0, '4,10': 0, '5,11': 0 },
  형: { '0,3': 0, '2,5': 0, '5,8': 0, '2,8': 0, '1,10': 0, '7,10': 0, '1,7': 0, '4,4': 0, '6,6': 0, '9,9': 0, '11,11': 0 },
  파: { '0,9': 0, '1,4': 0, '2,11': 0, '3,6': 0, '5,8': 0, '7,10': 0 },
  해: { '0,7': 0, '1,6': 0, '2,5': 0, '3,4': 0, '8,11': 0, '9,10': 0 },
  원진: { '0,7': 0, '1,6': 0, '2,9': 0, '3,8': 0, '4,11': 0, '5,10': 0 }
};
const TRIOS = [['water', [8, 0, 4]], ['wood', [11, 3, 7]], ['fire', [2, 6, 10]], ['metal', [5, 9, 1]]];
const SEASONS = [['wood', [2, 3, 4]], ['fire', [5, 6, 7]], ['metal', [8, 9, 10]], ['water', [11, 0, 1]]];
const MEANING = {
  천간합: '드러난 두 기운이 서로를 끌어당깁니다.', 천간충: '드러난 두 기운이 정면으로 맞섭니다.', 육합: '두 자리가 짝을 이루어 붙습니다.', 육충: '두 자리가 마주 보며 움직임을 만듭니다.',
  형: '서로 다듬으려 드는 사이라 손볼 일이 생깁니다.', 파: '맞춰 둔 것을 한 번 흩어 다시 맞추게 합니다.', 해: '가까운 듯 엇갈려 말로 풀어야 하는 사이입니다.', 원진: '끌리면서도 서운함이 남기 쉬운 사이입니다.',
  삼합: '세 자리가 모여 한 기운으로 크게 묶입니다.', 반합: '두 자리가 한 기운 쪽으로 기웁니다.', 방합: '같은 계절의 세 자리가 모였습니다.'
};
const HARMONY = new Set(['천간합', '육합', '삼합', '반합', '방합']);
export function relationsBetween(list) { // [{pillar, idx}]
  const out = [];
  const push = (type, ms, stem, element) => {
    const S = stem ? STEMS : BRANCHES, K = stem ? STEMS_KO : BRANCHES_KO, n = stem ? 10 : 12;
    out.push({
      type, kind: HARMONY.has(type) ? 'harmony' : 'tension', part: stem ? 'stem' : 'branch', members: ms.map(m => ({ pillar: m.pillar, char: S[m.idx % n], charKo: K[m.idx % n] })),
      chars: ms.map(m => S[m.idx % n]).join(''), charsKo: ms.map(m => K[m.idx % n]).join(''), element: element || null,
      adjacent: ms.length === 2 && Math.abs(PILLARS.indexOf(ms[0].pillar) - PILLARS.indexOf(ms[1].pillar)) === 1, text: MEANING[type]
    });
  };
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    for (const type in PAIRS) {
      const stem = type.startsWith('천간'), n = stem ? 10 : 12, x = a.idx % n, y = b.idx % n, k = Math.min(x, y) + ',' + Math.max(x, y);
      if (k in PAIRS[type]) push(type, [a, b], stem, PAIRS[type][k]);
    }
  }
  const pick = set => { const ms = set.map(b => list.filter(p => p.idx % 12 === b)); return ms; };
  for (const [el, set] of TRIOS) {
    const ms = pick(set);
    if (ms.every(m => m.length)) push('삼합', ms.map(m => m[0]), false, el);
    else if (ms[1].length) for (const side of [0, 2]) for (const m of ms[side]) for (const c of ms[1]) push('반합', [m, c].sort((a, b) => list.indexOf(a) - list.indexOf(b)), false, el);
  }
  for (const [el, set] of SEASONS) { const ms = pick(set); if (ms.every(m => m.length)) push('방합', ms.map(m => m[0]), false, el); }
  return out;
}

export function voidBranches(dayIdx) { const x = Math.floor(dayIdx / 10); return [mod(10 - 2 * x, 12), mod(11 - 2 * x, 12)]; }

// ── 신살 ── 삼합 무리 번호: 申子辰 0, 巳酉丑 1, 寅午戌 2, 亥卯未 3
const trio = b => [0, 1, 2, 3][mod(b, 4)];
const NOBLE = [[1, 7], [0, 8], [11, 9], [11, 9], [1, 7], [0, 8], [1, 7], [2, 6], [5, 3], [5, 3]];
const SCHOLAR = [5, 6, 8, 9, 8, 9, 11, 0, 2, 3], LU = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0], CART = [4, 5, 7, 8, 7, 8, 10, 11, 1, 2];
const BLADE = { 0: 3, 2: 6, 4: 6, 6: 9, 8: 0 };
export const HORSE = [2, 11, 8, 5], PEACH = [9, 6, 3, 0], CANOPY = [4, 1, 10, 7], MOON_VIRTUE = [8, 6, 2, 0];
export const HEAVEN = { 2: ['s', 3], 3: ['b', 8], 4: ['s', 8], 5: ['s', 7], 6: ['b', 11], 7: ['s', 0], 8: ['s', 9], 9: ['b', 2], 10: ['s', 2], 11: ['s', 1], 0: ['b', 5], 1: ['s', 6] };
const STAR_TEXT = {
  천을귀인: '막힐 때 도와줄 사람을 떠올리기 좋은 표시로 읽습니다.', 문창귀인: '읽고 쓰고 정리하는 일과 잘 맞는 표시로 읽습니다.', 건록: '제 손으로 벌어 제 몫을 챙기는 자리로 읽습니다.',
  금여: '몸가짐과 살림을 곱게 꾸리는 표시로 읽습니다.', 양인: '밀어붙이는 힘이 세니 쓰는 때를 가리라는 표시로 읽습니다.', 역마: '자리를 옮기며 풀리는 일이 많은 표시로 읽습니다.', 도화: '사람 눈길을 끄는 표시로 읽습니다.',
  화개: '혼자 파고드는 시간이 필요한 표시로 읽습니다.', 천덕귀인: '모난 일을 둥글게 넘기는 표시로 읽습니다.', 월덕귀인: '주변 인심을 얻는 표시로 읽습니다.', 괴강: '맺고 끊음이 또렷한 날로 읽습니다.', 백호: '한번 붙으면 기세가 센 자리로 읽습니다.'
};
export function starsOf(idx) {
  const out = [], day = idx.day % 10, list = PILLARS.filter(p => idx[p] != null);
  const add = (name, pillar, part, from) => { const o = out.find(s => s.name === name && s.pillar === pillar && s.part === part); if (o) { if (!o.from.includes(from)) o.from.push(from); return; } const n = part === 'stem' ? 10 : 12; out.push({ name, pillar, part, char: (part === 'stem' ? STEMS : BRANCHES)[idx[pillar] % n], charKo: (part === 'stem' ? STEMS_KO : BRANCHES_KO)[idx[pillar] % n], from: [from], text: STAR_TEXT[name] }); };
  const mb = idx.month % 12, [hk, hv] = HEAVEN[mb];
  for (const p of list) {
    const b = idx[p] % 12, s = idx[p] % 10;
    if (NOBLE[day].includes(b)) add('천을귀인', p, 'branch', '일간');
    if (SCHOLAR[day] === b) add('문창귀인', p, 'branch', '일간');
    if (LU[day] === b) add('건록', p, 'branch', '일간');
    if (CART[day] === b) add('금여', p, 'branch', '일간');
    if (BLADE[day] === b) add('양인', p, 'branch', '일간');
    for (const [src, name] of [['day', '일지'], ['year', '년지']]) {
      if (src === p) { if (CANOPY[trio(idx[src] % 12)] !== b) continue; }
      const t = trio(idx[src] % 12);
      if (HORSE[t] === b) add('역마', p, 'branch', name);
      if (PEACH[t] === b) add('도화', p, 'branch', name);
      if (CANOPY[t] === b) add('화개', p, 'branch', name);
    }
    if (hk === 's' ? s === hv : b === hv) add('천덕귀인', p, hk === 's' ? 'stem' : 'branch', '월지');
    if (s === MOON_VIRTUE[trio(mb)]) add('월덕귀인', p, 'stem', '월지');
    if (['甲辰', '乙未', '丙戌', '丁丑', '戊辰', '壬戌', '癸丑'].includes(STEMS[s] + BRANCHES[b])) add('백호', p, 'branch', '간지');
  }
  if (['庚辰', '庚戌', '壬辰', '壬戌'].includes(STEMS[day] + BRANCHES[idx.day % 12])) add('괴강', 'day', 'branch', '일주');
  return out;
}
