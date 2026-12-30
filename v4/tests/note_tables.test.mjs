// 결과 엽서가 번호로 가리키는 표(카드 글)를 얼려 둔다. 엽서는 「표의 몇 번째 줄」만 싣기 때문에, 공개한 뒤 줄의 자리나 성향이 바뀌면
// 대화방에 남은 엽서가 다른 글로 읽히거나 구겨진다.
//   - 「줄의 자리 + 성향 글자(codes)」와 표의 열쇠·차례는 얼린다. 바뀌면 이 시험이 실패한다: 새 줄은 끝에만 덧붙이고, 그럴 수 없으면 판 글자(NOTE_EDITION)를 올린다.
//   - 「글」은 뜻(성향)이 그대로면 제자리에서 고쳐도 된다. 고친 뒤 글 지문을 다시 찍는다.
// 실행: node --test v4/tests/note_tables.test.mjs
// 글만 고쳤거나 끝에 줄을 덧붙였을 때: node v4/tests/note_tables.test.mjs --accept   (얼린 자리와 성향 글자는 다시 찍지 않는다. 덧붙인 줄만 더 얼린다)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { TRAVELER } from '../engine/scenes.js';
import * as T from '../engine/persona-cards-text.js';
import { NOTE_EDITION, NOTE_DIMS, NOTE_SCENES, NOTE_TEMPERS, NOTE_ANIMALS, NOTE_ANIMAL_KO, noteCards, readNote } from '../engine/persona-cards-note.js';

const FILE = new URL(`./note_tables.r${NOTE_EDITION}.json`, import.meta.url);
const h = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 10);
const halfKeys = () => NOTE_TEMPERS.flatMap((d) => ['+', '-'].map((s) => [`${d}${s}`, T.HALF_BOWLS[d][s]])).concat([['none', T.HALF_BOWLS.none]]);

/** 지금 표의 지문. frozen: 자리와 성향 글자와 열쇠(얼린다). text: 자리마다 엽서에 보이는 글의 짧은 지문(다시 찍을 수 있다). */
function snapshot() {
  const frozen = {
    order: { dims: [...NOTE_DIMS], scenes: [...NOTE_SCENES], tempers: [...NOTE_TEMPERS], animals: [...NOTE_ANIMALS] },
    nick: T.NICKNAMES.map((x) => x.codes), blankNick: T.BLANK_NICKNAMES.length, sometimes: T.SOMETIMES.length,
    daily: Object.fromEntries(Object.entries(T.DAILY).map(([k, d]) => [k, d.lines.map((x) => x.codes)])), blankDaily: T.BLANKS.daily.length,
    mates: T.MATES.map((x) => x.codes), blankMates: T.BLANKS.mates.length,
    bowls: Object.fromEntries(Object.entries(T.BOWLS).map(([k, rows]) => [k, rows.length])), half: Object.fromEntries(halfKeys().map(([k, rows]) => [k, rows.length])),
  };
  const text = {
    words: h([TRAVELER, NOTE_ANIMAL_KO, Object.values(T.DAILY).map((d) => d.title)]),
    nick: T.NICKNAMES.map((x) => h(x.text)), blankNick: T.BLANK_NICKNAMES.map(h), sometimes: T.SOMETIMES.map(h),
    daily: Object.fromEntries(Object.entries(T.DAILY).map(([k, d]) => [k, d.lines.map((x) => h(x.text[0]))])), blankDaily: T.BLANKS.daily.map(h),
    mates: T.MATES.map((x) => h(x.text[0])), blankMates: T.BLANKS.mates.map(h),
    bowls: Object.fromEntries(Object.entries(T.BOWLS).map(([k, rows]) => [k, rows.map(h)])), half: Object.fromEntries(halfKeys().map(([k, rows]) => [k, rows.map(h)])),
  };
  return { edition: NOTE_EDITION, frozen, text };
}
const RAISE = '줄의 자리나 성향 글자가 얼린 것과 다르다. 새 줄은 표의 끝에만 덧붙인다. 가운데 끼우기·빼기·차례 바꾸기·성향 바꾸기가 꼭 필요하면 engine/persona-cards-note.js의 NOTE_EDITION(판 글자)을 올리고 새 판의 지문을 찍는다';
const RESTAMP = '글이 얼린 지문과 다르다. 뜻(성향)은 그대로 두고 글만 고친 것이면 `node v4/tests/note_tables.test.mjs --accept`로 글 지문을 다시 찍는다';
/** 얼린 것(was)이 지금 것(now)의 앞머리인가. 끝에 덧붙인 것은 통과한다. 어긋난 자리를 돌려준다. */
function frozenDiff(was, now, path = '') {
  if (Array.isArray(was)) { if (!Array.isArray(now)) return [`${path}: 표가 없어졌다`]; const out = []; was.forEach((v, i) => { if (JSON.stringify(v) !== JSON.stringify(now[i])) out.push(`${path}[${i}]: ${JSON.stringify(v)} → ${JSON.stringify(now[i])}`); }); return out; }
  if (typeof was === 'number') return typeof now === 'number' && now >= was ? [] : [`${path}: ${was}줄 → ${now}줄(줄었다)`];
  if (was && typeof was === 'object') { const out = []; const wk = Object.keys(was), nk = Object.keys(now || {}); if (JSON.stringify(wk) !== JSON.stringify(nk.slice(0, wk.length))) out.push(`${path}: 열쇠의 차례 ${wk.join(',')} → ${nk.join(',')}`); for (const k of wk) if (now && k in now) out.push(...frozenDiff(was[k], now[k], path ? `${path}.${k}` : k)); return out; }
  return was === now ? [] : [`${path}: ${was} → ${now}`];
}
function textDiff(was, now, path = '') {
  if (Array.isArray(was)) return was.flatMap((v, i) => (now && now[i] === v ? [] : [`${path}[${i}]`]));
  if (was && typeof was === 'object') return Object.keys(was).flatMap((k) => textDiff(was[k], (now || {})[k], path ? `${path}.${k}` : k));
  return was === now ? [] : [path];
}

if (process.argv.includes('--accept') && fileURLToPath(import.meta.url) === process.argv[1]) {
  const now = snapshot();
  if (existsSync(FILE)) { const was = JSON.parse(readFileSync(FILE, 'utf8')), bad = was.edition === now.edition ? frozenDiff(was.frozen, now.frozen) : []; if (bad.length) { console.error(`${RAISE}\n${bad.slice(0, 12).join('\n')}`); process.exit(1); } }
  writeFileSync(FILE, `${JSON.stringify(now, null, 1)}\n`); console.log(`찍음: ${fileURLToPath(FILE)} (판 ${now.edition}, 별호 ${now.frozen.nick.length}줄, 길동무 ${now.frozen.mates.length}줄)`);
  process.exit(0);
}

test('표의 글이 겹치지 않는다(카드 글에서 번호를 되찾는 일의 전제)', () => {
  const uniq = (list, what) => assert.equal(new Set(list).size, list.length, `${what}: 같은 글이 두 번 있다 ${list.filter((x, i) => list.indexOf(x) !== i).join(' / ')}`);
  uniq([...T.NICKNAMES.map((x) => x.text[0]), ...T.BLANK_NICKNAMES.map((x) => x[0])], '별호 낱말(빈 별호 포함)');
  uniq(T.SOMETIMES, '덧말'); uniq(T.MATES.map((x) => x.text[0]), '길동무'); uniq(T.BLANKS.mates, '길동무 빈 글'); uniq(T.BLANKS.daily, '이럴 때 빈 글');
  for (const [k, d] of Object.entries(T.DAILY)) uniq(d.lines.map((x) => x.text[0]), `이럴 때 ${k}`);
  uniq([...Object.values(T.BOWLS).flat().map((x) => x[0]), ...halfKeys().flatMap(([, rows]) => rows.map((x) => x[0]))], '국밥 이름');
  // 별호의 줄 글 뒤에 덧말을 붙여도 어디까지가 줄 글인지 갈린다: 줄 글이 다른 줄 글 + 빈칸 + 덧말과 같아지지 않는다
  const tails = new Set(T.NICKNAMES.flatMap((x) => T.SOMETIMES.map((s) => `${x.text[1]} ${s}`))); for (const x of T.NICKNAMES) assert.ok(!tails.has(x.text[1]), x.text[1]);
  for (const x of [...T.NICKNAMES, ...T.MATES, ...Object.values(T.DAILY).flatMap((d) => d.lines)]) assert.match(x.codes, /^[EISNTFJPAaRrWwDdHhGgBb]{1,2}$/);
});

test('표 크기가 칸을 넘지 않는다', () => {
  assert.ok(T.NICKNAMES.length <= 256 && T.BLANK_NICKNAMES.length <= 256, '별호 256줄'); assert.ok(T.SOMETIMES.length <= 7, '덧말 7');
  for (const [k, d] of Object.entries(T.DAILY)) assert.ok(d.lines.length <= 64, `이럴 때 ${k} 64줄`);
  assert.ok(T.BLANKS.daily.length <= 64); assert.ok(T.MATES.length <= 128 && T.BLANKS.mates.length <= 128, '길동무 128줄');
  for (const [k, rows] of [...Object.entries(T.BOWLS), ...halfKeys()]) assert.ok(rows.length >= 1 && rows.length <= 4, `국밥 ${k} 넷까지`);
  assert.equal(Object.keys(T.DAILY).length, 4); assert.equal(NOTE_TEMPERS.length, 4); assert.equal(NOTE_ANIMALS.length, 12); assert.ok(5 ** NOTE_DIMS.length < 2 ** 26);
  assert.deepEqual(Object.keys(T.BOWLS).sort(), ['+++', '++-', '+-+', '+--', '-++', '-+-', '--+', '---'].sort());
});

test('얼린 자리와 성향 글자가 그대로다(끝에 덧붙인 줄은 통과한다)', (t) => {
  assert.ok(existsSync(FILE), `지문 파일이 없다: node v4/tests/note_tables.test.mjs --accept 로 판 ${NOTE_EDITION}의 지문을 찍는다`);
  const was = JSON.parse(readFileSync(FILE, 'utf8')), now = snapshot();
  assert.equal(was.edition, NOTE_EDITION);
  const bad = frozenDiff(was.frozen, now.frozen); assert.deepEqual(bad, [], `${RAISE}\n${bad.slice(0, 12).join('\n')}`);
  const grown = JSON.stringify(was.frozen) !== JSON.stringify(now.frozen);
  if (grown) t.diagnostic('표의 끝에 덧붙인 줄이 있다. `node v4/tests/note_tables.test.mjs --accept`로 그 줄도 얼려 둔다');
});

test('글 지문이 그대로다(글만 고쳤으면 다시 찍는다)', () => {
  if (!existsSync(FILE)) return;
  const was = JSON.parse(readFileSync(FILE, 'utf8')), bad = textDiff(was.text, snapshot().text);
  assert.deepEqual(bad, [], `${RESTAMP}\n달라진 자리: ${bad.slice(0, 20).join(', ')}`);
});

test('얼림 규칙 자체: 끝에 덧붙이면 통과, 끼우기·빼기·차례 바꾸기·성향 바꾸기는 실패, 글 고치기는 글 지문만 건드린다', () => {
  const was = snapshot(), copy = () => JSON.parse(JSON.stringify(was));
  let now = copy(); now.frozen.nick.push('E'); now.frozen.daily.trip.push('Jd'); now.frozen.blankNick++; now.frozen.bowls['+++']++; assert.deepEqual(frozenDiff(was.frozen, now.frozen), []);
  now = copy(); now.frozen.nick.splice(3, 0, 'E'); assert.ok(frozenDiff(was.frozen, now.frozen).length > 0, '끼우기');
  now = copy(); now.frozen.mates.splice(5, 1); assert.ok(frozenDiff(was.frozen, now.frozen).length > 0, '빼기');
  now = copy(); { const j = now.frozen.nick.findIndex((c) => c !== now.frozen.nick[0]); [now.frozen.nick[0], now.frozen.nick[j]] = [now.frozen.nick[j], now.frozen.nick[0]]; } assert.ok(frozenDiff(was.frozen, now.frozen).length > 0, '차례 바꾸기');
  now = copy(); now.frozen.daily.chat[2] = now.frozen.daily.chat[2] === 'E' ? 'I' : 'E'; assert.ok(frozenDiff(was.frozen, now.frozen).length > 0, '성향 바꾸기');
  now = copy(); now.frozen.blankDaily--; assert.ok(frozenDiff(was.frozen, now.frozen).length > 0, '빈 글 줄이기');
  now = copy(); now.frozen.order.scenes.reverse(); assert.ok(frozenDiff(was.frozen, now.frozen).length > 0, '장면 차례');
  now = copy(); now.frozen.daily = { chat: now.frozen.daily.chat, trip: now.frozen.daily.trip, food: now.frozen.daily.food, late: now.frozen.daily.late }; assert.ok(frozenDiff(was.frozen, now.frozen).length > 0, '장면 열쇠 차례');
  now = copy(); delete now.frozen.half.none; assert.ok(frozenDiff(was.frozen, now.frozen).length > 0, '국밥 열쇠');
  now = copy(); now.text.nick[7] = 'x'; assert.deepEqual(textDiff(was.text, now.text), ['nick[7]']); assert.deepEqual(frozenDiff(was.frozen, now.frozen), []);
  now = copy(); now.text.nick.push('new'); assert.deepEqual(textDiff(was.text, now.text), []);
});

test('얼린 표에서 본보기 엽서가 같은 글로 읽힌다', () => {
  // 판 1을 얼릴 때의 표로 만든 엽서 하나. 글을 고치면 고친 글로, 표의 자리가 그대로면 늘 같은 줄로 읽혀야 한다
  const got = readNote('r1000040000000000M4'); assert.ok(got.ok, JSON.stringify(got));
  const c = noteCards(got.picks);
  assert.equal(c.cards[0].front[0].big, `${T.NICKNAMES[got.picks.nick.i].text[0]} ${TRAVELER}`);
  assert.deepEqual([got.picks.nick.i, got.picks.daily[0].i, got.picks.mates.i], [0, 0, 0]);
});
