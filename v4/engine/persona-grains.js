// 네 글자 아래 스무 결, 기질 넷과 성품 셋 아래 세부 결의 표와 셈.
// 결마다 묻는 물음(scenes-quick.js)과 길 위의 근거(persona-facets.js의 표시)를 따로 모아 결 하나씩 읽는다.
// 묶음의 값으로 결을 채우지 않는다. 그래야 네 글자와 반대로 나온 결이 보인다. 방법과 측정은 docs/persona-grains.md.
import { FACETS } from './persona-facets.js';

const side = (name, draft) => ({ name, ...(draft ? { draft: true } : {}) });
// from: 길 위의 근거로 삼는 결 표시(축.표시). 앞에 -가 있으면 양쪽이 뒤집힌 것이다. picks: 그 가운데 일부만 쓸 때. well: 두 번씩 묻던 우물의 결
// draft: 이름이 아직 자리표다. 글은 docs/persona-grains-text.md의 요청에 따라 따로 받는다
const g = (id, plus, minus, { from = [], plusPicks = '', minusPicks = '', well = null, draft = false } = {}) => {
  const dim = id.split('.')[0];
  return { id, of: dim, plus: side(plus, draft), minus: side(minus, draft), draft, from, plusPicks: words(plusPicks), minusPicks: words(minusPicks), well };
};
const words = (s) => s.trim().split(/\s+/).filter(Boolean);
const TODO = { draft: true };

export const GRAINS = Object.freeze([
  g('EI.start', '먼저 말 걸기', '말없이 지켜보기', { from: ['EI.talk'], well: 'born:shy' }),
  g('EI.open', '속을 바로 꺼내기', '속에 두고 고르기', { from: ['EI.open'] }),
  g('EI.circle', '여럿을 불러 모으기', '한둘과 깊이 있기', { from: ['EI.gather'] }),
  g('EI.join', '앞에 나서 판을 열기', '뒤에서 조용히 거들기', { from: ['EI.stage'] }),
  g('EI.lively', '북적이는 데서 기운 차리기', '혼자 있으며 기운 차리기', { from: ['EI.refill'] }),

  g('SN.see', '눈앞을 꼼꼼히 살피기', '안 보이는 데를 그려 보기', { from: ['SN.look'] }),
  g('SN.real', '있던 그대로에서 찾기', '아직 없는 것을 지어 보기', { ...TODO, from: ['SN.known', 'SN.tell'] }),
  g('SN.use', '쓸 데부터 따지기', '생각 자체를 즐기기', TODO),
  g('SN.learn', '하나씩 짚어 가기', '전체 그림부터 보기', { from: ['SN.step'] }),
  g('SN.keep', '있는 것을 손보기', '전혀 다르게 바꿔 보기', { from: ['SN.mend', '-newness.way'] }),

  g('TF.head', '까닭부터 짚기', '마음부터 헤아리기', { from: ['TF.why', 'TF.pick'] }),
  g('TF.even', '같은 잣대로 나누기', '형편을 보아 맞추기', { from: ['TF.fair'] }),
  g('TF.ask', '따질 것은 말로 하기', '다칠 말은 삼키기', { from: ['TF.say'] }),
  g('TF.flaw', '모자란 데부터 보기', '좋은 데부터 보기', TODO),
  g('TF.firm', '정한 대로 밀고 가기', '다치지 않게 굽히기', TODO),

  g('JP.order', '가지런히 두기', '어질러 두고 지내기', { ...TODO, from: ['JP.tidy'] }),
  g('JP.ahead', '앞날을 정해 두기', '앞날을 열어 두기', { ...TODO, from: ['JP.close', 'JP.ready'] }),
  g('JP.early', '일찌감치 시작하기', '막판에 힘내기', TODO),
  g('JP.day', '하루를 짜 두고 지내기', '그날그날 정하기', { ...TODO,
    plusPicks: 'market:last_day/list bridge:sleepless/tomorrow inn:first_room/list inn:early/route inn:missed_train/replan stairs:day_off/memo stairs:empty_weekend/list flood:early_wake/three',
    minusPicks: 'market_errands/smell market_price/other stairs_side/cloud inn:early/free inn:missed_train/wander stairs:day_off/nothing stairs:empty_weekend/flow ferry:dusk_walk/turn' }),
  g('JP.step', '일의 차례부터 세우기', '하면서 차례를 찾기', { ...TODO,
    plusPicks: 'market_errands/order stairs_pace/count flood_loads/order flood_song/parts star_map/pace bridge:exam/plan stairs:worn/calendar ferry:double/split flood:nursing/chart',
    minusPicks: 'bridge_dare/jump bridge:exam/mood ferry:double/day' }),

  // 기질 넷
  g('newness.thrill', '처음인 것에 들뜨기', '아는 데서 편하기', { ...TODO, from: ['newness.place', 'newness.taste'] }),
  g('newness.quick', '그 자리에서 정하기', '오래 재고 정하기', TODO),
  g('newness.spend', '쓸 때 쓰기', '아껴 두기', { well: 'born:spend' }),
  g('risk.worry', '닥치면 생각하기', '미리 걱정해 두기', { well: 'born:worry' }),
  g('risk.unsure', '발부터 내딛기', '발밑부터 살피기', { from: ['risk.step', 'risk.bet', 'risk.face'] }),
  g('risk.tire', '한참 뒤에야 닳기', '금세 닳아 채우기', { well: 'born:stamina' }),
  g('warmth.move', '남의 일에 금세 뭉클하기', '한발 떨어져 덤덤히 보기', { ...TODO, from: ['warmth.notice'] }),
  g('warmth.near', '정을 길게 나누기', '짧게 맺고 돌아서기', { from: ['warmth.linger'] }),
  g('warmth.praise', '칭찬에 힘이 나기', '칭찬에 덤덤하기', { well: 'born:praise' }),
  g('endure.hold', '붙들고 끝을 보기', '놓을 때를 고르기', { ...TODO, from: ['endure.finish', 'endure.pace', 'endure.hold'] }),
  g('endure.climb', '한 칸 더 올라가 보기', '지금 자리에 흡족하기', TODO),
  g('endure.polish', '한 번 더 고치기', '이만하면 됐다 하기', { well: 'born:polish' }),

  // 성품 셋
  g('steer.share', '내 몫부터 보기', '형편부터 보기', { well: 'raised:share' }),
  g('steer.own', '내 기준부터 적기', '여러 말을 듣고 정하기', { from: ['steer.own'] }),
  g('steer.solve', '직접 해결해 보기', '아는 사람에게 묻기', { from: ['steer.solve'] }),
  g('steer.self', '모자란 대로 두기', '고쳐서 데려가기', { well: 'raised:self' }),
  g('together.differ', '다른 대로 두기', '맞춰 보려 하기', { well: 'raised:differ' }),
  g('together.help', '작은 것으로 챙기기', '제 몫은 제게 맡기기', { from: ['warmth.care'] }),
  g('together.forgive', '흘려보내기', '오래 기억하기', { well: 'raised:forgive' }),
  g('together.fair', '손해여도 지킬 것은 지키기', '형편껏 내 몫도 챙기기', TODO),
  g('beyond.absorb', '시간을 잊기', '틈틈이 둘러보기', { well: 'raised:absorb' }),
  g('beyond.awe', '멈춰 서서 잠기기', '보고 걸음 옮기기', { well: 'raised:awe', from: ['beyond.far'] }),
].map(Object.freeze));

/** 다른 묶음에서도 말하지만 하나뿐인 결. 따로 묻지 않고, 따로 있는 척하지도 않는다. flip이면 양쪽이 뒤집힌다. */
export const SHARED = Object.freeze([
  { of: 'newness', grain: 'SN.keep', flip: true }, // 정해진 틀을 벗어남
  { of: 'risk', grain: 'EI.start', flip: false }, // 낯가림
  { of: 'warmth', grain: 'EI.open', flip: false }, // 속을 터놓음
  { of: 'endure', grain: 'JP.early', flip: false }, // 바로 손대기
  { of: 'together', grain: 'TF.head', flip: true }, // 다른 사람의 마음을 헤아림
].map(Object.freeze));
/** 묶음 하나를 이루는 결 [{ id, sign }]. 빌려 온 결까지 */
export const membersOf = (dim) => [...GRAINS.filter((x) => x.of === dim).map((x) => ({ id: x.id, sign: 1 })), ...SHARED.filter((x) => x.of === dim).map((x) => ({ id: x.grain, sign: x.flip ? -1 : 1 }))];

export const BUNDLES = Object.freeze({
  axis: Object.freeze(['EI', 'SN', 'TF', 'JP']),
  temperament: Object.freeze(['newness', 'risk', 'warmth', 'endure']),
  character: Object.freeze(['steer', 'together', 'beyond']),
});
export const bundleOf = (dim) => Object.keys(BUNDLES).find((k) => BUNDLES[k].includes(dim));

// 길 위의 선택 하나가 어느 결의 어느 쪽인가. 「장면/선택」 또는 「고장:질문/답」 → [{ grain, sign }]
const signs = new Map();
for (const x of GRAINS) {
  const put = (pick, sign) => { const list = signs.get(pick) ?? []; if (!list.some((y) => y.grain === x.id)) signs.set(pick, [...list, { grain: x.id, sign }]); };
  for (const p of x.plusPicks) put(p, 1);
  for (const p of x.minusPicks) put(p, -1);
}
/** 결 표시마다 어느 쪽인지는 가중치의 부호를 따르므로 엔진이 부호를 넘겨 채운다. signOf(축, 선택) → 수 */
export function roadSigns(signOf) {
  const out = new Map([...signs].map(([k, v]) => [k, [...v]]));
  for (const x of GRAINS) for (const ref of x.from) {
    const flip = ref.startsWith('-') ? -1 : 1;
    const [dim, facet] = ref.replace('-', '').split('.');
    for (const pick of FACETS[dim].find((f) => f.id === facet).picks) {
      const list = out.get(pick) ?? [];
      if (list.some((y) => y.grain === x.id)) continue;
      out.set(pick, [...list, { grain: x.id, sign: flip * Math.sign(signOf(dim, pick)) }]);
    }
  }
  return out;
}

// ── 셈. 결마다 -2~2의 눈금에서 그대로 더한다. 폭은 이 사람의 모든 결에서 함께 정한다:
// 아무렇게나 고른 사람은 작은 폭이 이겨 모든 결이 0으로 모인다
const STEPS = Array.from({ length: 41 }, (_, i) => (i - 20) / 10);
const priors = new Map();
const priorOf = (sd) => {
  if (!priors.has(sd)) { const p = STEPS.map((x) => Math.exp(-x * x / (2 * sd * sd))); const t = p.reduce((a, b) => a + b); priors.set(sd, p.map((v) => v / t)); }
  return priors.get(sd);
};

/** answers: [{ grain, options:[답마다 이 결의 값], index, share }] → { 결: { mean, sd, sure, up } } */
export function readGrains(answers, { gain, spreads, margin }) {
  const logs = new Map(GRAINS.map((x) => [x.id, STEPS.map(() => 0)]));
  for (const { grain, options, index, share } of answers) {
    const own = logs.get(grain);
    STEPS.forEach((z, i) => { let sum = 0; for (const w of options) sum += Math.exp(gain * (w - options[index]) * z); own[i] -= share * Math.log(sum); });
  }
  const like = [...logs].map(([id, own]) => { const top = Math.max(...own); return [id, own.map((v) => Math.exp(v - top))]; });
  const parts = like.map(([, L]) => spreads.map((sd) => { const p = priorOf(sd); return L.reduce((s, v, i) => s + v * p[i], 0); }));
  const weight = spreads.map((_, s) => parts.reduce((sum, p) => sum + Math.log(p[s]), 0));
  const top = Math.max(...weight);
  const share = weight.map((v) => Math.exp(v - top));
  const all = share.reduce((a, b) => a + b);
  return Object.fromEntries(like.map(([id, L], k) => {
    let mean = 0; let square = 0; let plus = 0; let minus = 0;
    STEPS.forEach((z, i) => {
      const p = spreads.reduce((sum, sd, s) => sum + (share[s] / all) * priorOf(sd)[i] * L[i] / parts[k][s], 0);
      mean += p * z; square += p * z * z;
      if (z > margin) plus += p; else if (z < -margin) minus += p;
    });
    return [id, { mean, sd: Math.sqrt(Math.max(0, square - mean * mean)), sure: Math.max(plus, minus), up: plus > minus, like: L }];
  }));
}

/** 이 결이 글자와 반대쪽일 가능성. 결은 대개 글자를 따라간다고 여기고(follow만큼, 폭은 stray) 답을 다시 본다. */
export function opposite(like, letter, { follow, stray }, { margin }) {
  let all = 0; let away = 0;
  STEPS.forEach((z, i) => { const p = like[i] * Math.exp(-((z - follow * letter) ** 2) / (2 * stray * stray)); all += p; if (z * Math.sign(letter) < -margin) away += p; });
  return away / all;
}
