// 새로 쓴 뼈대 글이 말투 길잡이의 선을 지키는지 본다: 할아버지의 말, 쉬는 자리와 고개의 속말, 대답 단추, 고장 이름과 때, 계단 쓸기 장면.
// 실행: node --test v4/tests/story_text.test.mjs
// 여기서 보지 않는 글(아직 손대지 않은 묶음): 일곱 고장의 장면 글 전반, 우물, 짧은 물음, 결과 카드(사주 한마디의 옛 말투 포함), 보따리 물건마다의 한 줄과 사주 풀이 머리말.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { STORY, NEXT } from '../game/story.js';
import { REGIONS, ENDING, TRAVELER, NAME_TITLE, SCENES, SCENE_BY_ID, WEIGHTS, PLANS } from '../engine/scenes.js';
import { fuse, nameParts, GAIT, CARRY } from '../engine/fusion.js';
import { WITNESSES } from '../engine/persona-cards-witness.js';
import { BLANKS } from '../engine/persona-cards-text.js';
import { resultCards } from '../engine/persona-cards.js';
import { computeSaju } from '../engine/saju.js';
import * as P from '../engine/persona.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
// 글을 만드는 함수는 받침이 있는 이름과 없는 이름으로 한 번씩 불러 본다
const SAMPLES = [['도토리', '야', '일하는 날들'], ['보름', '아', '머리가 하얘진 날들']];
const flat = (x, path = '') => (typeof x === 'string' ? [[path, x]]
  : typeof x === 'function' ? SAMPLES.map((a, i) => [`${path}(${i})`, x(...a)]).filter(([, v]) => typeof v === 'string')
    : Array.isArray(x) ? x.flatMap((v, i) => flat(v, `${path}[${i}]`))
      : x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => flat(v, path ? `${path}.${k}` : k)) : []);

// 할아버지가 말풍선으로 하는 말(story.js에서 꺼내 쓰는 것 모두)
const ELDER_KEYS = /^(intro|road\.(ask|ask3|deepAsk|picked)|ask\.|timeUnknown|placeUnknown|placeAbroad|placeAbroadUnknown|errors\.|alt\.|packStart|packStart6|packItems|envelope|depart|look\.|name\.(ask|got|none|depart|dawn)|dawn\.openLine)/;
const story = flat(STORY), elder = story.filter(([p]) => ELDER_KEYS.test(p));
// 속말(자막): 쉬는 자리와 고개
const captions = story.filter(([p]) => /^(rest\.(passed|grown)|name\.grown|dawn\.caption)/.test(p));

// 고개에서 하는 말: 긴 길·지름길·맛보기, 태어난 때를 모를 때, 길에서 드러난 것이 없을 때, 멈춘 길
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function walk(seed, plan) {
  const r = rng(seed); const pick = (list) => list[Math.floor(r() * list.length)] ?? list[0];
  let s = P.createSession({ seed, plan, untilAge: 20 + seed });
  for (let c; (c = P.nextScene(s));) {
    if (c.kind === 'choice') s = P.applyChoice(s, c.id, pick(c.choices).id);
    else for (let q; (q = P.nextItem(s, c.id));) s = P.answerItem(s, c.id, q.id, q.kind === 'memory' ? 'skip' : pick(q.answers).id);
  }
  return P.result(s);
}
const born = (i) => computeSaju({ year: 1950 + (i * 7) % 71, month: 1 + (i * 5) % 12, day: 1 + (i * 11) % 28, hour: i % 4 ? (i * 5) % 24 : null, minute: 10, gender: i % 2 ? 'M' : 'F' });
const fused = [
  ...Array.from({ length: 40 }, (_, i) => fuse(born(i), walk(i + 1, [PLANS.full, PLANS.short, PLANS.first][i % 3]), { stopped: i % 4 === 0 })),
  fuse(null, walk(3, PLANS.short)), fuse(born(2), null), fuse(null, null, { stopped: true }),
];
const closing = fused.flatMap((f, i) => f.elderLines.map((l, j) => [`fuse#${i}[${j}]`, l]));
const names = [...Object.values(CARRY).flatMap((c) => Object.values(GAIT).flat().map((g) => `${c} ${g}`)), ...fused.map((f) => f.title), STORY.dawn.plain].map((t, i) => [`이름#${i}`, t]);

// 계단 쓸기 장면과 그 장면을 다시 부르는 글
const sweep = SCENE_BY_ID.stairs_lamps;
const sweepText = [
  ['장면', sweep.caption],
  ...sweep.choices.flatMap((c) => [[`${c.id} 자리`, c.hint], [`${c.id} 답`, c.label], [`${c.id} 때`, c.moment], [`${c.id} 뒷일`, c.consequence.caption], [`${c.id} 결과에 붙는 말`, WEIGHTS.stairs_lamps[c.id].read]]),
  ...Object.entries(WITNESSES.stairs_lamps.lines).map(([k, v]) => [`${k} 만난 이의 말`, v]),
  ...SCENES.flatMap((s) => (s.echoes || []).filter((e) => (e.when.flags || []).some((f) => ['lit_all', 'shared_lamps', 'marked_lamps'].includes(f))).map((e) => [`${s.id}의 대체 설명`, e.caption])),
];

const place = [...REGIONS, ENDING].flatMap((r) => [[`${r.id} 이름`, r.title], [`${r.id} 때`, r.stageTitle]]);
const buttons = flat(STORY.answer, 'answer');
const fresh = [...story.filter(([p]) => !/^(name\.hello|name\.pool|memory\.|coach|leave|preview|disclaimer)/.test(p)), ...flat(NEXT, 'NEXT'), ...closing, ...names, ...sweepText, ...place, ['BLANKS.witness', BLANKS.witness[0]]];
const none = (list, re, why) => { const hit = list.filter(([, t]) => re.test(t)).map(([p, t]) => `${p}: ${t}`); assert.deepEqual(hit, [], why); };

test('옛 말투가 없다: 자네, ~일세, ~구먼, ~하게, ~겠나, 허허, ~느냐, ~마, 단추의 ~시오와 ~이오', () => {
  none(fresh, /자네|일세|구먼|허허|느냐|겠나|는가\?|겠는가|겠네|걸세|다네|부르마|[가-힣]시오|이오$|두오$/, '옛 말투');
  // 할아버지 말은 「~네.」「~게.」(하게체)와 「~세.」(하자는 말)로 맺지 않는다. 「줄게」「둘게」 같은 약속의 「~ㄹ게」는 요즘 말이라 둔다
  none([...elder, ...closing], /[가-힣]네[.?!,]|(가|주|하|보|누르|멈추|두|쉬|오|넘|말)게[.?!,]|(보|짓|가|하|읽)세[.?!,]/, '하게체 말끝');
  none(fresh, /품삯|책력|큰코다치/, '옛말을 농담 재료로 쓰지 않는다');
});

test('순례와 시련의 말, 화면에 쓰지 않는 낱말이 없다', () => {
  none(fresh, /나그네|넘어야|동트기 전에|끝없는|마지막까지|길의 끝|용케|밤길|잃었|되찾/, '순례와 시련의 말');
  none(fresh, /표지|징조|운명|팔자|자아|신화|우주|순례|구원|죄|축복|시련|시험|통과|심판|지옥|벌을/, '화면에 쓰지 않는 낱말');
  none(fresh, /무겁|다리 아|다리는 괜찮|허리/, '짐과 무겁다와 다리 아프다, 어른의 푸념');
  none(fresh, /반드시|틀림없|타고났|될 것입니다|한 사람입니다|진단|검사/, '진단, 예언, 확정');
});

test('깊어짐을 층이나 내려감으로 말하지 않는다(「깊은 길」은 길 이름이라 둔다)', () => {
  none(fresh, /내려간다|내려가|내려갔|떨어진다|떨어지|아래로|층|지하|깊은 곳|가장 낮은/, '낱말의 선');
  for (const [p, t] of fresh) if (/깊은/.test(t)) assert.match(t, /깊은 길/, `${p}: ${t}`);
});

test('할아버지는 낮고 다정한 반말: 이름이나 「너」로 부르고, 한 말풍선에 어르는 말끝을 겹치지 않는다', () => {
  for (const [p, t] of [...elder, ...closing]) {
    assert.ok(!/습니다|세요[.?!]|어요[.?!]|아요[.?!]/.test(t), `${p}: 높임말이 섞였다 ${t}`);
    const soft = (t.match(/단다|란다|렴/g) || []).length, exclaim = (t.match(/구나/g) || []).length;
    assert.ok(soft <= 1, `${p}: 「~단다·~란다·~렴」이 둘 이상 ${t}`); assert.ok(exclaim <= 1, `${p}: 「~구나」가 둘 이상 ${t}`);
    assert.ok(!/당신|그대여|얘야|아가야|여행자여/.test(t), `${p}: 부름말 ${t}`);
  }
  // 걷는 이를 부르는 낱말(여행자)은 이름의 꼬리로만 쓰고 할아버지가 부를 때는 쓰지 않는다
  for (const [p, t] of elder) assert.ok(!t.includes(TRAVELER), `${p}: ${t}`);
  assert.match(STORY.name.none, /「너」/);
});

test('말풍선과 자막의 길이가 고치기 전의 기준을 넘지 않는다', () => {
  // 고치기 전: 가장 긴 말풍선은 길 셋을 고르라는 말 108자, 그다음이 봉투 78자. 말풍선 수(첫인사 셋, 그 밖에는 자리마다 하나)도 그대로다
  for (const [p, t] of elder) assert.ok(t.length <= (p === 'road.ask3' ? 108 : 80), `${p}: ${t.length}자 ${t}`);
  assert.equal(STORY.intro.length, 3);
  for (const [p, t] of closing) assert.ok(t.length <= 60, `${p}: ${t.length}자 ${t}`);
  for (const f of fused) assert.ok(f.elderLines.length >= 3 && f.elderLines.length <= 5);
  // 자막은 장면 글과 같은 기준(62자)이다. 가장 긴 이름과 가장 긴 때를 넣어 잰다
  const longName = '여덟글자짜리이름', longStage = [...REGIONS].sort((a, b) => b.stageTitle.length - a.stageTitle.length)[0].stageTitle, longPlace = [...REGIONS].sort((a, b) => b.title.length - a.title.length)[0].title;
  for (const t of [STORY.rest.passed(longPlace), STORY.rest.grown(longStage), STORY.name.grown(longName, '은', longStage), STORY.dawn.caption]) assert.ok(t.length <= 62, `${t.length}자 ${t}`);
  for (const [p, t] of flat(NEXT, 'NEXT').filter(([q]) => /enter|leave|innCousin|dawnPocket|dawnBelow|pocket\.found/.test(q))) assert.ok(t.length <= 62, `${p}: ${t.length}자 ${t}`);
  for (const [p, t] of buttons) assert.ok(t.length <= 10, `${p}: ${t}`);
});

test('별은 정해 둔 자리에만 나온다: 첫 화면 한 줄, 길 고르기의 꼬리, 쉬는 자리, 별 뜨는 고개', () => {
  const ok = /^(subtitle|road\.ask|road\.ask3|rest\.passed|regions\.starpass\.name)/;
  for (const [p, t] of story) if (/별/.test(t.replace(/별일|별명|별호/g, ''))) assert.match(p, ok, `${p}: ${t}`);
  for (const [p, t] of closing) assert.ok(!/별/.test(t), `${p}: ${t}`);
});

test('고장의 이름과 때는 엔진의 표 한 곳에서 나오고, 화면의 글과 결과에 붙는 때 말이 같은 이름을 쓴다', () => {
  for (const r of [...REGIONS, ENDING]) { assert.equal(STORY.regions[r.id].name, r.title); assert.equal(STORY.regions[r.id].stage, r.stageTitle); assert.ok(STORY.regions[r.id].age > 0); }
  assert.deepEqual(REGIONS.map((r) => r.title), ['불 켜진 장터', '안개 낀 다리', '그림자 주막', '거북 계단', '사공 없는 나루', '물 든 마을', '별 뜨는 고개']);
  assert.deepEqual([...REGIONS, ENDING].map((r) => r.stageTitle), ['어린 날', '열몇 살', '스무 살 무렵', '일하는 날들', '반쯤 건너온 날들', '나누며 지내는 날들', '머리가 하얘진 날들', '동틀 무렵']);
  // 결과에 붙는 때 말(moment)이 고장을 부를 때는 이 이름을 쓴다(옛 이름이 남지 않았다)
  const old = /주막의 밤|끝없는 돌계단|돌계단에서|물이 든 마을|어린 시절|일하는 나이|삶의 한가운데|돌보고 나누는|늙어서/;
  for (const s of SCENES.filter((x) => x.kind === 'choice')) for (const c of s.choices) assert.ok(!old.test(c.moment), `${s.id}/${c.id}: ${c.moment}`);
  for (const src of ['../game/story.js', '../game/result.js', '../game/journey.js', '../game/intake.js', '../game/flat.js', '../game/cards.js', '../game/cast.js', '../index.html']) assert.ok(!old.test(read(src)), `${src}에 옛 이름이 남았다`);
});

test('같은 낱말은 한 곳에서 꺼내 쓴다: 여행자, 이름 카드의 머리말, 대답 단추, 첫 화면 한 줄', () => {
  assert.equal(STORY.traveler, TRAVELER); assert.equal(STORY.dawn.name, NAME_TITLE); assert.match(NAME_TITLE, /이름$/); // result.js가 「…이름을」로 받는다
  assert.ok(Object.values(GAIT).flat().every((g) => g.endsWith(TRAVELER) || g.endsWith('길동무')));
  assert.ok(STORY.dawn.plain.endsWith(TRAVELER) && nameParts(null, null).back.endsWith(TRAVELER));
  const cards = resultCards(walk(4, PLANS.short), {});
  assert.equal(cards.find((c) => c.kind === 'witness').title, '길에서 만난 이들이 본 나'); assert.equal(cards[0].who, TRAVELER); assert.ok(cards[0].name.endsWith(TRAVELER)); // 동물을 고르기 전의 별호
  assert.equal(fused[0].cards.find((c) => c.id === 'name').title, NAME_TITLE);
  // 화면 코드는 낱말을 따로 적지 않고 story.js에서 읽는다
  for (const src of ['../game/intake.js', '../game/flat.js', '../game/journey.js', '../game/result.js', '../game/cards.js', '../game/cast.js']) {
    const code = read(src).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/나그네|여행자|걷다 보니 생긴 이름|고개에서 받은 이름|싸 주세요|이날이에요|모르는 대로 둘게요|증언/.test(code), `${src}에 낱말이 따로 적혀 있다`);
    // 읽어 주는 이름표(label)까지 옛 말투 단추가 남지 않았다
    assert.ok(!/이날이오|싸 주시오|모르는 대로 두오|자네|구먼|일세/.test(code), `${src}에 옛 말투가 남았다`);
  }
  assert.deepEqual(STORY.answer, { pack: '보따리를 싸 주세요', date: '이날이에요', time: '이때요', place: '여기요', unknown: '모르는 대로 둘게요' });
  const html = read('../index.html');
  assert.ok(html.includes(`<title>${STORY.title} — ${STORY.subtitle}</title>`));
  assert.ok(html.includes(`<p class="ld-sub">${STORY.subtitle.replace(', ', ',<br>')}</p>`), '첫 화면 한 줄은 쉼표 뒤에서 줄을 나눈다');
  assert.equal(BLANKS.witness[0], '아직 만난 이가 없어 이 자리는 비어 있습니다.');
});

test('떠나보내는 말: 고개까지의 길이는 한 번, 몸이 바뀐다는 말도 한 번', () => {
  for (const t of [STORY.depart, ...SAMPLES.map((a) => STORY.name.depart(...a))]) assert.equal(t.split('일곱 겹쯤 들어가면 고개야').length, 2, t);
  for (const k of ['full', 'short', 'deepLetters', 'deepNature']) assert.equal(STORY.road.picked[k].split('가다 보면 키가 달라질 거야').length, 2, k);
  // 깊은 길은 쉬는 자리에서 그칠 수 있다는 안내가 남아 있다
  for (const k of ['deepLetters', 'deepNature']) assert.match(STORY.road.picked[k], /쉬는 자리에서 그만 걷고 결과를 볼 수/);
  const said = [...STORY.intro, STORY.road.ask, STORY.road.ask3, STORY.envelope, STORY.packStart, STORY.packItems].join(' ');
  assert.ok(!/일곱 겹|키가 달라/.test(said));
});

test('사실 안내의 뜻은 그대로다: 셈에 쓰는 것, 모를 때 하는 일, 해의 범위', () => {
  assert.match(STORY.ask.gender, /큰 운이 어느 쪽으로 흐르는지 셈할 때만 쓰고, 다른 데는 쓰지 않/);
  assert.match(STORY.ask.place, /해 뜨는 때가 고장마다 달라서/);
  assert.match(STORY.timeUnknown, /시각에서 나오는 두 글자는 비워/);
  assert.match(STORY.placeUnknown, /서울 자리에 맞춰 셈하고, 곳에 따라 갈리는 데가 있으면 끝에 적어/);
  assert.match(STORY.placeAbroad, /그 고장의 시계와 자리에 맞춰 셈/); assert.match(STORY.placeAbroadUnknown, /적어 준 시계 그대로 셈/);
  assert.match(STORY.errors.out_of_range, /1950년부터 2020년까지만/); assert.match(STORY.errors.invalid_leap_month, /그해 그달에는 윤달이 없었/);
  assert.match(STORY.alt.unknown, /낮에 태어난 것으로 읽었/); assert.ok(!/문턱/.test(STORY.alt.unknown));
  for (const k of ['unknown', 'term', 'place', 'edge', 'school']) assert.match(STORY.alt[k], /끝에 함께 적어 둘게\.$/);
  assert.match(STORY.packStart6, /시각을 모르니 여섯 자만/); assert.match(STORY.envelope, /크게 바뀌었을 법한 때를 내가 먼저 짚어 적었/);
  assert.match(STORY.road.deepAsk, /한 번에 한 도막만 걷고, 나머지는 결과를 본 뒤에 이어 걸으면/);
  assert.match(STORY.leave, /어디에도 남기지 않습니다/);
});

test('계단 쓸기: 일만 바뀌고 장면·답·표시·점수는 그대로이며 등불을 가리키는 글이 남지 않았다', () => {
  assert.equal(sweep.caption, '계단 쓰는 일을 맡았다. 한 칸을 쓸면 윗칸에 잎이 또 내려앉는다.');
  assert.deepEqual(sweep.choices.map((c) => [c.id, c.action, c.consequence.sets.flags[0]]), [['all', 'pick', 'lit_all'], ['share', 'approach', 'shared_lamps'], ['mark', 'wait', 'marked_lamps']]);
  assert.deepEqual(sweep.choices.map((c) => c.weights), [{ SN: 0.3, endure: 0.9, together: 0.4 }, { EI: 0.6, together: -0.7 }, { JP: 0.6, endure: -0.6, steer: 0.4 }]);
  // 답 셋의 행동: 다 한다, 나눠 한다, 몫을 정해 표시한다
  assert.match(sweep.choices[0].label, /오늘 다 /); assert.match(sweep.choices[1].label, /불러 .*나눠 /); assert.match(sweep.choices[2].label, /오늘 몫을 정해 .*내일 자리를 표시해 둔다$/);
  for (const [p, t] of sweepText.filter(([q]) => !/대체 설명/.test(q))) assert.ok(!/등불|켜|켠|켰|불빛/.test(t), `${p}: ${t}`);
  // 뒤 고장에서 이 장면을 다시 부르는 글은 잎을 말한다(그 장면의 등불 길은 물 든 마을의 것이다)
  const echoes = sweepText.filter(([q]) => /대체 설명/.test(q));
  assert.equal(echoes.length, 1); assert.match(echoes[0][1], /^계단에서 쓸어 낸 잎들이/); assert.ok(!/계단에서 켰|켰던 등불/.test(echoes[0][1]));
  // 그 글에 남은 등불은 물 든 마을이 이은 길의 것이라고 적혀 있고, 계단 쪽 문장에는 등불이 없다
  const [fromStairs, atVillage] = echoes[0][1].split('. '); assert.ok(!/등불/.test(fromStairs), fromStairs); assert.match(atVillage, /^마을이 등불로 이은 길/);
  for (const s of SCENES) for (const t of [s.caption, ...(s.echoes || []).map((e) => e.caption)].filter(Boolean)) assert.ok(!/계단(에서|의)? ?(켰|켜|등불)|등불지기/.test(t), `${s.id}: ${t}`);
  for (const [id, w] of Object.entries(WITNESSES)) for (const t of Object.values(w.lines)) assert.ok(!/등불지기|계단 등불/.test(t), `${id}: ${t}`);
  // 소품은 이미 있는 것만 쓴다(빗자루와 잎 모형은 아직 없다)
  assert.deepEqual(sweep.props.map((p) => p.kind), ['basket', 'bench']);
});

test('아직 화면에 붙이지 않은 글(NEXT)은 어느 화면도 읽지 않는다', () => {
  for (const src of ['intake.js', 'flat.js', 'journey.js', 'result.js', 'cards.js', 'main.js', 'trail.js', 'ui.js']) assert.ok(!/\bNEXT\b/.test(read(`../game/${src}`)), `${src}가 NEXT를 읽는다`);
  assert.deepEqual(Object.keys(NEXT.layer), REGIONS.map((r) => r.id)); assert.deepEqual(Object.keys(NEXT.enter), REGIONS.map((r) => r.id));
  assert.deepEqual(Object.keys(NEXT.leave), REGIONS.slice(0, 6).map((r) => r.id)); assert.deepEqual(Object.keys(NEXT.pocket.shape), REGIONS.map((r) => r.id));
  for (const t of Object.values(NEXT.leave)) assert.ok(!/건너|건넜/.test(t), `떠날 때의 글은 건넘을 말하지 않는다: ${t}`);
  for (const t of Object.values(NEXT.enter)) assert.ok(!/하얗|하얀|노란|노랗|파란|파랗|붉|빨간|검은|까만|푸른/.test(t), `문패의 한 줄은 빛깔을 못 박지 않는다: ${t}`);
  assert.equal(NEXT.nameHalf(nameParts(born(1), null).front), `앞쪽 절반은 지금도 있어. 「${CARRY[born(1).dayMaster.stem]}」. 올 때부터 들고 있던 거니까.`);
});
