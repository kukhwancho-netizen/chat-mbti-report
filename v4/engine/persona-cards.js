// 결과를 넘겨 보는 카드로 만든다. 새로 셈하지 않고 persona.js의 결과에서 고르기만 한다.
// 같은 결과와 같은 옵션이면 늘 같은 카드. 외부 호출·난수·시계 없음. 사주는 사주 카드에만 쓴다.
import { AXES, TRAITS, TRAVELER } from './scenes.js';
import { withJosa } from './josa.js';
import { NICKNAMES, BLANK_NICKNAMES, DAILY, MATES, POT, POT_BLANK, BOWLS, HALF_BOWLS, GROWN, SAJU_LINES, SOMETIMES, BECAUSE, BLANKS, BLANK_BOTH } from './persona-cards-text.js';
import { WITNESSES } from './persona-cards-witness.js';

const CODES = Object.freeze({
  E: ['EI', 1], I: ['EI', -1], S: ['SN', 1], N: ['SN', -1], T: ['TF', 1], F: ['TF', -1], J: ['JP', 1], P: ['JP', -1],
  A: ['newness', 1], a: ['newness', -1], R: ['risk', 1], r: ['risk', -1], W: ['warmth', 1], w: ['warmth', -1], D: ['endure', 1], d: ['endure', -1],
  H: ['steer', 1], h: ['steer', -1], G: ['together', 1], g: ['together', -1], B: ['beyond', 1], b: ['beyond', -1],
});
const ANIMALS = Object.freeze({ rat: '쥐', ox: '소', tiger: '호랑이', rabbit: '토끼', dragon: '용', snake: '뱀', horse: '말', sheep: '양', monkey: '원숭이', rooster: '닭', dog: '강아지', pig: '돼지' });
const COLORS = Object.freeze({ blue: '푸른', red: '붉은', yellow: '누런', white: '하얀', black: '검은' });
const CODE_OF = Object.fromEntries(Object.entries(CODES).map(([c, [d, s]]) => [d + (s > 0 ? '+' : '-'), c]));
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
 * result와 { animal, color, saju, age } → 넘겨 보는 카드 [{ id, kind, title, tier, front, ... }]. 여덟 장이고, 어린 때와 지금을 견줄 만한 것이 없으면 「살며 기른 것」이 빠져 일곱 장이다.
 * front: 접지 않고 먼저 보이는 글 [{ label, big, small, tier }]. 한 카드에 하나, 「이럴 때 나는」만 둘. 나머지 items는 folded: true로 접어 둔다.
 * tier는 글에 토를 달지 않고 카드 구석의 작은 표시(뚜렷·조금)로 보인다. because: 「왜?」의 첫 줄. 횟수는 실제로 센 수이고 counts는 [그쪽으로 고른 답, 그 성향이 드러난 답 전부].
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
  const whole = new Map();
  for (const e of result.evidence) whole.set(keyOf(e), (whole.get(keyOf(e)) ?? 0) + Math.abs(e.pull));
  const quote = (e) => ({ source: e.source, sceneId: e.sceneId, ...(e.itemId ? { itemId: e.itemId, answerId: e.answerId } : { choiceId: e.choiceId }), moment: e.moment, text: e.text });
  const whyOf = (dims, count = 1) => {
    const out = [];
    for (const d of dims) {
      // 한눈에 봐도 이 성향인 답(그 답이 말해 주는 것 가운데 이 갈래의 몫이 큰 것)을 먼저
      const worth = (e) => Math.abs(e.pull) * (0.2 + Math.abs(e.pull) / whole.get(keyOf(e))) - (told.get(keyOf(e)) ?? 0) * 0.12;
      const own = result.evidence.filter((e) => e.dim === d && e.pull > 0 === read[d].lean > 0 && !out.some((x) => keyOf(x) === keyOf(e)))
        .sort((a, b) => worth(b) - worth(a)).slice(0, count);
      out.push(...own);
    }
    for (const e of out) told.set(keyOf(e), (told.get(keyOf(e)) ?? 0) + 1);
    return out.map(quote);
  };

  // 농담과 까닭을 잇는 한 줄. 「따져 보는 답을 6번 골랐습니다.」
  const becauseOf = (dims) => {
    const rows = dims.map((d) => {
      const own = result.evidence.filter((e) => e.dim === d);
      return { dim: d, words: BECAUSE[CODE_OF[d + (read[d].lean > 0 ? '+' : '-')]], counts: [own.filter((e) => e.pull > 0 === read[d].lean > 0).length, own.length] };
    });
    return { because: `${rows.map(({ words, counts }) => `${withJosa(words, '을/를')} ${counts[0]}번`).join(', ')} 골랐습니다.`, counts: rows.map((x) => x.counts) };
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
  const aims = DIMS.filter((d) => !known(d));
  // 두 모습이 정말 다 나온 갈래가 있을 때만 엇갈렸다는 글을 쓴다. 답이 모자라 빈 칸에는 모자란다는 글만 쓴다
  const both = aims.some((d) => [1, -1].every((s) => result.evidence.some((e) => e.dim === d && e.pull * s > 0)));
  const blanks = BLANKS.daily.filter((x) => both || !BLANK_BOTH.test(x)).sort((a, b) => roll('blank', a) - roll('blank', b));
  const ask = (dims = aims) => ({ focus: dims.length ? dims : DIMS.filter((d) => read[d].tier !== 'clear') });

  const animalName = ANIMALS[animal] ?? (/^[가-힣]+$/.test(animal ?? '') && animal !== '사람' ? animal : TRAVELER);
  const colorName = animalName === TRAVELER || animalName === ANIMALS.dog ? '' /* 강아지는 빛깔 없이 부른다 */ : COLORS[color] ?? (/^[가-힣]+$/.test(color ?? '') ? color : '');
  const who = [colorName, animalName].filter(Boolean).join(' ');

  // 1. 별호
  const nickname = () => {
    // 뚜렷한 것끼리 고를 수 있으면 그것을, 없으면 조금 기운 것까지
    const pick = choose(NICKNAMES, 'nick', { only: 'clear' }) ?? choose(NICKNAMES, 'nick');
    const base = { id: 'nickname', kind: 'nickname', title: '별호', who, animal, color, note: '별호 속 이야기와 숫자는 비유입니다. 실제로 세어 보지는 않았습니다. 진짜로 고른 것은 「왜?」에 있습니다.' };
    if (!pick) {
      const [word, text] = vary(BLANK_NICKNAMES, 'nick');
      return { ...base, tier: 'open', front: [{ big: `${word} ${who}`, small: text, tier: 'open' }], name: `${word} ${who}`, word, text, value: [], why: [], ask: ask() };
    }
    const dims = dimsOf(pick);
    const tier = tierOf(dims);
    const [word, line] = pick.text;
    const text = tier === 'leaning' ? `${line} ${vary(SOMETIMES, 'sometimes')}` : line;
    return { ...base, tier, front: [{ big: `${word} ${who}`, small: text, tier }], name: `${word} ${who}`, word, text, value: valueOf(dims), ...becauseOf(dims), why: whyOf(dims, dims.length > 1 ? 1 : 2) };
  };

  // 2. 나라는 국밥. 들어간 것은 접어 두고, 모르는 것이 둘 이상이면 한 줄로 묶는다. 분량은 기질 넷의 실제 값(-1~1)을 여섯 단계로 나눈 것. 조금 기운 것은 가장 센 단계까지 가지 않는다
  const pot = () => {
    const all = result.temperament.items.map(({ dim, tier, lean }) => {
      const { name, short, more, steps } = POT[dim];
      const base = { dim, name, short, label: nameOf(dim), folded: true };
      if (tier === 'open') return { ...base, tier, amount: '?', level: null, value: null, text: vary(POT_BLANK[dim], 'pot', dim), why: [], ask: ask([dim]) };
      const x = lean * more;
      const size = Math.abs(x) >= 0.5 && tier === 'clear' ? 2 : Math.abs(x) >= 0.25 ? 1 : 0;
      const step = x > 0 ? 2 - size : 3 + size;
      const [amount, text] = vary(steps[step], 'pot', dim);
      // level 0(안 넣음)~5(가득), value는 솥에 붓는 양 0~1
      return { ...base, tier, amount, level: 5 - step, value: Math.round(((x + 1) / 2) * 100) / 100, text, ...becauseOf([dim]), why: whyOf([dim]) };
    });
    const shut = all.filter((x) => x.tier === 'open').map((x) => x.dim);
    const items = shut.length < 2 ? all : [...all.filter((x) => x.tier !== 'open'),
      { dim: null, dims: shut, name: `아직 뚜껑 못 연 단지 ${shut.length}개`, short: '단지', label: '', folded: true, tier: 'open', amount: '?', level: null, value: null, text: '우물에서 열기', why: [], ask: ask(shut) }];
    const { mix } = result.temperament;
    // 셋을 다 알면 묶은 모습으로, 아니면 가장 또렷한 하나로 이름을 붙인다
    const top = all.filter((x) => x.tier !== 'open').sort((a, b) => power(b.dim) - power(a.dim))[0];
    const tier = mix.id ? mix.tier : top?.tier ?? 'open';
    const [name, text] = vary(mix.id ? BOWLS[mix.id] : top ? HALF_BOWLS[top.dim][read[top.dim].lean > 0 ? '+' : '-'] : HALF_BOWLS.none, 'bowl');
    return { id: 'gukbap', kind: 'gukbap', title: '나라는 국밥', tier, front: [{ big: name, small: text, tier }], name, text, value: mix.id ? { mix: mix.id, name: mix.name } : null, items, why: [], ...(mix.id ? {} : { ask: ask(mix.missing) }) };
  };

  // 3. 길에서 만난 이들이 본 나. 실제로 고른 행동이라 모두 뚜렷하다. 성격을 말하지 않고 한 일만 말한다. 웃긴 하나를 앞에, 둘은 접어 둔다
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
    const best = picked.find((x) => WITNESSES[x.sceneId].front.includes(x.choiceId)) ?? picked[0];
    const items = [...picked.filter((x) => x === best), ...picked.filter((x) => x !== best).sort((a, b) => a.step - b.step)].map((x, i) => {
      const { who: name, role, lines } = WITNESSES[x.sceneId];
      return { who: name, role, region: x.region, tier: 'clear', folded: i > 0, text: lines[x.choiceId], value: x.text, why: [{ source: 'action', sceneId: x.sceneId, choiceId: x.choiceId, moment: x.moment, text: `${x.moment}, ${x.text}` }] };
    });
    return { id: 'witness', kind: 'witness', title: '길에서 만난 이들이 본 나', tier: items.length ? 'clear' : 'open', front: [items.length ? { big: items[0].text, small: items[0].who, tier: 'clear' } : { big: BLANKS.witness[0], small: '', tier: 'open' }], text: items.length ? '모두 이번 길에서 실제로 고른 일입니다.' : BLANKS.witness[0], value: null, items, why: [] };
  };

  // 4. 이럴 때 나는. 뚜렷한 것부터 두 장면을 먼저 보이고 둘은 접는다. 뚜렷한 것이 없는 장면에서는 조금 기운 것을 「어떤 날은」으로 말한다
  const daily = () => {
    const RANK = { clear: 0, leaning: 1, open: 2 };
    const items = Object.entries(DAILY).map(([id, { title, lines }]) => {
      const pick = choose(lines, `daily-${id}`, { only: 'clear' }) ?? choose(lines, `daily-${id}`);
      if (!pick) return { id, title, tier: 'open', text: blanks.shift(), value: [], why: [], ask: ask() };
      const dims = dimsOf(pick);
      const tier = tierOf(dims);
      return { id, title: tier === 'leaning' ? `${title}, 어떤 날은` : title, tier, text: pick.text[0], value: valueOf(dims), ...becauseOf(dims), why: whyOf(dims) };
    }).sort((a, b) => RANK[a.tier] - RANK[b.tier] || roll('daily-front', a.id) - roll('daily-front', b.id)).map((x, i) => ({ ...x, folded: i > 1 }));
    return { id: 'daily', kind: 'daily', title: '이럴 때 나는', tier: best(items), front: items.slice(0, 2).filter((x, i) => i === 0 || x.tier !== 'open').map((x) => ({ big: x.text, small: x.title, tier: x.tier })), text: '', value: null, items, why: [], note: '이런 일이 있었다는 말이 아니라, 고른 답으로 그려 본 모습입니다.' };
  };

  // 5. 길동무. 찰떡을 앞에, 티격태격은 접어 둔다. 찰떡과 티격태격은 서로 다른 갈래에서 고른다
  const mates = () => {
    const good = choose(MATES, 'good');
    const spat = good && (choose(MATES, 'spat', { not: dimsOf(good) }) ?? choose(MATES.filter((x) => x !== good), 'spat'));
    const empty = vary(BLANKS.mates, 'mates');
    if (!good || !spat) return { id: 'mates', kind: 'mates', title: '길동무', tier: 'open', front: [{ big: empty, small: '', tier: 'open' }], text: empty, value: null, items: [], why: [], ask: ask() };
    const item = (id, titles, pick, i) => { const dims = dimsOf(pick); const tier = tierOf(dims); return { id, title: titles[tier === 'clear' ? 0 : 1], tier, folded: i > 0, text: pick.text[i], value: valueOf(dims), ...becauseOf(dims), why: whyOf(dims) }; };
    const items = [item('good', ['찰떡 길동무', '찰떡일지도 모르는 길동무'], good, 0), item('spat', ['티격태격 길동무', '어쩌다 티격태격할 길동무'], spat, 1)];
    return { id: 'mates', kind: 'mates', title: '길동무', tier: best(items), front: [{ big: items[0].text, small: items[0].title, tier: items[0].tier }], text: '투닥거린다고 나쁜 사이는 아닙니다. 심심하지 않은 사이입니다.', value: null, items, why: [] };
  };

  // 6. 살며 기른 것. 네 글자와 일곱 갈래 가운데 가장 크게 달라진 것 하나, 없으면 가장 그대로인 것 하나.
  // 어느 쪽도 할 만한 말이 없으면 카드를 내지 않는다. 웃기지 않는다
  const grown = () => {
    const pick = ['changed', 'always'].flatMap((kind) => Object.entries(result.since).filter(([, x]) => x.kind === kind).sort(([, a], [, b]) => (b.tier === 'clear') - (a.tier === 'clear') || b.size - a.size))[0];
    if (!pick) return null;
    const [dim, { from, to, kind, tier }] = pick;
    const sign = (x) => (x.side === 'plus' ? '+' : '-');
    const side = ({ label, basis }) => ({ label, why: [basis] });
    const text = GROWN[dim][sign(from) + sign(to)];
    return {
      id: 'grown', kind: 'grown', title: '살며 기른 것', tier, front: [{ big: text, small: kind === 'changed' ? `어릴 때는 ${from.label}, 그 뒤로는 ${to.label}` : `어릴 때도 그 뒤로도 ${to.label}`, tier }],
      dim, name: nameOf(dim), change: kind, text,
      value: { from: from.label, to: to.label, counts: [from.count, to.count] }, then: side(from), now: side(to), why: [from.basis, to.basis].map(({ toward, ...x }) => x),
      note: '그 시절을 떠올리며 고른 답으로 견주었습니다. 실제와 다를 수 있습니다.',
    };
  };

  // 7. 할아버지의 사주 한마디. 성향을 쓰지 않고, 태어난 때의 글자만 본다
  const elder = () => {
    const base = { id: 'saju', kind: 'saju', title: '할아버지의 사주 한마디', note: '사주는 재미로 봅니다. 앞의 카드들과 섞지 않았습니다.' };
    const quiet = vary(saju ? SAJU_LINES.away : SAJU_LINES.none, 'saju');
    if (!saju?.ok) return { ...base, tier: 'open', front: [{ big: quiet, small: '', tier: 'open' }], text: quiet, value: null, items: [], why: [] };
    const born = JSON.stringify(Object.values(saju.pillars).map((p) => p?.name ?? ''));
    const say = (list, tag) => list[Math.floor(hash(born, tag) * list.length)];
    const items = [];
    const { stem, stemKo } = saju.pillars.day;
    items.push({ id: 'stem', text: say(SAJU_LINES.stem[stem], 'stem'), value: `태어난 날의 글자 ${stemKo}` });
    // 많고 적음은 고르게 나눈 몫(20)과의 차이로 본다
    const far = (group) => Object.entries(group).map(([k, v]) => ({ k, v, gap: v - 20 })).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))[0];
    const god = far(saju.tenGods);
    const lines = SAJU_LINES.gods[god.k];
    items.push({ id: 'gods', text: say(!grownUp && god.gap > 0 && lines.young ? lines.young : lines[god.gap > 0 ? 'more' : 'less'], 'gods'), value: `${god.k} ${Math.round(god.v)} (고르게 나누면 20)` });
    const el = far(saju.elements);
    const KO = { wood: '목', fire: '화', earth: '토', metal: '금', water: '수' };
    items.push({ id: 'elements', text: say(SAJU_LINES.elements[el.k][el.gap > 0 ? 'more' : 'less'], 'el'), value: `${KO[el.k]} 기운 ${Math.round(el.v)} (고르게 나누면 20)` });
    const close = say(SAJU_LINES.close, 'close');
    return { ...base, tier: 'clear', front: [{ big: items[0].text, small: close, tier: 'clear' }], text: close, value: null, items: items.map((x, i) => ({ ...x, tier: 'clear', folded: i > 0, why: [{ source: 'saju', text: x.value }] })), why: [] };
  };

  const best = (items) => ['clear', 'leaning'].find((t) => items.some((x) => x.tier === t)) ?? 'open';
  const cards = [nickname(), pot(), witness(), daily(), mates(), grown(), elder()].filter(Boolean);
  return [...cards, { id: 'share', kind: 'share', title: '공유 그림', tier: cards[0].tier, front: [{ big: '공유 그림', small: '별호와 국밥 가운데 하나를 골라 그림으로 저장합니다.', tier: cards[0].tier }], options: ['nickname', 'gukbap'], text: '별호와 국밥 가운데 하나를 골라 그림으로 저장합니다.', value: null, why: [] }];
}
