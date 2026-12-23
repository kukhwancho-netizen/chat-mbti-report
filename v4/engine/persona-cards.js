// 결과를 넘겨 보는 카드로 만든다. 새로 셈하지 않고 persona.js의 결과에서 고르기만 한다.
// 같은 결과와 같은 옵션이면 늘 같은 카드. 외부 호출·난수·시계 없음. 사주는 사주 카드에만 쓴다.
import { AXES, TRAITS } from './scenes.js';
import { NICKNAMES, BLANK_NICKNAMES, DAILY, MATES, POT, POT_BLANK, BOWLS, HALF_BOWLS, GROWN, SAJU_LINES, HEDGES, BLANKS } from './persona-cards-text.js';
import { WITNESSES } from './persona-cards-witness.js';

const CODES = Object.freeze({
  E: ['EI', 1], I: ['EI', -1], S: ['SN', 1], N: ['SN', -1], T: ['TF', 1], F: ['TF', -1], J: ['JP', 1], P: ['JP', -1],
  A: ['newness', 1], a: ['newness', -1], R: ['risk', 1], r: ['risk', -1], W: ['warmth', 1], w: ['warmth', -1], D: ['endure', 1], d: ['endure', -1],
  H: ['steer', 1], h: ['steer', -1], G: ['together', 1], g: ['together', -1], B: ['beyond', 1], b: ['beyond', -1],
});
const ANIMALS = Object.freeze({ rat: '쥐', ox: '소', tiger: '호랑이', rabbit: '토끼', dragon: '용', snake: '뱀', horse: '말', sheep: '양', monkey: '원숭이', rooster: '닭', dog: '개', pig: '돼지' });
const COLORS = Object.freeze({ blue: '푸른', red: '붉은', yellow: '누런', white: '하얀', black: '검은' });
const DIMS = [...Object.keys(AXES), ...Object.keys(TRAITS)];
const ADULT = 19; // 이 나이부터 어른의 일(회사, 돈벌이)이 나오는 글을 쓴다

const nameOf = (d) => (AXES[d] ?? TRAITS[d]).name;
const sideOf = (d, plus) => (AXES[d] ? AXES[d][plus ? 'plusSide' : 'minusSide'] : TRAITS[d][plus ? 'plus' : 'minus']);
const keyOf = (e) => `${e.sceneId}/${e.itemId ?? ''}/${e.choiceId ?? e.answerId}`;

function hash(...parts) {
  let h = 2166136261;
  for (const ch of parts.join('|')) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * result와 { animal, color, saju, age } → 카드 여덟 장 [{ id, kind, title, tier, ... }]
 * animal·color는 game/animals.js의 이름(horse, white)이나 한글(말, 하얀). saju는 computeSaju의 결과(없으면 사주 카드를 비운다). age를 모르면 어른으로 본다.
 * tier: clear(뚜렷) · leaning(조금) · open(모름). why: 실제로 고른 것 [{ source, sceneId, choiceId | itemId+answerId, moment, text }]
 * ask: 모르는 칸에만. extendSession(session, ask)에 넘기면 그쪽을 더 묻는다.
 */
export function resultCards(result, { animal = null, color = null, saju = null, age = null } = {}) {
  const read = { ...result.axes, ...result.traits };
  const grownUp = age === null || age >= ADULT;
  // 고르기의 씨앗. 같은 답이면 같은 카드가 나오고, 답이 하나라도 다르면 달라질 수 있다
  const seed = [result.seed, ...result.arc.map((x) => x.choiceId), ...result.recallArc.map((x) => x.answerId)].join();
  const roll = (...parts) => hash(seed, ...parts);
  const vary = (list, ...parts) => list[Math.floor(roll(...parts) * list.length)];

  const known = (d) => read[d].tier !== 'open';
  const power = (d) => Math.abs(read[d].lean) + (read[d].tier === 'clear' ? 0.5 : 0);
  const fits = ({ codes, adult }) => (grownUp || !adult) && [...codes].every((c) => known(CODES[c][0]) && Math.sign(read[CODES[c][0]].lean) === CODES[c][1]);
  const dimsOf = ({ codes }) => [...codes].map((c) => CODES[c][0]);
  const tierOf = (dims) => (dims.every((d) => read[d].tier === 'clear') ? 'clear' : 'leaning');
  const valueOf = (dims) => dims.map((d) => ({ dim: d, name: nameOf(d), side: read[d].lean > 0 ? 'plus' : 'minus', label: sideOf(d, read[d].lean > 0), lean: read[d].lean, tier: read[d].tier }));

  // 「왜?」. 그쪽으로 실제로 고른 것 가운데 덜 꺼낸 것부터
  const told = new Map();
  const quote = (e) => ({ source: e.source, sceneId: e.sceneId, ...(e.itemId ? { itemId: e.itemId, answerId: e.answerId } : { choiceId: e.choiceId }), moment: e.moment, text: e.text });
  const whyOf = (dims, count = 1) => {
    const out = [];
    for (const d of dims) {
      const own = result.evidence.filter((e) => e.dim === d && e.pull > 0 === read[d].lean > 0 && !out.some((x) => keyOf(x) === keyOf(e)))
        .sort((a, b) => ((told.get(keyOf(a)) ?? 0) - (told.get(keyOf(b)) ?? 0)) * 0.4 + Math.abs(b.pull) - Math.abs(a.pull)).slice(0, count);
      out.push(...own);
    }
    for (const e of out) told.set(keyOf(e), (told.get(keyOf(e)) ?? 0) + 1);
    return out.map(quote);
  };

  // 한 결과 안에서 같은 성향의 농담만 이어지지 않게, 쓴 갈래는 뒤로 민다
  const spent = new Map();
  const choose = (list, tag, { only = null, not = [] } = {}) => {
    const open = list.filter(fits).filter((x) => !dimsOf(x).some((d) => not.includes(d))).filter((x) => !only || tierOf(dimsOf(x)) === only);
    const score = (x) => {
      const dims = dimsOf(x);
      const strength = dims.reduce((sum, d) => sum + power(d), 0) / dims.length + (dims.length - 1) * 0.35;
      const tired = dims.reduce((sum, d) => sum + (spent.get(d) ?? 0), 0) / dims.length;
      return (strength * (0.35 + 1.3 * roll(tag, x.codes, x.text[0]))) / (1 + 0.8 * tired);
    };
    const best = open.map((x) => ({ x, s: score(x) })).sort((a, b) => b.s - a.s)[0]?.x ?? null;
    if (best) for (const d of dimsOf(best)) spent.set(d, (spent.get(d) ?? 0) + 1);
    return best;
  };
  const hedges = [...HEDGES].sort((a, b) => roll('hedge', a) - roll('hedge', b));
  const soften = (text, tier) => (tier === 'leaning' ? `${text} (${hedges.push(hedges.shift()) && hedges.at(-1)})` : text);
  const blanks = [...BLANKS.daily].sort((a, b) => roll('blank', a) - roll('blank', b));
  const aims = DIMS.filter((d) => !known(d));
  const ask = (dims = aims) => ({ focus: dims.length ? dims : DIMS.filter((d) => read[d].tier !== 'clear') });

  const animalName = ANIMALS[animal] ?? (/^[가-힣]+$/.test(animal ?? '') && animal !== '사람' ? animal : '나그네');
  const colorName = animalName === '나그네' ? '' : COLORS[color] ?? (/^[가-힣]+$/.test(color ?? '') ? color : '');
  const who = [colorName, animalName].filter(Boolean).join(' ');

  // 1. 별호
  const nickname = () => {
    // 뚜렷한 것끼리 고를 수 있으면 그것을, 없으면 조금 기운 것까지
    const pick = choose(NICKNAMES, 'nick', { only: 'clear' }) ?? choose(NICKNAMES, 'nick');
    const base = { id: 'nickname', kind: 'nickname', title: '별호', who, animal, color, note: '별호 속 이야기는 비유입니다. 실제로 고른 것은 「왜?」에 있습니다.' };
    if (!pick) {
      const [word, text] = vary(BLANK_NICKNAMES, 'nick');
      return { ...base, tier: 'open', name: `${word} ${who}`, word, text, value: [], why: [], ask: ask() };
    }
    const dims = dimsOf(pick);
    const tier = tierOf(dims);
    const [word, text] = pick.text;
    return { ...base, tier, name: `${word} ${who}`, word, text: soften(text, tier), value: valueOf(dims), why: whyOf(dims, dims.length > 1 ? 1 : 2) };
  };

  // 2. 나라는 국밥. 분량은 기질 넷의 실제 값(-1~1)을 여섯 단계로 나눈 것. 조금 기운 것은 가장 센 단계까지 가지 않는다
  const pot = () => {
    const items = result.temperament.items.map(({ dim, tier, lean }) => {
      const { name, short, more, steps } = POT[dim];
      const base = { dim, name, short, label: nameOf(dim) };
      if (tier === 'open') return { ...base, tier, amount: '?', level: null, value: null, text: vary(POT_BLANK[dim], 'pot', dim), why: [], ask: ask([dim]) };
      const x = lean * more;
      const size = Math.abs(x) >= 0.5 && tier === 'clear' ? 2 : Math.abs(x) >= 0.25 ? 1 : 0;
      const step = x > 0 ? 2 - size : 3 + size;
      const [amount, text] = vary(steps[step], 'pot', dim);
      // level 0(안 넣음)~5(가득), value는 솥에 붓는 양 0~1
      return { ...base, tier, amount, level: 5 - step, value: Math.round(((x + 1) / 2) * 100) / 100, text, why: whyOf([dim]) };
    });
    const { mix } = result.temperament;
    // 셋을 다 알면 묶은 모습으로, 아니면 가장 또렷한 하나로 이름을 붙인다
    const top = [...items].filter((x) => x.tier !== 'open').sort((a, b) => power(b.dim) - power(a.dim))[0];
    const tier = mix.id ? mix.tier : top?.tier ?? 'open';
    const [name, text] = vary(mix.id ? BOWLS[mix.id] : top ? HALF_BOWLS[top.dim][read[top.dim].lean > 0 ? '+' : '-'] : HALF_BOWLS.none, 'bowl');
    return { id: 'gukbap', kind: 'gukbap', title: '나라는 국밥', tier, name, text: soften(text, tier), value: mix.id ? { mix: mix.id, name: mix.name } : null, items, why: [], ...(mix.id ? {} : { ask: ask(mix.missing) }) };
  };

  // 3. 증언. 실제로 고른 행동이라 모두 뚜렷하다. 성격을 말하지 않고 한 일만 말한다
  const witness = () => {
    const pull = (step) => result.evidence.filter((e) => e.source === 'action' && e.sceneId === step.sceneId).reduce((sum, e) => sum + Math.abs(e.pull) * (known(e.dim) && e.pull * read[e.dim].lean > 0 ? 1.4 : 0.8), 0);
    const ranked = result.arc.filter((x) => WITNESSES[x.sceneId]?.lines[x.choiceId])
      .map((x) => ({ x, s: pull(x) * (0.4 + 1.2 * roll('witness', x.sceneId, x.choiceId)) })).sort((a, b) => b.s - a.s);
    const picked = [];
    for (const { x } of ranked) {
      if (picked.length === 3) break;
      const by = WITNESSES[x.sceneId].who;
      if (!picked.some((y) => y.region === x.region || WITNESSES[y.sceneId].who === by)) picked.push(x);
    }
    const items = picked.sort((a, b) => a.step - b.step).map((x) => {
      const { who: name, role, lines } = WITNESSES[x.sceneId];
      return { who: name, role, region: x.region, tier: 'clear', text: lines[x.choiceId], value: x.text, why: [{ source: 'action', sceneId: x.sceneId, choiceId: x.choiceId, moment: x.moment, text: `${x.moment}, ${x.text}` }] };
    });
    return { id: 'witness', kind: 'witness', title: '길에서 만난 이들의 증언', tier: items.length ? 'clear' : 'open', text: items.length ? '모두 이번 길에서 실제로 고른 일입니다.' : BLANKS.witness[0], value: null, items, why: [] };
  };

  // 4. 이럴 때 나는. 뚜렷한 것만 세게 말하고, 뚜렷한 것이 없는 장면에서는 조금 기운 것을 살살 말한다
  const daily = () => {
    const items = Object.entries(DAILY).map(([id, { title, lines }]) => {
      const pick = choose(lines, `daily-${id}`, { only: 'clear' }) ?? choose(lines, `daily-${id}`);
      if (!pick) return { id, title, tier: 'open', text: blanks.shift(), value: [], why: [], ask: ask() };
      const dims = dimsOf(pick);
      const tier = tierOf(dims);
      return { id, title, tier, text: soften(pick.text[0], tier), value: valueOf(dims), why: whyOf(dims) };
    });
    return { id: 'daily', kind: 'daily', title: '이럴 때 나는', tier: best(items), text: '', value: null, items, why: [], note: '이런 일이 있었다는 말이 아니라, 고른 답으로 그려 본 모습입니다.' };
  };

  // 5. 길동무. 찰떡과 티격태격은 서로 다른 갈래에서 고른다
  const mates = () => {
    const good = choose(MATES, 'good');
    const spat = good && (choose(MATES, 'spat', { not: dimsOf(good) }) ?? choose(MATES.filter((x) => x !== good), 'spat'));
    if (!good || !spat) return { id: 'mates', kind: 'mates', title: '길동무', tier: 'open', text: vary(BLANKS.mates, 'mates'), value: null, items: [], why: [], ask: ask() };
    const item = (id, title, pick, i) => { const dims = dimsOf(pick); const tier = tierOf(dims); return { id, title, tier, text: soften(pick.text[i], tier), value: valueOf(dims), why: whyOf(dims) }; };
    const items = [item('good', '찰떡 길동무', good, 0), item('spat', '티격태격 길동무', spat, 1)];
    return { id: 'mates', kind: 'mates', title: '길동무', tier: best(items), text: '투닥거린다고 나쁜 사이는 아닙니다. 심심하지 않은 사이입니다.', value: null, items, why: [] };
  };

  // 6. 살며 기른 것. 달라진 것 하나를 먼저, 없으면 그대로인 것 하나. 웃기지 않는다
  const grown = () => {
    const base = { id: 'grown', kind: 'grown', title: '살며 기른 것' };
    const all = [...result.character.items, ...result.temperament.items];
    const size = (x) => (x.since.kind === 'changed' ? 2 : 0) + (x.since.tier === 'clear' ? 1 : 0) + Math.min(x.since.from.count, x.since.to.count) * 0.1 + roll('grown', x.dim) * 0.05;
    const pick = all.filter((x) => x.since.from).sort((a, b) => size(b) - size(a))[0];
    if (!pick) {
      const kinds = all.map((x) => x.since.kind);
      const young = age !== null && age < 20;
      const why = young ? 'young' : result.evidence.every((e) => e.imagined === null) ? 'age' : kinds.includes('mixed') ? 'mixed' : 'few';
      return { ...base, tier: 'open', text: vary(BLANKS.grown[why], 'grown'), reason: why, value: null, then: null, now: null, why: [], ...(why === 'few' || why === 'mixed' ? { ask: ask(result.character.items.map((x) => x.dim)) } : {}) };
    }
    const { from, to, kind, tier } = pick.since;
    const sign = (x) => (x.side === 'plus' ? '+' : '-');
    const side = ({ label, basis }) => ({ label, why: [basis] });
    return {
      ...base, tier, dim: pick.dim, name: pick.name, change: kind, text: `${tier === 'leaning' ? '조금 비친 것을 말하자면, ' : ''}${GROWN[pick.dim][sign(from) + sign(to)]}`,
      value: { from: from.label, to: to.label, counts: [from.count, to.count] }, then: side(from), now: side(to), why: [from.basis, to.basis].map(({ toward, ...x }) => x),
      note: '그 시절을 떠올리며 고른 답으로 견주었습니다. 실제와 다를 수 있습니다.',
    };
  };

  // 7. 할아버지의 사주 한마디. 성향을 쓰지 않고, 태어난 때의 글자만 본다
  const elder = () => {
    const base = { id: 'saju', kind: 'saju', title: '할아버지의 사주 한마디', note: '사주는 재미로 봅니다. 앞의 카드들과 섞지 않았습니다.' };
    if (!saju?.ok) return { ...base, tier: 'open', text: vary(saju ? SAJU_LINES.away : SAJU_LINES.none, 'saju'), value: null, items: [], why: [] };
    const born = JSON.stringify(Object.values(saju.pillars).map((p) => p?.name ?? ''));
    const say = (list, tag) => list[Math.floor(hash(born, tag) * list.length)];
    const items = [];
    const { stem, stemKo } = saju.pillars.day;
    items.push({ id: 'stem', text: say(SAJU_LINES.stem[stem], 'stem'), value: `태어난 날의 글자 ${stemKo}` });
    // 많고 적음은 고르게 나눈 몫(20)과의 차이로 본다
    const far = (group) => Object.entries(group).map(([k, v]) => ({ k, v, gap: v - 20 })).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))[0];
    const god = far(saju.tenGods);
    const lines = SAJU_LINES.gods[god.k];
    items.push({ id: 'gods', text: say(!grownUp && god.gap > 0 && lines.young ? lines.young : lines[god.gap > 0 ? 'more' : 'less'], 'gods'), value: `${god.k} ${Math.round(god.v)} (고르면 20)` });
    const el = far(saju.elements);
    const KO = { wood: '목', fire: '화', earth: '토', metal: '금', water: '수' };
    items.push({ id: 'elements', text: say(SAJU_LINES.elements[el.k][el.gap > 0 ? 'more' : 'less'], 'el'), value: `${KO[el.k]} 기운 ${Math.round(el.v)} (고르면 20)` });
    return { ...base, tier: 'clear', text: say(SAJU_LINES.close, 'close'), value: null, items: items.map((x) => ({ ...x, tier: 'clear', why: [{ source: 'saju', text: x.value }] })), why: [] };
  };

  const best = (items) => ['clear', 'leaning'].find((t) => items.some((x) => x.tier === t)) ?? 'open';
  const cards = [nickname(), pot(), witness(), daily(), mates(), grown(), elder()];
  return [...cards, { id: 'share', kind: 'share', title: '공유 그림', tier: cards[0].tier, options: ['nickname', 'gukbap'], text: '별호와 국밥 가운데 하나를 골라 그림으로 저장합니다.', value: null, why: [] }];
}
