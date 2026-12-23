// 「할 때마다 다른 길」(회차)을 재는 도구. 엔진을 그대로 불러 가상의 응답자를 걷게 한다.
// 실행: node v4/tests/round_measure.mjs [사람 수=60] [회차 수=12] [묶음=steady:mixed,exact:mixed,steady:clear,exact:clear,other,why]   (보고에 적는 숫자. 묶음 하나에 1~2분)
// tests/round.test.mjs가 여기의 목록과 함수를 불러 쓴다. 가상의 응답자는 실제 사람이 아니다. 아래 숫자는 「이런 규칙으로 답하는 사람이라면」이라는 뜻일 뿐이다.
import { fileURLToPath } from 'node:url';
import * as P from '../engine/persona.js';
import { CONFIG, AXIS_KEYS, TRAIT_KEYS } from '../engine/persona.js';
import { PLANS, WEIGHTS, SCENE_BY_ID, REGIONS } from '../engine/scenes.js';
import { GRAINS } from '../engine/persona-grains.js';
import { nameParts } from '../engine/fusion.js';
import { computeSaju } from '../engine/saju.js';
import { mix32, roadSeed } from '../game/round.js';

export const DIMS = [...AXIS_KEYS, ...TRAIT_KEYS];
export const ROADS = { short: PLANS.short, full: PLANS.full, deep: PLANS.deepLetters }; // 지름길, 긴 길, 깊은 길(성향 스무 결 도막)
export const ROAD_KO = { short: '지름길', full: '긴 길', deep: '깊은 길', deepNature: '깊은 길(기질과 성품 도막)' };
const NOW = 2026; // 나이를 세는 해는 고정한다(시계를 읽지 않는다)

// ── 고정 목록: 태어난 날, 회차 ──
/** 태어난 날 n개(1950~2020, 시각 모름이 넷에 하나). 늘 같은 목록이다. */
export const births = (n) => Array.from({ length: n }, (_, i) => ({ calendar: 'solar', year: 1950 + (i * 37) % 71, month: 1 + (i * 5) % 12, day: 1 + (i * 11) % 28, hour: (i * 7) % 24, minute: 0, timeUnknown: i % 4 === 3, gender: i % 2 ? 'M' : 'F' }));
/** 0이 아닌 회차 n개. 늘 같은 목록이다. */
export const rounds = (n, from = 0) => Array.from({ length: n }, (_, i) => (Math.imul(from + i + 1, 2654435761) >>> 0) || 1);
export const ageOf = (b) => NOW - b.year;
const sajuCache = new Map();
export const sajuOf = (b) => { const k = JSON.stringify(b); if (!sajuCache.has(k)) sajuCache.set(k, computeSaju({ calendar: 'solar', leapMonth: false, year: b.year, month: b.month, day: b.day, hour: b.timeUnknown ? null : b.hour, minute: b.timeUnknown ? null : b.minute, gender: b.gender, longitude: null, timeZone: 'Asia/Seoul', options: { dayBoundary: '23', trueSolarTime: false } })); return sajuCache.get(k); };

// ── 이름에서 나오는 고정 난수(시계도 Math.random도 쓰지 않는다) ──
const h32 = (...parts) => { let h = 2166136261; for (const ch of parts.join('|')) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return mix32(h >>> 0); };
const u01 = (...parts) => (h32(...parts) + 0.5) / 4294967296;
const gauss = (...parts) => Math.sqrt(-2 * Math.log(u01(...parts, 'a'))) * Math.cos(2 * Math.PI * u01(...parts, 'b'));
const clamp = (x) => Math.max(-1, Math.min(1, x));
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ── 답 버릇 셋 ──
/**
 * 한결같은 응답자. 사람마다 축·갈래 열하나와 결의 값이 정해져 있고, **같은 물음에는 늘 같은 답**을 한다(물음이 놓인 차례나 답이 적힌 차례와 무관).
 * 답을 고르는 규칙은 tests/persona.sim.mjs의 「따로 읽는 사람」과 같다: 엔진의 가중치를 사람마다 다르게 읽고(0.3~1.5배 + 흔들림 0.12), 답마다 까닭 없는 끌림(0.5)이 있고,
 * 열에 하나쯤(12%)은 성향과 상관없이 고른다. 다만 그 흔들림을 사람과 물음에 묶어 얼려 두어, 회차를 바꿔 다시 걸어도 같은 물음의 답은 바뀌지 않는다.
 * kind: clear(열하나가 모두 뚜렷, |값| 0.6~1) · mixed(−1~1 고루. 뚜렷한 것과 흐린 것이 섞임)
 */
export function person(kind, i) {
  const id = `${kind}#${i}`;
  const dims = Object.fromEntries(DIMS.map((d) => [d, kind === 'clear' ? (u01(id, d, 'sign') < 0.5 ? -1 : 1) * (0.6 + 0.4 * u01(id, d)) : 2 * u01(id, d) - 1]));
  const grains = Object.fromEntries(GRAINS.map((g) => [g.id, clamp(0.75 * dims[g.of] + 0.45 * gauss(id, g.id))])); // 결은 묶음에서 조금씩 벗어난다(persona.grains.sim.mjs와 같은 식)
  return { id, kind, dims, grains };
}
export function steady(p, { lapse = 0.12 } = {}) {
  return () => ({ key, options }) => {
    const ids = options.map((o) => o.id).sort();
    if (u01(p.id, key, 'lapse') < lapse) return ids[Math.floor(u01(p.id, key, 'any') * ids.length)];
    const u = ids.map((id) => {
      const w = options.find((o) => o.id === id).weights || {};
      const names = Object.keys(w).some((k) => k in p.grains) ? Object.keys(w) : DIMS; // 짧은 물음은 결 하나만, 그 밖에는 열하나를 모두 본다
      return 0.5 * gauss(p.id, key, id) + CONFIG.gain * names.reduce((sum, k) => sum + ((w[k] ?? 0) * (0.3 + 1.2 * u01(p.id, key, id, k)) + 0.12 * gauss(p.id, key, id, k)) * (p.grains[k] ?? p.dims[k]), 0);
    });
    const top = Math.max(...u), e = u.map((v) => Math.exp(v - top)); let k = u01(p.id, key, 'draw') * e.reduce((a, b) => a + b, 0);
    for (let j = 0; j < e.length; j++) if ((k -= e[j]) <= 0) return ids[j];
    return ids[ids.length - 1];
  };
}
/**
 * 곧이곧대로 읽는 응답자(흔들림이 가장 적은 쪽 끝). 엔진의 가중치를 그대로 읽어 제 값과 가장 맞는 답을 늘 고른다. 까닭 없는 끌림도, 성향과 무관한 답도 없다.
 * 짧은 물음(결 하나를 묻는 것)은 제 결의 값에 가장 가까운 눈금을 고른다.
 */
export function exact(p) {
  return () => ({ key, options }) => {
    const ids = options.map((o) => o.id).sort(), w = (id) => options.find((o) => o.id === id).weights || {};
    const score = (id) => { const ws = w(id), g = Object.keys(ws).find((k) => k in p.grains); return g ? -Math.abs(ws[g] / 0.8 - p.grains[g]) : DIMS.reduce((sum, d) => sum + (ws[d] ?? 0) * p.dims[d], 0); };
    return ids.map((id) => [score(id), id]).reduce((a, b) => (b[0] > a[0] ? b : a))[1];
  };
}
/** 길과 우물은 base대로 답하고 짧은 물음만 아무렇게나 답한다(깊은 길에서 이름의 뒤쪽이 흐려지는 까닭을 볼 때 쓴다). */
export const quickAnyhow = (base, seed) => () => { const pick = base(), r = rng(seed); return (x) => (x.quick ? x.options[Math.floor(r() * x.options.length)].id : pick(x)); };
/** 차례대로: n번째 물음에 (n % 답의 수)번째 답. 화면에 놓인 차례를 따른다. */
export const inOrder = (shift = 0) => () => { let n = shift; return ({ options }) => options[n++ % options.length].id; };
/** 아무렇게나: 고정 씨앗에서 나오는 차례대로 아무 답이나. */
export const anyhow = (seed) => () => { const r = rng(seed); return ({ options }) => options[Math.floor(r() * options.length)].id; };

// ── 걷기 ──
const optionsOf = (scene) => scene.choices.map((c) => ({ id: c.id, weights: { ...WEIGHTS[scene.id][c.id].axes, ...WEIGHTS[scene.id][c.id].traits } }));
/** 한 판을 끝까지 걷는다. seed: 길 씨앗(숫자). habit: 위의 답 버릇. 돌려주는 것: 세션, 결과, 만난 장면, 물은 짧은 물음, 물음=답 목록 */
export function walk({ seed, plan, untilAge = 36, habit }) {
  const pick = habit(); let s = P.createSession({ seed, plan, untilAge });
  const scenes = [], quick = [], asked = [];
  for (let c; (c = P.nextScene(s));) {
    if (c.kind !== 'recall') { const a = pick({ key: c.id, options: optionsOf(c) }); scenes.push({ id: c.id, region: c.region, part: SCENE_BY_ID[c.id].part ?? null }); asked.push(`${c.id}=${a}`); s = P.applyChoice(s, c.id, a); continue; }
    for (let q; (q = P.nextItem(s, c.id));) {
      if (q.kind === 'memory') { s = P.answerItem(s, c.id, q.id, 'skip'); continue; } // 그 무렵의 큰일은 성향에 넣지 않는다
      const key = `${q.home ?? c.id}/${q.id}`, a = pick({ key, options: q.answers, quick: Boolean(q.quick) });
      if (q.quick) quick.push({ id: q.id, grain: q.grain }); asked.push(`${key}=${a}`);
      s = P.answerItem(s, c.id, q.id, a);
    }
  }
  let result = null;
  return { s, scenes, quick, asked, get result() { return result ?? (result = P.result(s)); } }; // 결과는 읽을 때 한 번만 셈한다
}
/** 회차와 태어난 날에서 길 씨앗을 만들어 걷는다(게임과 같은 식: game/round.js의 roadSeed). */
export const walkRound = ({ round, birth, plan, habit }) => walk({ seed: roadSeed(round, birth), plan, untilAge: ageOf(birth), habit });

// ── 한 판에서 읽는 것 ──
/** 네 글자 표기: 뚜렷하면 큰 글자, 옅으면 작은 글자, 모르면 물음표 */
export const shown = (result) => result.letters.map((l) => (l.tier === 'open' ? '?' : l.tier === 'clear' ? l.letter : l.letter.toLowerCase())).join('');
/** 축마다 그 축을 가르는 장면 수(답들의 가중치가 그 축에서 서로 다른 장면) */
export function axisScenes(scenes) {
  const out = Object.fromEntries(AXIS_KEYS.map((d) => [d, 0]));
  for (const { id } of scenes) for (const d of AXIS_KEYS) { const v = Object.values(WEIGHTS[id]).map((w) => w.axes?.[d] ?? 0); if (Math.max(...v) - Math.min(...v) > 0) out[d]++; }
  return out;
}
/** 잰 값만 뽑은 것(눈금, 네 글자, 결). 카드의 글과 소금에 따라 달라지면 안 되는 것들이다. */
export const measured = (result) => JSON.stringify({ type: result.type, letters: result.letters, axes: Object.fromEntries(AXIS_KEYS.map((d) => [d, [result.axes[d].lean, result.axes[d].low, result.axes[d].high, result.axes[d].tier]])), traits: Object.fromEntries(TRAIT_KEYS.map((d) => [d, [result.traits[d].lean, result.traits[d].low, result.traits[d].high, result.traits[d].tier]])), grains: (result.grains?.items ?? []).map((g) => [g.id, g.tier, g.lean, g.side]) });

// ── 재는 것 1: 회차 0(태어난 날 씨앗)과 0이 아닌 회차에서 재기가 같은 정도로 고른가 ──
/** list: [{ round, birth, habit }] → 축별 평균 장면 수, 한 글자를 가르는 장면이 둘 이하인 판의 비율, 결마다 짧은 물음 수의 분포 */
export function balance(plan, list) {
  const sum = Object.fromEntries(AXIS_KEYS.map((d) => [d, 0])), perGrain = {}, perRegion = {}; let thin = 0, least = Infinity, asked = 0;
  for (const one of list) {
    const w = walkRound({ ...one, plan }), n = axisScenes(w.scenes), low = Math.min(...Object.values(n));
    for (const d of AXIS_KEYS) sum[d] += n[d]; if (low <= 2) thin++; least = Math.min(least, low);
    const cnt = {}; for (const q of w.quick) cnt[q.grain] = (cnt[q.grain] ?? 0) + 1;
    if (w.quick.length) { asked += w.quick.length; for (const g of GRAINS.filter((x) => AXIS_KEYS.includes(x.of) === Boolean(plan[0].quick?.letters))) { const k = cnt[g.id] ?? 0; perGrain[k] = (perGrain[k] ?? 0) + 1; } }
    const reg = {}; for (const x of w.scenes) reg[x.region] = (reg[x.region] ?? 0) + 1; const key = REGIONS.map((r) => reg[r.id] ?? 0).join(','); perRegion[key] = (perRegion[key] ?? 0) + 1;
  }
  const total = Object.values(perGrain).reduce((a, b) => a + b, 0);
  return { n: list.length, quickPerWalk: asked / list.length, mean: Object.fromEntries(AXIS_KEYS.map((d) => [d, sum[d] / list.length])), thin: thin / list.length, least, perRegion, grainShare: Object.fromEntries(Object.entries(perGrain).map(([k, v]) => [k, v / total])) };
}

// ── 재는 것 2: 같은 사람이 같은 답 버릇으로 회차만 바꿔 다시 걸으면 무엇이 얼마나 달라지나 ──
/** people: [{ birth, habit }], roundList: 회차 목록. 사람마다 회차를 모두 걷고, 그 사람의 판끼리 둘씩 견준다. */
export function rewalk(plan, people, roundList) {
  const t = { people: people.length, rounds: roundList.length, walks: 0, pairs: 0, clearLetters: 0, clearToOpposite: 0, clearToClearOpposite: 0, pairsFlip: 0, pairsHardFlip: 0, shownDiff: 0, backDiff: 0, blurry: 0, distinct: 0, distinctA: 0, distinctB: 0, regions: 0, sceneSame: 0, sceneSlots: 0, unsureWhy: { noneTold: 0, onlyLeaning: 0 }, clearCount: [0, 0, 0, 0, 0], traitClear: 0 };
  for (const { birth, habit } of people) {
    const saju = sajuOf(birth), runs = roundList.map((round) => { const w = walkRound({ round, birth, plan, habit }), name = nameParts(saju, w.result); return { w, name, shown: shown(w.result), letters: w.result.letters }; });
    for (const r of runs) {
      t.walks++; if (!r.name.sure) { t.blurry++; const told = [...Object.values(r.w.result.axes), ...Object.values(r.w.result.traits)].some((x) => x.tier !== 'open'); t.unsureWhy[told ? 'onlyLeaning' : 'noneTold']++; }
      t.clearCount[r.letters.filter((l) => l.tier === 'clear').length]++; t.traitClear += Object.values(r.w.result.traits).filter((x) => x.tier === 'clear').length;
    }
    for (let a = 0; a < runs.length; a++) for (let b = 0; b < runs.length; b++) {
      if (a === b) continue; const A = runs[a], B = runs[b]; // 앞의 판(A)을 걸은 뒤 다시 걸은 판(B)
      let flip = false, hard = false;
      A.letters.forEach((l, i) => { if (l.tier !== 'clear') return; t.clearLetters++; const m = B.letters[i]; if (m.tier !== 'open' && m.letter !== l.letter) { t.clearToOpposite++; flip = true; if (m.tier === 'clear') { t.clearToClearOpposite++; hard = true; } } });
      if (a < b) { t.pairs++; if (A.shown !== B.shown) t.shownDiff++; if (A.name.back !== B.name.back) t.backDiff++; A.w.scenes.forEach((x, i) => { t.sceneSlots++; if (B.w.scenes[i] && B.w.scenes[i].id === x.id) t.sceneSame++; }); }
      if (flip) t.pairsFlip++; if (hard) t.pairsHardFlip++;
    }
    for (const r of REGIONS) { const of = (part) => new Set(runs.flatMap((x) => x.w.scenes.filter((y) => y.region === r.id && (!part || y.part === part)).map((y) => y.id))).size; t.regions++; t.distinct += of(null); t.distinctA += of('a'); t.distinctB += of('b'); }
  }
  const ordered = t.pairs * 2;
  return { ...t,
    flipPerLetter: t.clearToOpposite / Math.max(1, t.clearLetters), hardFlipPerLetter: t.clearToClearOpposite / Math.max(1, t.clearLetters), // 뚜렷한 글자 하나가 다시 걸었을 때 반대쪽 글자로 읽힌 비율(옅은 반대 포함 / 뚜렷한 반대만)
    flipPerWalk: t.pairsFlip / ordered, hardFlipPerWalk: t.pairsHardFlip / ordered, // 다시 걸은 판 가운데 그런 글자가 하나라도 있는 비율
    shownRate: t.shownDiff / t.pairs, backRate: t.backDiff / t.pairs, blurryRate: t.blurry / t.walks,
    scenesPerRegion: t.distinct / t.regions, enterPerRegion: t.distinctA / t.regions, leavePerRegion: t.distinctB / t.regions, sceneChanged: 1 - t.sceneSame / t.sceneSlots };
}

// ── 보고에 적는 숫자 ──
const pct = (x) => `${(x * 100).toFixed(1)}%`;
const WHO = { steady: '물음마다 답이 정해진 사람(사람마다 다르게 읽음, 열에 하나쯤 성향과 무관한 답)', exact: '곧이곧대로 읽는 사람(흔들림 없음)' };
const KIND = { mixed: '뚜렷한 것과 흐린 것이 섞인 성향', clear: '열하나가 모두 뚜렷한 성향' };
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const N = +(process.argv[2] || 60), R = +(process.argv[3] || 12), B = births(N), RL = rounds(R, 5000), t0 = Date.now();
  const blocks = (process.argv[4] || 'steady:mixed,exact:mixed,steady:clear,exact:clear,other,why').split(',');
  const maker = { steady, exact };
  console.log(`# 회차만 바꿔 다시 걸었을 때 (사람 ${N}명 × 회차 ${R}개. 사람마다 제 판끼리 둘씩 견준다)`);
  console.log('가상의 응답자다. 같은 물음에는 늘 같은 답을 한다(물음이 놓인 차례, 답이 적힌 차례와 무관). 회차가 바뀌면 만나는 물음이 달라질 뿐이다.\n');
  for (const blk of blocks.filter((x) => x.includes(':'))) {
    const [how, kind] = blk.split(':');
    console.log(`## ${WHO[how]} · ${KIND[kind]}`);
    console.log('| 길 | ① 뚜렷한 글자가 반대쪽 글자로(다시 걸은 판 가운데) | 그 가운데 뚜렷→뚜렷 | ①′ 뚜렷한 글자 하나 기준 | ② 네 글자 표기가 달라짐 | ③ 이름의 뒤쪽이 달라짐 | ④ 뒤쪽이 흐리다는 말 | ⑤ 회차 ' + R + '번에 고장마다 만난 장면 가짓수(들머리 / 떠날 무렵) | 같은 자리의 장면이 바뀐 비율 |');
    console.log('|---|---|---|---|---|---|---|---|---|');
    for (const road of ['short', 'full', 'deep', 'deepNature']) {
      const plan = ROADS[road] ?? PLANS.deepNature, m = rewalk(plan, B.map((birth, i) => ({ birth, habit: maker[how](person(kind, i)) })), RL);
      console.log(`| ${ROAD_KO[road]} | ${pct(m.flipPerWalk)} | ${pct(m.hardFlipPerWalk)} | ${pct(m.flipPerLetter)} (${m.clearLetters}번 가운데 ${m.clearToOpposite}) | ${pct(m.shownRate)} | ${pct(m.backRate)} | ${pct(m.blurryRate)} | ${m.scenesPerRegion.toFixed(2)} (${m.enterPerRegion.toFixed(2)} / ${m.leavePerRegion.toFixed(2)}) | ${pct(m.sceneChanged)} |`);
      console.log(`<!-- ${road} ${how} ${kind}: 판 ${m.walks}, 견준 쌍 ${m.pairs}, 흐린 판 ${m.blurry}(기운 갈래만 있음 ${m.unsureWhy.onlyLeaning}, 기운 갈래도 없음 ${m.unsureWhy.noneTold}), 뚜렷한 글자가 0·1·2·3·4개인 판 ${m.clearCount.join('/')}, 판마다 뚜렷한 갈래(일곱 가운데) 평균 ${(m.traitClear / m.walks).toFixed(2)} -->`);
    }
    console.log('');
  }
  if (blocks.includes('other')) {
    console.log('## 다른 답 버릇(참고: 성향을 따르지 않는 답)');
    console.log('| 답 버릇 | 길 | ② 네 글자 표기가 달라짐 | ③ 이름의 뒤쪽이 달라짐 | ④ 뒤쪽이 흐리다는 말 | ⑤ 고장마다 만난 장면 가짓수 |'); console.log('|---|---|---|---|---|---|');
    for (const [name, mk] of [['차례대로', (i) => inOrder(i)], ['아무렇게나(고정 씨앗)', (i) => anyhow(9000 + i)]]) for (const road of ['short', 'full', 'deep']) {
      const m = rewalk(ROADS[road], B.slice(0, Math.ceil(N / 2)).map((birth, i) => ({ birth, habit: mk(i) })), RL);
      console.log(`| ${name} | ${ROAD_KO[road]} | ${pct(m.shownRate)} | ${pct(m.backRate)} | ${pct(m.blurryRate)} | ${m.scenesPerRegion.toFixed(2)} |`);
    }
    console.log('');
  }
  if (blocks.includes('why')) {
    console.log('## 깊은 길에서 뒤쪽이 흐리다는 말(④)의 까닭');
    console.log('| 응답자 | 길 | ④ 뒤쪽이 흐리다는 말 | 뚜렷한 글자가 하나도 없는 판 | 판마다 뚜렷한 갈래(일곱 가운데) |'); console.log('|---|---|---|---|---|');
    const half = B.slice(0, Math.ceil(N / 2)), few = RL.slice(0, Math.min(R, 6));
    for (const [name, mk] of [['물음마다 답이 정해진 사람', (i) => steady(person('mixed', i))], ['같은 사람, 짧은 물음만 아무렇게나', (i) => quickAnyhow(steady(person('mixed', i)), 4000 + i)]]) for (const road of ['short', 'deep', 'deepNature']) {
      const m = rewalk(ROADS[road] ?? PLANS.deepNature, half.map((birth, i) => ({ birth, habit: mk(i) })), few);
      console.log(`| ${name} | ${ROAD_KO[road]} | ${pct(m.blurryRate)} | ${pct(m.clearCount[0] / m.walks)} | ${(m.traitClear / m.walks).toFixed(2)} |`);
    }
    console.log('');
  }
  console.log(`(걸린 시간 ${((Date.now() - t0) / 1000).toFixed(0)}초)`);
}
