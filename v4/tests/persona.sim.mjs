// 가상 사용자 시험. 짧은 길과 긴 길에서 행동만·회상만·둘 다를 나란히 잰다.
// 실행: node v4/tests/persona.sim.mjs [한 줄 사람 수=200]
// 가상 사용자는 실제 사람이 아니다. 여기 나온 수치는 「이런 규칙으로 고르는 사람이라면」이라는 뜻일 뿐이다.
import { readFileSync } from 'node:fs';
import { createEngine, CONFIG, AXIS_KEYS, TRAIT_KEYS } from '../engine/persona.js';
import { SCENES, WEIGHTS, PLANS } from '../engine/scenes.js';
import { RECALLS } from '../engine/scenes-recall.js';

const DIMS = [...AXIS_KEYS, ...TRAIT_KEYS];
const COUNT = Number(process.argv[2]) || 200;
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

const itemOf = new Map(Object.entries(RECALLS).flatMap(([r, { items }]) => items.map((it) => [`${r}_recall/${it.id}`, it])));
const own = (s, c) => { if (s.answers) return itemOf.get(s.key).answers.find((x) => x.id === c.id).weights; const w = WEIGHTS[s.id][c.id]; return { ...w.axes, ...w.traits }; };
// 이 엔진의 가중치를 보지 않고 다른 모델이 글만 읽고 매긴 값 (docs/persona.md)
let blind = null;
try { blind = JSON.parse(readFileSync(new URL("./persona_blind_ratings.json", import.meta.url), "utf8")); } catch { /* 없으면 건너뛴다 */ }

function habit(kind, r) {
  if (kind === 'left') return (c) => c.choices.map((x, i) => [['left', 'cent', 'righ'].indexOf(x.target.slot.slice(0, 4)), i]).sort((a, b) => a[0] - b[0])[0][1];
  if (kind === 'right') return (c) => c.choices.map((x, i) => [['righ', 'cent', 'left'].indexOf(x.target.slot.slice(0, 4)), i]).sort((a, b) => a[0] - b[0])[0][1];
  if (kind === 'people') return (c) => { const i = c.choices.findIndex((x) => x.target.type === 'cast'); return i < 0 ? Math.floor(r() * c.choices.length) : i; };
  return (c) => { const i = c.choices.findIndex((x) => x.action === 'wait'); return i < 0 ? Math.floor(r() * c.choices.length) : i; };
}

/** 고르는 규칙. gain: 성향이 선택을 가르는 세기, lapse: 성향과 상관없이 고르는 비율 */
function chooser(kind, z, r) {
  if (kind === 'random') return (c) => Math.floor(r() * c.choices.length);
  // 버릇으로 고르는 사람. 회상에서는 늘 첫 답
  if (['left', 'right', 'people', 'still'].includes(kind)) { const act = habit(kind, r); return (c) => (c.answers ? 0 : act(c)); }
  const seen = new Map();
  const taste = (s, c) => { // 사람마다 장면을 다르게 읽는다: 가중치를 흔들고 까닭 없는 끌림을 더한다
    const key = `${s.key ?? s.id}/${c.id}`;
    if (!seen.has(key)) {
      const base = kind === 'blind' ? blind[s.key ?? s.id][c.id] : own(s, c);
      const x = DIMS.map((d) => {
        const v = base[d] ?? 0;
        return kind === 'same' ? v : v * (0.3 + 1.2 * r()) + (kind === 'other' ? 0.25 : 0.12) * gauss(r);
      });
      seen.set(key, { x, pull: kind === 'same' ? 0 : 0.5 * gauss(r) });
    }
    return seen.get(key);
  };
  const lapse = kind === 'same' ? 0 : 0.12;
  return (s) => {
    if (r() < lapse) return Math.floor(r() * s.choices.length);
    const u = s.choices.map((c) => { const t = taste(s, c); return t.pull + CONFIG.gain * t.x.reduce((a, v, i) => a + v * z[i], 0); });
    const top = Math.max(...u); const e = u.map((v) => Math.exp(v - top)); let k = r() * e.reduce((a, b) => a + b, 0);
    for (let i = 0; i < e.length; i++) if ((k -= e[i]) <= 0) return i;
    return e.length - 1;
  };
}

const PEOPLE = {
  // 한 축만 뚜렷하고 나머지는 0
  axis: (i) => DIMS.map((_, d) => (d === i % 4 ? (i % 8 < 4 ? 0.9 : -0.9) : 0)),
  trait: (i) => DIMS.map((_, d) => (d === 4 + (i % 7) ? (i % 14 < 7 ? 0.9 : -0.9) : 0)),
  // 모든 축과 갈래가 뚜렷함
  clear: (i, r) => DIMS.map(() => (r() < 0.5 ? -1 : 1) * (0.6 + 0.4 * r())),
  // 뚜렷한 것과 흐린 것이 섞임
  mixed: (i, r) => DIMS.map(() => 2 * r() - 1),
  none: () => DIMS.map(() => 0),
};

export function simulate(engine, { plan, who, how, count, salt = 0 }) {
  const t = { n: 0, right: Array(11).fill(0), wrong: Array(11).fill(0), blank: Array(11).fill(0), strong: Array(11).fill(0), falsely: Array(11).fill(0), flat: Array(11).fill(0), full4: 0, any: 0, sumAbs: 0, exposure: {}, picked: {} };
  for (let i = 0; i < count; i++) {
    const r = rng(i * 7919 + salt * 104729 + 13);
    const z = PEOPLE[who](i, r);
    const pick = chooser(how, z, r);
    let s = engine.createSession({ seed: `${salt}-${i}`, plan });
    for (let c; (c = engine.nextScene(s));) {
      if (c.kind === 'recall') {
        for (let q; (q = engine.nextItem(s, c.id));) {
          q.key = `${c.id}/${q.id}`; q.choices = q.answers;
          t.exposure[q.key] = (t.exposure[q.key] ?? 0) + 1;
          const a = q.answers[pick(q)].id; const at = `${q.key}/${a}`; t.picked[at] = (t.picked[at] ?? 0) + 1;
          s = engine.answerItem(s, c.id, q.id, a);
        }
        continue;
      }
      const k = pick(c);
      t.exposure[c.id] = (t.exposure[c.id] ?? 0) + 1;
      const key = `${c.id}/${c.choices[k].id}`; t.picked[key] = (t.picked[key] ?? 0) + 1;
      s = engine.applyChoice(s, c.id, c.choices[k].id);
    }
    const res = engine.result(s); t.n++;
    let decidedAxes = 0;
    DIMS.forEach((d, j) => {
      const x = res.axes[d] ?? res.traits[d];
      if (x.decided && j < 4) decidedAxes++;
      if (Math.abs(z[j]) >= 0.5) { t.strong[j]++; if (!x.decided) t.blank[j]++; else if (Math.sign(x.lean) === Math.sign(z[j])) t.right[j]++; else t.wrong[j]++; }
      else if (Math.abs(z[j]) < 0.15) { t.flat[j]++; if (x.decided) t.falsely[j]++; }
    });
    if (decidedAxes === 4) t.full4++;
    if (decidedAxes) t.any++;
  }
  return t;
}

const sum = (a, from, to) => a.slice(from, to).reduce((x, y) => x + y, 0);
export const rates = (t, from, to) => {
  const n = sum(t.strong, from, to); const f = sum(t.flat, from, to);
  return { found: n ? sum(t.right, from, to) / n : null, wrong: n ? sum(t.wrong, from, to) / n : null, blank: n ? sum(t.blank, from, to) / n : null, falsely: f ? sum(t.falsely, from, to) / f : null };
};
const pct = (x) => (x === null ? '   - ' : `${(100 * x).toFixed(1).padStart(5)}`);
const only = (plan, what) => plan.map((p) => ({ ...p, ...(what === 'recall' ? { count: 0 } : what === 'action' ? { recall: 0 } : {}) }));

if (import.meta.url === `file://${process.argv[1]}`) {
  const engine = createEngine();
  const started = Date.now();
  const hows = [['same', '엔진과 같은 규칙'], ['near', '조금 흔든 규칙'], ['other', '많이 흔든 규칙'], ...(blind ? [['blind', '따로 매긴 규칙']] : [])];
  let salt = 1000; // 문턱을 고를 때 쓴 씨앗(7)과 겹치지 않는다
  for (const [name, base] of [['짧은 길', PLANS.short], ['긴 길', PLANS.full]]) for (const [what, title] of [['action', '행동만'], ['recall', '회상만'], ['both', '둘 다']]) {
    const plan = only(base, what);
    console.log(`\n■ ${name} · ${title} (행동 ${plan.reduce((n, p) => n + p.count, 0)}, 회상 ${plan.reduce((n, p) => n + Math.min(5, p.recall), 0)})  한 줄 ${COUNT}명, 단위 %`);
    console.log('  사람 / 고르는 규칙               | 네 축: 되찾음 반대로  비움  흐린 축 확정 | 일곱 갈래: 되찾음 반대로  비움  흐린 갈래 확정 | 네 글자 모두');
    for (const who of ['axis', 'trait', 'clear', 'mixed']) for (const [how, label] of hows) {
      const t = simulate(engine, { plan, who, how, count: COUNT, salt: salt++ });
      const a = rates(t, 0, 4); const b = rates(t, 4, 11);
      console.log(`  ${who.padEnd(6)} ${label.padEnd(12)} | ${pct(a.found)} ${pct(a.wrong)} ${pct(a.blank)} ${pct(a.falsely)} | ${pct(b.found)} ${pct(b.wrong)} ${pct(b.blank)} ${pct(b.falsely)} | ${pct(t.full4 / t.n)}`);
      if (who === 'clear' && how === 'near') console.log(`      하나씩 되찾음 ${DIMS.map((d, j) => `${d} ${Math.round(100 * t.right[j] / Math.max(1, t.strong[j]))}`).join(' ')}`);
    }
    for (const [how, label] of [['random', '아무렇게나'], ['left', '늘 왼쪽'], ['right', '늘 오른쪽'], ['people', '늘 사람에게'], ['still', '늘 가만히']]) {
      if (what === 'recall' && !['random', 'left'].includes(how)) continue; // 회상에서는 모두 「늘 첫 답」이라 같다
      const t = simulate(engine, { plan, who: 'none', how, count: COUNT, salt: salt++ });
      console.log(`  ${(what === 'recall' && how === 'left' ? '늘 첫 답' : label).padEnd(8)} 잘못 확정: ${DIMS.slice(0, 4).map((d, j) => `${d} ${pct(t.falsely[j] / t.n)}`).join(' ')} · 축 평균 ${pct(rates(t, 0, 4).falsely)} · 갈래 평균 ${pct(rates(t, 4, 11).falsely)} · 하나라도(축) ${pct(t.any / t.n)} · 네 글자 모두 ${pct(t.full4 / t.n)}`);
      if (how === 'random') for (const [kind, ids] of [['장면', SCENES.filter((s) => s.kind === 'choice').map((s) => s.id)], ['질문', [...itemOf.keys()].filter((k) => !itemOf.get(k).follow)]]) {
        const ex = ids.map((id) => [id, (t.exposure[id] ?? 0) / t.n]).sort((x, y) => x[1] - y[1]);
        if (ex.at(-1)[1]) console.log(`      ${kind} 노출 가장 적음 ${ex.slice(0, 3).map((e) => `${e[0]} ${pct(e[1])}`).join(', ')} / 가장 많음 ${ex.slice(-2).map((e) => `${e[0]} ${pct(e[1])}`).join(', ')}`);
      }
    }
    if (what !== 'both') continue;
    // 여러 성향의 사람을 섞었을 때 한 선택으로만 몰리는 장면이나 질문이 있는가
    const m = simulate(engine, { plan, who: 'mixed', how: 'other', count: COUNT, salt: salt++ });
    const lop = Object.entries(m.picked).reduce((o, [k, n]) => { const id = k.slice(0, k.lastIndexOf('/')); (o[id] ??= []).push(n / m.exposure[id]); return o; }, {});
    const list = Object.entries(lop).filter(([id]) => m.exposure[id] >= 30).map(([id, v]) => [id, Math.max(...v)]).sort((x, y) => y[1] - x[1]);
    console.log(`  선택 쏠림(30번 넘게 나온 것 ${list.length}개): 한 선택이 가장 많이 차지한 비율 ${list.slice(0, 3).map(([id, v]) => `${id} ${pct(v)}`).join(', ')}`);
  }
  console.log(`\n걸린 시간 ${((Date.now() - started) / 1000).toFixed(1)}초`);
}
