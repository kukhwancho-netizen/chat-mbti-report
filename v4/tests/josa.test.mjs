// 화면에 이어 붙이는 글의 토씨(은/는, 이/가, 을/를, 로/으로)가 앞말의 받침에 맞는지. 실행: node --test v4/tests/josa.test.mjs
// 다른 기기에서 사람이 해 본 시험에서 「버릇는」「인(寅)가」「목(木)로」가 나왔다. 낱말을 끼워 넣는 자리는 받침을 보고 토씨를 골라야 한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../engine/persona.js';
import { PLANS } from '../engine/scenes.js';
import { personaDetails } from '../engine/persona-details.js';
import { computeSaju, details } from '../engine/saju.js';
import { play } from './persona.sim.mjs';

const hasFinal = (ch) => { const c = ch.charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
const rieul = (ch) => (ch.charCodeAt(0) - 0xac00) % 28 === 8;
// 앞말의 마지막 한글 글자와 토씨가 어울리는가
const fits = (last, josa) => ({ 은: hasFinal(last), 는: !hasFinal(last), 이: hasFinal(last), 가: !hasFinal(last), 을: hasFinal(last), 를: !hasFinal(last), 으로: hasFinal(last) && !rieul(last), 로: !hasFinal(last) || rieul(last) })[josa];
const strings = (v, out = []) => { if (typeof v === 'string') out.push(v); else if (Array.isArray(v)) v.forEach((x) => strings(x, out)); else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out)); return out; };

test('토씨 고르는 셈 자체', () => {
  assert.ok(fits('릇', '은') && !fits('릇', '는') && fits('짐', '은') && fits('세', '는'));
  assert.ok(fits('인', '이') && !fits('인', '가') && fits('자', '가'));
  assert.ok(fits('목', '으로') && !fits('목', '로') && fits('화', '로') && fits('물', '로') && !fits('물', '으로'));
});

test('성향 「자세히 보기」: 아직 열지 않은 우물을 권하는 글의 토씨', () => {
  const engine = P.createEngine(); let seen = 0;
  for (const [who, i] of [['mixed', 1], ['mixed', 5], ['clear', 2], ['clear', 7]]) {
    const r = engine.result(play(engine, { plan: PLANS.full, who, how: 'near', i, salt: 77 }).s);
    for (const t of strings(personaDetails(r))) for (const m of t.matchAll(/([가-힣])(은|는) 우물에서 /g)) { seen++; assert.ok(fits(m[1], m[2]), `토씨가 받침과 어긋난다: «${t}»`); }
  }
  assert.ok(seen >= 3, `우물을 권하는 글을 찾지 못했다(${seen})`);
});

test('사주 「자세히 보기」: 한자를 곁들인 낱말 뒤의 토씨', () => {
  // 「인(寅)이 공망」「목(木)으로 바뀜」처럼 괄호 속 한자 뒤에 붙는 토씨는 괄호 앞 한글의 받침을 따른다
  const RX = /([가-힣])\([一-鿿]+\)(으로|로|은|는|이|가|을|를)(?=[\s,.]|$)/g; let seen = 0, kinds = new Set();
  for (let i = 0; i < 2400; i++) {
    const y = 1950 + (i * 7) % 76, m = 1 + (i * 5) % 12, d = 1 + (i * 11) % 28, h = (i * 3) % 24;
    const r = computeSaju({ year: y, month: m, day: d, hour: h, minute: 0, gender: i % 2 ? 'M' : 'F' });
    for (const t of strings(details(r, { year: 2026, month: 12, day: 25 }))) for (const x of t.matchAll(RX)) { seen++; kinds.add(x[2]); assert.ok(fits(x[1], x[2]), `토씨가 받침과 어긋난다: «${t.slice(Math.max(0, x.index - 20), x.index + 24)}»`); }
  }
  assert.ok(seen > 50 && kinds.size >= 2, `살펴본 자리가 너무 적다(${seen}곳, ${[...kinds].join('·')})`);
});

test('줄을 바꾸는 자리(<br>) 앞에는 빈칸이 있다: 글로 읽거나 베낄 때 앞뒤 낱말이 붙지 않게', () => {
  // 화면에서는 두 줄이지만 글(textContent)로는 「부터묻는」처럼 붙는다. 결과·카드·엽서·발자취를 짓는 파일만 본다(글 파일의 본문은 따로 지킨다)
  for (const f of ['result.js', 'journey.js', 'cards.js', 'share.js', 'note.js', 'ui.js', 'trail.js', 'look-demo.js', 'intake.js', 'flat.js']) {
    const src = readFileSync(new URL(`../game/${f}`, import.meta.url), 'utf8'), bad = [...src.matchAll(/[^ \n]<br>|join\('<br>'\)/g)].map((m) => src.slice(Math.max(0, m.index - 30), m.index + 8));
    assert.deepEqual(bad, [], `${f}: 줄바꿈 앞에 빈칸이 없다`);
  }
});
