// 화면에 이어 붙이는 글의 토씨(은/는, 이/가, 을/를, 로/으로)가 앞말의 받침에 맞는지. 실행: node --test v4/tests/josa.test.mjs
// 다른 기기에서 사람이 해 본 시험에서 「버릇는」「인(寅)가」「목(木)로」가 나왔다. 낱말을 끼워 넣는 자리는 받침을 보고 토씨를 골라야 한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as P from '../engine/persona.js';
import { PLANS } from '../engine/scenes.js';
import { personaDetails } from '../engine/persona-details.js';
import { computeSaju, comparePeriods, details } from '../engine/saju.js';
import { play, playWell } from './persona.sim.mjs';
import { josa, withJosa } from '../engine/josa.js';
import { chanceLine, leanPair } from '../game/labels.js';
import { TERM_NAMES } from '../engine/saju-calendar.js';
import { ELEMENT_KO, STEMS, BRANCHES, gzKo } from '../engine/saju-chart.js';
import { utcText } from '../engine/saju-details.js';
import { resultCards } from '../engine/persona-cards.js';
import { BLANK_BOTH } from '../engine/persona-cards-text.js';
import { GRAINS } from '../engine/persona-grains.js';
import { FACETS } from '../engine/persona-facets.js';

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

test('토씨는 engine/josa.js 한 곳에서만 고르고, 끼워 넣은 값 뒤에 토씨를 박아 두지 않는다', () => {
  // 늘 같은 말로 끝나는 자리만 예외로 둔다(왜 괜찮은지를 함께 적는다)
  const OK = [[/STORY\.dawn\.name\)?\}을/, '이름이 「여행」으로 끝난다'], [/moment\}는/, '「…에는」「…때는」'], [/\$\{sceneId\}를/, '화면에 나오지 않는 개발용 말'], [/signed\([a-z.]+\)\}를/, '늘 「초」로 끝난다'], [/\$\{long\}을/, '늘 「시간」이나 「분」으로 끝난다'], [/\$\{where\}로/, '늘 「경도」로 끝난다'], [/년주' : ''\}가/, '「월주」나 「년주」로 끝난다']];
  let looked = 0;
  for (const dir of ['engine', 'game']) for (const f of readdirSync(new URL(`../${dir}/`, import.meta.url)).filter((x) => x.endsWith('.js') && x !== 'look-demo.js')) {
    const src = readFileSync(new URL(`../${dir}/${f}`, import.meta.url), 'utf8'); looked++;
    if (f !== 'josa.js') assert.ok(!/0xac00\) % 28|'하서로'/.test(src), `${dir}/${f}: 받침을 따로 셈한다`);
    for (const m of src.matchAll(/\$\{[^{}]*\}(으로|로|을|를|이|가|은|는|과|와|이라|라)(?=[\s,.`'"」)])/g)) { const at = src.slice(Math.max(0, m.index - 10), m.index + m[0].length); assert.ok(OK.some(([re]) => re.test(at)), `${dir}/${f}: 값 뒤에 토씨를 박아 두었다: «${at}»`); }
  }
  assert.ok(looked > 60, `${looked}`);
});

test('끼워 넣는 값을 모두 넣어 본다: 절기 24, 오행, 육십갑자, 해·달·날의 말, 숫자', () => {
  const good = (word, pair) => { const p = josa(word, pair), last = [...word.replace(/\([^가-힣]*\)$/, '')].at(-1); assert.ok(fits(last, p), `«${word}${p}»`); assert.equal(withJosa(word, pair), word + p); };
  const words = [...TERM_NAMES, ...Object.values(ELEMENT_KO), ...Array.from({ length: 60 }, (_, i) => gzKo(i)), ...Array.from({ length: 60 }, (_, i) => `${gzKo(i)}(${STEMS[i % 10]}${BRANCHES[i % 12]})`), '서머타임', '서울의 경도', '계절별 해시계 차이', '물', '길'];
  assert.equal(TERM_NAMES.length, 24);
  for (const w of words) for (const pair of ['은/는', '이/가', '을/를', '으로/로']) good(w, pair);
  assert.equal(withJosa('입추', '이/가'), '입추가'); assert.equal(withJosa('물', '으로/로'), '물로'); assert.equal(withJosa('갑인(甲寅)', '과/와'), '갑인(甲寅)과'); assert.equal(withJosa('「하는 힘」', '이/가'), '「하는 힘」이'); assert.equal(withJosa('「갑인(甲寅)」', '이/가'), '「갑인(甲寅)」이');
  assert.deepEqual([...'0123456789'].map((d) => josa(d, '이/가')).join(''), '이이가이가가이이이가');
});

test('절기 옆에 태어난 사람: 열두 절기 모두 「…이/가 드는」이 맞고, 하루 전은 「전날」이다', () => {
  const told = new Set(), all = [];
  for (let y = 1958; y <= 2020; y += 3) for (let m = 1; m <= 12; m++) for (let d = 3; d <= 9; d++) {
    for (const hour of [null, 0, 12, 23]) { const r = computeSaju({ year: y, month: m, day: d, hour, minute: 0, gender: 'F' }); if (r.ok) all.push(...strings([r.uncertainty, r.alternatives ?? r.others ?? r])); }
  }
  for (const t of all) {
    for (const m of t.matchAll(/([가-힣]{2})(이|가) (?:드는|듭니다|들어)/g)) if (TERM_NAMES.includes(m[1])) { told.add(m[1]); assert.ok(fits(m[1].at(-1), m[2]), t); }
    assert.ok(!/앞날 것|앞날 일주|[0-9]\(지금 표준시\)/.test(t), t);
  }
  const twelve = TERM_NAMES.filter((_, i) => i % 2 === 0); assert.deepEqual(twelve.filter((n) => !told.has(n)), [], '나오지 않은 절기');
});

test('나라 밖 표준시: 서쪽 나라는 빼기로, 삼십 분 단위도 바르게 읽는다', () => {
  assert.deepEqual([540, 510, 0, -300, -210, -570, 345].map(utcText), ['UTC+9시간', 'UTC+8시간 30분', 'UTC+0시간', 'UTC-5시간', 'UTC-3시간 30분', 'UTC-9시간 30분', 'UTC+5시간 45분']);
});

test('성향 「자세히 보기」: 조금 기운 값에 토씨가 겹치지 않는다', () => {
  const engine = P.createEngine(), base = engine.result(play(engine, { plan: PLANS.full, who: 'mixed', how: 'near', i: 3, salt: 31 }).s); let seen = 0; const labels = new Set();
  for (const { id: well } of P.WELLS) for (let i = 0; i < 60; i++) {
    const { card } = playWell(engine, { well, who: ['mixed', 'clear', 'one'][i % 3], how: 'near', i, salt: 31 });
    for (const t of strings(personaDetails({ ...base, wells: [card] }))) if (/조금 가까움$/.test(t)) { seen++; labels.add(t); assert.ok(!/(에서|때)에 조금 가까움/.test(t), t); }
  }
  assert.ok([...labels].some((t) => /^「.*에서」 쪽에 조금 가까움$/.test(t)), [...labels].join(' / '));
  assert.ok(seen > 0, '조금 기운 값을 하나도 만나지 못했다');
});

test('결과 글의 앞뒤가 맞는다: 눈금의 근거는 「…때」로 끝나고, 읽은 결을 만나지 않았다고 하지 않고, 답이 모자란 칸에 엇갈렸다고 하지 않는다', () => {
  const engine = P.createEngine(); let acts = 0, thin = 0, soft = 0, met = 0;
  for (const plan of [PLANS.first, PLANS.short, PLANS.full]) for (let i = 0; i < 40; i++) {
    const r = engine.result(play(engine, { plan, who: ['mixed', 'clear'][i % 2], how: 'near', i, salt: 5 }).s), ds = personaDetails(r);
    for (const g of r.grains.items) for (const b of g.basis) if (b.choiceId) { acts++; assert.ok(/ 때$/.test(b.moment), b.moment); }
    // 만나지 않았다고 적은 결에는, 스무 결에서 이미 읽은 것이 하나도 없다
    const none = ds.find((x) => x.id === 'facets').items.find((x) => x.name === '아직 만나지 않은 결');
    for (const g of r.grains.items.filter((x) => x.seen > 0)) for (const k of (GRAINS.find((x) => x.id === g.id).from ?? [])) { const [d, id] = k.replace(/^-/, '').split('.'), f = FACETS[d].find((x) => x.id === id); met++; assert.ok(!none || !none.meaning.includes(`「${f.plus.name}${f.minus ? ` / ${f.minus.name}` : ''}」`), `${k}: ${none?.meaning}`); }
    const empty = resultCards(r).find((c) => c.id === 'daily' || c.kind === 'daily')?.items.some((x) => x.tier === 'open');
    const both = [...Object.keys(r.axes), ...Object.keys(r.traits)].some((d) => (r.axes[d] ?? r.traits[d]).tier === 'open' && [1, -1].every((s) => r.evidence.some((e) => e.dim === d && e.pull * s > 0)));
    if (!both) { if (empty) thin++; for (const t of strings(resultCards(r))) assert.ok(!BLANK_BOTH.test(t), t); }
    const four = ds.find((x) => x.id === 'letters').summary; if (Object.values(r.axes).some((a) => a.tier === 'leaning') && /^[EI][SN][TF][JP]/.test(four)) { soft++; assert.match(four, /조금 기움/); }
  }
  assert.ok(acts > 100 && soft > 0 && met > 100 && thin > 0, `${acts} ${thin} ${soft} ${met}`);
});

test('절기와 붙은 시각, 0시 한 순간, 보정한 밤의 글이 서로 어긋나지 않는다', () => {
  const at = (o) => strings(computeSaju({ minute: 0, gender: 'M', ...o })).join('\n');
  const term = at({ year: 1990, month: 8, day: 8, hour: 3, minute: 45, longitude: 127.38 }); assert.match(term, /하루 안팎만 움직입니다\. 다만 입추가 드는 때와 붙어 있어, 절입 (전|뒤)에/);
  const london = at({ year: 2018, month: 9, day: 4, hour: null, gender: 'F', timeZone: 'Europe/London', longitude: -0.13 }); assert.ok(!/자정부터 0시 사이/.test(london)); assert.match(london, /0시 정각에 태어났다면/);
  const night = at({ year: 1990, month: 8, day: 21, hour: null, gender: 'F', longitude: 127, options: { dayBoundary: '00' } }); assert.ok(!/그날 시계로는 다음 날/.test(night)); assert.match(night, /시계로는 다음 날 0시/);
});

test('어울린 기억이 하나도 없으면 우연 이야기를 하지 않고, 시각을 모르면 시주를 정했다고 하지 않는다', () => {
  const fc = [{ id: 'a', ageFrom: 20, ageTo: 22, theme: 'x' }], mem = (...ages) => ages.map((a) => ({ kind: 'move', ageFrom: a, ageTo: a }));
  const none = comparePeriods(fc, mem(5, 10, 15), { untilAge: 40 }); assert.equal(none.agree, 0); assert.ok(none.enough); assert.match(none.text, /어울린 것은 없었습니다/); assert.ok(!/0가지|우연|아무 데나/.test(none.text), none.text);
  const one = comparePeriods(fc, mem(21, 10, 15), { untilAge: 40 }); assert.equal(one.agree, 1); assert.match(one.text, /가운데 1가지가 짚은 시기와 어울렸습니다\. 같은 길이의 시기를 아무 데나/);
  // 화면이 견준 글 아래에 우연 이야기를 되살리지 않는다. 셈하지 못했을 때만 까닭을 적는다
  for (const c of [none, one]) assert.equal(chanceLine(c), ''); assert.match(chanceLine(comparePeriods(fc, mem(5), { untilAge: 40 })), /기억이 적어/); assert.match(chanceLine(null), /기억이 적어/);
  for (const o of [{ year: 1992, month: 9, day: 4, timeZone: 'Europe/London', longitude: -0.13 }, { year: 1988, month: 7, day: 1 }]) for (const hour of [null, 10]) {
    const r = computeSaju({ minute: 0, gender: 'F', hour, ...o }); assert.equal(r.method.dst, true); const t = strings(details(r)).join('\n');
    assert.equal(/한 시간을 빼고 시주를 정했습니다/.test(t), hour !== null); assert.equal(/시주는 정하지 않았고/.test(t), hour === null);
  }
});

test('떠올린 말과 고른 길 가운데 하나가 꼭 가운데면 한쪽으로 기울었다고 하지 않는다', () => {
  const P2 = { plus: '바깥', minus: '안' }, at = (a, b) => leanPair({ lean: a }, { ...P2, lean: b });
  assert.deepEqual(at(.4, .2), { badge: '닮음', cls: 'hit', said: '바깥', chose: '바깥' }); assert.deepEqual(at(-.4, .2), { badge: '어긋남', cls: 'miss', said: '안', chose: '바깥' }); assert.equal(at(-.1, -.2).badge, '닮음');
  assert.deepEqual(at(0, .2), { badge: '반반', cls: '', said: '가운데', chose: '바깥' }); assert.deepEqual(at(-.3, 0), { badge: '반반', cls: '', said: '안', chose: '가운데' }); assert.equal(at(0, -0).badge, '반반');
});

test('자세한 풀이의 네 갈래 눈금은 엔진이 정한 네 글자와 같은 쪽을 가리킨다', () => {
  const src = readFileSync(new URL('../game/result.js', import.meta.url), 'utf8').match(/const AXIS = \{(.+?)\};/)[1], WORD = { I: '안으로', E: '밖으로', N: '떠오르는 것', S: '보이는 것', F: '마음 쓰기', T: '따져 보기', P: '열어 두기', J: '정해 두기' };
  const rows = [...src.matchAll(/(\w\w): \['(\w)', '(\w)', '([^']+)', '([^']+)'\]/g)], engine = P.createEngine(), axes = engine.result(play(engine, { plan: PLANS.short, who: 'clear', how: 'near', i: 1, salt: 2 }).s).axes;
  assert.deepEqual(rows.map((m) => m[1]).sort(), Object.keys(axes).sort());
  for (const [, k, minus, plus, minusWord, plusWord] of rows) assert.deepEqual([minus, plus, minusWord, plusWord], [axes[k].minus, axes[k].plus, WORD[axes[k].minus], WORD[axes[k].plus]], k);
});
