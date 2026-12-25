// 처음 30초: 무엇인지·얼마나 걸리는지·어디에 쓰는지를 묻기 전에 알리고, 적힌 숫자가 코드의 값과 같은가
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { STORY } from '../game/story.js'; import { roadNote } from '../game/labels.js'; import { PLANS } from '../engine/scenes.js';
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('기다리는 화면: 무엇인지, 짧은 길의 길이, 무료. 길이는 길 고르기에 적는 값과 같다', () => {
  const about = /<p class="ld-about">(.*?)<\/p>/.exec(read('../index.html'))[1].replace(/<[^>]+>/g, '');
  assert.match(about, /이야기/); assert.match(about, /무료/); const min = /(\d+분쯤)/.exec(roadNote(PLANS.short))[1];
  assert.ok(about.includes(`짧은 길 약 ${min.replace('쯤', '')}`), `${about} / ${min}`); assert.equal(about.match(/\d+/g).length, 1);
});

test('태어난 때를 묻는 동안 「재미로 보는 것 · 어디에도 안 남김」이 3D 화면과 글자 화면에 있다', () => {
  assert.equal(STORY.askNote, '재미로 보는 이야기 · 어디에도 저장되지 않아요');
  assert.match(read('../game/intake.js'), /ui\.foot\(STORY\.askNote\)/); assert.match(read('../game/flat.js'), /ask-note">\$\{esc\(STORY\.askNote\)\}/);
});

test('받는 해의 범위를 묻는 말과 숫자로 적는 창에서 미리 알린다. 셈이 받는 범위와 같다', () => {
  for (const t of [STORY.ask.date, STORY.yearRange, STORY.errors.out_of_range]) assert.match(t, /1950년부터 2020년까지/);
  assert.match(read('../game/labels.js'), /YEAR_MAX = 2020/); for (const f of ['intake', 'flat']) assert.match(read(`../game/${f}.js`), /STORY\.yearRange/);
});

test('첫 고르는 장면의 조작 안내는 한 문장이다', () => assert.equal(STORY.coach.split(/[.!?]/).filter((s) => s.trim()).length, 1));

test('「음력 윤달」 단추는 음력을 고른 때만 나온다', () => assert.match(read('../game/intake.js'), /a\.calendar === 'lunar' \? \[\{ text: '음력 윤달'/));
