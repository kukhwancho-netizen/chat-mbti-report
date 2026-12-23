// 임시 사주 자료 (E3). 진짜 엔진(v4/engine/saju.js)이 없을 때만 쓴다.
// 절기는 날짜 어림(입춘 2월 4일 등)이고 음력 변환은 하지 않는다. 정확하다고 쓰지 않는다.
const STEMS = '甲乙丙丁戊己庚辛壬癸', STEMS_KO = '갑을병정무기경신임계';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥', BRANCHES_KO = '자축인묘진사오미신유술해';
const STEM_EL = ['wood', 'wood', 'fire', 'fire', 'earth', 'earth', 'metal', 'metal', 'water', 'water'];
const BRANCH_EL = ['water', 'earth', 'wood', 'wood', 'earth', 'fire', 'fire', 'earth', 'metal', 'metal', 'earth', 'water'];
const EL_KO = { wood: '나무', fire: '불', earth: '흙', metal: '쇠', water: '물' };
const ORDER = ['wood', 'fire', 'earth', 'metal', 'water'];
const TERM_DAY = [6, 4, 6, 5, 6, 6, 7, 8, 8, 8, 7, 7]; // 1월 소한 … 12월 대설 (어림)

function jdn(y, m, d) {
  const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}
function validDate(y, m, d) {
  const t = new Date(Date.UTC(2000, 0, 1)); t.setUTCFullYear(y, m - 1, d);
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
function tenGod(dayStem, stem) {
  const de = ORDER.indexOf(STEM_EL[dayStem]), e = ORDER.indexOf(STEM_EL[stem]);
  const same = (dayStem % 2) === (stem % 2), rel = (e - de + 5) % 5;
  return [['비견', '겁재'], ['식신', '상관'], ['편재', '정재'], ['편관', '정관'], ['편인', '정인']][rel][same ? 0 : 1];
}
function pillar(s, b, dayStem, isDay) {
  return { stem: STEMS[s], branch: BRANCHES[b], stemKo: STEMS_KO[s], branchKo: BRANCHES_KO[b], element: STEM_EL[s],
    branchElement: BRANCH_EL[b], tenGod: isDay ? '일간' : tenGod(dayStem, s), hiddenStems: [], lifeStage: '' };
}

export function computeSaju(input) {
  const { calendar = 'solar', leapMonth = false, year, month, day, hour = null, minute = 0, gender = 'F', longitude = null } = input || {};
  if (![year, month, day].every(Number.isInteger)) return { ok: false, code: 'invalid_date', message: '날짜가 비어 있습니다.' };
  if (year < 1900 || year > 2100) return { ok: false, code: 'out_of_range', message: '1900년부터 2100년까지만 셉니다.' };
  if (calendar === 'lunar' && leapMonth) return { ok: false, code: 'data_missing', message: '임시 자료는 윤달을 세지 못합니다.' };
  if (!validDate(year, month, day) || (calendar === 'lunar' && day > 30)) return { ok: false, code: 'invalid_date', message: '달력에 없는 날입니다.' };
  let h = hour, mi = minute; const notes = [];
  if (h != null && longitude != null) {
    const shift = Math.round((longitude - 135) * 4); let t = h * 60 + mi + shift;
    notes.push(`태어난 곳의 해 위치에 맞춰 ${Math.abs(shift)}분 ${shift < 0 ? '늦췄습니다' : '당겼습니다'}.`);
    t = (t + 1440) % 1440; h = Math.floor(t / 60); mi = t % 60;
  }
  const afterTerm = day >= TERM_DAY[month - 1];
  const sajuYear = (month < 2 || (month === 2 && !afterTerm)) ? year - 1 : year;
  const ys = ((sajuYear - 4) % 10 + 10) % 10, yb = ((sajuYear - 4) % 12 + 12) % 12;
  const mIdx = ((afterTerm ? month : month - 1) + 10) % 12; // 寅월=0
  const mb = (mIdx + 2) % 12, ms = ((ys % 5) * 2 + 2 + mIdx) % 10;
  const dn = jdn(year, month, day) + (h === 23 ? 1 : 0);
  const ds = (dn + 49) % 10, db = (dn + 49) % 12;
  const pillars = { year: pillar(ys, yb, ds), month: pillar(ms, mb, ds), day: pillar(ds, db, ds, true), hour: null };
  if (h != null) { const hb = Math.floor((h + 1) / 2) % 12; pillars.hour = pillar(((ds % 5) * 2 + hb) % 10, hb, ds); }
  const elements = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  for (const p of Object.values(pillars)) if (p) { elements[p.element]++; elements[p.branchElement]++; }
  const dm = STEM_EL[ds], di = ORDER.indexOf(dm);
  const support = elements[dm] + elements[ORDER[(di + 4) % 5]], total = Object.values(elements).reduce((a, b) => a + b, 0);
  const score = Math.round((support / total) * 100);
  const weakest = ORDER.slice().sort((a, b) => elements[a] - elements[b])[0];
  const uncertainty = ['임시 자료로 셈했습니다. 절기는 날짜 어림입니다.'];
  if (calendar === 'lunar') uncertainty.push('임시 자료는 음력을 양력으로 바꾸지 못해 적힌 날짜 그대로 셈했습니다.');
  if (h == null) uncertainty.push('태어난 시각을 몰라 시주(두 글자)는 비워 두었습니다.');
  const cur = new Date().getFullYear();
  return { ok: true, stub: true, input: { ...input },
    method: { termSource: '임시 어림', termErrorSec: 86400, dayBoundary: '23', trueSolarTime: longitude != null, timeZone: 'Asia/Seoul', utcOffset: 9, dst: false,
      lines: ['임시 자료입니다. 절기는 해마다 같은 날짜로 어림했습니다.', '밤 11시부터 다음 날로 넘겨 셈했습니다.', longitude != null ? '태어난 곳의 경도로 시각을 고쳤습니다.' : '태어난 곳을 몰라 한국 표준시 그대로 셈했습니다.'] },
    solarDate: { year, month, day }, lunarDate: null,
    usedClock: { kst: hour == null ? null : `${hour}:${String(minute).padStart(2, '0')}`, corrected: h == null ? null : `${h}:${String(mi).padStart(2, '0')}`, notes },
    pillars, elements, dayMaster: { stem: STEMS[ds], stemKo: STEMS_KO[ds], element: dm },
    strength: { score, label: score >= 50 ? '기운이 넉넉한 편' : '기운을 아껴 쓰는 편', reasons: [`${EL_KO[dm]} 기운과 그것을 돕는 기운이 여덟 글자 가운데 ${support}자리입니다.`] },
    favorable: [{ element: weakest, reason: `${EL_KO[weakest]} 기운이 가장 적어 채우면 고르게 됩니다.` }],
    interactions: [], stars: [], gongmang: [],
    luck: { direction: ((ys % 2 === 0) === (gender === 'M')) ? 'forward' : 'backward', startAge: 4, cycles: [] },
    years: [{ year: cur, stem: STEMS[((cur - 4) % 10 + 10) % 10], branch: BRANCHES[((cur - 4) % 12 + 12) % 12] }],
    uncertainty, alternatives: [] };
}

export function readSaju(r, { year } = {}) {
  if (!r || !r.ok) return { headline: '', sections: [] };
  const dm = r.dayMaster, top = ORDER.slice().sort((a, b) => r.elements[b] - r.elements[a])[0];
  const HEAD = { wood: '곧게 뻗으려는 나무의 기운', fire: '밝게 드러나려는 불의 기운', earth: '받아 주고 품는 흙의 기운', metal: '가려내고 다듬는 쇠의 기운', water: '스며들고 흘러가는 물의 기운' };
  return { headline: `${dm.stemKo}(${dm.stem}), ${HEAD[dm.element]}을 지고 났구먼.`,
    sections: [
      { id: 'core', title: '바탕', text: `태어난 날의 글자는 ${dm.stemKo}(${dm.stem})입니다. 옛 풀이에서는 ${HEAD[dm.element]}으로 읽습니다.`, basis: [`일간 ${dm.stem}`] },
      { id: 'balance', title: '다섯 기운', text: `여덟 글자 가운데 ${EL_KO[top]} 기운이 가장 많고, ${r.favorable[0] ? EL_KO[r.favorable[0].element] : ''} 기운이 가장 적습니다.`, basis: ORDER.map(e => `${EL_KO[e]} ${r.elements[e]}`) },
      { id: 'strength', title: '기운의 세기', text: `${r.strength.label}으로 읽습니다. ${r.strength.reasons[0]}`, basis: [`세기 ${r.strength.score}`] },
      { id: 'year', title: `${year || new Date().getFullYear()}년`, text: '임시 자료라 올해 흐름은 진짜 엔진이 붙은 뒤에 보여 드립니다.', basis: [] },
    ] };
}

const STEM_ITEMS = [
  ['pine_branch', '솔가지', 'branch', '#4f7a54', '곧게 자란 솔가지 하나. 굽히지 않는 버릇이 들었구먼.'],
  ['vine', '칡넝쿨', 'rope', '#7d9a5b', '칡넝쿨 한 타래. 돌아서라도 끝내 닿는 힘이지.'],
  ['torch', '횃불', 'torch', '#d9622b', '횃불 한 자루. 멀리서도 네가 온 줄 알겠구나.'],
  ['candle', '촛불', 'candle', '#e89a4f', '촛불 하나. 가까운 것을 오래 비추는 불이야.'],
  ['mountain_stone', '산돌', 'stone', '#9a8466', '묵직한 산돌 하나. 쉽게 흔들리지 않겠구먼.'],
  ['clay_bowl', '질그릇', 'bowl', '#b98f62', '질그릇 하나. 담아 주고 길러 내는 그릇이지.'],
  ['iron_knife', '무쇠칼', 'knife', '#aab2b8', '무쇠칼 한 자루. 끊을 것은 끊는 날이 섰어.'],
  ['silver_pin', '은비녀', 'pin', '#d8dde0', '은비녀 하나. 작아도 빛을 잃지 않는 것이야.'],
  ['gourd_water', '강물 한 박', 'gourd', '#3f6f8f', '강물을 한 박 떴네. 멈추지 않고 흘러가겠구먼.'],
  ['dew_bottle', '이슬 병', 'bottle', '#7fb0c4', '이슬을 모은 병. 스며들어 적시는 물이지.'],
];
const BRANCH_ITEMS = [
  ['night_bell', '밤 방울', 'bell', '#49698a', '한밤의 방울. 고요할 때 더 잘 들리지.'],
  ['ox_bell', '워낭', 'bell', '#a98a5a', '워낭 하나. 느려도 밭 끝까지 가는 소리야.'],
  ['sprout', '새순', 'sprout', '#6fa35c', '갓 돋은 새순. 먼저 나서는 기운이구먼.'],
  ['flower', '봄꽃', 'flower', '#e7a6b0', '봄꽃 한 송이. 부드러워도 제때 피는 것이야.'],
  ['cloud_fan', '구름 부채', 'fan', '#c0a878', '구름을 부르는 부채. 판을 크게 벌이겠구나.'],
  ['ember', '불씨 단지', 'pot', '#cf5a36', '불씨 단지. 속에 품은 불이 쉬 꺼지지 않아.'],
  ['sun_mirror', '볕 거울', 'mirror', '#f0b04a', '한낮 볕을 담은 거울. 숨기는 게 없구먼.'],
  ['grain_pouch', '씨앗 주머니', 'pouch', '#c9a56b', '씨앗 주머니. 거두고 나누는 손이지.'],
  ['whetstone', '숫돌', 'stone', '#9fa7a6', '숫돌 하나. 쓸수록 날이 서는 재주야.'],
  ['brass_bowl', '놋그릇', 'bowl', '#d2b45c', '놋그릇 하나. 닦을수록 빛나는 것이지.'],
  ['key', '곳간 열쇠', 'key', '#8d7a5e', '곳간 열쇠. 지킬 것을 지키는 마음이구먼.'],
  ['shell', '조개껍데기', 'shell', '#6c8fa8', '바다에서 온 조개껍데기. 깊은 데를 아는 것이야.'],
];
export function packBundle(r) {
  if (!r || !r.ok) return [];
  const out = [];
  for (const k of ['year', 'month', 'day', 'hour']) {
    const p = r.pillars[k]; if (!p) continue;
    const s = STEM_ITEMS[STEMS.indexOf(p.stem)], b = BRANCH_ITEMS[BRANCHES.indexOf(p.branch)];
    out.push({ pillar: k, part: 'stem', char: p.stem, charKo: p.stemKo, element: p.element, item: { key: s[0], name: s[1], shape: s[2], color: s[3] }, line: s[4] });
    out.push({ pillar: k, part: 'branch', char: p.branch, charKo: p.branchKo, element: p.branchElement, item: { key: b[0], name: b[1], shape: b[2], color: b[3] }, line: b[4] });
  }
  return out;
}

// 기억을 듣기 전에 먼저 짚는 시기(임시). 기억을 인자로 받지 않는다. 짚는 햇수의 합은 산 세월의 1/3을 넘지 않는다.
const THEMES = [['move', '자리가 바뀌는 기운'], ['bond', '사람이 드는 기운'], ['turn', '길이 꺾이는 기운'], ['illness', '몸을 살펴야 하는 기운'], ['win', '애쓴 것이 드러나는 기운'], ['parting', '멀어지는 기운']];
export function forecastPeriods(r, { untilAge = 30 } = {}) {
  if (!r || !r.ok) return [];
  const ds = STEMS.indexOf(r.pillars.day.stem), db = BRANCHES.indexOf(r.pillars.day.branch), ys = STEMS.indexOf(r.pillars.year.stem), y0 = r.solarDate.year;
  const cand = [[3 + (ds % 5), 2, ds], [10 + (db % 6), 2, db], [19 + (ys % 7), 3, ys + db], [31 + (ds + db) % 8, 3, ds + ys], [44 + (db % 9), 3, db + 1], [57 + (ys % 9), 3, ys + 2]];
  const out = []; let sum = 0;
  for (const [a, len, k] of cand) { const b = a + len - 1; if (b > untilAge || sum + len > untilAge / 3) continue; sum += len; const th = THEMES[k % THEMES.length];
    out.push({ id: 'p' + a, ageFrom: a, ageTo: b, yearFrom: y0 + a, yearTo: y0 + b, theme: th[0], line: `${a}살에서 ${b}살 사이, ${th[1]}이 들었다.`, basis: ['임시 자료: 일주와 연주의 글자 순번으로 어림'] }); }
  return out;
}
export function comparePeriods(forecast, memories, { untilAge = 30 } = {}) {
  const all = Array.isArray(memories) ? memories.filter(m => m && Number.isFinite(m.ageFrom)) : [], ev = all.filter(m => m.kind !== 'none');
  const touch = (f, m) => f.ageFrom <= m.ageTo && f.ageTo >= m.ageFrom, items = [];
  let hits = 0, misses = 0, unforeseen = 0, len = 0;
  for (const f of forecast) { len += f.ageTo - f.ageFrom + 1; const met = ev.filter(m => touch(f, m)), base = { forecastId: f.id, ageFrom: f.ageFrom, ageTo: f.ageTo, theme: f.theme };
    if (met.length) { hits++; items.push({ type: 'hit', ...base, memories: met, line: '짚은 시기와 들려준 기억이 겹쳤습니다.' }); }
    else if (!all.some(m => touch(f, m))) items.push({ type: 'unknown', ...base, memories: [], line: '이 무렵 이야기는 듣지 못해 견주지 않았습니다.' });
    else { misses++; items.push({ type: 'miss', ...base, memories: [], line: '짚었지만 큰일로 꼽은 기억이 없습니다.' }); } }
  for (const m of ev) if (!forecast.some(f => touch(f, m))) { unforeseen++; items.push({ type: 'unforeseen', ageFrom: m.ageFrom, ageTo: m.ageTo, memories: [m], line: '큰일이 있었지만 미리 짚지 못했습니다.' }); }
  items.sort((a, b) => a.ageFrom - b.ageFrom);
  const enough = all.length >= 3, chance = enough ? Math.min(1, len / Math.max(1, untilAge - 3)) : null;
  const text = !all.length ? '들려준 기억이 없어 견주지 않았습니다.' : !enough ? `기억 ${all.length}가지로는 견주기에 모자랍니다. 겹친 곳 ${hits}, 빗나간 곳 ${misses}, 짚지 못한 일 ${unforeseen}만 적어 둡니다.` : `겹친 곳 ${hits}, 빗나간 곳 ${misses}, 짚지 못한 일 ${unforeseen}. 아무 데나 짚어도 열 번에 ${Math.max(1, Math.round(chance * 10))}번쯤은 이만큼 겹칩니다.`;
  return { items, hits, misses, unforeseen, compared: all.length, enough, chance, text };
}
