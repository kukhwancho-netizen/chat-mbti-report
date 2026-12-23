// 세부 결의 가상 응답자 시험. 실제 사람이 아니며, 「이런 규칙으로 고르는 사람이라면」이라는 뜻일 뿐이다.
// 실행: node v4/tests/persona.grains.sim.mjs [한 줄 사람 수=60] [길=deep,full,short] [each|overlap]
// 사람: 묶음(네 축, 일곱 갈래)의 값과 거기서 저마다 벗어나는 결의 값을 가진다.
import { createEngine, CONFIG, AXIS_KEYS, TRAIT_KEYS } from '../engine/persona.js';
import { GRAINS, membersOf, roadSigns } from '../engine/persona-grains.js';
import { SCENES, WEIGHTS, PLANS } from '../engine/scenes.js';
import { RECALLS, WELLS } from '../engine/scenes-recall.js';
import { QUICK } from '../engine/scenes-quick.js';
import { rng } from './persona.sim.mjs';

const DIMS = [...AXIS_KEYS, ...TRAIT_KEYS];
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const clamp = (x) => Math.max(-1, Math.min(1, x));
const weightsOf = new Map([
  ...SCENES.filter((s) => s.kind === 'choice').flatMap((s) => s.choices.map((c) => [`${s.id}/${c.id}`, { ...WEIGHTS[s.id][c.id].axes, ...WEIGHTS[s.id][c.id].traits }])),
  ...Object.entries(RECALLS).flatMap(([r, { items }]) => items.flatMap((it) => (it.answers ?? []).map((a) => [`${r}:${it.id}/${a.id}`, a.weights]))),
]);
const signs = roadSigns((dim, pick) => weightsOf.get(pick)[dim]);
const quick = new Map(QUICK.map((x) => [x.id, x]));

const strong = (r) => (r() < 0.5 ? -1 : 1) * (0.6 + 0.4 * r());
export const PEOPLE = {
  // 묶음이 뚜렷하고, 결은 거기서 조금씩 벗어난다. 열에 한둘은 반대쪽이다
  clear: (r) => { const dims = DIMS.map(() => strong(r)); return { dims, grains: GRAINS.map((x) => clamp(0.75 * dims[DIMS.indexOf(x.of)] + 0.45 * gauss(r))) }; },
  // 결이 묶음과 상관없이 저마다 뚜렷하다. 결을 따로 알아보는지 가장 어렵게 묻는다
  apart: (r) => { const grains = GRAINS.map(() => strong(r)); return { dims: DIMS.map((d) => { const own = grains.filter((_, i) => GRAINS[i].of === d); return own.reduce((a, b) => a + b, 0) / own.length; }), grains }; },
  mixed: (r) => { const dims = DIMS.map(() => 2 * r() - 1); return { dims, grains: GRAINS.map((x) => clamp(0.75 * dims[DIMS.indexOf(x.of)] + 0.45 * gauss(r))) }; },
  none: () => ({ dims: DIMS.map(() => 0), grains: GRAINS.map(() => 0) }),
};

/** how: near(엔진의 값을 조금 흔들어 읽음) random(아무렇게나) first(늘 첫 답) */
export function walk(engine, { plan, who, how = 'near', i, salt = 0, more = 0, rest = false }) {
  const r = rng(i * 7919 + salt * 104729 + 41);
  const z = PEOPLE[who](r);
  const own = Object.fromEntries(GRAINS.map((x, k) => [x.id, z.grains[k]]));
  const choose = (list) => { // list: 답마다 [값, 그 값을 가르는 성향]들
    if (how === 'random' || (how === 'near' && r() < 0.12)) return Math.floor(r() * list.length);
    if (how === 'first') return 0;
    const u = list.map((pairs) => 0.5 * gauss(r) + CONFIG.gain * pairs.reduce((s, [w, v]) => s + (w * (0.3 + 1.2 * r()) + 0.12 * gauss(r)) * v, 0));
    const e = u.map(Math.exp); let k = r() * e.reduce((a, b) => a + b, 0);
    for (let j = 0; j < e.length; j++) if ((k -= e[j]) <= 0) return j;
    return e.length - 1;
  };
  // 길 위의 선택은 표시해 둔 결의 값으로, 표시가 없으면 묶음의 값으로 끌린다
  const road = (key) => Object.entries(weightsOf.get(key)).map(([d, w]) => { const hit = (signs.get(key) ?? []).find((x) => x.grain.startsWith(`${d}.`)) ?? (d === 'newness' ? (signs.get(key) ?? []).filter((x) => x.grain === 'SN.keep').map((x) => ({ ...x, flip: -1 }))[0] : undefined); return [w, hit ? (hit.flip ?? 1) * own[hit.grain] : z.dims[DIMS.indexOf(d)]]; });
  const home = (id) => id.replace('_recall', '');
  let s = engine.createSession({ seed: `${salt}-${i}`, plan });
  const log = [];
  for (let round = rest ? -1 : 0; ; round++) { // rest: 한 도막 뒤에 나머지 도막을 이어 걷는다
    for (let c; (c = engine.nextScene(s));) {
      if (c.kind !== 'recall') { s = engine.applyChoice(s, c.id, c.choices[choose(c.choices.map((x) => road(`${c.id}/${x.id}`)))].id); continue; }
      for (let q; (q = engine.nextItem(s, c.id));) {
        if (q.kind === 'memory') { s = engine.answerItem(s, c.id, q.id, 'skip'); continue; }
        let k;
        if (q.quick) { const it = quick.get(q.id); log.push(it); k = choose(q.answers.map((a) => [[0.8 * it.answers.find((x) => x.id === a.id).at, own[it.grain]]])); }
        else k = choose(q.answers.map((a) => road(`${home(q.home ?? c.id)}:${q.id}/${a.id}`)));
        s = engine.answerItem(s, c.id, q.id, q.answers[k].id);
      }
    }
    if (round < 0) { s = engine.walkOn(s); continue; }
    if (round >= more || !engine.result(s).grains.more) return { s, z, own, log }; // 더 물을 것이 없으면 거기서 그친다
    s = engine.deepen(s);
  }
}

export function measure(engine, { count, ...opts }) {
  const blank = () => ({ n: 0, strong: 0, flat: 0, cr: 0, cw: 0, lr: 0, lw: 0, clear: 0, hit: 0, lean: 0, leanHit: 0, flatClear: 0, seen: 0, asked: 0 });
  const t = { all: blank(), axis: blank(), trait: blank(), grain: Object.fromEntries(GRAINS.map((x) => [x.id, blank()])), letters: { n: 0, clear: 0, right: 0, wrong: 0 }, also: { n: 0, right: 0, truth: 0, found: 0 }, whole: { n: 0, right: 0, all: 0 }, est: [], runs: 0, near: 0 };
  for (let i = 0; i < count; i++) {
    const { s, z, own, log } = walk(engine, { ...opts, i });
    const res = engine.result(s); const { grains } = res; t.runs++;
    for (let k = 1; k < log.length; k++) if (log[k].grain === log[k - 1].grain) t.near++;
    t.est.push(grains.items.map((x) => x.lean));
    for (const x of grains.items) {
      const v = own[x.id]; const ok = Math.sign(x.lean) === Math.sign(v); const big = Math.abs(v) >= 0.5; const flat = Math.abs(v) < 0.15;
      for (const g of [t.all, x.bundle === 'axis' ? t.axis : t.trait, t.grain[x.id]]) {
        g.n++; g.seen += x.seen; if (big) g.strong++; if (flat) g.flat++;
        if (x.tier === 'clear') { g.clear++; if (ok) g.hit++; if (big) g[ok ? 'cr' : 'cw']++; if (flat) g.flatClear++; }
        if (x.tier === 'leaning') { g.lean++; if (ok) g.leanHit++; if (big) g[ok ? 'lr' : 'lw']++; }
      }
    }
    for (const x of log) t.grain[x.grain].asked++;
    AXIS_KEYS.forEach((d, k) => { const x = res.axes[d]; if (Math.abs(z.dims[k]) < 0.5) return; t.letters.n++; if (x.tier === 'clear') { t.letters.clear++; t.letters[Math.sign(x.lean) === Math.sign(z.dims[k]) ? 'right' : 'wrong']++; } });
    DIMS.forEach((d, k) => { const x = grains.wholes[d]; t.whole.all++; if (x.tier === 'clear') { t.whole.n++; const mean = membersOf(d).reduce((a, y, _, l) => a + y.sign * own[y.id] / l.length, 0); if (Math.sign(x.lean) === Math.sign(mean)) t.whole.right++; } });
    for (const x of grains.also) { const right = own[x.grain] * z.dims[AXIS_KEYS.indexOf(x.of)] < 0; t.also.n++; if (right) t.also.right++; }
    for (const x of GRAINS.filter((y) => AXIS_KEYS.includes(y.of))) { const v = z.dims[AXIS_KEYS.indexOf(x.of)]; if (Math.abs(v) >= 0.5 && Math.abs(own[x.id]) >= 0.5 && v * own[x.id] < 0) { t.also.truth++; if (grains.also.some((y) => y.grain === x.id)) t.also.found++; } }
  }
  return t;
}

const corr = (x, y) => { const m = (v) => v.reduce((a, b) => a + b, 0) / v.length; const [a, b] = [m(x), m(y)]; const s = (f) => x.reduce((t, _, i) => t + f(i), 0); return s((i) => (x[i] - a) * (y[i] - b)) / (Math.sqrt(s((i) => (x[i] - a) ** 2) * s((i) => (y[i] - b) ** 2)) || 1); };
export const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '-').padStart(5);
/** 뚜렷한 결을 되찾은 비율 한 줄: 뚜렷하게 맞음 + 기움으로 맞음 / 반대로 / 모름 */
export const line = (g) => `${pct(g.cr, g.strong)} + ${pct(g.lr, g.strong)} / ${pct(g.cw + g.lw, g.strong)} / ${pct(g.strong - g.cr - g.lr - g.cw - g.lw, g.strong)}`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const count = Number(process.argv[2]) || 60;
  const roads = (process.argv[3] ?? 'deep,full,short').split(',');
  const engine = createEngine();
  let salt = 900;
  for (const road of roads) {
    const [path, again] = road.split(':'); // 이름[+rest]:결과 뒤 더 묻기
    const [name, on] = path.split('+'); const rest = on === 'rest';
    const more = Number(again) || 0;
    const plan = PLANS[name];
    console.log(`\n■ ${name}${rest ? ' + 나머지 도막' : ''}${more ? ` + 더 묻기 ${more}번` : ''} | 한 줄 ${count}명 | 짧은 물음 ${plan.reduce((a, x) => a + (x.quick?.letters ?? 0) + (x.quick?.nature ?? 0), 0)}`);
    for (const who of ['clear', 'apart', 'mixed']) {
      const t = measure(engine, { plan, who, count, more, rest, salt: salt++ });
      console.log(`  ${who.padEnd(6)} 되찾음 네글자결 ${line(t.axis)} | 기질·성품결 ${line(t.trait)} | 뚜렷이라 한 것의 방향 ${pct(t.all.hit, t.all.clear)} 기움 ${pct(t.all.leanHit, t.all.lean)} | 흐린 결을 뚜렷 ${pct(t.all.flatClear, t.all.flat)} | 네 글자 뚜렷 ${pct(t.letters.right, t.letters.n)} 틀림 ${pct(t.letters.wrong, t.letters.n)}`);
      console.log(`         글자와 다른 면: 짚은 것 가운데 맞음 ${pct(t.also.right, t.also.n)} (${t.also.n}개), 있는 것을 찾음 ${pct(t.also.found, t.also.truth)}, 한 사람에 ${(t.also.n / t.runs).toFixed(1)}개 | 묶음 뚜렷 ${pct(t.whole.n, t.whole.all)} 방향 ${pct(t.whole.right, t.whole.n)} | 결마다 근거 ${(t.all.seen / t.all.n).toFixed(1)}`);
      if (process.argv[4] === 'each') console.log(GRAINS.map((x) => `    ${x.id.padEnd(17)} 근거 ${(t.grain[x.id].seen / t.runs).toFixed(1)} 짧은물음 ${(t.grain[x.id].asked / t.runs).toFixed(1)} | ${line(t.grain[x.id])}`).join('\n'));
    }
    if (process.argv[4] === 'overlap') {
      // 참값이 서로 상관없는 사람들에서 읽은 값끼리 함께 움직이면, 같은 답을 나누어 쓴 탓이다
      const { est } = measure(engine, { plan, who: 'apart', count: count * 2, salt: salt++ });
      const near = GRAINS.flatMap((a, i) => GRAINS.slice(i + 1).map((b, j) => [corr(est.map((x) => x[i]), est.map((x) => x[i + 1 + j])), a.id, b.id])).sort((x, y) => Math.abs(y[0]) - Math.abs(x[0]));
      console.log(`  읽은 값끼리의 겹침(상관, 참값은 서로 상관없음, ${est.length}명): ${near.slice(0, 8).map(([r, a, b]) => `${a}~${b} ${r.toFixed(2)}`).join(', ')} | 크기 0.3 넘는 짝 ${near.filter((x) => Math.abs(x[0]) > 0.3).length} / ${near.length}`);
    }
    for (const how of ['random', 'first']) { const t = measure(engine, { plan, who: 'none', how, count, more, rest, salt: salt++ }); console.log(`  ${how.padEnd(6)} 결마다 뚜렷 ${pct(t.all.clear, t.all.n)} 기움 ${pct(t.all.lean, t.all.n)} | 묶음 뚜렷 ${pct(t.whole.n, t.whole.all)}`); }
  }
}
