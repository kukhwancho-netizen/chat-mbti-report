// 결과 하나(result)를 「자세히 보기」로 펼친다. 새로 셈하지 않고, 이미 정한 것과 그 근거만 다시 놓는다.
// 정해지지 않은 자리는 양쪽을 늘어놓지 않고 비운 채, 무엇을 더 물으면 알 수 있는지 적는다.
import { AXES, TRAITS } from './scenes.js';
import { withJosa } from './josa.js';
import { WELLS } from './persona.js';
import { FACETS, facetOf } from './persona-facets.js';
import { GRAINS } from './persona-grains.js';
import { LETTERS, POWERS, POWER_NOTE, LAST_POWER, MEETS, AREAS, SIDES, WIDE, WIDE_NOTE, ASKS } from './persona-detail-text.js';

const AXIS_KEYS = Object.keys(AXES);
const TRAIT_KEYS = Object.keys(TRAITS);
const PARTS = { bond: ['EI', 'TF', 'warmth', 'together'], rift: ['EI', 'TF', 'JP', 'steer'], work: ['JP', 'endure', 'steer', 'together', 'SN', 'EI', 'newness', 'risk'], speak: ['EI', 'SN', 'TF', 'JP'], rest: ['EI', 'JP', 'endure', 'together'] };
const DEEPER = { bond: 'bond', rift: 'rift', work: 'craft', rest: 'tired' }; // 영역마다 이어지는 깊은 우물

/** result → [{ id, group, summary, items:[{ name, value, tier, meaning, basis[], ask? }] }]
 *  tier: clear · leaning · open(비움, value는 '') · seen(그런 순간이 있었음. 판정이 아님)
 *  ask: 더 물으면 알 수 있는 빈자리에만 있다(아는 두 쪽이 엇갈려 묶지 않은 자리에는 없다). { focus:[축이나 갈래] }면 extendSession(session, ask)로,
 *  { well:주제 }면 openWell(session, ask.well)로 그쪽을 더 묻는다. */
export function personaDetails(result) {
  const read = { ...result.axes, ...result.traits };
  const nameOf = (d) => (AXES[d] ?? TRAITS[d]).name;
  const sideOf = (d, plus) => (AXES[d] ? AXES[d][plus ? 'plusSide' : 'minusSide'] : TRAITS[d][plus ? 'plus' : 'minus']);
  const known = (d) => read[d].tier !== 'open';
  const plus = (d) => read[d].lean > 0;
  const soft = (label, tier) => (tier !== 'leaning' ? label : /(?:에서|때)$/.test(label) ? `「${label}」 쪽에 조금 가까움` : `${label}에 조금 가까움`); // 「정해진 틀 안에서에」처럼 토씨가 겹치지 않게

  // 같은 순간이 여러 갈래에 되풀이되지 않게, 덜 쓴 것부터 꺼낸다
  const used = new Map();
  const keyOf = (e) => `${e.sceneId}/${e.itemId ?? ''}/${e.choiceId ?? e.answerId}`;
  const moments = (list, count = 2) => {
    const out = [];
    const rank = (e) => (used.get(keyOf(e)) ?? 0) * 0.5 - Math.abs(e.pull);
    for (const e of [...list].sort((a, b) => rank(a) - rank(b))) {
      if (out.length === count) break;
      if (!out.some((x) => keyOf(x) === keyOf(e))) out.push(e);
    }
    for (const e of out) used.set(keyOf(e), (used.get(keyOf(e)) ?? 0) + 1);
    return out.map(quote);
  };
  const along = (d) => result.evidence.filter((e) => e.dim === d && e.pull > 0 === plus(d));

  const blank = (name, dims, lead = '') => ({
    name, value: '', tier: 'open', basis: [], ask: { focus: dims },
    meaning: `${lead}${withJosa((dims.length > 1 ? dims.slice(0, 2).map((d) => ASKS[d].split(', ')[0]) : [ASKS[dims[0]]]).join(', '), '을/를')} 더 들려주면 알 수 있습니다.`,
  });

  // 깊은 우물에서 답한 것. 아직 열지 않았으면 그 우물을 권하는 빈자리 하나를 둔다
  const wellItems = (id) => {
    const { title, about, count } = WELLS.find((w) => w.id === id);
    const card = (result.wells ?? []).find((w) => w.id === id);
    if (!card) return [{ name: `깊은 우물 「${title}」`, value: '', tier: 'open', basis: [], ask: { well: id }, meaning: `${withJosa(about, '은/는')} 우물에서 ${count}가지를 더 떠올리면 볼 수 있습니다.` }];
    const sides = card.sides.map((s) => ({ name: s.name, value: s.value && soft(s.value, s.tier), tier: s.tier, meaning: [s.text, s.tip].filter(Boolean).join(' '), basis: s.basis, well: id }));
    if (!card.pair) return sides;
    const two = card.sides.slice(0, 2);
    return [{ name: '둘이 만났을 때', value: two.map((s) => s.value).join(' · '), tier: two.every((s) => s.tier === 'clear') ? 'clear' : 'leaning', meaning: card.pair, basis: [], well: id }, ...sides];
  };

  const groups = [];
  // 값이 같은 갈래끼리는 목록의 한 줄이 똑같아진다. 그런 칸은 제 풀이의 첫 문장을 한 줄로 쓴다
  const told = (id, group, items) => add(id, group, items, items.find((x) => x.value)?.meaning?.split(/(?<=[.?!]) /)[0]);
  const add = (id, group, items, summary) => groups.push({ id, group, summary: summary ?? summaryOf(items), items });

  // ── 네 글자
  const letters = AXIS_KEYS.map((d) => {
    if (!known(d)) return blank(nameOf(d), [d], reasonOf(result, d));
    const letter = plus(d) ? AXES[d].plus : AXES[d].minus;
    return { name: nameOf(d), value: `${letter} · ${soft(sideOf(d, plus(d)), read[d].tier)}`, tier: read[d].tier, meaning: LETTERS[letter], basis: moments(along(d)) };
  });
  const four = AXIS_KEYS.every(known) ? AXIS_KEYS.map((d) => (plus(d) ? AXES[d].plus : AXES[d].minus)).join('') : null;
  const missing = AXIS_KEYS.filter((d) => !known(d));
  const weakest = AXIS_KEYS.every((d) => read[d].tier === 'clear') ? 'clear' : 'leaning';
  if (four) {
    const picks = bestFor(result.evidence, AXIS_KEYS, plus);
    const own = picks[0];
    letters.push({
      name: '네 글자가 만났을 때', value: four, tier: weakest, basis: picks.slice(0, 2).map(quote),
      meaning: [weakest === 'leaning' ? '기운 글자까지 넣어 읽으면 이렇습니다.' : '', MEETS[four].meet, own ? `이번에도 ${own.text}` : ''].filter(Boolean).join(' '),
    });
    const [first, second, , last] = powersOf(four);
    letters.push({ name: '먼저 쓰는 힘', value: POWERS[first][0], tier: weakest, meaning: `${POWERS[first][1]} 그 곁을 ${withJosa(`「${POWERS[second][0]}」`, '이/가')} 받칩니다. ${POWER_NOTE}`, basis: [] });
    letters.push({ name: '나중에 쓰는 힘', value: POWERS[last][0], tier: weakest, meaning: `${LAST_POWER} ${POWER_NOTE}`, basis: [] });
  } else letters.push(blank('네 글자가 만났을 때', missing, `${['한', '두', '세', '네'][missing.length - 1]} 글자가 비어 있어 아직 잇지 않았습니다. `));
  add('letters', '네 글자 자세히', letters, (four && fourSum(four, weakest)) ?? AXIS_KEYS.map((d) => (known(d) ? (plus(d) ? AXES[d].plus : AXES[d].minus) : '빈칸')).join(' · '));

  // ── 일곱 갈래. 타고난 기질 넷과 살며 기른 성품 셋을 나누고, 묶어 읽은 모습을 앞에 둔다
  for (const id of ['temperament', 'character']) {
    const { title, items, mix } = result[id];
    const quoteRef = (b) => quote(result.evidence.find((e) => e.sceneId === b.sceneId && e.itemId === b.itemId));
    add(id, title, [
      mix.id ? { name: '묶어 읽은 모습', value: mix.name, tier: mix.tier, meaning: mix.text, basis: mix.basis.map(quoteRef) } : { name: '묶어 읽은 모습', value: '', tier: 'open', meaning: mix.text, basis: [], ask: { focus: mix.missing } },
      ...items.map(({ dim: d, since }) => {
        const then = since.kind === 'always' || since.kind === 'changed' ? ` ${since.text}` : '';
        return known(d)
          ? { name: nameOf(d), value: soft(sideOf(d, plus(d)), read[d].tier), tier: read[d].tier, meaning: sidesOf(d, plus(d)).slice(0, 2).join(' 다만 ') + then, basis: moments(along(d)), since: since.kind }
          : { ...blank(nameOf(d), [d], reasonOf(result, d)), since: since.kind };
      }),
    ], mix.name || undefined);
  }

  // ── 세부 결. 몇 점인지가 아니라 어느 순간에 드러났는지만 말한다
  const facets = [...AXIS_KEYS, ...TRAIT_KEYS].flatMap((d) => FACETS[d].flatMap((facet) => {
    const own = result.evidence.filter((e) => e.dim === d && facetOf(e) === facet.id);
    if (!own.length) return [];
    const high = own.filter((e) => e.pull > 0);
    const low = own.filter((e) => e.pull < 0);
    const [most, less] = high.length >= low.length ? [high, low] : [low, high];
    const tied = most.length === less.length;
    const side = facet[most === high ? 'plus' : 'minus'];
    const back = facet[most === high ? 'minus' : 'plus'];
    const best = (list, count) => [...list].sort((x, y) => Math.abs(y.pull) - Math.abs(x.pull)).slice(0, count);
    return [{
      name: nameOf(d), value: tied ? `${side.name} / ${back.name}` : side.name, tier: 'seen', dim: d, facet: facet.id, often: most.length - less.length,
      meaning: (known(d) ? '' : '이 갈래는 아직 정하지 않았고, 이런 순간이 있었다는 것만 적습니다. ') + (tied ? `${side.meaning} 때로는 반대로, ${back.meaning}` : `${side.meaning}${less.length ? ` 「${back.name}」 같은 순간도 있었습니다.` : most.length === 1 ? ' 이번 길에서는 한 번 보였습니다.' : ''}`),
      basis: [...best(most, tied ? 1 : 2), ...best(less, 1)].map(quote),
    }];
  }));
  // 같은 결을 「성향 스무 결」에서 이미 읽었으면 만나지 않았다고 하지 않는다
  const metGrain = new Set((result.grains?.items ?? []).filter((x) => x.seen > 0).flatMap((x) => (GRAINS.find((g) => g.id === x.id)?.from ?? []).map((k) => k.replace(/^-/, ''))));
  const unseen = [...AXIS_KEYS, ...TRAIT_KEYS].flatMap((d) => FACETS[d].filter((x) => !facets.some((it) => it.dim === d && it.facet === x.id) && !metGrain.has(`${d}.${x.id}`)).map((x) => ({ d, x })));
  if (unseen.length) {
    const names = unseen.slice(0, 2).map(({ x }) => `「${x.plus.name}${x.minus ? ` / ${x.minus.name}` : ''}」`).join(', ');
    facets.push({ name: '아직 만나지 않은 결', value: '', tier: 'open', basis: [], ask: { focus: [...new Set(unseen.map(({ d }) => d))] }, meaning: `${names}${unseen.length > 2 ? ` 같은 결 ${unseen.length}가지` : ''}는 볼 만한 순간이 아직 없었습니다. 조금 더 걸으면 만날 수 있습니다.` });
  }
  // 길에서는 묻지 않는 결 열두 가지. 우물 「타고난 것」, 「기른 것」을 연 사람만 본다
  for (const id of ['born', 'raised']) {
    const card = (result.wells ?? []).find((w) => w.id === id);
    if (!card) { facets.push(...wellItems(id)); continue; }
    for (const s of card.sides) facets.push({ name: s.name, value: s.value, tier: s.tier, dim: s.of, facet: `${id}:${s.key}`, often: s.value.includes(' / ') ? 0 : s.basis.length, meaning: [s.text, s.tip].filter(Boolean).join(' '), basis: s.basis, well: id });
  }
  add('facets', '세부 결', facets, facets.filter((x) => x.tier === 'seen' && x.often > 0).sort((a, b) => b.often - a.often).slice(0, 3).map((x) => x.value).join(' · ') || undefined);

  // ── 관계, 다툼, 일과 공부, 말, 지칠 때
  for (const [id, { title, dims }] of Object.entries(AREAS)) {
    const items = PARTS[id].filter(known).map((d) => {
      const [name, high, low] = dims[d];
      return { name, value: soft(sideOf(d, plus(d)), read[d].tier), tier: read[d].tier, meaning: plus(d) ? high : low, basis: moments(along(d), 1) };
    });
    const dark = PARTS[id].filter((d) => !known(d));
    if (dark.length) items.push(blank('아직 모르는 것', dark));
    told(id, title, [...items, ...(DEEPER[id] ? wellItems(DEEPER[id]) : [])]);
  }
  for (const id of ['wish', 'wave']) add(id, WELLS.find((w) => w.id === id).title, wellItems(id));

  // ── 강점과 자주 걸리는 곳, 자라는 방향
  const strongTraits = TRAIT_KEYS.filter(known).sort((a, b) => Math.abs(read[b].lean) - Math.abs(read[a].lean)).slice(0, 2);
  const singles = [...(four ? [] : AXIS_KEYS.filter(known)), ...strongTraits];
  const row = (d, i, name) => ({ name: `${nameOf(d)}${name}`, value: soft(sideOf(d, plus(d)), read[d].tier), tier: read[d].tier, meaning: sidesOf(d, plus(d))[i], basis: moments(along(d), 1) });
  const whole = (key, name) => (four ? [{ name, value: four, tier: weakest, meaning: MEETS[four][key], basis: [] }] : []);
  const orBlank = (items) => (items.length ? items : [blank('아직 모르는 것', missing)]);
  told('gift', '강점', orBlank([...whole('gift', '네 글자로 본 강점'), ...singles.map((d) => row(d, 0, ''))]));
  told('trip', '자주 걸려 넘어지는 곳', orBlank([...whole('trip', '네 글자로 본 걸림돌'), ...singles.map((d) => row(d, 1, ''))]));
  told('grow', '자라는 방향', orBlank([...whole('grow', '네 글자로 본 다음 걸음'), ...singles.map((d) => row(d, 2, ''))]));

  // ── 넓게 본 다섯 가지. 넷은 길에서 보고, 다섯째 「마음의 출렁임」은 우물을 연 사람만 안다
  const wave = wellItems('wave').find((x) => x.ask || x.name === '움직이는 크기');
  add('wide', '넓게 본 모습', [...WIDE.map(({ name, dims, high, low }) => {
    const signs = dims.map(([d, sign]) => (known(d) ? Math.sign(read[d].lean) * sign : 0));
    if (signs.includes(0)) return blank(name, dims.map(([d]) => d).filter((d) => !known(d)));
    if (new Set(signs).size > 1) return { name, value: '', tier: 'open', basis: dims.flatMap(([d]) => moments(along(d), 1)), meaning: `「${sideOf(dims[0][0], plus(dims[0][0]))}」이면서 「${sideOf(dims[1][0], plus(dims[1][0]))}」이라 한마디로 묶지 않았습니다.` };
    const tier = dims.every(([d]) => read[d].tier === 'clear') ? 'clear' : 'leaning';
    const [value, meaning] = signs[0] > 0 ? high : low;
    return { name, value: soft(value, tier), tier, meaning: `${meaning} ${WIDE_NOTE}`, basis: dims.flatMap(([d]) => moments(along(d), 1)) };
  }), { ...wave, name: '마음의 출렁임' }]);
  return groups;
}

const quote = (e) => ({ text: e.text, moment: e.moment, source: e.source, sceneId: e.sceneId, ...(e.itemId ? { itemId: e.itemId, answerId: e.answerId } : { choiceId: e.choiceId }) });

// 조금 기운 글자가 섞인 네 글자는 목록에서도 정해진 것처럼 보이지 않게 한다
const fourSum = (four, tier) => (tier === 'clear' ? four : `${four} (조금 기움)`);
const summaryOf = (items) => items.filter((x) => x.value).slice(0, 2).map((x) => (/^[EI][SN][TF][JP]$/.test(x.value) ? fourSum(x.value, x.tier) : x.value)).join(' · ') || '아직 비워 둔 자리';

function reasonOf(result, d) {
  if (result.gaps.some((g) => g.dim === d)) return '떠올린 나와 길 위의 나가 반대쪽이라 정하지 않았습니다. ';
  const own = result.evidence.filter((e) => e.dim === d);
  const both = own.some((e) => e.pull > 0) && own.some((e) => e.pull < 0);
  return both ? '두 모습이 모두 나와 비워 두었습니다. ' : '근거가 모자라 비워 두었습니다. ';
}

// 네 글자 가운데 여러 글자에 함께 닿는 선택일수록 앞에 둔다
function bestFor(evidence, dims, plus) {
  const sum = new Map();
  for (const e of evidence) {
    if (!dims.includes(e.dim)) continue;
    const key = `${e.sceneId}/${e.itemId ?? ''}`;
    const was = sum.get(key) ?? { e, total: 0, hits: 0 };
    const pull = e.pull * (plus(e.dim) ? 1 : -1);
    was.total += pull;
    was.hits += Math.sign(pull);
    sum.set(key, was);
  }
  return [...sum.values()].filter((x) => x.total > 0).sort((a, b) => b.hits - a.hits || b.total - a.total).map((x) => x.e);
}

/** 네 글자에서 힘의 차례를 이끌어 낸다: [첫째, 둘째, 셋째, 넷째] */
export function powersOf([e, s, t, j]) {
  const other = { S: 'N', N: 'S', T: 'F', F: 'T', in: 'out', out: 'in' };
  const outer = j === 'J' ? t : s;
  const inner = j === 'J' ? s : t;
  const first = e === 'E' ? [outer, 'out'] : [inner, 'in'];
  const second = e === 'E' ? [inner, 'in'] : [outer, 'out'];
  const flip = ([letter, way]) => [other[letter], other[way]];
  return [first, second, flip(second), flip(first)].map((x) => x.join(''));
}

const sidesOf = (d, plus) => (AXES[d] ? SIDES[plus ? AXES[d].plus : AXES[d].minus] : SIDES[d][plus ? 'plus' : 'minus']);
