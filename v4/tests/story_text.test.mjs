// 새로 쓴 글이 말투 길잡이의 선을 지키는지 본다: 할아버지의 말, 쉬는 자리와 마지막 문 앞의 속말, 대답 단추, 고장 이름과 때, 계단 쓸기 장면,
// 일곱 세계의 장면 글과 끝 장면 글(글 둘째·셋째 묶음), 보따리 물건마다의 한 줄과 사주 풀이 머리말(할아버지 말풍선으로 나오는 두 군데).
// 실행: node --test v4/tests/story_text.test.mjs
// 여기서 보지 않는 글(손대지 않은 묶음): 우물, 짧은 물음(옛 장소 낱말만 본다), 결과 카드(사주 한마디의 옛 말투 포함). 만남의 글은 meet.test.mjs가 본다.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STORY, NEXT, ROOM } from '../game/story.js';
import { REGIONS, ENDING, TRAVELER, NAME_TITLE, SCENES, SCENE_BY_ID, WEIGHTS, PLANS } from '../engine/scenes.js';
import { fuse, nameParts, GAIT, CARRY } from '../engine/fusion.js';
import { WITNESSES } from '../engine/persona-cards-witness.js';
import { BLANKS } from '../engine/persona-cards-text.js';
import * as QUICK from '../engine/quick-text.js';
import { KEEP_NAMES } from '../game/keeps-text.js';
import { resultCards } from '../engine/persona-cards.js';
import { computeSaju } from '../engine/saju.js';
import { packBundle, BUNDLE_CHARS } from '../engine/saju-bundle.js';
import { HEAD } from '../engine/data/saju-text.js';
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
// note.fun(받은 엽서의 「정식 검사가 아닙니다」)은 disclaimer와 같은 안내라 「검사」 낱말의 선에서 뺀다
const fresh = [...story.filter(([p]) => !/^(name\.hello|name\.pool|memory\.|coach|leave|preview|disclaimer|note\.fun)/.test(p)), ...flat(NEXT, 'NEXT'), ...closing, ...names, ...sweepText, ...place, ['BLANKS.witness', BLANKS.witness[0]]];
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
  none(fresh, /내려간다|내려가|내려갔|떨어진다|떨어지|(?<!위)아래로|층|지하|깊은 곳|가장 낮은/, '낱말의 선');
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
  for (const [p, t] of elder) assert.ok(t.length <= (p === 'road.ask3' ? 119 : 80), `${p}: ${t.length}자 ${t}`);
  assert.equal(STORY.intro.length, 3);
  for (const [p, t] of closing) assert.ok(t.length <= 60, `${p}: ${t.length}자 ${t}`);
  for (const f of fused) assert.ok(f.elderLines.length >= 3 && f.elderLines.length <= 5);
  // 자막은 장면 글과 같은 기준(62자)이다. 가장 긴 이름과 가장 긴 때를 넣어 잰다
  const longName = '여덟글자짜리이름', longStage = [...REGIONS].sort((a, b) => b.stageTitle.length - a.stageTitle.length)[0].stageTitle, longPlace = [...REGIONS].sort((a, b) => b.title.length - a.title.length)[0].title;
  for (const t of [STORY.rest.passed(longPlace), STORY.rest.grown(longStage), STORY.name.grown(longName, '은', longStage), STORY.dawn.caption]) assert.ok(t.length <= 62, `${t.length}자 ${t}`);
  for (const [p, t] of flat(NEXT, 'NEXT').filter(([q]) => /enter|leave|innCousin|dawnPocket|dawnBelow|pocket\.found/.test(q))) assert.ok(t.length <= 62, `${p}: ${t.length}자 ${t}`);
  for (const [p, t] of buttons) assert.ok(t.length <= 10, `${p}: ${t}`);
});

test('별은 정해 둔 자리에만 나온다: 첫 화면 한 줄, 길 고르기의 꼬리, 쉬는 자리, 별이 돋는 들판', () => {
  const ok = /^(subtitle|road\.ask|road\.ask3|rest\.passed|regions\.starpass\.name)/;
  for (const [p, t] of story) if (/별/.test(t.replace(/별일|별명|별호|성별/g, ''))) assert.match(p, ok, `${p}: ${t}`); // 「성별」은 엽서에 적지 않는 것을 늘어놓는 안내(note.omit)에 나온다
  for (const [p, t] of closing) assert.ok(!/별/.test(t), `${p}: ${t}`);
});

test('고장의 이름과 때는 엔진의 표 한 곳에서 나오고, 화면의 글과 결과에 붙는 때 말이 같은 이름을 쓴다', () => {
  for (const r of [...REGIONS, ENDING]) { assert.equal(STORY.regions[r.id].name, r.title); assert.equal(STORY.regions[r.id].stage, r.stageTitle); assert.ok(STORY.regions[r.id].age > 0); }
  assert.deepEqual(REGIONS.map((r) => r.title), ['나보다 큰 숲', '아직 없는 다리', '속 보이는 달', '자라는 산', '되묻는 강', '서로 붙든 마을', '별이 돋는 들판']);
  assert.equal(ENDING.title, '이름이 적힌 문');
  assert.deepEqual([...REGIONS, ENDING].map((r) => r.stageTitle), ['어린 날', '열몇 살', '스무 살 무렵', '일하는 날들', '반쯤 건너온 날들', '나누며 지내는 날들', '머리가 하얘진 날들', '동틀 무렵']);
  // 결과에 붙는 때 말(moment)이 고장을 부를 때는 이 이름을 쓴다(옛 이름이 남지 않았다)
  const old = /안개 낀 다리|그림자 주막|거북 계단|사공 없는 나루|물 든 마을|별 뜨는 고개|주막의 밤|끝없는 돌계단|돌계단에서|물이 든 마을|어린 시절|일하는 나이|삶의 한가운데|돌보고 나누는|늙어서/;
  for (const s of SCENES.filter((x) => x.kind === 'choice')) for (const c of s.choices) assert.ok(!old.test(c.moment), `${s.id}/${c.id}: ${c.moment}`);
  for (const src of ['../game/story.js', '../game/result.js', '../game/journey.js', '../game/intake.js', '../game/flat.js', '../game/cards.js', '../game/cast.js', '../index.html']) {
    assert.ok(!old.test(read(src)), `${src}에 옛 이름이 남았다`);
    // 끝 장면의 옛 이름은 개발용 주석에 아직 남아 있어, 주석을 걷어 낸 코드에서 본다
    assert.ok(!/동트는 고개/.test(read(src).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '')), `${src}에 끝 장면의 옛 이름이 남았다`);
  }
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

test('첫 장면: 속말 둘, 할아버지 말풍선 셋. 문이 일곱이라는 말은 첫인사에 한 번, 몸이 바뀐다는 말은 떠나보낼 때 한 번', () => {
  assert.deepEqual(STORY.dream, ['또 그 꿈이다. 문이 하나 있고, 내 이름이 반만 적혀 있다.', '오늘은 꿈에서 안 깼다. 문 앞에 할아버지가 앉아 있다.']);
  for (const t of [STORY.depart, ...SAMPLES.map((a) => STORY.name.depart(...a))]) assert.equal(t.split('문을 지날 때마다 키도 모습도 좀 달라질 거야').length, 2, t);
  assert.equal(STORY.intro.join(' ').split('일곱').length, 2);
  // 짧은 길에서는 실제로 지나는 문의 수로 말한다. 화면 둘이 길의 길이를 넘기고, 길을 아직 고르지 않았으면 일곱이다
  assert.deepEqual(STORY.introFor(0), STORY.intro); assert.deepEqual(STORY.introFor(PLANS.full.length), STORY.intro);
  assert.match(STORY.introFor(PLANS.first.length)[1], /문을 세 개 지나면 나와/); assert.ok(!/일곱/.test(STORY.introFor(3).join(' '))); assert.match(STORY.preview, /문을 세 개만/);
  for (const src of ['intake.js', 'flat.js']) assert.match(read(`../game/${src}`), /STORY\.introFor\(\(app\.plan \|\| \[\]\)\.length\)/);
  for (const k of ['full', 'short', 'deepLetters', 'deepNature']) assert.ok(!/키가|일곱/.test(STORY.road.picked[k]), k);
  // 깊은 길은 쉬는 자리에서 그칠 수 있다는 안내가 남아 있다
  for (const k of ['deepLetters', 'deepNature']) assert.match(STORY.road.picked[k], /쉬는 자리에서 그만 걷고 결과를 볼 수/);
  const said = [...STORY.intro, STORY.road.ask, STORY.road.ask3, STORY.envelope, STORY.packStart, STORY.packItems].join(' ');
  assert.ok(!/일곱 겹|키가 (좀 )?달라|고개/.test(said)); // 새 이야기에서는 고개가 아니라 마지막 문 앞에서 만난다
});

test('사실 안내의 뜻은 그대로다: 셈에 쓰는 것, 모를 때 하는 일, 해의 범위', () => {
  assert.match(STORY.ask.gender, /큰 운이 어느 쪽으로 흐르는지 계산하고 가족 이야기를 푸는 데 쓴/); // 육친 풀이도 성별에 따라 달라진다
  assert.match(STORY.ask.place, /해 뜨는 시각이 지역마다 달라서/);
  assert.match(STORY.timeUnknown, /시각에서 나오는 두 글자는 비워/);
  assert.match(STORY.placeUnknown, /서울 기준으로 계산하고, 지역에 따라 달라지는 게 있으면 끝에 적어/);
  assert.match(STORY.placeAbroad, /그곳 시각과 위치에 맞춰 계산/); assert.match(STORY.placeAbroadUnknown, /적어 준 시각 그대로 계산/);
  assert.match(STORY.errors.out_of_range, /1950년부터 2020년까지만/); assert.match(STORY.errors.invalid_leap_month, /그해 그달에는 윤달이 없었/);
  assert.match(STORY.alt.unknown, /낮에 태어난 것으로 읽었/); assert.ok(!/문턱/.test(STORY.alt.unknown));
  for (const k of ['unknown', 'term', 'place', 'edge', 'school']) assert.match(STORY.alt[k], /끝에 함께 적어 둘게\.$/);
  assert.match(STORY.packStart6, /시각을 모르니 여섯 자만/); assert.match(STORY.envelope, /크게 바뀌었을 법한 때를 내가 먼저 짚어 적었/);
  assert.match(STORY.road.deepAsk, /한 번에 반씩 걷고, 나머지는 결과를 본 뒤에 이어 걸으면/);
  assert.match(STORY.leave, /어디에도 남기지 않습니다/);
});

test('계단 쓸기: 일만 바뀌고 장면·답·표시·점수는 그대로이며 등불을 가리키는 글이 남지 않았다', () => {
  assert.equal(sweep.caption, '계단 쓰는 일을 맡았다. 산이 자라서, 한 칸을 쓸면 윗칸에 잎이 또 내려앉는다.');
  assert.deepEqual(sweep.choices.map((c) => [c.id, c.action, c.consequence.sets.flags[0]]), [['all', 'pick', 'lit_all'], ['share', 'approach', 'shared_lamps'], ['mark', 'wait', 'marked_lamps']]);
  assert.deepEqual(sweep.choices.map((c) => c.weights), [{ SN: 0.3, endure: 0.9, together: 0.4 }, { EI: 0.6, together: -0.7 }, { JP: 0.6, endure: -0.6, steer: 0.4 }]);
  // 답 셋의 행동: 다 한다, 나눠 한다, 몫을 정해 표시한다
  assert.match(sweep.choices[0].label, /오늘 다 /); assert.match(sweep.choices[1].label, /불러 .*나눠 /); assert.match(sweep.choices[2].label, /오늘 몫을 정해 .*내일 쓸 자리를 표시해 둔다$/);
  for (const [p, t] of sweepText.filter(([q]) => !/대체 설명/.test(q))) assert.ok(!/등불|켜|켠|켰|불빛/.test(t), `${p}: ${t}`);
  // 뒤 고장에서 이 장면을 다시 부르는 글은 잎을 말한다(그 장면의 등불 길은 서로 붙든 마을의 것이다)
  const echoes = sweepText.filter(([q]) => /대체 설명/.test(q));
  assert.equal(echoes.length, 1); assert.match(echoes[0][1], /^계단에서 쓸어 낸 잎들이/); assert.ok(!/계단에서 켰|켰던 등불/.test(echoes[0][1]));
  // 그 글에 남은 등불은 서로 붙든 마을이 이은 길의 것이라고 적혀 있고, 계단 쪽 문장에는 등불이 없다
  const [fromStairs, atVillage] = echoes[0][1].split('. '); assert.ok(!/등불/.test(fromStairs), fromStairs); assert.match(atVillage, /^등불로 이은 마을 길/);
  for (const s of SCENES) for (const t of [s.caption, ...(s.echoes || []).map((e) => e.caption)].filter(Boolean)) assert.ok(!/계단(에서|의)? ?(켰|켜|등불)|등불지기/.test(t), `${s.id}: ${t}`);
  for (const [id, w] of Object.entries(WITNESSES)) for (const t of Object.values(w.lines)) assert.ok(!/등불지기|계단 등불/.test(t), `${id}: ${t}`);
  // 소품은 이미 있는 것만 쓴다(빗자루와 잎 모형은 아직 없다)
  assert.deepEqual(sweep.props.map((p) => p.kind), ['basket', 'bench']);
});

test('문패와 길에서 생긴 것의 글(NEXT)은 화면이 바로 읽지 않고 layers.js·keeps.js·keeps-art.js를 거친다', () => {
  for (const src of ['intake.js', 'flat.js', 'journey.js', 'result.js', 'cards.js', 'main.js', 'trail.js', 'ui.js']) assert.ok(!/\bNEXT\b/.test(read(`../game/${src}`)), `${src}가 NEXT를 읽는다`);
  for (const src of ['layers.js', 'keeps.js', 'keeps-art.js']) assert.ok(/import \{[^}]*\bNEXT\b[^}]*\} from '\.\/story\.js'/.test(read(`../game/${src}`)), `${src}가 NEXT를 읽지 않는다`);
  assert.deepEqual(Object.keys(NEXT.layer), REGIONS.map((r) => r.id)); assert.deepEqual(Object.keys(NEXT.enter), REGIONS.map((r) => r.id));
  assert.deepEqual(Object.keys(NEXT.leave), REGIONS.slice(0, 6).map((r) => r.id)); assert.deepEqual(Object.keys(NEXT.pocket.shape), REGIONS.map((r) => r.id));
  for (const t of Object.values(NEXT.leave)) assert.ok(!/건너|건넜/.test(t), `떠날 때의 글은 건넘을 말하지 않는다: ${t}`);
  for (const t of Object.values(NEXT.enter)) assert.ok(!/하얗|하얀|노란|노랗|파란|파랗|붉|빨간|검은|까만|푸른/.test(t), `문패의 한 줄은 빛깔을 못 박지 않는다: ${t}`);
  assert.equal(NEXT.nameHalf(nameParts(born(1), null).front), `앞쪽 절반은 지금도 있어. 「${CARRY[born(1).dayMaster.stem]}」. 올 때부터 들고 있던 거니까.`);
});

// ───────── 글 둘째 묶음: 첫째 세계(장터였다가 숲이 되었다. id는 market 그대로) ─────────
// 등급(말투 길잡이 9절 나): 답 글은 군말만 던다, 장면 설명과 대체 설명은 곁말만 바꾼다, 뒷일은 자유롭게 쓴다,
// 자리 이름표·결과에 붙는 때 말·결과 한 줄과 까닭·점수·id·깃발은 손대지 않는다.
const market = SCENES.filter((s) => s.kind === 'choice' && s.region === 'market');
const marketText = market.flatMap((s) => [[`${s.id} 설명`, s.caption], ...(s.echoes || []).map((e, i) => [`${s.id} 대체 설명 ${i}`, e.caption]),
  ...s.choices.flatMap((c) => [[`${s.id}/${c.id} 답`, c.label], [`${s.id}/${c.id} 뒷일`, c.consequence.caption]])]);
const sha = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
const after = (scene, id) => SCENE_BY_ID[scene].choices.find((c) => c.id === id).consequence.caption;
const label = (scene, id) => SCENE_BY_ID[scene].choices.find((c) => c.id === id).label;
// 바꾸기 전(e5eb9b0)의 값. 장면의 차례, 들머리(a)와 떠날 무렵(b), 답의 차례와 점수
const MARKET_WAS = {
  market_tent: ['a', { tent: { newness: 0.9 }, soup: { EI: 0.6, newness: -0.8 }, watch: { EI: -0.7 } }],
  market_lost: ['a', { back: { SN: 0.7, newness: -0.6, risk: -0.4 }, alley: { SN: -0.5, newness: 0.8, risk: 0.6 }, ask: { EI: 0.6, steer: -0.6 } }],
  market_drum: ['a', { play: { EI: 0.8, newness: 0.5 }, listen: { EI: -0.8, endure: 0.4 }, request: { newness: -0.8 } }],
  market_errands: ['a', { order: { JP: 0.9, newness: -0.4 }, smell: { JP: -0.8, newness: 0.6 }, ask: { EI: 0.4, steer: -0.8 } }],
  market_strange: ['b', { handle: { SN: 0.7, newness: 0.4 }, hear: { newness: -0.3, steer: -0.6 }, guess: { SN: -0.9, newness: 0.3 } }],
  market_coin: ['b', { moon: { JP: -0.3, newness: 0.9, risk: 0.5 }, taffy: { newness: -0.9, risk: -0.4 }, save: { JP: 0.8 } }],
  market_broken: ['b', { tell: { TF: 0.8, warmth: -0.3 }, hand: { TF: -0.8, warmth: 0.6 }, sound: { SN: -0.4, newness: 0.8 } }],
  market_price: ['b', { fair: { TF: 0.9, steer: 0.3 }, reason: { TF: -0.8, warmth: 0.6 }, other: { JP: -0.6, newness: 0.7 } }],
};
// 셈에 닿는 것의 지문: 행동·대상·점수·깃발·주운 것·까닭, 나오는 이와 소품, 대체 설명이 걸린 깃발.
// 장터를 숲으로 바꾸기 전(7660abf)의 코드에서 뜬 값이다. 글을 바꿔도 이 값은 새로 뜨지 않는다.
const MARKET_POINTS = {
  market_tent: 'fda35f2f7df702f7', market_lost: '1d740cdb20666ebc', market_drum: 'b75ac92c1fe233ed', market_errands: 'd4942334863d1bb0',
  market_strange: 'cf86c7589393f7d7', market_coin: 'd9ccf05522b069bb', market_broken: '8c5ebbbc308f2ce9', market_price: '50dd284cdaf1d221',
};
// 모든 고장의 답 id·점수·깃발·대상(7660abf). 숲으로 옮기며 다른 고장의 셈도 바뀌지 않았다
const ALL_POINTS = 'b41b15155b5a4e94';
// 재는 글의 지문: 자리 이름표(hint), 결과에 붙는 때 말(moment), 결과 한 줄(read). 2026-12-24에 장소·물건·배역 이름만 숲의 것으로 바꾸고 새로 떴다(신사업부 검수의 예외)
const MARKET_NAMES = {
  market_tent: '2cb7fa99c9895e02', market_lost: 'a588d4bc2f3ac946', market_drum: '7a8f8dc6369777d5', market_errands: '94130ec1e6205b9d',
  market_strange: 'ffd8a85f733b96f6', market_coin: '3c6b4ff0b49fd100', market_broken: 'e1aac57b9f11b03e', market_price: 'fbf3c77ef220a62b',
};
const MARKET_MET = '5dd94fd092cb7c3a'; // 숲에서 만난 이들의 말(persona-cards-witness.js) 스물네 줄

test('숲: 쓰지 않는 낱말과 입버릇이 없다', () => {
  // 「상자네!」의 「자네」와 「맛있느냐고」의 「느냐」는 옛 말투가 아니라서 낱말 머리와 따옴말을 가려 본다
  none(marketText, /(?<![가-힣])자네|일세|구먼|허허|느냐(?!고)|겠나|는가\?|겠는가|걸세|다네|[가-힣]시오|품삯|책력|큰코다치/, '옛 말투와 옛말 농담');
  none(marketText, /나그네|넘어야|동트기 전에|끝없는|마지막까지|길의 끝|용케|밤길|잃었|되찾/, '순례와 시련의 말');
  none(marketText, /표지|징조|운명|팔자|자아|신화|우주|순례|구원|죄|축복|시련|시험|통과|심판|지옥|벌을|벌로/, '화면에 쓰지 않는 낱말');
  none(marketText, /싸움|싸웠|싸우|기도|신령|부처|하느님|천국|저승/, '싸움과 신앙의 색');
  none(marketText, /무겁|다리 아|허리|반평생|분하지만/, '어른의 푸념');
  none(marketText, /반드시|틀림없|타고났|될 것입니다|한 사람입니다|진단|검사/, '진단, 예언, 확정');
  none(marketText, /내려간다|내려가|내려갔|떨어진다|떨어지|아래로|층|지하|깊은 곳|가장 낮은/, '깊어짐을 층이나 내려감으로 말하지 않는다');
  none(marketText, /하필|갑자기|벌써|자꾸|분명히|이제 와서|기로 했다|걸로 하자|인 척|결국|진정한|비로소|하는 법이다/, '서술의 입버릇과 명언투');
  none(marketText, /다들 [^.]*본다/, '「다들 ~만 본다」는 게임 전체에 한 번(짧은 물음에 남겨 둔다)');
  none(marketText, /별(?!난|일|명|호)|그림자|밤(?!톨)/, '별은 정해 둔 네 자리에만, 그림자는 주막에만, 고장 안에서 밤이라고 말하지 않는다');
  none(marketText, /벚꽃|종이 등|석등|요괴|신사|[가-힣]짱/, '일본 느낌');
  none(marketText, /그녀|그는 |그가 |그의 |그를 /, '성별 대명사');
  none(marketText, /…|\.\.\.|!!|\?!|ㅋ|ㅎㅎ|\p{Extended_Pictographic}/u, '글 밖의 것');
  // 길 위 장면은 주인공의 손과 발을 짚지 않는다(띠 동물 가운데 뱀과 용이 있다). 답 글에 원래 있던 「소매를 잡고」「손부터 잡는다」는 재는 글이라 둔다
  none(marketText, /내 손|손을 놓|손바닥|내 발|걸음마다/, '주인공의 손과 발');
  // 큰따옴표 대사는 한 글에 한 줄까지
  for (const [p, t] of marketText) assert.ok((t.match(/“/g) || []).length <= 1, `${p}: ${t}`);
});

test('숲: 답 글은 34자 안에서 「~다」로 끝나고, 설명·대체 설명·뒷일은 62자와 세 문장 안이다', () => {
  for (const s of market) {
    for (const c of s.choices) { assert.ok(c.label.length <= 34, `${s.id}/${c.id}: 답 ${c.label.length}자`); assert.match(c.label, /다$/, `${s.id}/${c.id}`); assert.ok(!/[.,!?]/.test(c.label), `${s.id}/${c.id}: 답 글에 문장 부호 ${c.label}`); }
    // 한 물음의 답들은 길이가 고르다(가장 긴 것과 짧은 것의 차이가 바꾸기 전보다 벌어지지 않았다: 가장 벌어진 곳이 깨진 단지의 11자)
    const len = s.choices.map((c) => c.label.length); assert.ok(Math.max(...len) - Math.min(...len) <= 11, `${s.id}: 답 길이 ${len}`);
  }
  for (const [p, t] of marketText.filter(([q]) => !/ 답$/.test(q))) {
    assert.ok(t.length <= 62, `${p}: ${t.length}자 ${t}`); assert.ok((t.match(/[.?!”](\s|$)/g) ?? []).length <= 3, `${p}: 문장이 많다 ${t}`);
    // 한 문장은 띄어쓰기를 빼고 스물다섯 자 안쪽
    for (const one of t.split(/(?<=[.?!”])\s/)) assert.ok(one.replace(/\s/g, '').length <= 25, `${p}: 긴 문장 ${one}`);
  }
});

test('숲: 장면 id, 답 id, 점수는 바꾸기 전 그대로다', () => {
  assert.deepEqual(market.map((s) => [s.id, s.part]), Object.entries(MARKET_WAS).map(([id, [part]]) => [id, part]));
  for (const s of market) {
    const was = MARKET_WAS[s.id][1];
    assert.deepEqual(s.choices.map((c) => c.id), Object.keys(was), s.id);
    for (const c of s.choices) { assert.deepEqual(c.weights, was[c.id], `${s.id}/${c.id}`); assert.deepEqual({ ...WEIGHTS[s.id][c.id].axes, ...WEIGHTS[s.id][c.id].traits }, was[c.id], `${s.id}/${c.id}`); }
  }
});

test('숲: 점수·깃발·대상·소품의 지문은 장터이던 때와 같고, 이름표·때 말·결과 한 줄은 검수받은 글 그대로다', () => {
  for (const s of market) {
    const points = { part: s.part, time: s.time, weather: s.weather, cast: s.cast, props: s.props, echoWhen: (s.echoes || []).map((e) => e.when),
      choices: s.choices.map((c) => ({ id: c.id, action: c.action, target: c.target, weights: c.weights, sets: c.consequence.sets, why: WEIGHTS[s.id][c.id].why ?? null })) };
    assert.equal(sha(points), MARKET_POINTS[s.id], `${s.id}: 점수·깃발·대상·소품 가운데 바뀐 것이 있다`);
    assert.equal(sha(s.choices.map((c) => [c.id, c.hint, c.moment, WEIGHTS[s.id][c.id].read])), MARKET_NAMES[s.id], `${s.id}: 자리 이름표·때 말·결과 한 줄이 바뀌었다`);
  }
  assert.equal(sha(SCENES.filter((s) => s.choices).map((s) => [s.id, s.requires ?? null, s.choices.map((c) => [c.id, c.weights, c.consequence.sets, c.target])])), ALL_POINTS, '다른 고장의 점수나 깃발이 바뀌었다');
  assert.equal(sha(market.map((s) => [s.id, WITNESSES[s.id].who, WITNESSES[s.id].lines])), MARKET_MET, '숲에서 만난 이들의 말이 바뀌었다(일부러 고쳤다면 뒷일과 다시 대조하고 지문을 새로 뜬다)');
});

test('숲: 장터 때의 낱말이 숲에 딸린 글 어디에도 남지 않았다', () => {
  // 다른 여섯 세계는 아래 「여섯 세계」 시험이 본다. 「고개를 끄덕인다」의 고개는 몸이라 보지 않는다
  const old = /장터|주막|나루|사공|국밥|(?<![가-힣])국(은|이|을|도)|상인|좌판|엽전|천막|골목|가게|떡집|(?<![가-힣])엿|단지|품삯|수레|초가/;
  const names = KEEP_NAMES, lines = [
    ...marketText, ...market.flatMap((s) => s.choices.flatMap((c) => [[`${s.id}/${c.id} 이름표`, c.hint], [`${s.id}/${c.id} 때 말`, c.moment], [`${s.id}/${c.id} 결과 한 줄`, WEIGHTS[s.id][c.id].read]])),
    ...market.flatMap((s) => [[`${s.id} 만난 이`, WITNESSES[s.id].who], ...Object.entries(WITNESSES[s.id].lines).map(([k, v]) => [`${s.id}/${k} 만난 이의 말`, v])]),
    ...market.flatMap((s) => [[`${s.id} 얻는 것`, names[s.id].from], ...Object.entries(names[s.id].names).flatMap(([k, v]) => v.map((x) => [`${s.id}/${k} 얻는 것`, x]))]),
    ['이름', STORY.regions.market.name], ['문패', NEXT.enter.market], ['떠날 때', NEXT.leave.market], ['곰의 사촌', NEXT.innCousin], ...Object.entries(QUICK.INTROS.market)];
  none(lines, old, '숲에 남은 장터 낱말');
  // 숲에서 세운 깃발을 받아 뒤 고장이 다시 부르는 글: 숲의 물건은 숲의 이름으로 부른다
  const mine = new Set(market.flatMap((s) => s.choices.flatMap((c) => c.consequence.sets.flags || [])));
  const back = SCENES.filter((s) => s.region !== 'market').flatMap((s) => (s.echoes || []).filter((e) => (e.when.flags || []).some((f) => mine.has(f))).map((e, i) => [`${s.id} 대체 설명 ${i}`, e.caption]));
  assert.ok(back.length >= 6, `${back.length}`); none(back, /장터|국밥|상인|좌판|엽전|천막|골목|단지/, '뒤 고장이 부르는 숲의 옛 이름');
});

test('숲: 답 글은 장소와 물건 이름만 바뀌었다 — 동사와 가르는 낱말은 그대로', () => {
  assert.deepEqual(SCENE_BY_ID.market_tent.choices.map((c) => c.label), ['소리가 익는다는 나무 속에 들어가 본다', '늘 먹던 수프 솥 앞에 옆 손님과 나란히 앉는다', '버섯에 올라앉아 숲이 돌아가는 모양을 본다']);
  assert.equal(sha(market.map((s) => s.choices.map((c) => c.label))), 'af2f8e0c6c203558', '숲의 답 글이 바뀌었다');
  // 가르는 낱말
  for (const [scene, id, re] of [['market_tent', 'tent', /소리가 익는다는 .*들어가 본다$/], ['market_tent', 'soup', /^늘 먹던 .*옆 손님과 나란히 앉는다$/], ['market_tent', 'watch', /올라앉아 .*모양을 본다$/],
    ['market_lost', 'back', /아까 맡은 .*되짚어 간다$/], ['market_lost', 'alley', /모르는 샛길로 가 본다$/], ['market_drum', 'play', /처음 듣는 가락에 맞춰 친다$/], ['market_drum', 'listen', /끝날 때까지 듣는다$/], ['market_drum', 'request', /자장가로 듣던 노래를 청한다$/],
    ['market_errands', 'order', /아는 나무부터 차례로 들른다$/], ['market_strange', 'handle', /직접 살핀다$/], ['market_strange', 'hear', /듣고 나서 살펴본다$/], ['market_strange', 'guess', /그림만 보고 .*떠올려 본다$/],
    ['market_coin', 'moon', /맛을 모르는 .*산다$/], ['market_coin', 'taffy', /맛있는 줄 아는 .*산다$/], ['market_broken', 'tell', /^본 대로 말하고/], ['market_broken', 'sound', /처음 듣는 소리를 따라간다$/], ['market_price', 'fair', /같은 값으로 해 달라고 한다$/]]) assert.match(label(scene, id), re, `${scene}/${id}`);
});

test('숲: 장면 설명 — 무엇이 놓였고 무엇 사이에서 고르는지는 그대로', () => {
  const cap = (id) => SCENE_BY_ID[id].caption;
  // 신기한 것 옆에 익숙한 것이 먼저 보인다(늘 먹던 수프, 맛있는 걸 아는 꿀사탕): 아는 쪽을 고르는 답이 약해지지 않게
  assert.equal(cap('market_tent'), '익숙한 냄새다. 늘 먹던 버섯 수프가 나보다 큰 솥에서 끓는다. 옆의 속 빈 나무에서는 소리가 익는단다.');
  assert.match(cap('market_lost'), /어른을 놓쳤다\. 사방이 나무만 한 풀이다\./);
  assert.match(cap('market_drum'), /너구리 악사가 처음 듣는 가락을 켠다/); assert.match(cap('market_drum'), /나만 한 열매 북이 비어 있다/);
  assert.match(cap('market_errands'), /^첫 심부름이다\. 찾을 것은 셋\./); assert.match(cap('market_errands'), /처음 맡는 단내/);
  assert.equal(cap('market_strange'), '작은 상자에서 빗소리가 난다. 설명서는 뜻 모를 그림 한 장이 전부다.'); assert.equal(SCENE_BY_ID.market_strange.echoes[0].caption, `나무 속에서 본 열매처럼, ${cap('market_strange')}`);
  assert.match(cap('market_coin'), /^도토리가 딱 하나다\. 달빛 사탕은 처음 보고, 꿀사탕은 맛있는 걸 안다\./);
  assert.match(cap('market_broken'), /^옆집 아이가 소리 열매를 떨어뜨려 깼다\. 열매지기가 묻/);
  assert.match(cap('market_price'), /등불을 팔고 있다\. 앞 아이한테 부른 값이랑 내 값이 다르다\./);
  // 고를 것들이 같은 무게로: 설명이 답 하나의 대상만 따로 꾸미지 않는다. 깨진 열매는 열매지기의 물음, 떠는 아이, 새는 소리 셋을 다 말한다
  for (const re of [/열매지기가 묻/, /아이는 떨고/, /틈에서는 소리가 샌다/]) assert.match(cap('market_broken'), re);
  for (const re of [/찾을 것은 셋/, /단내/, /열매지기 곰은 손짓한다/]) assert.match(cap('market_errands'), re);
  // 설명이 말하는 이와 물건은 그 장면에 놓인 것이다(엔진이 화면에 넘기는 낱말로 본다)
  const has = (id, ...kinds) => { const s = SCENE_BY_ID[id], all = [...s.cast.map((c) => c.role), ...s.props.map((p) => p.kind)]; for (const k of kinds) assert.ok(all.includes(k), `${id}: ${k}이(가) 없다`); };
  has('market_tent', 'pot', 'gate', 'bench', 'merchant'); has('market_drum', 'musician', 'drum', 'bench', 'basket'); has('market_errands', 'merchant', 'letter', 'food');
  has('market_strange', 'box', 'letter', 'merchant'); has('market_broken', 'child', 'merchant', 'pot'); has('market_price', 'lantern', 'merchant', 'table'); has('market_lost', 'merchant', 'lantern', 'pot');
});

test('숲: 뒷일에 뒤 고장에서 다시 불리는 낱말과 만난 이의 말이 기대는 낱말이 남아 있다', () => {
  assert.equal(after('market_tent', 'tent'), '가지마다 소리 열매가 달렸다. 덜 익은 것을 귀에 대 보니 아직 조용하다.');
  // [깃발이나 주운 것, 그것을 세우는 답, 남아 있어야 하는 낱말, 그 낱말에 기대는 뒤쪽 글]
  const back = [['saw_tent', 'market_tent', 'tent', /열매/, /나무 속에서 본 열매/], ['heard_bridge', 'market_tent', 'soup', /옆 손님이 .*다리 이야기/, /숲에서 들은 그 다리/], ['floating_lamp', 'market_lost', 'alley', /등불/, /어릴 적 따라간 그 등불/],
    ['on_shoulders', 'market_lost', 'ask', /열매지기 곰이 나를 어깨에 태운다/, /목말을 태워 준 열매지기/], ['named_box', 'market_strange', 'guess', /구름 재우는 상자.*받아 적는다/, /내가 이름 지은 상자/]];
  for (const [flag, scene, id, re, later] of back) {
    assert.match(after(scene, id), re, `${scene}/${id}`); assert.ok(SCENE_BY_ID[scene].choices.find((c) => c.id === id).consequence.sets.flags.includes(flag));
    const echo = SCENES.flatMap((s) => (s.echoes || []).filter((e) => (e.when.flags || []).includes(flag)).map((e) => e.caption)); assert.ok(echo.length && echo.some((t) => later.test(t)), `${flag}: ${echo}`);
  }
  assert.match(after('market_strange', 'handle'), /때가 되면 열린다며 그냥 가져가란다/); assert.ok(SCENES.some((s) => (s.echoes || []).some((e) => (e.when.items || []).includes('box') && /빗소리 상자가 저절로 열린다\. 때가 됐나/.test(e.caption))));
  assert.match(label('market_drum', 'request'), /자장가/); assert.ok(SCENES.some((s) => (s.echoes || []).some((e) => (e.when.flags || []).includes('old_song') && /숲에서 청했던 그 자장가/.test(e.caption))));
  for (const t of SCENES.flatMap((s) => (s.echoes || []).filter((e) => (e.when.flags || []).includes('kid_met')).map((e) => e.caption))) assert.match(t, /옆집 (살던 )?아이/);
  // 만난 이의 말과 맞는가: [뒷일이나 설명에 있어야 하는 낱말, 만난 이의 말에 있는 낱말]
  const met = (scene, id) => WITNESSES[scene].lines[id];
  for (const [mine, re, scene, id, theirs] of [[after('market_tent', 'soup'), /수프는 식었다/, 'market_tent', 'soup', /수프가 다 식었/], [after('market_tent', 'watch'), /구경만 했는데 해가 다 졌다\. 버섯에/, 'market_tent', 'watch', /해 질 때까지 버섯에 앉아/],
    [SCENE_BY_ID.market_drum.caption, /북이 비어 있다/, 'market_drum', 'play', /북이 비었다고/], [after('market_drum', 'listen'), /끝까지 들은 손님이 나뿐/, 'market_drum', 'listen', /끝까지 들은 손님은 그날 하나/],
    [after('market_errands', 'order'), /나무 이름마다 줄을 그었다/, 'market_errands', 'order', /나무를 하나씩 지우/], [after('market_errands', 'smell'), /꿀떡이/, 'market_errands', 'smell', /꿀떡/], [after('market_errands', 'ask'), /순서를 적어 준다/, 'market_errands', 'ask', /순서를 다 적어 줬/],
    [after('market_strange', 'handle'), /안 열린다\. 돌려 봐도/, 'market_strange', 'handle', /돌려 보고 흔들어 보던데/], [after('market_coin', 'save'), /주머니에 넣었다/, 'market_coin', 'save', /주머니에 넣었/],
    [after('market_broken', 'tell'), /아이랑 둘이 쓸었/, 'market_broken', 'tell', /나무 밑은 같이 쓸어 줬/], [after('market_broken', 'hand'), /같이 고개를 숙였다/, 'market_broken', 'hand', /같이 혼났/], [after('market_broken', 'sound'), /혼나던 아이도 한참 같이 들었다/, 'market_broken', 'sound', /혼나고 있는데/],
    [after('market_price', 'fair'), /같은 값이요/, 'market_price', 'fair', /바로 깎아 드렸/], [after('market_price', 'reason'), /열매지기 얼굴이 조금 펴졌다/, 'market_price', 'reason', /오늘 힘드셨어요/]]) { assert.match(mine, re); assert.match(met(scene, id), theirs, `${scene}/${id}`); }
  // 뒷일은 상이나 벌로 읽히지 않게: 한 답만 이겼다고 말하지 않는다
  for (const [p, t] of marketText.filter(([q]) => / 뒷일$/.test(q))) assert.ok(!/통했다|내 것이다|혼도 |혼났다|말했을 뿐인데|위로만 하고|이겼|잘했다|칭찬/.test(t), `${p}: ${t}`);
});

// ───────── 글 셋째 묶음: 나머지 여섯 세계(bridge ~ starpass)와 끝 장면. id와 점수는 그대로이고 장소·물건·배역 이름과 곁말만 바뀌었다 ─────────
const WORLDS = REGIONS.slice(1).map((r) => r.id), six = SCENES.filter((s) => s.kind === 'choice' && WORLDS.includes(s.region));
const sixText = six.flatMap((s) => [[`${s.id} 설명`, s.caption], ...(s.echoes || []).map((e, i) => [`${s.id} 대체 설명 ${i}`, e.caption]), ...s.choices.map((c) => [`${s.id}/${c.id} 뒷일`, c.consequence.caption])]);
const sixLabels = six.flatMap((s) => s.choices.map((c) => [`${s.id}/${c.id} 답`, c.label]));
const room = flat(ROOM, 'ROOM');
// 재는 글의 지문: 답 글과, 자리 이름표·때 말·결과 한 줄. 2026-12-25에 장소·물건·배역 이름만 새 세계의 것으로 바꾸고 새로 떴다(점수·깃발의 지문 ALL_POINTS는 옛 값 그대로다)
const SIX_LABELS = { bridge: '5a4dfeb8b9e212f3', inn: 'cf48c7e9a111b5a5', stairs: '82305cca17a98715', ferry: '27dcdf819a4c22bf', flood: 'd9a64463211d5dd0', starpass: '66c67c26dad55740' };
const SIX_NAMES = { bridge: '8a50a822399518a2', inn: 'a649632e9b52dd16', stairs: 'fe40c911df1f24d0', ferry: 'c4c5bbb728151e05', flood: '0a574423158e30e4', starpass: '49fdfc38f2f2e8b8' };

test('여섯 세계: 답 글과 이름표·때 말·결과 한 줄은 정해 둔 글 그대로이고, 새 세계의 이름으로 부른다', () => {
  for (const id of WORLDS) { const list = six.filter((s) => s.region === id);
    assert.equal(sha(list.map((s) => s.choices.map((c) => [c.id, c.label]))), SIX_LABELS[id], `${id}: 답 글이 바뀌었다`);
    assert.equal(sha(list.map((s) => s.choices.map((c) => [c.id, c.hint, c.moment, WEIGHTS[s.id][c.id].read]))), SIX_NAMES[id], `${id}: 이름표·때 말·결과 한 줄이 바뀌었다`); }
  // 물건 이름이 바뀐 답 아홉: 하는 일과 가르는 낱말은 그대로다
  for (const [scene, id, re] of [['bridge_step', 'cross', /단단한지 발로 눌러 보며 건넌다$/], ['bridge_dare', 'own', /^손만 흔들어 주고 .*혼자 건넌다$/], ['bridge_fog', 'slow', /^확인한 .*만 디디며 천천히 나아간다$/], ['inn_call', 'lie', /^손만 흔들어 주고 .*조금 더 눕는다$/],
    ['inn_umbrella', 'wait', /에 서서 말없이 비가 가늘어지기를 기다린다$/], ['ferry_empty', 'hours', /돌아오는 때를 알아보고 맞춰 준비한다$/], ['ferry_letter', 'entrust', /어떻게 하면 좋을지 물어보고 맡긴다$/], ['flood_loads', 'order', /높이를 재고 옮길 순서를 정한다$/], ['flood_lamps', 'count', /^표지를 짚어 가며 .*단단한 데를 찾는다$/]]) assert.match(label(scene, id), re, `${scene}/${id}`);
  // 때 말이 세계를 부를 때는 새 이름으로 부른다
  const says = Object.fromEntries(WORLDS.map((id) => [id, six.filter((s) => s.region === id).flatMap((s) => s.choices.map((c) => c.moment)).join(' ')]));
  for (const [id, w] of Object.entries({ bridge: '아직 없는 다리', inn: '속 보이는 달', stairs: '자라는 산', ferry: '되묻는 강', flood: '서로 붙든 마을', starpass: '별이 돋는 들판' })) assert.ok(says[id].includes(w), id);
});

test('여섯 세계: 설명·대체 설명·뒷일은 62자와 세 문장 안이고, 답 글은 34자 안에서 「~다」로 끝난다', () => {
  for (const [p, t] of sixText) { assert.ok(t.length <= 62, `${p}: ${t.length}자 ${t}`); assert.ok((t.match(/[.?!”](\s|$)/g) ?? []).length <= 3, `${p}: 문장이 많다 ${t}`); assert.ok((t.match(/“/g) || []).length <= 1, `${p}: 대사가 둘이다 ${t}`);
    for (const one of t.split(/(?<=[.?!”])\s/)) assert.ok(one.replace(/\s/g, '').length <= 26, `${p}: 긴 문장 ${one}`); }
  for (const [p, t] of sixLabels) { assert.ok(t.length <= 34, `${p}: ${t}`); assert.match(t, /다$/, p); assert.ok(!/[.,!?]/.test(t), `${p}: ${t}`); }
});

test('여섯 세계와 끝 장면: 쓰지 않는 낱말과 입버릇이 없다', () => {
  const all = [...sixText, ...room];
  none(all, /(?<![가-힣])자네|일세|구먼|허허|느냐(?!고)|겠나|는가\?|겠는가|걸세|다네|[가-힣]시오|품삯|책력/, '옛 말투');
  none(all, /나그네|넘어야|동트기 전에|끝없는|마지막까지|길의 끝|용케|밤길|잃었|되찾/, '순례와 시련의 말');
  none(all, /표지|징조|운명|팔자|자아|신화|우주|순례|구원|죄|축복|시련|시험|통과|심판|지옥|벌을|벌로/, '화면에 쓰지 않는 낱말');
  none(all, /싸움|싸웠|싸우|기도|신령|부처|하느님|천국|저승/, '싸움과 신앙의 색');
  none(all, /무겁|다리 아|허리|반평생|분하지만/, '어른의 푸념');
  none(all, /반드시|틀림없|타고났|될 것입니다|한 사람입니다|진단|검사/, '진단, 예언, 확정');
  none(all, /내려간다|내려가|내려갔|떨어진다|떨어지|아래로|층|지하|깊은 곳|가장 낮은/, '깊어짐을 층이나 내려감으로 말하지 않는다');
  none(all.filter(([p]) => p !== 'star_child/imagine 뒷일'), /하필|갑자기|벌써|자꾸|분명히|이제 와서|기로 했다|걸로 하자|인 척|결국|진정한|비로소|하는 법이다/, '서술의 입버릇과 명언투'); // 「바다가 있기로 했다」는 아이와 지어내는 놀이라 둔다
  none(all, /다들 [^.]*본다/, '「다들 ~만 본다」는 게임 전체에 한 번(짧은 물음에 남겨 둔다)');
  none(all, /벚꽃|종이 등|석등|요괴|신사|[가-힣]짱|장미|여우|바오바브|목도리/, '일본 느낌과 남의 이야기');
  none(all, /그녀|그는 |그가 |그의 |그를 /, '성별 대명사');
  none(all, /…|\.\.\.|!!|\?!|ㅋ|ㅎㅎ|\p{Extended_Pictographic}/u, '글 밖의 것');
});

test('옛 장소 낱말이 화면에 나오는 이야기 글 어디에도 남지 않았다', () => {
  // 「고개를 끄덕인다」처럼 몸을 말하는 고개, 결과 카드의 「나라는 국밥」, 회상과 짧은 물음의 요즘 살림(잔치 천막, 골목)은 보지 않는다
  const old = /장터|주막|나루|사공|고갯|(?<![가-힣])고개(?!([를만는]|도)? ?(끄덕|숙|젓|저))|엽전|좌판|상인|평상|처마|널빤지|(?<![가-힣])널(?![가-힣])|거북 계단|별 강|안개 다리|물 든|[째곱] 겹|동트는|마당 불|품삯/;
  const lines = [...marketText, ...sixText, ...sixLabels, ...room, ...flat(NEXT, 'NEXT'), ...closing, ...names, ...place,
    ...story, ...[...market, ...six].flatMap((s) => s.choices.flatMap((c) => [[`${s.id}/${c.id} 이름표`, c.hint], [`${s.id}/${c.id} 때 말`, c.moment], [`${s.id}/${c.id} 결과 한 줄`, WEIGHTS[s.id][c.id].read]])),
    ...Object.entries(WITNESSES).flatMap(([id, w]) => [[`${id} 만난 이`, w.who], ...Object.entries(w.lines).map(([k, v]) => [`${id}/${k} 만난 이의 말`, v])]),
    ...flat(KEEP_NAMES, '얻는 것'), ...flat(QUICK, '짧은 물음')];
  assert.ok(lines.length > 2000, String(lines.length)); none(lines, old, '옛 장소 낱말');
  // 배경이 물에서 구름으로 바뀐 마을에는 물난리의 말이 없다
  none([...sixText, ...sixLabels].filter(([p]) => /^flood/.test(p)), /물에|물이|물 밑|젖은 바닥|떠내려/, '마을에 남은 물');
  none(sixText, /국밥|천막/, '수프 솥으로 바뀐 국밥'); assert.ok(!/장터|주막|고개/.test(read('../index.html')));
});

test('끝 장면: 만난 나만 부르고 못 만난 나를 말하지 않으며, 다 걷지 않은 판은 문 앞에서 끝난다', () => {
  assert.deepEqual(Object.keys(ROOM.selves), REGIONS.map((r) => r.id));
  for (const [p, t] of room) { assert.ok(t.length <= 62, `${p}: ${t}`); assert.ok((t.match(/[.?!”](\s|$)/g) ?? []).length <= 3, p); }
  none(room, /못 만난|안 온|빠졌|모자라|일곱|다음에 또|한 명 더|덜 걸/, '못 만난 나나 덜 걸은 길을 짚지 않는다');
  for (const t of [ROOM.elder, ROOM.elderShut]) assert.ok(!/습니다|요[.?!]|[가-힣]네[.?!,]|(가|주|하|보|두|오)게[.?!,]/.test(t), t);
  assert.equal(new Set(Object.values(ROOM.selves).flatMap((x) => [x.line, x.say])).size, 14);
  for (const x of Object.values(ROOM.selves)) { assert.match(x.line, /다\.$/); assert.ok(x.say.length <= 23, x.say); }
  assert.match(ROOM.chair, /의자가 하나 비어 있다/); assert.match(ROOM.open.join(' '), /책상 위에 등불/); assert.ok(!/문을 열/.test(ROOM.shut.join(' ')));
});

// ───────── 글 둘째 묶음: 첫 3분에 남아 있던 옛 말투 두 군데 ─────────
// 보따리 물건마다의 한 줄(saju-bundle.js)과 사주 풀이의 머리말(data/saju-text.js의 HEAD)은 할아버지 말풍선으로 나온다(game/intake.js, game/flat.js).
// 글자마다 [첫 줄, 겹칠 때의 줄, 셋일 때, 넷일 때]
const bundleLines = BUNDLE_CHARS.map((ch) => { const p = { stem: ch, branch: ch }; return [ch, packBundle({ ok: true, pillars: { year: p, month: p } }).map((x) => x.line)]; });
const pack = bundleLines.flatMap(([ch, lines]) => lines.map((t, i) => [`보따리 ${ch}[${i}]`, t]));
const head = HEAD.flatMap((row, d) => row.map((t, k) => [`머리말 [${d}][${k}]`, t]));

test('보따리 물건 줄과 사주 머리말은 할아버지 말풍선으로 나오는 줄이다', () => {
  const intake = read('../game/intake.js'), flatJs = read('../game/flat.js');
  assert.match(intake, /ui\.say\(\[[^;]*app\.reading\.headline[^;]*\{ actor: e \}\)/); assert.match(intake, /ui\.say\(l\.ent\.line, \{ hold: true, actor: e \}\)/);
  assert.match(flatJs, /app\.reading\.headline/); assert.match(flatJs, /ui\.say\(b\.line/);
  assert.equal(pack.length, 22 * 4); assert.equal(head.length, 40); assert.equal(new Set(head.map(([, t]) => t)).size, 40);
  for (const [, lines] of bundleLines) assert.equal(new Set(lines).size, 4); // 한 보따리 안에서 같은 줄이 되풀이되지 않는다
});

test('보따리 물건 줄과 사주 머리말: 옛 말투가 없고 낮고 다정한 반말이다', () => {
  const all = [...pack, ...head];
  none(all, /자네|일세|구먼|허허|느냐|겠나|는가\?|겠는가|겠네|걸세|다네|부르마|[가-힣]시오/, '옛 말투');
  none(all, /거라[.?!,]|쳐라|어라[.?!,]|게다[.?!,]|게지[.?!,]|로구나|로다[.?!,]|이니라|느니라/, '「~거라·~쳐라·~게다·~로구나·~로다」');
  none(all, /[가-힣]네[.?!,]|(가|주|하|보|누르|멈추|두|쉬|오|넘|말)게[.?!,]|(보|짓|가|하|읽)세[.?!,]/, '하게체 말끝');
  // 「골랐다.」「끈이다.」「번쩍한다.」처럼 적어 두는 말끝으로 맺지 않는다. 짐작의 「~겠다」「~보다」와 일러 주는 「~단다·~란다」는 둔다
  none(all, /(?<![겠보단란])다[.?!]/, '적어 두는 「~다.」 말끝');
  for (const [p, t] of all) {
    assert.ok(!/습니다|세요[.?!]|어요[.?!]|아요[.?!]/.test(t), `${p}: 높임말이 섞였다 ${t}`);
    const soft = (t.match(/단다|란다|렴/g) || []).length, exclaim = (t.match(/구나/g) || []).length;
    assert.ok(soft <= 1, `${p}: 「~단다·~란다·~렴」이 둘 이상 ${t}`); assert.ok(exclaim <= 1, `${p}: 「~구나」가 둘 이상 ${t}`);
    assert.ok(!/당신|그대여|얘야|아가야|여행자|나그네/.test(t), `${p}: 부름말 ${t}`);
    assert.ok((t.match(/[.?!](\s|$)/g) ?? []).length <= 2, `${p}: 두 문장까지 ${t}`);
  }
  none(all, /무겁|무거|다리 아|허리|벌써|먼 길|길이 머/, '짐의 무게와 먼 길로 길을 말하지 않는다');
  none(all, /반드시|틀림없|타고났|될 것입니다|한 사람입니다|운명|팔자/, '진단, 예언, 확정');
  // 길이는 고치기 전의 기준 안: 물건 줄은 가장 길던 30자, 머리말은 가장 길던 28자
  for (const [p, t] of pack) assert.ok(t.length <= 30, `${p}: ${t.length}자 ${t}`);
  for (const [p, t] of head) assert.ok(t.length <= 28, `${p}: ${t.length}자 ${t}`);
});

test('보따리 물건 줄: 글자의 그림과 물건으로 하는 일은 그대로 두고, 시키는 옛 말끝만 걷었다', () => {
  // 글자마다 [첫 줄, 겹칠 때의 줄]에 남아 있어야 하는 그림과 일(바꾸기 전의 줄에 있던 낱말). 뜻이 빠지거나 뒤집힌 줄을 잡는다
  const KEEP = {
    甲: [/곧은.*앞장.*짚/, /하나 더.*빌려줄 일/], 乙: [/칡을 꼬아 만든 끈.*휘어도 잘 안 끊어/, /넉넉.*묶을 데가 꼭 생기/], 丙: [/볕 받으면 멀리까지 번쩍/, /또.*볕은 나눌수록 밝/], 丁: [/작아도 발밑은 환.*바람만 좀 가려/, /둘.*하나는 창가에/],
    戊: [/묵직하지\? 뭘 담아도 흔들리지 않는 항아리/, /하나 더.*쉬엄쉬엄 가면 되지/], 己: [/씨앗 몇 줌.*심어/, /더.*심을 땅은 또 나올/], 庚: [/길 막는 가지를 치던 도끼.*날은 갈아 두었/, /또.*날집은 씌워/], 辛: [/소리가 맑지\? 잘 닦아 두면 늘 이 소리가/, /둘.*서로 소리를 맞춰/],
    壬: [/물부터 챙겨야지.*목이 마르/, /더.*목마른 이가 있거든 나눠 주고/], 癸: [/새벽 이슬 받아 마시던 잔.*천천히/, /하나 더.*마주 앉을 사람 몫/], 子: [/밤에 떠오른 생각은 금방 달아나.*붓/, /또.*쓸 말이 많은/], 丑: [/소걸음에 맞춰 삼은 짚신.*오래 신을/, /여벌이 있어야지.*더/],
    寅: [/새벽에 패 둔 장작.*첫 불 붙이기에 좋지/, /더.*추운 밤도 있을/], 卯: [/비어 있는 바구니.*길에서 뭘 담을지는 네 몫/, /하나 더.*남에게 줄 것을 담/], 辰: [/하늘이 자주 바뀌는 때.*우산 하나/, /또.*둘이 쓰면 하나는 좁/], 巳: [/딱 치면 불이 튀.*젖지 않게/, /두 개라야 맞부딪쳐 불이/],
    午: [/한낮엔 좀 식혀 가며 걸.*부채/, /또.*더운 사람 보이면 부쳐 주/], 未: [/볕에 바싹 말려 둔 담요.*아무 데서나 쉬어 가렴/, /한 장 더.*같이 덮을 사람이 있을지/], 申: [/어느 문에 맞는지는 나도 몰라\. 여기저기 대 보/, /또.*안 열리면 다른 걸 써 보/], 酉: [/윤이 나게 닦아 두었.*밥은 제대로 담아/, /한 벌.*손님 밥도 뜰 수 있/],
    戌: [/불씨를 재로 덮어 두었.*꺼뜨리지 말고 가져가/, /하나 더.*지킬 불씨가 많은 보따리/], 亥: [/내가 깎은 배.*물을 만나면 한번 띄워/, /또.*나란히 띄우면 볼 만하/] };
  assert.deepEqual(Object.keys(KEEP), BUNDLE_CHARS);
  for (const [ch, [first, second, three, four]] of bundleLines) {
    assert.match(first, KEEP[ch][0], `${ch}: ${first}`); assert.match(second, KEEP[ch][1], `${ch}: ${second}`);
    assert.match(three, /만 셋이야\. 손에 익은 것부터 쓰면 돼\.$/); assert.match(four, /만 넷이야\. 손에 익은 것부터 쓰면 돼\.$/);
  }
  // 새 말 「어디에 쓰는지는 나도 모른단다」 곁에 놓이는 줄이다: 시키는 옛 말끝(~거라, ~어라, ~쳐라)과 「그러라고 주는」 같은 못 박는 말이 없고,
  // 「~하라고 넣은 건 아니야」처럼 쓰임을 뒤집어 말하지도 않는다
  assert.match(STORY.packItems, /어디에 쓰는지는 나도 모른단다/);
  none(pack, /보거라|두거라|담거라|들거라|다니거라|쓰거라|걸어라|넣어라|쳐라|라고 주는|못 간다/, '물건의 쓰임을 시키거나 못 박는 말');
  none(pack, /(라고|려고) 넣은 건 아니|쓰는 게 아니|쓰면 안/, '쓰임을 뒤집어 말하는 줄');
});

test('사주 머리말: 글자가 가리키는 뜻(일간과 철의 그림)은 그대로이고 말끝만 바뀌었다', () => {
  // [일간][봄, 여름, 가을, 겨울]마다 앞머리의 그림과 뒤쪽 풀이의 줄기 낱말(바꾸기 전의 줄에 있던 것)
  const STEM = [
    [['봄 숲에 선 나무', '자라는 소리가 다 들'], ['여름 나무라 그늘이 넓', '목은 자주 축이'], ['가을 나무', '잔가지를 쳐 낼 줄 아는'], ['겨울 나무', '속으로 나이테를 감고 있']],
    [['봄 덩굴', '어디든 손을 뻗는'], ['볕 좋은 날', '꽃이 먼저 눈에 띄지'], ['가을 덩굴은 질기', '네가 꼭 그렇'], ['눈 밑에서도 파란 풀', '바로 너']],
    [['봄볕', '네가 들어오면 방이 환해지겠다'], ['한낮', '숨기고는 못 사는 성미지'], ['가을볕이라 곡식을 익', '뒤가 든든하'], ['겨울 해가 반갑지', '사람들이 널 그']],
    [['봄밤 등불', '가까이 앉은 이가 먼저 알'], ['여름밤 불빛', '모여드는 게 많겠어'], ['가을밤 등잔', '책장 넘기기 좋은 불이지'], ['겨울 아랫목 불씨', '작아도 오래가']],
    [['봄 산', '풀이 돋느라 속이 간지럽겠다'], ['여름 산', '품은 게 많아 말이 적지'], ['가을 산', '내어 줄 게 많'], ['겨울 산', '가만있어도 다들 올려다']],
    [['봄 밭', '뭐든 심어 보고 싶지'], ['여름 밭', '손이 쉴 새가 없겠다'], ['가을걷이 마친 밭', '살림이 야물'], ['언 밭 밑에 씨앗이', '서두를 것 없']],
    [['봄에 난 쇠', '아직 쓰임을 찾는 중'], ['여름 불에 달군 쇠', '다듬을수록 모양이 나'], ['가을 쇠', '한번 정하면 두말이 없지'], ['찬물에 담근 쇠', '머리가 맑고 차']],
    [['봄날의 은붙이', '고운 걸 알아보는 눈이 있어'], ['볕에 반짝이는 은', '눈이 부'], ['서리 맞은 은빛', '말끝이 참 맑'], ['눈밭의 은방울', '작은 소리도 멀리 가']],
    [['봄 강물', '얼음 풀리니 갈 데가 많지'], ['여름 강', '지나는 데마다 살려 놓는'], ['가을 강물이라 깊고 맑', '안 보여'], ['겨울 바다', '겉은 고요해도 아래는 흘']],
    [['봄비', '온 줄도 모르게 다 적셔 놓지'], ['여름 소나기 끝의 이슬', '귀한 물이'], ['가을 이슬이라 맑', '눈썰미가 보통이 아니야'], ['첫눈 같은 물', '소리 없이 쌓이는 사람이지']],
  ];
  assert.equal(HEAD.length, 10);
  HEAD.forEach((row, d) => row.forEach((t, k) => { const [front, back] = STEM[d][k]; assert.ok(t.startsWith(front), `[${d}][${k}] ${t}`); assert.ok(t.includes(back), `[${d}][${k}] ${t}`); }));
});
