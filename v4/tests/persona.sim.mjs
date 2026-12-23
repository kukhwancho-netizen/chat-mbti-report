// 가상 사용자 시험. 짧은 길과 긴 길에서 행동만·회상만·둘 다를 나란히 잰다.
// 실행: node v4/tests/persona.sim.mjs [한 줄 사람 수=40]  (1분 안쪽)
//       node v4/tests/persona.sim.mjs full [한 줄 사람 수=200]  (문서에 적은 큰 시험, 여러 분)
//       node v4/tests/persona.sim.mjs wells [한 줄 사람 수=400]  (깊은 우물만)
// 가상 사용자는 실제 사람이 아니다. 여기 나온 수치는 「이런 규칙으로 고르는 사람이라면」이라는 뜻일 뿐이다.
import { readFileSync } from 'node:fs';
import { createEngine, CONFIG, AXIS_KEYS, TRAIT_KEYS } from '../engine/persona.js';
import { SCENES, WEIGHTS, PLANS } from '../engine/scenes.js';
import { RECALLS, WELLS } from '../engine/scenes-recall.js';

const DIMS = [...AXIS_KEYS, ...TRAIT_KEYS];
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
    const now = typeof z === 'function' ? z(s) : z;
    const u = s.choices.map((c) => { const t = taste(s, c); return t.pull + CONFIG.gain * t.x.reduce((a, v, i) => a + v * now[i], 0); });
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

/** 가상 사용자 한 명이 길을 걷는다. more: 결과를 본 뒤 「조금 더 걷기」를 몇 번 하는가. turn: 어린 때와 십 대에는 반대쪽이던 성향의 수 */
export function play(engine, { plan, who, how, i, salt = 0, more = 0, untilAge = null, turn = 0 }, saw = () => {}) {
  const r = rng(i * 7919 + salt * 104729 + 13);
  const z = PEOPLE[who](i, r);
  const turned = turn ? DIMS.map((_, d) => [r(), d]).sort((a, b) => a[0] - b[0]).slice(0, turn).map(([, d]) => d) : [];
  const child = z.map((v, d) => (turned.includes(d) ? -v : v));
  const pick = chooser(how, turn ? (c) => (/^(market|bridge)/.test(c.key ?? c.id) ? child : z) : z, r);
  let s = engine.createSession({ seed: `${salt}-${i}`, plan, untilAge });
  for (let round = 0; ; round++) {
    for (let c; (c = engine.nextScene(s));) {
      if (c.kind === 'recall') {
        for (let q; (q = engine.nextItem(s, c.id));) {
          if (q.kind === 'memory') { s = engine.answerItem(s, c.id, q.id, 'skip'); continue; }
          q.key = `${q.home ?? c.id}/${q.id}`; q.choices = q.answers;
          const a = q.answers[pick(q)].id;
          saw(q.key, a);
          s = engine.answerItem(s, c.id, q.id, a);
        }
        continue;
      }
      const a = c.choices[pick(c)].id;
      saw(c.id, a);
      s = engine.applyChoice(s, c.id, a);
    }
    if (round >= more) return { s, z, turned: turned.map((d) => DIMS[d]) };
    s = engine.extendSession(s);
  }
}

const TIERS = ['clear', 'leaning'];
const blank = () => ({ strong: 0, flat: 0, all: 0, clear: { right: 0, wrong: 0, flat: 0, hit: 0, n: 0 }, leaning: { right: 0, wrong: 0, flat: 0, hit: 0, n: 0 } });
/** group 0은 네 축, 1은 일곱 갈래. right/wrong은 뚜렷한 값에서, hit/n은 모든 값에서 방향이 맞은 수 */
export function simulate(engine, { count, ...opts }) {
  const t = { n: 0, group: [blank(), blank()], dim: DIMS.map(blank), any: 0, anyLean: 0, shown: 0, clear4: 0, high: { hit: 0, n: 0 }, exposure: {}, picked: {} };
  const saw = (id, a) => { t.exposure[id] = (t.exposure[id] ?? 0) + 1; const k = `${id}/${a}`; t.picked[k] = (t.picked[k] ?? 0) + 1; };
  for (let i = 0; i < count; i++) {
    const { s, z } = play(engine, { ...opts, i }, saw);
    const res = engine.result(s); t.n++;
    DIMS.forEach((d, j) => {
      const x = res.axes[d] ?? res.traits[d];
      for (const g of [t.group[j < 4 ? 0 : 1], t.dim[j]]) {
        g.all++;
        const strong = Math.abs(z[j]) >= 0.5; const flat = Math.abs(z[j]) < 0.15;
        if (strong) g.strong++; if (flat) g.flat++;
        if (!TIERS.includes(x.tier)) continue;
        const k = g[x.tier]; const ok = Math.sign(x.lean) === Math.sign(z[j]);
        k.n++; if (ok) k.hit++; if (strong) k[ok ? 'right' : 'wrong']++; if (flat) k.flat++;
      }
    });
    for (const h of res.highlights) if (h.tier !== 'open') { t.high.n++; if (Math.sign(res.traits[h.dim].lean) === Math.sign(z[DIMS.indexOf(h.dim)])) t.high.hit++; }
    const tiers = res.letters.map((x) => x.tier);
    t.shown += tiers.filter((x) => x !== 'open').length / 4;
    if (tiers.every((x) => x === 'clear')) t.clear4++;
    if (tiers.includes('clear')) t.any++;
    if (tiers.some((x) => x !== 'open')) t.anyLean++;
  }
  return t;
}

/** 깊은 우물 하나에 답하는 사람. who: clear(세 갈래 모두 뚜렷) one(하나만) mixed none */
export function playWell(engine, { well, who, how, i, salt = 0 }) {
  const r = rng(i * 7919 + salt * 104729 + 29);
  const { id, sides, items } = WELLS.find((w) => w.id === well);
  const keys = Object.keys(sides);
  const z = { clear: () => keys.map(() => (r() < 0.5 ? -1 : 1) * (0.6 + 0.4 * r())), one: () => keys.map((_, k) => (k === i % 3 ? (i % 6 < 3 ? 0.9 : -0.9) : 0)), mixed: () => keys.map(() => 2 * r() - 1), none: () => keys.map(() => 0) }[who]();
  let s = engine.createSession({ seed: `${salt}-${i}`, plan: [{ region: 'market', count: 1, recall: 0 }] });
  const scene = engine.nextScene(s);
  s = engine.openWell(engine.applyChoice(s, scene.id, scene.choices[0].id), id);
  for (let q; (q = engine.nextItem(s, 'well'));) {
    const all = items.find((it) => it.id === q.id).answers;
    const u = q.answers.map((x) => {
      const base = how === 'blind' ? blind[`well_${id}/${q.id}`][x.id] : all.find((y) => y.id === x.id).weights;
      return 0.5 * gauss(r) + CONFIG.gain * keys.reduce((sum, k, j) => sum + ((base[k] ?? 0) * (0.3 + 1.2 * r()) + 0.12 * gauss(r)) * z[j], 0);
    });
    let pick = Math.floor(r() * u.length);
    if (how === 'first') pick = 0;
    else if (how !== 'random' && r() >= 0.12) {
      const e = u.map((v) => Math.exp(v)); let k = r() * e.reduce((a, b) => a + b, 0);
      pick = e.length - 1;
      for (let j = 0; j < e.length; j++) if ((k -= e[j]) <= 0) { pick = j; break; }
    }
    s = engine.answerItem(s, 'well', q.id, q.answers[pick].id);
  }
  return { z, card: engine.result(s).wells[0] };
}

export function simulateWell(engine, { count, ...opts }) {
  const t = { ...blank(), any: 0, n: 0 };
  for (let i = 0; i < count; i++) {
    const { z, card } = playWell(engine, { ...opts, i });
    t.n++; if (card.sides.some((x) => x.tier === 'clear')) t.any++;
    card.sides.forEach((x, j) => {
      t.all++;
      const strong = Math.abs(z[j]) >= 0.5; const flat = Math.abs(z[j]) < 0.15;
      if (strong) t.strong++; if (flat) t.flat++;
      if (x.tier === 'open') return;
      const k = t[x.tier]; const ok = Math.sign(x.lean) === Math.sign(z[j]);
      k.n++; if (ok) k.hit++; if (strong) k[ok ? 'right' : 'wrong']++; if (flat) k.flat++;
    });
  }
  return t;
}

const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '-').padStart(5);
const only = (plan, what) => plan.map((p) => ({ ...p, ...(what === 'recall' ? { count: 0 } : what === 'action' ? { recall: 0 } : {}) }));
const WHO = { clear: '모두 뚜렷', axis: '한 축만', trait: '한 갈래만', mixed: '섞임' };
const HOW = { same: '엔진과 같은', near: '조금 흔든', other: '많이 흔든', blind: '따로 매긴' };
const HABIT = { random: '아무렇게나', left: '늘 왼쪽', right: '늘 오른쪽', people: '늘 사람에게', still: '늘 가만히' };

function printWells(engine, count, salt) {
  console.log(`\n■ 깊은 우물 | 한 줄 ${count}명, 단위 %`);
  console.log('  주제 / 규칙                | 뚜렷한 갈래: 뚜렷(맞음 틀림) 기움(맞음 틀림) 모름 · 섞인 사람 방향 맞음(뚜렷/기움) | 아무렇게나: 뚜렷 기움 (갈래마다) 하나라도 뚜렷 · 늘 첫 답: 뚜렷 기움');
  for (const { id, title } of WELLS.filter((w) => w.kind !== 'moments')) { // 결만 적는 우물은 정하는 것이 없어 잴 것도 없다
    const run = (who, how) => simulateWell(engine, { well: id, who, how, count, salt: salt++ });
    const random = run('none', 'random'); const first = run('none', 'first');
    for (const how of ['near', 'blind']) {
      const g = run('clear', how); const m = run('mixed', how);
      const tail = how === 'near' ? ` | ${pct(random.clear.n, random.all)} ${pct(random.leaning.n, random.all)}  ${pct(random.any, random.n)} · ${pct(first.clear.n, first.all)} ${pct(first.leaning.n, first.all)}` : '';
      console.log(`  ${`${title} / ${HOW[how]}`.padEnd(20)} | ${pct(g.clear.right, g.strong)} ${pct(g.clear.wrong, g.strong)}  ${pct(g.leaning.right, g.strong)} ${pct(g.leaning.wrong, g.strong)}  ${pct(g.strong - g.clear.right - g.clear.wrong - g.leaning.right - g.leaning.wrong, g.strong)} · ${pct(m.clear.hit, m.clear.n)} /${pct(m.leaning.hit, m.leaning.n)}${tail}`);
    }
  }
}

if (process.argv[2] === 'wells' && import.meta.url === `file://${process.argv[1]}`) {
  printWells(createEngine(), Number(process.argv[3]) || 400, 5000);
} else if (import.meta.url === `file://${process.argv[1]}`) {
  // 기본: 1분 안쪽의 짧은 시험.  full [사람 수]: 문서에 적은 큰 시험
  const full = process.argv[2] === 'full';
  const count = Number(process.argv[full ? 3 : 2]) || (full ? 200 : 40);
  const engine = createEngine();
  const started = Date.now();
  let salt = full ? 3000 : 2000; // 문턱을 고를 때 쓴 씨앗(7)과 겹치지 않는다
  const roads = [];
  for (const [name, base] of [['짧은 길', PLANS.short], ['긴 길', PLANS.full]]) {
    if (full) roads.push([`${name} · 행동만`, only(base, 'action'), 0], [`${name} · 회상만`, only(base, 'recall'), 0]);
    roads.push([`${name} · 둘 다`, base, 0], [`${name} · 둘 다 + 조금 더 걷기`, base, 1]);
  }
  for (const [name, plan, more] of roads) {
    const base = salt; // 더 걷기 전과 후는 같은 사람으로 견준다
    if (!more) salt += 100;
    let k = more ? base - 100 : base;
    const run = (who, how) => simulate(engine, { plan, who, how, more, count, salt: k++ });
    console.log(`\n■ ${name} | 한 줄 ${count}명, 단위 %`);
    console.log('  사람 / 규칙               | 네 축   뚜렷(맞음 틀림) 기움(맞음 틀림) 모름 · 방향 맞음(뚜렷/기움) · 흐린 축이 뚜렷/기움 | 일곱 갈래 같은 차례 | 앞세운 갈래 방향 맞음');
    for (const who of full ? Object.keys(WHO) : ['clear', 'mixed']) for (const how of (full ? Object.keys(HOW) : ['near', 'blind'])) {
      const t = run(who, how);
      const part = (g) => `${pct(g.clear.right, g.strong)} ${pct(g.clear.wrong, g.strong)}  ${pct(g.leaning.right, g.strong)} ${pct(g.leaning.wrong, g.strong)}  ${pct(g.strong - g.clear.right - g.clear.wrong - g.leaning.right - g.leaning.wrong, g.strong)} · ${pct(g.clear.hit, g.clear.n)} /${pct(g.leaning.hit, g.leaning.n)} · ${pct(g.clear.flat, g.flat)} /${pct(g.leaning.flat, g.flat)}`;
      console.log(`  ${`${WHO[who]} / ${HOW[how]}`.padEnd(16)} | ${t.group.map(part).join(' | ')} | ${pct(t.high.hit, t.high.n)}`);
    }
    for (const how of full ? Object.keys(HABIT) : ['random']) {
      const t = run('none', how); const [a, b] = t.group;
      console.log(`  ${HABIT[how].padEnd(8)} 축마다 뚜렷 ${pct(a.clear.n, a.all)} 기움 ${pct(a.leaning.n, a.all)} · 갈래마다 뚜렷 ${pct(b.clear.n, b.all)} 기움 ${pct(b.leaning.n, b.all)} · 네 축 가운데 하나라도 뚜렷 ${pct(t.any, t.n)} 기움까지 ${pct(t.anyLean, t.n)} · 네 글자 모두 뚜렷 ${pct(t.clear4, t.n)}`);
      if (how === 'random' && !more) for (const [kind, ids] of [['장면', SCENES.filter((x) => x.kind === 'choice').map((x) => x.id)], ['질문', [...itemOf.keys()].filter((x) => !itemOf.get(x).follow)]]) {
        const ex = ids.map((id) => [id, t.exposure[id] ?? 0]).sort((x, y) => x[1] - y[1]);
        if (ex.at(-1)[1]) console.log(`      ${kind} 노출 가장 적음 ${ex.slice(0, 3).map((e) => `${e[0]} ${pct(e[1], t.n)}`).join(', ')} / 가장 많음 ${ex.slice(-2).map((e) => `${e[0]} ${pct(e[1], t.n)}`).join(', ')}`);
      }
    }
    if (!full || more) continue;
    // 여러 성향의 사람을 섞었을 때 한 선택으로만 몰리는 장면이나 질문이 있는가
    const m = run('mixed', 'other');
    const lop = {};
    for (const [key, n] of Object.entries(m.picked)) { const id = key.slice(0, key.lastIndexOf('/')); lop[id] = Math.max(lop[id] ?? 0, n / m.exposure[id]); }
    console.log(`  한 선택이 가장 많이 차지한 비율 ${Object.entries(lop).filter(([id]) => m.exposure[id] >= 30).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([id, v]) => `${id} ${pct(v, 1)}`).join(', ')}`);
  }
  console.log(`\n걸린 시간 ${((Date.now() - started) / 1000).toFixed(1)}초`);
}
