// 결과 엽서(링크)의 싸기와 풀기, 이름 거르개, 주소 지우기 함수 시험.
// 실행: node --test v4/tests/note_code.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine, result } from '../engine/persona.js';
import { PLANS, AXES, TRAITS, TRAVELER } from '../engine/scenes.js';
import { computeSaju } from '../engine/saju.js';
import { resultCards } from '../engine/persona-cards.js';
import * as T from '../engine/persona-cards-text.js';
import { NOTE_EDITION, NOTE_DIMS, NOTE_SCENES, NOTE_TEMPERS, NOTE_ANIMALS, NOTE_ANIMAL_KO, A64, noteName, nameBlocked, notePicks, packNote, readNote, noteCards, frontsOf } from '../engine/persona-cards-note.js';
import { saltedResult } from '../game/round.js';
import { OPEN_KEYS } from '../game/round.js';
import { KEEP_KEYS, tailOf, cleanHref, noteLike } from '../game/hash.js';
import { play } from './persona.sim.mjs';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const engine = createEngine();
const CARD_IDS = ['nickname', 'gukbap', 'daily', 'mates'];

// 설계 글에 적힌 셈 그대로(엔진의 것을 가져다 쓰지 않는다: 어긋나면 여기서 잡는다)
const fold = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; };
const check2 = (s) => { const h = fold(s); return A64[(h >>> 5) & 31] + A64[h & 31]; };
const seal = (head) => head + check2(head);
// 칸을 손으로 이어 붙이는 싸개(엔진의 packNote와 따로 적는다). fields: [[값, 비트], …]
function raw(fields, edition = NOTE_EDITION) {
  const b = []; for (const [v, n] of fields) for (let i = n - 1; i >= 0; i--) b.push(Math.floor(v / 2 ** i) % 2);
  while (b.length % 6) b.push(0);
  let s = ''; for (let i = 0; i < b.length; i += 6) s += A64[b.slice(i, i + 6).reduce((a, x) => a * 2 + x, 0)];
  return seal(`r${A64[edition]}${s}`);
}
const scaleOf = (st) => st.reduce((sum, s, k) => sum + s * 5 ** k, 0);
// 뚜렷한 E 한 갈래만 아는 판에서 손으로 짠 본보기: 별호·이럴 때·길동무는 codes가 'E'인 첫 줄
const ST_E = [4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const firstOf = (lines, code) => lines.findIndex((l) => l.codes === code);
const base = ({ animal = 0, st = ST_E, nick = [0, firstOf(T.NICKNAMES, 'E'), 0], bowl = [0, 0], d0 = [0, 0, firstOf(T.DAILY.trip.lines, 'E')], d1 = [0, 0, 0], mates = [0, firstOf(T.MATES, 'E'), 0], grown = 0, name = [], pad = null } = {}) => [
  [animal, 4], [scaleOf(st), 26], [nick[0], 1], [nick[1], 8], [nick[2], 3], [bowl[0], 2], [bowl[1], 2],
  [d0[0], 1], [d0[1], 2], [d0[2], 6], [d1[0], 1], [d1[1], 2], [d1[2], 6], [mates[0], 1], [mates[1], 7], [mates[2], 1], [grown, 8], [name.length, 4], ...name.map((c) => [c, 14]), ...(pad ? [pad] : [])];

// 가상의 판: 길 셋(지름길·긴 길·맛보기) × 뚜렷·섞임·아무렇게나 × 나이 일곱 × 두 번
const PEOPLE = [];
for (const [pi, plan] of [PLANS.short, PLANS.full, PLANS.first, PLANS.short, PLANS.full, PLANS.first].entries()) for (const [wi, who] of ['clear', 'mixed', 'none'].entries()) for (const [ai, age] of [null, 9, 17, 22, 34, 52, 70].entries()) {
  const i = pi * 21 + wi * 7 + ai, { s } = play(engine, { plan, who, how: who === 'none' ? 'random' : ['near', 'blind'][i % 2], i, salt: 1224, untilAge: age, more: i % 4 === 1 && plan !== PLANS.first ? 1 : 0 });
  PEOPLE.push({ i, age, r: result(s) });
}
const animalOf = (i) => (i % 3 ? NOTE_ANIMALS[i % 12] : null), nameOf = (i) => ['', '', '보름이', 'Dotori', '여덟글자짜리이름'][i % 5];
const noteOf = (p, r = p.r, extra = {}) => {
  const animal = animalOf(p.i), cards = resultCards(r, { animal, color: null, saju: null, age: p.age, ...extra });
  const picks = notePicks(cards, r, { animal, name: nameOf(p.i) });
  return { animal, cards, picks, code: picks && packNote(picks) };
};

test('차례 상수가 지금 엔진의 열쇠 차례와 같다', () => {
  assert.deepEqual([...NOTE_DIMS], [...Object.keys(AXES), ...Object.keys(TRAITS)]);
  assert.deepEqual([...NOTE_SCENES], Object.keys(T.DAILY));
  assert.deepEqual([...NOTE_TEMPERS], PEOPLE[0].r.temperament.items.map((x) => x.dim));
  assert.deepEqual(Object.keys(T.HALF_BOWLS), [...NOTE_TEMPERS, 'none']);
  // 동물의 차례와 이름: 게임의 열두 동물(animals.js의 ZODIAC), 카드 엔진의 이름표와 같다
  const zodiac = read('../game/animals.js').match(/export const ZODIAC = \[([^\]]+)\]/)[1].replace(/['\s]/g, '').split(',');
  assert.deepEqual([...NOTE_ANIMALS], zodiac);
  const names = Object.fromEntries([...read('../engine/persona-cards.js').match(/const ANIMALS = Object\.freeze\(\{([^}]+)\}\)/)[1].matchAll(/(\w+): '([^']+)'/g)].map((m) => [m[1], m[2]]));
  assert.deepEqual({ ...NOTE_ANIMAL_KO }, names);
  assert.equal(NOTE_EDITION, 1); assert.equal(A64.length, 64); assert.equal(new Set(A64).size, 64);
});

test('왕복: 엽서만으로 카드 앞면 넉 장과 네 글자와 이름이 글자 하나 안 틀리고 되살아난다', () => {
  let made = 0, none = 0;
  for (const p of PEOPLE) {
    const { animal, cards, picks, code } = noteOf(p), known = [...Object.values(p.r.axes), ...Object.values(p.r.traits)].filter((x) => x.tier !== 'open').length;
    if (!known) { assert.equal(picks, null, `아는 갈래가 없는 판은 엽서를 만들지 않는다 #${p.i}`); none++; continue; }
    assert.ok(picks && code, `엽서를 만들지 못했다 #${p.i}`); made++;
    assert.deepEqual(Object.keys(picks).sort(), ['animal', 'bowl', 'daily', 'mates', 'name', 'nick', 'st']); // 칸은 이것이 전부다
    const back = readNote(code); assert.ok(back.ok, `#${p.i} ${code}`);
    const note = noteCards(back.picks);
    assert.equal(frontsOf(note.cards, CARD_IDS), frontsOf(cards, CARD_IDS), `#${p.i}`);
    assert.deepEqual(note.cards.map((c) => c.id), CARD_IDS); // 넉 장: 「길에서 만난 이들이 본 나」「살며 기른 것」「사주 한마디」는 없다
    const by = (list, id) => list.find((c) => c.id === id);
    assert.equal(by(note.cards, 'daily').note, by(cards, 'daily').note);
    assert.equal(`${by(note.cards, 'nickname').note} 진짜로 고른 것은 「왜?」에 있습니다.`, by(cards, 'nickname').note); // 별호의 안내는 「왜?」 문장만 뺀 것
    assert.deepEqual(note.letters.map((l) => [l.dim, l.ch, l.tier]), p.r.letters.map((l) => [l.dim, l.letter, l.tier]), `#${p.i}`); // 화면에 그리는 네 글자(뚜렷은 진하게, 조금은 옅게, 모름은 ?)
    assert.equal(note.animal, animal); assert.equal(note.name, noteName(nameOf(p.i)));
    assert.ok(by(note.cards, 'nickname').front[0].big.endsWith(animal ? NOTE_ANIMAL_KO[animal] : TRAVELER));
    note.rows.forEach((row, k) => { const x = { ...p.r.axes, ...p.r.traits }[row.dim]; assert.equal(row.state, x.tier === 'open' ? 0 : (x.tier === 'clear' ? 3 : 1) + (x.lean > 0 ? 1 : 0)); assert.equal(row.dim, NOTE_DIMS[k]); assert.ok(row.name && row.minus && row.plus); });
    assert.equal(packNote(back.picks), code); // 같은 결과는 글자열 하나
    // 꼴: 글자표뿐, 끝 글자는 0-9·A-V, 길이는 이름 글자 수로 정해진다
    assert.match(code, /^r1[0-9A-Za-z_-]+[0-9A-V]{2}$/); assert.equal(code.length, 4 + Math.ceil((85 + 14 * [...picks.name].length) / 6));
    // 소금을 넣은 결과로도 같다(실제 화면은 소금을 넣어 카드를 짓는다)
    const salted = noteOf(p, saltedResult(p.r, 987654321 + p.i)); const again = noteCards(readNote(salted.code).picks);
    assert.equal(frontsOf(again.cards, CARD_IDS), frontsOf(salted.cards, CARD_IDS), `소금 #${p.i}`);
  }
  assert.ok(made >= 60 && none >= 5, `${made}, ${none}`);
});

test('꼴: 이름 없는 엽서는 19자, 여덟 자 이름은 37자', () => {
  const p = PEOPLE.find((x) => noteOf(x).picks), { picks } = noteOf(p);
  assert.equal(packNote({ ...picks, name: '' }).length, 19);
  assert.equal(packNote({ ...picks, name: '여덟글자짜리이름' }).length, 37);
  assert.equal(packNote({ ...picks, name: 'A' }).length, 21);
  assert.equal(readNote(packNote({ ...picks, name: 'zZ힣가' })).picks.name, 'zZ힣가');
  // 칸의 끝값: 동물 열둘, 다섯 칸의 가장 큰 값
  for (let a = 0; a <= 12; a++) assert.equal(readNote(packNote({ ...picks, animal: a })).picks.animal, a);
  assert.equal(packNote({ ...picks, animal: 13 }), null);
  assert.equal(packNote({ ...picks, name: '아홉글자짜리이름임' }), null); // 아홉 자는 싸지 않는다(거르개가 먼저 여덟 자로 자른다)
  assert.equal(packNote({ ...picks, name: '1' }), null);
  assert.equal(packNote(null), null); assert.equal(packNote({}), null);
});

test('손으로 짠 칸이 그대로 읽히고, 칸마다 끝값과 넘는 값이 갈린다', () => {
  const ok = readNote(raw(base())); assert.ok(ok.ok, JSON.stringify(ok));
  assert.deepEqual(ok.picks.st, ST_E); assert.equal(ok.picks.nick.i, firstOf(T.NICKNAMES, 'E'));
  const cards = noteCards(ok.picks); assert.equal(cards.letters.map((l) => l.ch).join(''), 'E???');
  assert.equal(cards.cards[0].front[0].big, `${T.NICKNAMES[ok.picks.nick.i].text[0]} ${TRAVELER}`); assert.equal(cards.cards[1].tier, 'open'); // 기질 넷을 모르면 「없음」 국밥
  const why = (f) => readNote(raw(base(f))).why;
  // 동물: 12까지, 13부터는 구겨진 엽서
  assert.ok(readNote(raw(base({ animal: 12 }))).ok); assert.equal(why({ animal: 13 }), 'broken'); assert.equal(why({ animal: 15 }), 'broken');
  // 눈금: 5^11 이상은 구겨진 엽서. 모든 갈래가 뚜렷 +인 가장 큰 값은 읽힌다(줄은 그 눈금에 맞는 것으로)
  const ALL = Array(11).fill(4), big = raw(base({ st: ALL, bowl: [0, 1] }));
  assert.ok(readNote(big).ok, JSON.stringify(readNote(big))); assert.deepEqual(readNote(big).picks.st, ALL);
  assert.equal(readNote(raw([[0, 4], [5 ** 11, 26], ...base().slice(2)])).why, 'broken');
  assert.equal(readNote(raw([[0, 4], [2 ** 26 - 1, 26], ...base().slice(2)])).why, 'broken');
  // 「살며 기른 것」 자리(8비트)는 1판에서 늘 0이다: 0이 아니면 거절
  for (const g of [1, 128, 255]) assert.equal(why({ grown: g }), 'broken', `grown ${g}`);
  // 채움 비트가 0이 아니면 거절(85비트 뒤의 다섯 비트)
  for (const v of [1, 16, 31]) assert.equal(why({ pad: [v, 5] }), 'broken', `pad ${v}`);
  // 몸통이 한 글자 길거나(채움이 여섯 비트 이상) 이름 글자 수와 안 맞으면 거절
  assert.equal(why({ pad: [0, 11] }), 'broken'); assert.equal(readNote(raw([...base().slice(0, -1), [2, 4], [0, 14]])).why, 'broken');
  // 이름: 여덟 자까지, 글자 번호는 0~11223
  assert.equal(readNote(raw(base({ name: [0, 11171, 11172, 11197, 11198, 11223] }))).picks.name, '가힣AZaz');
  assert.equal(why({ name: [11224] }), 'broken'); assert.equal(why({ name: [16383] }), 'broken');
  assert.equal(readNote(raw([...base().slice(0, -1), [9, 4], ...Array(9).fill([0, 14])])).why, 'broken');
});

test('뜻 검사: 실린 줄 자신의 성향 글자와 눈금이 맞아야 한다(오타 거르개)', () => {
  const why = (f) => readNote(raw(base(f))).why;
  // 다섯 칸과 반대쪽인 줄, 모르는 갈래에 기댄 줄
  assert.equal(why({ nick: [0, firstOf(T.NICKNAMES, 'I'), 0] }), 'broken');
  assert.equal(why({ nick: [0, firstOf(T.NICKNAMES, 'S'), 0] }), 'broken');
  assert.equal(why({ d0: [0, 1, firstOf(T.DAILY.chat.lines, 'I')] }), 'broken');
  assert.equal(why({ d1: [1, 2, firstOf(T.DAILY.food.lines, 'N')] }), 'broken');
  assert.equal(why({ mates: [0, firstOf(T.MATES, 'I'), 0] }), 'broken');
  // 덧말: 「조금」인 별호에 꼭 있고 「뚜렷」에는 없다
  assert.equal(why({ nick: [0, firstOf(T.NICKNAMES, 'E'), 1] }), 'broken');
  const LEAN = [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.equal(why({ st: LEAN }), 'broken'); assert.ok(readNote(raw(base({ st: LEAN, nick: [0, firstOf(T.NICKNAMES, 'E'), 5] }))).ok);
  // 빈 별호에는 덧말이 없고, 첫 줄이 빈 글이면 둘째 줄이 없고, 없는 둘째 줄의 칸은 0이다
  assert.equal(why({ nick: [1, 0, 1] }), 'broken'); assert.ok(readNote(raw(base({ nick: [1, 4, 0] }))).ok);
  assert.equal(why({ d0: [1, 0, 0], d1: [1, 1, firstOf(T.DAILY.chat.lines, 'E')] }), 'broken'); assert.equal(why({ d1: [0, 1, 0] }), 'broken'); assert.equal(why({ d1: [0, 0, 3] }), 'broken');
  assert.ok(readNote(raw(base({ d1: [1, 1, firstOf(T.DAILY.chat.lines, 'E')] }))).ok);
  // 국밥: 묶음이면 앞 칸 0, 한 기질이면 그 기질이 모름이 아니다
  assert.equal(why({ bowl: [1, 0] }), 'broken'); // 기질 넷을 다 모르는데 앞 칸이 0이 아니다
  const WARM = [4, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0];
  assert.ok(readNote(raw(base({ st: WARM, bowl: [2, 1] }))).ok); assert.equal(why({ st: WARM, bowl: [0, 0] }), 'broken'); assert.equal(why({ st: WARM, bowl: [3, 0] }), 'broken');
  const THREE = [4, 0, 0, 0, 1, 4, 3, 0, 0, 0, 0];
  assert.ok(readNote(raw(base({ st: THREE, bowl: [0, 1] }))).ok); assert.equal(why({ st: THREE, bowl: [1, 0] }), 'broken');
  assert.equal(noteCards(readNote(raw(base({ st: THREE, bowl: [0, 1] }))).picks).cards[1].front[0].big, T.BOWLS['-+-'][1][0]);
  // 길동무 맞춤 칸은 줄이 「조금」일 때만 1이다
  assert.equal(why({ mates: [0, firstOf(T.MATES, 'E'), 1] }), 'broken'); assert.equal(why({ mates: [1, 0, 1] }), 'broken');
  const mate = readNote(raw(base({ st: LEAN, nick: [0, firstOf(T.NICKNAMES, 'E'), 1], mates: [0, firstOf(T.MATES, 'E'), 1] }))); assert.ok(mate.ok);
  const mc = noteCards(mate.picks).cards[3]; assert.equal(mc.tier, 'clear'); assert.equal(mc.front[0].tier, 'leaning'); assert.equal(mc.front[0].small, '찰떡일지도 모르는 길동무');
});

test('표 크기를 넘는 번호는 「새 우표 엽서」다(뒤에 덧붙인 줄일 수 있다)', () => {
  const why = (f) => readNote(raw(base(f))).why;
  assert.equal(why({ nick: [0, T.NICKNAMES.length, 0] }), 'newer'); assert.equal(why({ nick: [0, 255, 0] }), 'newer');
  assert.equal(why({ nick: [1, T.BLANK_NICKNAMES.length, 0] }), 'newer');
  assert.equal(why({ d0: [0, 0, T.DAILY.trip.lines.length] }), 'newer'); assert.equal(why({ d0: [1, 0, T.BLANKS.daily.length] }), 'newer');
  assert.equal(why({ d1: [1, 3, 63] }), 'newer');
  assert.equal(why({ mates: [0, T.MATES.length, 0] }), 'newer'); assert.equal(why({ mates: [0, 127, 0] }), 'newer'); assert.equal(why({ mates: [1, T.BLANKS.mates.length, 0] }), 'newer');
  assert.equal(why({ bowl: [0, 3] }), 'newer');
  assert.equal(why({ st: [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], nick: [0, firstOf(T.NICKNAMES, 'E'), 7] }), 'newer'); // 덧말 표의 끝 다음
  // 깨진 데가 함께 있으면 구겨진 엽서가 앞선다
  assert.equal(why({ nick: [0, 255, 0], grown: 1 }), 'broken');
});

test('판 글자: 지금보다 작으면 바랜 엽서, 크면 새 우표 엽서. 검사 두 글자는 판이 바뀌어도 같은 셈이다', () => {
  assert.equal(readNote(raw(base(), 0)).why, 'older');
  for (const e of [2, 3, 35, 63]) assert.equal(readNote(raw(base(), e)).why, 'newer', `판 ${e}`);
  assert.equal(readNote(seal('r2' + 'x'.repeat(40))).why, 'newer'); // 뒷날 판은 길이와 칸을 이 화면이 모른다
  assert.equal(readNote(seal('r2' + 'x'.repeat(196))).why, 'newer');
  assert.equal(readNote('r2' + 'x'.repeat(40) + '00').why, 'broken'); // 검사 두 글자가 먼저다
});

test('망가진 입력: 던지지 않고 거절한다', () => {
  const good = PEOPLE.map((p) => noteOf(p).code).filter(Boolean); assert.ok(good.length >= 60);
  // 한 글자 바꾸기
  let tried = 0, passed = 0;
  for (const code of good.slice(0, 40)) for (let i = 0; i < code.length; i++) for (const ch of A64) { if (ch === code[i]) continue; tried++; if (readNote(code.slice(0, i) + ch + code.slice(i + 1)).ok) passed++; }
  assert.ok(tried > 40000 && passed / tried < 0.001, `한 글자 바꾸기 ${passed}/${tried}`);
  // 이웃 글자 맞바꾸기, 뒤 자르기, 한 글자 빼기
  for (const code of good) {
    for (let n = 0; n < code.length; n++) assert.ok(!readNote(code.slice(0, n)).ok, `뒤 자르기 ${code} ${n}`);
    for (let n = 0; n < code.length; n++) assert.ok(!readNote(code.slice(0, n) + code.slice(n + 1)).ok || code[n] === code[n + 1], `한 글자 빼기 ${code} ${n}`);
  }
  let swaps = 0, swapOk = 0; for (const code of good) for (let n = 0; n + 1 < code.length; n++) { if (code[n] === code[n + 1]) continue; swaps++; if (readNote(code.slice(0, n) + code[n + 1] + code[n] + code.slice(n + 2)).ok) swapOk++; }
  assert.ok(swapOk / swaps < 0.002, `이웃 맞바꾸기 ${swapOk}/${swaps}`);
  // 아무 글자열 10만 개
  let x = 20261224; const rnd = () => { x = (Math.imul(x ^ (x >>> 15), 2246822507) + 0x9e3779b9) >>> 0; x ^= x >>> 13; return x >>> 0; };
  let hit = 0; for (let k = 0; k < 100000; k++) { const len = 19 + (rnd() % 19); let s = 'r1'; for (let i = 2; i < len; i++) s += A64[rnd() % 64]; if (readNote(s).ok) hit++; }
  assert.equal(hit, 0);
  // 엽서가 아닌 꼬리와 꾸민 글
  for (const s of ['', '#', 'r', 'r1', 'top', '#top', '1990-05-15', '#1990-05-15', ':~:text=hello', '<img src=x onerror=alert(1)>', 'r1<b>굵게</b>', '%EB%B3%B4%EB%A6%84', 'r1%3Cscript%3E', '보름이', 'r1보름이', 'r'.repeat(400), 'r1' + 'A'.repeat(398), null, undefined, 12345, {}, [], 'javascript:alert(1)', 'r1"onload="x', "r1'--"]) {
    let out; assert.doesNotThrow(() => { out = readNote(s); }, String(s)); assert.equal(out.ok, false, String(s)); assert.ok(['none', 'broken', 'older', 'newer'].includes(out.why));
  }
  // 12자가 안 되거나 r로 시작하지 않으면 엽서로 보지 않는다(안내 없이 평소 첫 화면)
  for (const s of ['', 'r', 'r1', 'r1abcdefgh', 'top', '1990-05-15', 'x'.repeat(30), '보름이']) assert.equal(readNote(s).why, 'none', s);
  assert.equal(readNote('r1abcdefghij').why, 'broken'); assert.equal(readNote('r' + 'A'.repeat(300)).why, 'broken'); assert.equal(readNote('results-section-here').why, 'broken');
  // 메신저가 뒤에 붙이는 꼬리표는 떼고 읽는다. 앞의 # 도 뗀다
  for (const code of good.slice(0, 10)) for (const tail of ['?fbclid=IwAR0abc', '&utm_source=kakao', '%20', ' ', '.', ')', '#x', '/']) assert.ok(readNote(code + tail).ok, code + tail);
  assert.ok(readNote('#' + good[0]).ok);
  assert.ok(!readNote(good[0] + 'A').ok); // 글자표 안의 글자가 덧붙으면 잘린 것과 구별할 수 없어 거절한다
});

test('이름 거르개: 한글 음절과 영문만, 여덟 자까지', () => {
  assert.equal(noteName('19900515'), ''); assert.equal(noteName(' 보 름 이 '), '보름이'); assert.equal(noteName('보름이🌕✨'), '보름이'); assert.equal(noteName('<b>굵게</b'), 'b굵게b');
  assert.equal(noteName('ㅎㅎ보름ㅋ'), '보름'); assert.equal(noteName('가ㅤ나ᅟ다ᅠ라ﾠ마'), '가나다라마'); assert.equal(noteName('보​름‮이﻿'), '보름이');
  assert.equal(noteName('한글'), '한글'); // 풀어 쓴 자모는 한 글자로 모인다
  assert.equal(noteName('아홉글자짜리이름임'), '아홉글자짜리이름'); assert.equal(noteName('abcdefghijkl'), 'abcdefgh'); assert.equal(noteName('010-1234-5678'), '');
  assert.equal(noteName('Ａｄｍｉｎ'), ''); // 전각 영문은 받지 않는다
  for (const v of [null, undefined, 0, {}, []]) assert.equal(typeof noteName(v), 'string');
  // 막을 낱말: 영문은 소문자로 바꾼 뒤 견준다
  for (const bad of ['운영자', '공식계정', '고객센터', '경찰청', 'Admin', 'ADMIN', 'aDmIn', 'Official', 'xXfuckXx', '씨발', 'SEX', '관리자님']) assert.equal(nameBlocked(bad), true, bad);
  for (const fine of ['보름이', '도토리', 'Dotori', '솔방울', '', 'Mina', '여덟글자짜리이름']) assert.equal(nameBlocked(fine), false, fine);
  assert.equal(nameBlocked('운 영 자'), true); assert.equal(nameBlocked('운1영2자'), true); // 거른 뒤의 이름으로 견준다
  // 보내는 쪽: 막을 낱말이 든 이름은 싣지 않는다. 받는 쪽: 꾸며 실은 이름은 버리고 엽서는 그대로 보인다
  const p = PEOPLE.find((x) => noteOf(x).picks), cards = resultCards(p.r, { age: p.age });
  assert.equal(notePicks(cards, p.r, { name: '운영자' }).name, ''); assert.equal(notePicks(cards, p.r, { name: '보름이2' }).name, '보름이');
  const forged = raw(base({ name: [...'운영자'].map((c) => c.codePointAt(0) - 0xac00) })); assert.ok(readNote(forged).ok); assert.equal(noteCards(readNote(forged).picks).name, '');
  assert.equal(noteCards(readNote(forged).picks).cards.length, 4);
});

test('엽서에는 태어난 날·사주·씨앗·회차·소금·낱낱의 답에서 나온 것이 실리지 않는다', () => {
  const sajuA = computeSaju({ year: 1987, month: 5, day: 9, hour: 7, minute: 10, gender: 'F', calendar: 'solar' }), sajuB = computeSaju({ year: 1962, month: 11, day: 23, hour: 22, minute: 40, gender: 'M', calendar: 'solar' });
  let seen = 0;
  for (const p of PEOPLE.filter((x) => x.age === null || x.age >= 19)) {
    const animal = animalOf(p.i), SALT = 424242 + p.i;
    // 같은 답·다른 씨앗·같은 소금: 카드 앞면과 엽서가 같다
    const a = saltedResult({ ...p.r, seed: 'birth-1987-05-09' }, SALT), b = saltedResult({ ...p.r, seed: 'birth-1962-11-23' }, SALT);
    const ca = resultCards(a, { animal, color: 'white', saju: sajuA, age: 39 }), cb = resultCards(b, { animal, color: 'black', saju: sajuB, age: 64 });
    assert.equal(frontsOf(ca, CARD_IDS).replaceAll('하얀 ', ''), frontsOf(cb, CARD_IDS).replaceAll('검은 ', ''), `#${p.i}`);
    const plain = (r, age) => resultCards(r, { animal, color: null, saju: null, age });
    const pa = notePicks(plain(a, 39), a, { animal }), pb = notePicks(plain(b, 64), b, { animal });
    if (!pa) { assert.equal(pb, null); continue; } seen++;
    assert.equal(packNote(pa), packNote(pb), `태어난 날만 바꿨는데 엽서가 달라졌다 #${p.i}`);
    // 사주·털빛·나이를 넣어 지은 카드에서 되찾아도 같다(엽서는 털빛 없는 이름으로 견준다: 낱말만 읽는다)
    assert.equal(packNote(notePicks(ca, a, { animal })), packNote(pa)); assert.equal(packNote(notePicks(cb, b, { animal })), packNote(pa));
    // result에서 읽는 것은 axes·traits의 tier와 lean뿐이다: 씨앗, 발자취, 근거, 기질 값, 회차를 읽으면 던지게 해 둔다
    const touched = new Set(), guard = (o, okKeys, name) => new Proxy(o, { get(t, k) { if (typeof k === 'string') { touched.add(`${name}.${k}`); if (!okKeys.includes(k)) throw new Error(`엽서가 ${name}.${k}를 읽었다`); } return t[k]; }, ownKeys(t) { return Reflect.ownKeys(t); } });
    const dimGuard = (g, name) => Object.fromEntries(Object.entries(g).map(([d, x]) => [d, guard(x, ['tier', 'lean'], `${name}.${d}`)]));
    const thin = guard({ ...a, axes: dimGuard(a.axes, 'axes'), traits: dimGuard(a.traits, 'traits') }, ['axes', 'traits'], 'result');
    assert.equal(packNote(notePicks(plain(a, 39), thin, { animal })), packNote(pa));
    assert.equal(packNote(notePicks(plain(a, 39), { axes: a.axes, traits: a.traits }, { animal })), packNote(pa));
    // 카드에서 읽는 칸도 앞면의 글뿐이다: 「왜?」, 근거, 값은 읽지 않는다
    const cardKeys = ['id', 'word', 'text', 'tier', 'name', 'items'], itemKeys = ['id', 'text', 'tier'];
    const thinCards = plain(a, 39).map((c) => guard({ ...c, items: Array.isArray(c.items) ? c.items.map((it, k) => guard(it, itemKeys, `${c.id}.items[${k}]`)) : c.items }, cardKeys, c.id));
    assert.equal(packNote(notePicks(thinCards, a, { animal })), packNote(pa));
  }
  assert.ok(seen >= 30, String(seen));
  // 엔진 파일은 난수·시계·창·저장소·주소를 쓰지 않는다
  const src = read('../engine/persona-cards-note.js').replace(/^\s*(\/\/|\*|\/\*\*).*$/gm, '');
  assert.ok(!/Math\.random|Date\b|document|window|location|localStorage|sessionStorage|indexedDB|navigator|fetch\(|crypto|JSON\.parse|atob|btoa|eval|Function\(/.test(src), '엽서 엔진은 순수 함수만 둔다');
  assert.deepEqual([...src.matchAll(/from '([^']+)'/g)].map((m) => m[1]).sort(), ['./persona-cards-text.js', './scenes.js']);
});

test('화면 시험이 쓰는 고정 본보기 링크가 지금 표에서 읽힌다', () => {
  const py = read('./share_e2e.py'), samples = Object.fromEntries([...py.matchAll(/^NOTE_(\w+) = '([^']+)'/gm)].map((m) => [m[1], m[2]]));
  assert.deepEqual(Object.keys(samples).sort(), ['FULL', 'NAMED', 'WIDE', 'WIDE_W']);
  const full = noteCards(readNote(samples.FULL).picks); assert.equal(full.name, ''); assert.equal(full.animal, null); assert.ok(full.rows.every((r) => r.state > 0)); assert.equal(full.cards[2].front.length, 2); assert.ok(!full.letters.some((l) => l.ch === '?'));
  const named = noteCards(readNote(samples.NAMED).picks); assert.equal([...named.name].length, 8); assert.equal(named.animal, 'rabbit');
  assert.equal(noteCards(readNote(samples.WIDE).picks).name, '뷁뷁뷁뷁뷁뷁뷁뷁'); assert.equal(noteCards(readNote(samples.WIDE_W).picks).name, 'WWWWWWWW');
});

test('주소 지우기: # 뒤를 떼고, 엽서를 연 창에서는 물음표 뒤도 nogl·rm·nosw만 남긴다', () => {
  assert.deepEqual([...KEEP_KEYS], [...OPEN_KEYS]);
  const H = 'https://example.com/chat-mbti-report/v4/';
  assert.equal(cleanHref(`${H}#r1abc`), H); assert.equal(cleanHref(`${H}#`), H); assert.equal(cleanHref(H), H);
  assert.equal(cleanHref(`${H}index.html?at=result&name=%EB%B3%B4%EB%A6%84#top`), `${H}index.html?at=result&name=%EB%B3%B4%EB%A6%84`); // 엽서가 아닌 꼬리는 # 만 뗀다
  assert.equal(cleanHref(`${H}?at=result&name=x&nogl=1&utm_source=kakao&rm=1&nosw=1&fbclid=abc#r1abc`, { strip: true }), `${H}?nogl=1&rm=1&nosw=1`);
  assert.equal(cleanHref(`${H}?at=result&plan=short&round=7#r1abc`, { strip: true }), H);
  assert.equal(cleanHref(`${H}?nogl=%26at%3Dresult#r1abc`, { strip: true }), `${H}?nogl=%26at%3Dresult`); // 값 안의 & 와 = 는 새 값으로 풀리지 않는다
  // 경로가 //로 시작해도 같은 곳의 절대 주소다(상대 주소로 넘기면 다른 곳의 주소로 읽혀 막힌다)
  for (const href of ['https://example.com//evil.example/v4/?at=result#r1abc', 'https://example.com//evil.example/#r1abc', 'https://example.com///x#r1abc']) {
    const out = cleanHref(href, { strip: true }); assert.ok(out.startsWith('https://example.com//'), out); assert.equal(new URL(out).origin, 'https://example.com'); assert.ok(!out.includes('#') && !out.includes('?'), out);
  }
  assert.equal(cleanHref('not a url'), null); assert.equal(cleanHref(''), null);
  assert.equal(tailOf(`${H}#r1abc`), 'r1abc'); assert.equal(tailOf(H), ''); assert.equal(tailOf(`${H}#`), ''); assert.equal(tailOf('not a url'), '');
  assert.equal(tailOf(`${H}#${'r'.repeat(500)}`).length, 201); assert.equal(readNote(tailOf(`${H}#${'r'.repeat(500)}`)).why, 'broken');
  assert.ok(!/[가-힣]/.test(tailOf(`${H}#r1보름이`))); // 한글 날것은 주소가 % 로 바꿔 주고, % 는 글자표 밖이라 거기서 잘린다
  assert.equal(noteLike('r1abc'), true); assert.equal(noteLike('top'), false); assert.equal(noteLike(''), false); assert.equal(noteLike(null), false);
  // 이 파일은 창과 문서를 건드리지 않는다
  assert.ok(!/location|history|document|window|localStorage|sessionStorage/.test(read('../game/hash.js').replace(/^\s*(\/\/|\*|\/\*\*).*$/gm, '')));
});

test('받는 화면과 보내는 종이는 기기에 쓰지 않고, 주소에서 온 글자를 그대로 찍지 않는다', () => {
  const strip = (s) => s.replace(/^\s*(\/\/|\*|\/\*\*).*$/gm, '');
  const note = strip(read('../game/note.js')), share = strip(read('../game/share.js')), boot = strip(read('../game/boot.js'));
  const owner = strip(read('../game/owner.js')); assert.ok(!/\bimport\b|\brequire\(|document\.|window\.|location|navigator/.test(owner), 'owner.js는 이름과 해, 그것을 글과 그림에 적는 함수만 든다(다른 파일을 부르지 않고 창과 문서를 건드리지 않는다)');
  for (const [f, src] of [['note.js', note], ['share.js', share], ['boot.js', boot], ['owner.js', owner]]) assert.ok(!/localStorage|sessionStorage|indexedDB|document\.cookie|caches\.|\bfetch\(|sendBeacon|XMLHttpRequest|WebSocket|BroadcastChannel|window\.name|postMessage/.test(src), `${f}: 기기나 밖으로 쓰는 길이 있다`);
  // 받는 화면은 3D 묶음과 카드 화면을 부르지 않는다(게임이 다 열리기 전에 뜬다)
  assert.deepEqual([...note.matchAll(/from '([^']+)'/g)].map((m) => m[1]).sort(), ['../engine/persona-cards-note.js', '../engine/scenes.js', './card-front.js', './labels.js', './owner.js', './story.js', './ui.js']); // owner.js: 권리 줄에 찍을 이름과 해만 든 작은 자료 파일(3D도 엔진도 부르지 않는다)
  // 보낸 이름은 한 곳에서만 읽고(sender), 글자로만 넣는다: 글 틀(`${…}`)과 innerHTML에는 끼어들지 않는다. 받은 글자열(text)도 readNote로만 간다
  assert.equal(note.match(/\bv\.name\b/g).length, 1); assert.match(note, /const sender = v \? v\.name : '';/);
  assert.match(note, /from\.textContent = sender \? N\.from\(sender\) : N\.friend;/); assert.equal(note.match(/\bsender\b/g).length, 4);
  assert.ok(!/\$\{[^}]*\b(sender|text|got)\b[^}]*\}/.test(note) && !/innerHTML[^;]*\b(sender|text|got)\b/.test(note), 'note.js가 받은 값을 글 틀에 넣는다');
  assert.equal(note.match(/\btext\b/g).length, 2); assert.match(note, /export function openNote\(text, \{ erased = true, busy = false \} = \{\}\) \{\n\s*const got = readNote\(text\);/);
  // 얼굴 그림은 주소가 아니라 이 기기에서 그린 그림이고, 속성으로 넣는다
  assert.match(note, /stage\.querySelector\('\.peek'\)\.src = face;/);
  // 덮개 아래의 게임이 손길을 받지 않게 뿌리에서 번짐을 막는다
  for (const type of ['pointerdown', 'pointerup', 'click', 'keydown']) assert.ok(note.includes(`'${type}'`), type);
  assert.match(note, /root\.addEventListener\(type, \(e\) => e\.stopPropagation\(\)/); assert.match(note, /addEventListener\('keydown', guard, true\)/);
  // 닫으면 푼 값과 얼굴 그림을 버린다
  assert.match(note, /state = null; pages = \[\]; face = null; live = null;/);
  // 보내는 쪽은 주소창을 건드리지 않는다. 받는 쪽에서 주소를 고쳐 쓰는 곳은 boot.js 한 줄뿐이다
  assert.ok(!/history\.|location\.(hash|href|search|replace|assign)/.test(share) && !/history\.|location\./.test(note));
  assert.equal(boot.match(/history\.replaceState\(/g).length, 1); assert.match(boot, /history\.replaceState\(history\.state, '', cleanHref\(location\.href, \{ strip: noteLike\(tail\) \}\)\)/);
  assert.ok(!/pushState|location\.(hash|href|search)\s*=[^=]/.test(boot));
  // 다른 문서 안에 끼워진 창에서는 띄우지 않는다
  assert.match(boot, /top !== self|self !== top/); assert.match(boot, /if \(framed \|\| !noteLike\(tail\)\) return;/);
  // 엽서 화면을 받지 못해도 게임은 시작한다(문은 3초까지만 기다린다). 서비스 워커는 요청한 주소를 보관함에 새로 넣지 않는다(# 가 붙은 주소가 남을 길이 없다)
  assert.match(boot, /Promise\.race\(\[job\.done, new Promise\(\(r\) => setTimeout\(r, 3000\)\)\]\)/);
  const sw = read('../sw.js'); assert.ok(!/\.put\(|cache\.add\(/.test(sw), 'sw.js가 요청을 보관함에 넣는다');
  // 첫 인사는 엽서를 덮을 때까지 기다린다(3D 화면과 글자 화면 모두)
  assert.match(read('../game/main.js'), /await app\.noteGate\(\);[^\n]*\n\s*try \{ await it\.run\(\); \}/); assert.match(read('../game/flat.js'), /await app\.noteGate\(\);[^\n]*\n\s*if \(!resumed\) \{ await ui\.say\(STORY\.dream\[0\], \{ who: '꿈' \}\); ui\.hush\(\); await askDraw\(app\); await ui\.say\(STORY\.dream\[1\], \{ who: '꿈' \}\); await ui\.say\(STORY\.introFor\(\(app\.plan \|\| \[\]\)\.length\)\); \}/);
});
