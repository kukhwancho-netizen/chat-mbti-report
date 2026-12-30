// 깊은 길의 짧은 물음. 물음 하나가 결 하나만 묻는다. 두 도막이다: letters(네 글자 아래 스무 결), nature(기질과 성품).
// 고장마다 도막 하나에 작은 이야기 하나, 이야기마다 앞과 뒤 두 대목이 있다. 준비한 것의 반쯤만 묻고 사람마다 빠지는 것이 다르므로,
// 물음은 하나하나 따로 읽어도 뜻이 통해야 한다. 글은 quick-text.js에 있다.
import { GRAINS } from './persona-grains.js';
import { WELLS } from './scenes-recall.js';
import { AXES, REGIONS } from './scenes.js';
import { TEXT, NOTCHES, nearTo } from './quick-text.js';

export const BANK = 4; // 결마다 갖춰 둘 물음의 수
export const QUICK_WEIGHT = 0.8;

/** 답의 꼴. 값은 1이 가 쪽 끝, -1이 나 쪽 끝이다. pair: 둘 중 하나, picture: 그림 셋 중 하나, scale: 눈금에서 얼마나 */
export const KINDS = Object.freeze({
  pair: [['a', 1], ['b', -1]],
  picture: [['a', 1], ['m', 0], ['b', -1]],
  scale: [['a2', 1], ['a1', 0.5], ['m', 0], ['b1', -0.5], ['b2', -1]],
});
// 그림 한 장만 보고도 어느 쪽인지 알 수 있는 결. 나머지는 그림으로 묻지 않는다
const DRAWN = new Set(['EI.circle', 'EI.lively', 'SN.see', 'JP.order', 'JP.day', 'newness.thrill', 'risk.unsure', 'warmth.near', 'endure.hold', 'steer.solve']);
const PATTERN = ['pair', 'scale', 'pair', 'picture'];

const wellItems = (ref) => {
  if (!ref) return [];
  const [well, key] = ref.split(':');
  return WELLS.find((w) => w.id === well).items.filter((it) => it.answers.some((x) => x.weights[key])).map((it) => ({
    id: `${well}_${it.id}`, well, kind: 'pair', when: it.when, text: it.text, ready: true, answers: it.answers.map((x) => ({ id: x.id, text: x.text, at: Math.sign(x.weights[key]) })),
  }));
};

function blankItem(grain, id, kind) {
  const own = TEXT[id];
  const name = { 1: grain.plus.name, '-1': grain.minus.name, 0: '그 사이' };
  const written = own && (kind === 'scale' ? [own[1], nearTo(own[1]), NOTCHES[1], nearTo(own[2]), own[2]] : own.slice(1));
  return { id, kind, when: own ? '짧은 물음' : `자리 ${id}`, text: own?.[0] ?? `[물음 자리 ${id}]`, ready: Boolean(own),
    answers: KINDS[kind].map(([key, at], i) => ({ id: key, text: written?.[i] ?? (kind === 'scale' ? NOTCHES[i - 1] : null) ?? `[답 자리: ${name[at]}]`, at, ...(kind === 'picture' ? { picture: `${id}_${key}` } : {}) })) };
}

const bank = new Map(GRAINS.map((grain, g) => {
  const old = wellItems(grain.well);
  const spots = [g % 2, (g % 2) + 2].slice(0, old.length); // 이미 있는 물음은 이야기 여기저기에 흩어 둔다
  let n = 0;
  return [grain.id, Array.from({ length: BANK }, (_, k) => {
    if (spots.includes(k)) return old[spots.indexOf(k)];
    const kind = PATTERN[(k + g) % BANK];
    return blankItem(grain, `${grain.id.replace('.', '_')}_${++n}`, kind === 'picture' && !DRAWN.has(grain.id) ? 'pair' : kind);
  })];
}));

export const PARTS = Object.freeze(['letters', 'nature']);
export const partOf = (grain) => (AXES[grain.of] ? 'letters' : 'nature');
export const BEATS = 2;

// 도막마다 묶음을 하나씩 돌아가며 늘어놓는다. 한 바퀴에 모든 결이 한 번씩 나와, 어디서 그만두어도 고루 물은 셈이 된다
function laid(part) {
  const list = GRAINS.filter((x) => partOf(x) === part);
  const round = [];
  for (let i = 0; round.length < list.length; i++) for (const of of new Set(list.map((x) => x.of))) { const x = list.filter((y) => y.of === of)[i]; if (x) round.push(x); }
  const all = Array.from({ length: BANK }, (_, k) => round.map((_, i) => round[(i + k * 3) % round.length]).map((grain) => ({ ...bank.get(grain.id)[k], grain: grain.id, of: grain.of }))).flat();
  return all.map((x, n) => {
    const at = (n * REGIONS.length) / all.length;
    return Object.freeze({ ...x, part, region: REGIONS[Math.floor(at)].id, beat: Math.floor((at % 1) * BEATS) });
  });
}
/** 묻는 물음 전부. beat는 앞(0)·뒤(1). ready가 false면 자리표다. */
export const QUICK = Object.freeze(PARTS.flatMap(laid));
/** 글이 모두 들어왔는가. false인 동안에는 깊은 길을 사람에게 열지 않는다. */
export const QUICK_READY = QUICK.every((x) => x.ready);
