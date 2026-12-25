// 타고난 바탕(사주) × 실제 고른 길(성향). 둘을 나란히 놓고 같은 데와 다른 데를 이야기로 엮는다.
// 사주 숫자를 성향 점수에 더하지 않는다. 성향은 persona.js의 결과를 그대로 읽기만 한다.
// 아래 대조표는 이 앱이 정한 것이다. 사주로 성격을 맞힐 수 있다는 검증은 없다. (docs/persona.md)
import { packBundle } from './saju-bundle.js';
import { AXES, TRAITS, TRAVELER, NAME_TITLE } from './scenes.js';

export const FUSION_CONFIG = Object.freeze({
  sajuLean: 0.2, // 보따리가 이만큼은 한쪽으로 기울어야 견준다
  most: 2, // 같은 데·다른 데를 각각 몇 가지까지 말하는가
});

const share = (a, b) => (a + b > 0 ? (a - b) / (a + b) : 0);
const clamp = (x) => Math.max(-1, Math.min(1, x));
const num = (x) => String(Math.round(x));

// read(saju) → { lean, basis } | null.  lean > 0 이면 성향의 plus 쪽과 짝이다.
// same[0]·differ[0]·act[0]은 길에서 plus 쪽이었을 때, [1]은 minus 쪽이었을 때 쓴다.
export const THEMES = Object.freeze([
  {
    id: 'spread', dim: 'EI',
    read: ({ elements: e }) => ({ lean: share(e.wood + e.fire, e.metal + e.water), basis: `뻗는 기운(목·화) ${num(e.wood + e.fire)}, 모으는 기운(금·수) ${num(e.metal + e.water)}` }),
    same: ['보따리에는 밖으로 뻗는 기운이 많고, 길에서도 먼저 말을 걸며 나아갔습니다.', '보따리에는 안으로 모으는 기운이 많고, 길에서도 조용한 자리를 골랐습니다.'],
    differ: ['보따리에는 안으로 모으는 기운이 많은데, 길에서는 사람들 쪽으로 먼저 갔습니다. 혼자 채운 것을 밖에서 쓰는 모습으로 읽을 수 있습니다.', '보따리에는 밖으로 뻗는 기운이 많은데, 길에서는 조용한 자리를 골랐습니다. 할 말이 없어서가 아니라 꺼낼 때를 고르는 모습으로 읽을 수 있습니다.'],
    act: ['오늘 떠오르는 한 사람에게 먼저 안부를 전해 보세요.', '오늘 십 분만 아무도 없는 자리에 앉아 보세요.'],
  },
  {
    id: 'grasp', dim: 'SN',
    read: ({ tenGods: g }) => ({ lean: share(g.재성, g.인성), basis: `손에 잡히는 것(재성) ${num(g.재성)}, 헤아리는 것(인성) ${num(g.인성)}` }),
    same: ['보따리에는 손에 잡히는 것을 다루는 글자가 많고, 길에서도 눈앞의 것부터 살폈습니다.', '보따리에는 속으로 헤아리는 글자가 많고, 길에서도 보이지 않는 것을 먼저 그렸습니다.'],
    differ: ['보따리에는 속으로 헤아리는 글자가 많은데, 길에서는 눈앞의 것부터 살폈습니다. 생각을 손으로 확인하는 모습으로 읽을 수 있습니다.', '보따리에는 손에 잡히는 것을 다루는 글자가 많은데, 길에서는 보이지 않는 것을 먼저 그렸습니다. 그린 것을 손으로 옮겨 볼 거리가 있는 셈입니다.'],
    act: ['오늘 늘 쓰는 물건 하나를 처음 보듯 만져 보세요.', '오늘 떠오른 엉뚱한 생각 하나를 버리지 말고 적어 두세요.'],
  },
  {
    id: 'judge', dim: 'TF',
    read: ({ elements: e }) => ({ lean: share(e.metal, e.wood), basis: `가르는 기운(금) ${num(e.metal)}, 기르는 기운(목) ${num(e.wood)}` }),
    same: ['보따리에는 옳고 그름을 가르는 기운이 많고, 길에서도 까닭부터 짚었습니다.', '보따리에는 돌보고 기르는 기운이 많고, 길에서도 사람 마음부터 살폈습니다.'],
    differ: ['보따리에는 돌보고 기르는 기운이 많은데, 길에서는 까닭부터 짚었습니다. 아끼는 마음을 또렷한 말로 옮긴 모습으로 읽을 수 있습니다.', '보따리에는 옳고 그름을 가르는 기운이 많은데, 길에서는 사람 마음부터 살폈습니다. 알면서도 한 번 접어 준 모습으로 읽을 수 있습니다.'],
    act: ['오늘 미뤄 둔 말 하나를 까닭과 함께 짧게 전해 보세요.', '오늘 누군가의 말을 끝까지 듣고 한마디만 보태 보세요.'],
  },
  {
    id: 'order', dim: 'JP',
    read: ({ pillars }) => {
      const gods = Object.values(pillars).filter(Boolean).flatMap((p) => [p.tenGod, p.branchTenGod]);
      const [a, b] = [['정관', '정재', '정인'], ['편관', '편재', '편인']].map((set) => gods.filter((g) => set.includes(g)).length);
      return a + b >= 2 ? { lean: share(a, b), basis: `차례를 지키는 글자(정관·정재·정인) ${a}개, 그때그때 움직이는 글자(편관·편재·편인) ${b}개` } : null;
    },
    same: ['보따리에는 차례를 지키는 글자가 많고, 길에서도 정해 두고 움직였습니다.', '보따리에는 그때그때 움직이는 글자가 많고, 길에서도 열어 둔 채 걸었습니다.'],
    differ: ['보따리에는 그때그때 움직이는 글자가 많은데, 길에서는 정해 두고 움직였습니다. 살아오며 몸에 붙인 차례일지도 모릅니다.', '보따리에는 차례를 지키는 글자가 많은데, 길에서는 열어 둔 채 걸었습니다. 바탕이 든든해 마음 놓고 샛길로 든 모습으로 읽을 수 있습니다.'],
    act: ['오늘 할 일 가운데 하나만 골라 언제 할지 정해 보세요.', '오늘 한 시간은 아무것도 정하지 말고 비워 두세요.'],
  },
  {
    id: 'fresh', dim: 'newness',
    read: ({ tenGods: g }) => ({ lean: share(g.식상, g.인성), basis: `새로 내놓는 글자(식상) ${num(g.식상)}, 간직하는 글자(인성) ${num(g.인성)}` }),
    same: ['보따리에는 새로 내놓는 글자가 많고, 길에서도 낯선 것 쪽으로 갔습니다.', '보따리에는 배운 것을 간직하는 글자가 많고, 길에서도 익숙한 것을 먼저 찾았습니다.'],
    differ: ['보따리에는 배운 것을 간직하는 글자가 많은데, 길에서는 낯선 것 쪽으로 갔습니다. 돌아올 자리가 있어 멀리 가 본 모습으로 읽을 수 있습니다.', '보따리에는 새로 내놓는 글자가 많은데, 길에서는 익숙한 것을 먼저 찾았습니다. 아는 자리에서 새것을 만드는 모습으로 읽을 수 있습니다.'],
    act: ['오늘 늘 가던 길에서 한 번만 다른 모퉁이로 돌아 보세요.', '오늘 오래 좋아한 것 하나를 다시 꺼내 보세요.'],
  },
  {
    id: 'helm', dim: 'steer',
    // 시각을 몰라 강약이 갈리면 견주지 않는다
    read: ({ strength: s }) => (s.certain === false ? null : { lean: clamp((s.score - 50) / 30), basis: `나를 돕는 기운 ${num(s.score)} (${s.label})` }),
    same: ['보따리에는 나를 받쳐 주는 기운이 넉넉하고, 길에서도 스스로 방향을 잡았습니다.', '보따리에는 바깥과 주고받는 기운이 많고, 길에서도 남의 말을 듣고 맞춰 갔습니다.'],
    differ: ['보따리에는 바깥과 주고받는 기운이 많은데, 길에서는 스스로 방향을 잡았습니다. 여러 말을 들어 본 끝에 제 뜻을 세운 모습으로 읽을 수 있습니다.', '보따리에는 나를 받쳐 주는 기운이 넉넉한데, 길에서는 남의 말을 듣고 맞춰 갔습니다. 서두르지 않고 곁을 내준 모습으로 읽을 수 있습니다.'],
    act: ['오늘 작은 일 하나는 묻지 않고 정해 보세요.', '오늘 정하기 전에 한 사람에게 “어떻게 생각해?” 하고 물어보세요.'],
  },
]);

// 마지막 문 앞에서 부르는 이름 = 보따리에서 꺼낸 물건을 지닌 모습(앞쪽) + 걸어온 모습(뒤쪽). 사람을 부르는 말이다.
// 뒤쪽의 꼬리는 「여행자」(scenes.js의 TRAVELER)와 「길동무」 둘이다.
// 태어난 날의 천간마다 하나. 물건은 packBundle이 싸 준 것과 같다.
export const CARRY = Object.freeze({
  甲: '지팡이 짚고', 乙: '칡 끈 쥐고', 丙: '손거울 품고', 丁: '등잔 들고', 戊: '항아리 지고',
  己: '씨앗 품고', 庚: '도끼 메고', 辛: '은방울 달고', 壬: '호리병 차고', 癸: '찻종지 품고',
});
export const GAIT = Object.freeze({
  EI: ['먼저 말 건네는 길동무', `고요를 아끼는 ${TRAVELER}`],
  SN: [`들꽃도 눈여겨보는 ${TRAVELER}`, `안개 너머를 그리는 ${TRAVELER}`],
  TF: ['엉킨 일을 풀어 주는 길동무', '마음부터 헤아리는 길동무'],
  JP: [`새벽길을 미리 챙기는 ${TRAVELER}`, `바람 따라 걷는 ${TRAVELER}`],
  newness: [`낯선 불빛을 따라가는 ${TRAVELER}`, `아는 길을 아끼는 ${TRAVELER}`],
  risk: [`안개 속을 성큼 걷는 ${TRAVELER}`, `돌다리도 두드려 보는 ${TRAVELER}`],
  warmth: ['언 손 먼저 알아보는 길동무', '말없이 자리 내주는 길동무'],
  endure: [`밤새 걸음을 잇는 ${TRAVELER}`, `쉴 자리를 아는 ${TRAVELER}`],
  steer: [`갈 길 스스로 고르는 ${TRAVELER}`, `길을 물을 줄 아는 ${TRAVELER}`],
  together: ['남의 짐에 손 보태는 길동무', '사람과 사람을 잇는 길동무'],
  beyond: [`뒤에 올 이를 챙기는 ${TRAVELER}`, `지나온 길을 간직한 ${TRAVELER}`],
});
// 마지막 문 앞에서 할아버지가 본 대로 말해 주는 걸음 한마디(「~더구나」). 할아버지 말끝의 기준이 되는 줄이라 거의 그대로 둔다.
const ELDER = {
  EI: ['밤새 네 목소리가 문 앞까지 들리더구나.', '말은 적어도 걸음은 다 보이더구나.'],
  SN: ['남들이 밟고 지나간 것을 너는 집어 보더구나.', '안 보이는 데를 자꾸 쳐다보더구나.'],
  TF: ['엉킨 데를 만나면 까닭부터 묻더구나.', '엉킨 데를 만나면 얼굴부터 보더구나.'],
  JP: ['다음 디딜 데를 미리 봐 두더구나.', '길이 바뀌면 바뀐 대로 걷더구나.'],
  newness: ['모르는 불빛만 보면 기웃거리더구나.', '아는 냄새가 나면 걸음이 가볍더구나.'],
  risk: ['안 보이는 데로도 발을 내밀더구나.', '돌 하나도 두드려 보고 딛더구나.'],
  warmth: ['남의 기척에 자꾸 돌아보더구나.', '곁을 비워 줄 줄도 알더구나.'],
  endure: ['가던 걸음을 쉬이 거두지 않더구나.', '쉴 때를 알고 앉더구나.'],
  steer: ['갈림길마다 네가 골라 디디더구나.', '갈림길마다 물어보고 가더구나.'],
  together: ['남의 짐을 네 어깨에 얹더구나.', '혼자 들 짐을 여럿이 들게 하더구나.'],
  beyond: ['뒤에 올 사람 자리를 남겨 두더구나.', '지나온 데를 자주 돌아보더구나.'],
};

const metaOf = (dim) => AXES[dim] ?? TRAITS[dim];
const final = (word) => (word.charCodeAt(word.length - 1) - 0xac00) % 28;
const josa = (word, withFinal, without) => word + (final(word) > 0 ? withFinal : without);
const readingOf = (persona, dim) => persona?.axes?.[dim] ?? persona?.traits?.[dim] ?? null;

/** 이 갈래에서 그쪽으로 고른 실제 근거. 길에서 고른 것을 회상보다 먼저 든다. */
function evidenceFor(persona, dim, plus, used) {
  const toward = metaOf(dim)[plus ? 'plus' : 'minus'];
  const rank = (e) => (e.source === 'action' ? 0 : 1);
  const own = (persona?.evidence ?? []).filter((e) => e.dim === dim && e.toward === toward)
    .sort((a, b) => used.has(a.text) - used.has(b.text) || rank(a) - rank(b) || Math.abs(b.pull) - Math.abs(a.pull)).slice(0, 2);
  own.forEach((e) => used.add(e.text));
  return own.map((e) => e.text);
}

function compare(saju, persona, used) {
  if (!saju?.ok || !persona) return [];
  const rows = [];
  for (const theme of THEMES) {
    const base = theme.read(saju);
    const road = readingOf(persona, theme.dim);
    if (!base || !road || Math.abs(base.lean) < FUSION_CONFIG.sajuLean) continue;
    if (road.tier === 'open') continue; // 모르는 갈래는 견주지 않는다
    const sure = road.tier === 'clear';
    rows.push({ theme, base, sure, plus: road.lean > 0, match: road.lean > 0 === base.lean > 0, size: Math.abs(road.lean) });
  }
  rows.sort((a, b) => b.sure - a.sure || b.size - a.size);
  return rows.map(({ theme, base, sure, plus, match }) => {
    const choices = evidenceFor(persona, theme.dim, plus, used);
    if (!choices.length) return null;
    const line = theme[match ? 'same' : 'differ'][plus ? 0 : 1];
    return { theme: theme.id, dim: theme.dim, match, sure, plus, text: sure ? line : `${line} 다만 길에서는 아직 조금 기운 정도입니다.`, saju: [base.basis], choices, act: theme.act[plus ? 0 : 1] };
  }).filter(Boolean);
}

/** 이름에 쓸 갈래. 뚜렷한 것, 없으면 기운 것 가운데 가장 큰 것, 그것도 없으면 길에서 실제로 고른 것 가운데 가장 또렷한 한 번. */
function nameFrom(persona) {
  const dims = Object.keys(GAIT);
  const told = dims.map((dim) => ({ dim, r: readingOf(persona, dim) })).filter(({ r }) => r && r.tier !== 'open')
    .sort((a, b) => (b.r.tier === 'clear') - (a.r.tier === 'clear') || Math.abs(b.r.lean) - Math.abs(a.r.lean))[0];
  if (told) return { dim: told.dim, plus: told.r.lean > 0, sure: told.r.tier === 'clear' };
  const e = [...(persona?.evidence ?? [])].filter((x) => x.source === 'action').sort((a, b) => Math.abs(b.pull) - Math.abs(a.pull))[0];
  return e ? { dim: e.dim, plus: e.toward === metaOf(e.dim).plus, only: e.text } : null;
}

// 모자랄 때의 이름: 태어난 때를 모르면 앞쪽, 길에서 드러난 것이 없으면 뒤쪽
const NO_CARRY = '보따리 메고';
const PLAIN_GAIT = `제 걸음으로 여기까지 온 ${TRAVELER}`;
const halves = (saju, named) => ({ front: saju?.ok ? CARRY[saju.dayMaster.stem] : NO_CARRY, back: named ? GAIT[named.dim][named.plus ? 0 : 1] : PLAIN_GAIT });
/**
 * 이름의 두 절반. front는 올 때부터 들고 있던 것(길을 떠나기 전에도 안다), back은 걸으면서 생긴 것. 둘을 띄어 이으면 fuse의 title이다.
 * sure가 false면 뒤쪽이 아직 흐리다(뚜렷한 갈래 없이 기운 쪽이나 한 번의 선택으로 지은 이름).
 */
export function nameParts(saju, persona) {
  const named = nameFrom(persona);
  return { ...halves(saju, named), sure: Boolean(named?.sure) };
}

const strip = ({ theme, dim, sure, text, saju, choices }) => ({ theme, dim, sure, text, saju, choices });

/**
 * fuse(sajuResult, personaResult, { stopped }) → { title, sameness[], difference[], advice[], cards[], elderLines[] }
 * 항목마다 saju[]와 choices[]에 근거를 따로 단다. 어느 한쪽이 없어도 멈추지 않는다.
 * stopped: 깊은 길을 쉬는 자리에서 그친 판이면 true. 할아버지의 첫 말에 한마디가 붙는다(글만 달라지고 값은 그대로다).
 */
export function fuse(saju, persona, { stopped = false } = {}) {
  const ok = Boolean(saju?.ok);
  const used = new Set();
  const rows = compare(saju, persona, used);
  const same = rows.filter((r) => r.match).slice(0, FUSION_CONFIG.most);
  const apart = rows.filter((r) => !r.match).slice(0, FUSION_CONFIG.most);

  const thing = ok ? packBundle(saju).find((b) => b.pillar === 'day' && b.part === 'stem').item.name : null;
  const named = nameFrom(persona);
  const { front, back } = halves(saju, named);
  const title = `${front} ${back}`;
  const nameChoices = named ? (named.only ? [named.only] : evidenceFor(persona, named.dim, named.plus, new Set()).slice(0, 1)) : [];
  const dayBasis = ok ? [`태어난 날의 글자 ${saju.dayMaster.stem}(${saju.dayMaster.stemKo})`] : [];

  const nothing = (text) => [{ theme: null, dim: null, sure: false, text, saju: [], choices: [] }];
  const missing = !ok ? '태어난 때를 몰라 보따리와는 견주지 못했습니다.' : null;
  const sameness = same.length ? same.map(strip) : nothing(missing ?? '이번 길에서는 보따리와 꼭 닮았다고 말할 대목을 찾지 못했습니다.');
  const difference = apart.length ? apart.map(strip) : nothing(missing ?? '이번 길에서는 보따리와 뚜렷이 갈린 대목을 찾지 못했습니다.');

  // 다른 데서 하나, 같은 데서 하나
  const advice = [apart[0], same[0]].filter(Boolean).map((r) => ({ theme: r.theme, dim: r.dim, text: r.act, saju: r.saju, choices: r.choices.slice(0, 1) }));
  if (!advice.length) advice.push({ theme: null, dim: null, text: '오늘 밤 고른 것 가운데 가장 마음에 남은 하나를 내일 한 번 더 해 보세요.', saju: [], choices: nameChoices });

  const cards = [{ id: 'name', title: NAME_TITLE, text: `「${title}」. ${thing ? `태어난 날의 물건인 ${thing}` : '이야기 속 보따리'}에 길에서 고른 걸음을 엮어 지었습니다.`, saju: dayBasis, choices: nameChoices }];
  if (ok) {
    const lacks = doubtOf(saju);
    cards.push({ id: 'bundle', title: '타고난 바탕', text: `보따리에서 가장 많은 것은 ${topElement(saju)} 기운입니다.${lacks ? ` ${lacks}` : ''}`, saju: [...dayBasis, `다섯 기운: ${ELEMENTS.map(([k, ko]) => `${ko} ${num(saju.elements[k])}`).join(', ')}`], choices: [] });
  }
  const at = (tier) => Object.keys(GAIT).filter((d) => readingOf(persona, d)?.tier === tier)
    .sort((a, b) => Math.abs(readingOf(persona, b).lean) - Math.abs(readingOf(persona, a).lean)).slice(0, 3)
    .map((d) => `「${sideName(d, readingOf(persona, d).lean > 0)}」`).join(', ');
  const [clear, leaning] = [at('clear'), at('leaning')];
  cards.push({
    id: 'road', title: '실제 고른 길', saju: [], choices: clear || leaning ? nameChoices : [],
    text: clear ? `길에서 뚜렷했던 것은 ${clear}입니다.` : leaning ? `아직 뚜렷하다고 할 것은 없고, ${leaning}에 조금 기울었습니다.` : '아직 한쪽으로 말할 만큼 드러난 것은 없습니다. 비워 둔 채로 둡니다.',
  });
  for (const g of persona?.gaps?.slice(0, 1) ?? []) cards.push({ id: 'gap', title: '떠올린 나와 길 위의 나', text: g.text, saju: [], choices: [g.recall.text, g.action.text].filter(Boolean) });
  for (const c of persona?.changes?.slice(0, 1) ?? []) cards.push({ id: 'change', title: '그때와 지금', text: c.text, saju: [], choices: [c.from.basis.moment, c.to.basis.moment] });

  // 마지막 문 앞에서 하는 말 다섯 줄. 앞쪽과 뒤쪽을 한 번씩 말하고 이어 읽는다. 말풍선 수는 늘리지 않고 있던 줄에 합친다.
  const elderLines = [
    `왔구나. 해가 막 올라오려던 참이야.${stopped ? ' 여기까지 걸은 만큼만 읽을게.' : ''}`,
    thing ? `보따리에 ${josa(thing, '을', '를')} 넣어 둔 것, 알아봤니? 그래서 앞쪽은 처음부터 「${front}」였어.` : null,
    `${named ? ELDER[named.dim][named.plus ? 0 : 1] : '네 걸음은 네 걸음대로 좋더구나.'} ${named?.sure ? `뒤쪽은 걸으면서 생겼지. 「${back}」.` : '뒤쪽은 아직 흐려서 보이는 데까지만 읽을게.'}`,
    apart.length ? '싸 준 것과 다르게 걸은 데도 있지. 그것도 네 걸음이야.' : same.length ? '싸 준 것과 걸어온 길이 제법 닮았구나.' : null,
    `이제 이렇게 부를게. 「${title}」.`,
  ].filter(Boolean);
  return { title, sameness, difference, advice, cards, elderLines };
}

// 다른 읽기(saju.alternatives)를 한 번만 말한다. 후보가 여럿이어도 한 문장으로 모으고, 까닭은 kinds, 바뀌는 글자는 changed, 함께 달라지는 풀이는 differs에 있는 것만 적는다.
const PILLAR_NAMES = [['year', '해'], ['month', '달'], ['day', '날'], ['hour', '시']];
const CAUSES = [
  ['태어난 곳', ['place_unknown', 'place_edge']],
  ['시각의 작은 차이', ['minute_edge', 'term', 'clock_repeat']],
  ['보는 방법', ['day_boundary', 'mean_time', 'true_solar', 'no_correction', 'correction']],
];
const listed = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')}${final(names.at(-2)) ? '과' : '와'} ${names.at(-1)}` : names[0]);
function doubtOf(saju) {
  const others = (saju.alternatives ?? []).filter((a) => a.changed?.length);
  const kinds = new Set(others.flatMap((a) => a.kinds ?? []));
  const noHour = !saju.pillars.hour;
  const said = [];
  if (noHour) said.push('태어난 시각을 몰라 여섯 글자로만 보았습니다.');
  if (!others.length) return said.join(' ');
  const changed = new Set(others.flatMap((a) => a.changed));
  const letters = listed(PILLAR_NAMES.filter(([k]) => changed.has(k)).map(([, name]) => name));
  const causes = noHour
    // 시각을 모르면 일주 후보가 늘 있다. 하루가 바뀌는 밤이었는지, 절기가 드는 날이었는지만 가른다
    ? [kinds.has('next_day') && '밤늦게', kinds.has('prev_day') && '자정을 막 넘겨', kinds.has('term_day') && '절기가 바뀌는 때를 사이에 두고 다른 쪽에'].filter(Boolean)
    : CAUSES.filter(([, list]) => list.some((k) => kinds.has(k))).map(([name]) => name);
  said.push(noHour ? `${causes.length ? `${causes.join(' 태어났거나 ')} 태어났다면` : '시각에 따라'} ${letters}의 글자가 달라집니다.` : `${causes.length ? listed(causes) : '보는 방법'}에 따라 태어난 ${letters}의 글자가 달라질 수 있습니다.`);
  // 날의 글자(일간)가 바뀌는 것은 위에서 말했으니 나머지만
  const differs = ['강약', '가장 짙은 기운', '도움 되는 기운'].filter((name) => others.some((a) => a.differs?.some((d) => d.name === name)));
  if (differs.length) said.push(`그때는 ${listed(differs)}도 함께 바뀝니다.`);
  return said.join(' ');
}

const ELEMENTS = [['wood', '목'], ['fire', '화'], ['earth', '토'], ['metal', '금'], ['water', '수']];
const topElement = (saju) => {
  const top = Math.max(...ELEMENTS.map(([k]) => saju.elements[k]));
  return ELEMENTS.filter(([k]) => saju.elements[k] === top).map(([, ko]) => ko).join('·');
};
const sideName = (d, plus) => (AXES[d] ? AXES[d][plus ? 'plusSide' : 'minusSide'] : TRAITS[d][plus ? 'plus' : 'minus']);
