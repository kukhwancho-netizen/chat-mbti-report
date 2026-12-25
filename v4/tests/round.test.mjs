// 「할 때마다 다른 길」(회차): 길 씨앗, 카드 소금, 시험용 주소 값의 문, 그리고 회차를 넣어도 재기가 지금과 같은 정도로 고른지를 본다.
// 실행: node --test v4/tests/round.test.mjs   (엔진을 2천 판 남짓 걷는다. 20~30초)
// 태어난 날 목록, 회차 목록, 답 버릇은 tests/round_measure.mjs에 고정해 두었다. 보고에 적는 숫자는 `node v4/tests/round_measure.mjs`로 뽑는다.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { mix32, birthSeed, roadSeed, side, drawRound, saltedResult, isLocalHost, gateQuery, OPEN_KEYS, TEST_KEYS } from '../game/round.js';
import { births, rounds, person, steady, exact, inOrder, anyhow, walkRound, balance, measured, ROADS, sajuOf, ageOf } from './round_measure.mjs';
import { resultCards } from '../engine/persona-cards.js';
import { REGIONS } from '../engine/scenes.js';
import { AXIS_KEYS } from '../engine/persona.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const Q = (s) => new URLSearchParams(s);
const SAMPLE = { year: 1990, month: 5, day: 15, hour: 15, minute: 20, timeUnknown: false }; // 시험 길이 쓰는 예시 생일

// ───────── 길 씨앗 ─────────
test('섞기는 32비트 값을 빠짐없이 하나씩 다른 값으로 옮긴다(되돌릴 수 있고, 회차 20만 개에 길 씨앗이 겹치지 않는다)', () => {
  const inverse = (a) => { let x = a; for (let i = 0; i < 5; i++) x = Math.imul(x, 2 - Math.imul(a, x)); return x; }; // 홀수의 곱셈 역원(2^32 안에서)
  const A = inverse(0x85ebca6b), B = inverse(0xc2b2ae35);
  assert.equal(Math.imul(0x85ebca6b, A), 1); assert.equal(Math.imul(0xc2b2ae35, B), 1);
  const unmix = (x) => { x ^= x >>> 16; x = Math.imul(x, B); x ^= x >>> 13; x ^= x >>> 26; x = Math.imul(x, A); x ^= x >>> 16; return x >>> 0; };
  for (const r of [1, 2, 7, 0x7fffffff, 0x80000000, 0xffffffff, ...rounds(20000)]) assert.equal(unmix(mix32(r)), r);
  assert.equal(mix32(0), 0);
  const seen = new Set(); for (let r = 1; r <= 200000; r++) seen.add(mix32(r)); assert.equal(seen.size, 200000); assert.ok(!seen.has(0), '0이 아닌 회차의 길 씨앗은 0이 아니다');
});

test('회차 0이면 지금까지의 씨앗(태어난 날에서 나온 값) 그대로다', () => {
  assert.equal(birthSeed(SAMPLE), 17770815); assert.equal(roadSeed(0, SAMPLE), 17770815);
  assert.equal(roadSeed(0, { ...SAMPLE, timeUnknown: true }), 17770825);
  for (const b of births(40)) assert.equal(roadSeed(0, b), ((b.year * 372 + b.month * 31 + b.day) * 24 + (b.timeUnknown ? 25 : b.hour)) >>> 0);
});

test('0이 아닌 회차의 길 씨앗은 태어난 날을 읽지 않는다: 태어난 날이 달라도 같고, 회차에서만 나온다', () => {
  const trap = new Proxy({}, { get() { throw new Error('태어난 날을 읽었다'); } });
  for (const r of rounds(50)) {
    const seeds = new Set(births(40).map((b) => roadSeed(r, b))); assert.equal(seeds.size, 1);
    assert.equal(roadSeed(r, trap), mix32(r)); assert.equal(roadSeed(r), mix32(r)); assert.equal(typeof roadSeed(r), 'number');
  }
  // 회차 0에서는 태어난 날마다 달랐다(이것을 떼어 낸 것이다)
  assert.equal(new Set(births(40).map((b) => roadSeed(0, b))).size, 40);
});

test('곁가지 값은 회차와 이름에서만 나오고, 달 셋과 떠다니는 것 셋의 아홉 짝이 고루 나온다', () => {
  assert.equal(side(7, 'moon'), side(7, 'moon')); assert.notEqual(side(7, 'moon'), side(7, 'drift')); assert.notEqual(side(7, 'moon'), side(8, 'moon'));
  assert.notEqual(side(7, 'moon'), roadSeed(7), '곁가지 값은 길 씨앗과 다른 값이다');
  const n = {}; for (const r of rounds(900)) { const k = `${side(r, 'moon') % 3}${side(r, 'drift') % 3}`; n[k] = (n[k] ?? 0) + 1; assert.ok(Number.isInteger(side(r, 'moon')) && side(r, 'moon') >= 0 && side(r, 'moon') <= 0xffffffff); }
  assert.equal(Object.keys(n).length, 9); for (const [k, v] of Object.entries(n)) assert.ok(v > 60 && v < 140, `${k}: ${v}`); // 고르면 100씩
});

// ───────── 뽑기 ─────────
test('회차와 카드 소금은 여정마다 따로 뽑는다. 못 뽑는 기기와 시험 길은 회차 0', () => {
  const feed = (...v) => { let i = 0; return () => v[i++]; };
  assert.deepEqual(drawRound(Q(''), { random: feed(111, 222) }), { round: 111, cardSalt: 222 });
  assert.deepEqual(drawRound(Q(''), { random: feed(0, 0) }), { round: 1, cardSalt: 1 }, '0이 나오면 1로 바꾼다(회차 0은 옛 식이라는 뜻이라서)');
  assert.deepEqual(drawRound(Q(''), { random: () => null }), { round: 0, cardSalt: null }, '무작위 값을 못 뽑으면 옛 식');
  assert.deepEqual(drawRound(Q(''), { random: feed(5, null) }), { round: 0, cardSalt: null });
  assert.deepEqual(drawRound(Q('at=result'), { testRoad: true, random: feed(111, 222) }), { round: 0, cardSalt: null }, '시험 길은 회차 0, 소금 없음');
  // 진짜로 뽑은 값: 0이 아닌 32비트 수 둘, 서로 다르고 부를 때마다 다르다
  const a = drawRound(Q('')), b = drawRound(Q(''));
  for (const d of [a, b]) for (const v of [d.round, d.cardSalt]) assert.ok(Number.isInteger(v) && v > 0 && v <= 0xffffffff, String(v));
  assert.notEqual(a.round, a.cardSalt); assert.notEqual(a.round, b.round); assert.notEqual(a.cardSalt, b.cardSalt);
});

test('주소의 round=숫자는 회차를 고정한다(시험용). 소금도 회차에서 만들어 화면이 되풀이된다', () => {
  assert.deepEqual(drawRound(Q('round=7'), { random: () => 999 }), { round: 7, cardSalt: side(7, 'card') });
  assert.deepEqual(drawRound(Q('round=7&at=result'), { testRoad: true }), { round: 7, cardSalt: side(7, 'card') }, '시험 길에서도 주소의 회차가 앞선다');
  assert.deepEqual(drawRound(Q('round=0'), { random: () => 999 }), { round: 0, cardSalt: null }, 'round=0은 옛 식');
  assert.deepEqual(drawRound(Q('round=4294967295')), { round: 4294967295, cardSalt: side(4294967295, 'card') });
  for (const bad of ['round=', 'round=abc', 'round=-3', 'round=1.5', 'round=4294967296', 'round=99999999999', 'round=7e2', 'round=%207']) assert.deepEqual(drawRound(Q(bad), { random: () => 42 }), { round: 42, cardSalt: 42 }, bad);
});

// ───────── 시험용 주소 값의 문 ─────────
test('시험용 주소 값은 이 기기에서 띄운 주소(127.0.0.1, localhost, [::1])에서만 읽는다', () => {
  for (const h of ['127.0.0.1', 'localhost', '[::1]', 'LOCALHOST']) assert.equal(isLocalHost(h), true, h);
  for (const h of ['', null, undefined, 'example.com', 'kukhwancho-netizen.github.io', '127.0.0.1.example.com', 'localhost.example.com', 'my-localhost', '127.0.0.2', '0.0.0.0', '192.168.0.5', '::1', '[::]', 'localhost.', ' 127.0.0.1']) assert.equal(isLocalHost(h), false, String(h));
  const raw = Q('round=7&at=result&plan=short&pick=2&n=4&name=%EB%B3%B4%EB%A6%84&animal=horse&color=white&q=high&nogl=1&rm=1&nosw=1&x=1');
  for (const h of ['127.0.0.1', 'localhost', '[::1]']) assert.equal(gateQuery(raw, h), raw, '로컬 주소에서는 그대로');
  for (const h of ['example.com', 'kukhwancho-netizen.github.io', '', '192.168.0.5']) {
    const g = gateQuery(raw, h);
    assert.deepEqual([...g.keys()].sort(), [...OPEN_KEYS].sort(), h); assert.equal(g.get('nogl'), '1'); assert.equal(g.get('rm'), '1'); assert.equal(g.get('nosw'), '1');
    for (const k of [...TEST_KEYS, 'x']) assert.equal(g.get(k), null, `${h}: ${k}`);
    // 공개 주소에서는 주소의 회차도 읽히지 않아 진짜로 뽑는다
    assert.deepEqual(drawRound(g, { random: () => 31 }), { round: 31, cardSalt: 31 });
  }
  assert.deepEqual([...gateQuery(Q('at=result'), 'example.com').keys()], []);
});

test('화면 코드가 읽는 주소 값은 적어 둔 목록이 전부이고, 문을 지난 뒤에만 읽는다', () => {
  const keysIn = (src) => [...src.matchAll(/\b(?:q|query)\.get\('([^']+)'\)/g)].map((m) => m[1]);
  // boot.js는 문을 지나기 전의 주소를 읽으므로 어디서나 읽는 값만 읽어야 한다
  assert.deepEqual([...new Set(keysIn(read('../game/boot.js')))].sort(), ['nogl', 'nosw']); // nosw: 서비스 워커를 끈 창에서는 섞인 파일을 풀 때도 서비스 워커를 깔지 않는다(renew.js)
  for (const k of keysIn(read('../game/boot.js'))) assert.ok(OPEN_KEYS.includes(k), `boot.js가 어디서나 읽는 값이 아닌 것을 읽는다: ${k}`);
  const main = read('../game/main.js'), gate = main.indexOf('query = gateQuery(query, location.hostname)');
  assert.ok(gate > 0 && gate < main.indexOf("query.get('"), 'main.js가 문을 지나기 전에 주소 값을 읽는다');
  const used = new Set(readdirSync(new URL('../game/', import.meta.url)).filter((f) => f.endsWith('.js') && f !== 'boot.js' && f !== 'look-demo.js').flatMap((f) => keysIn(read(`../game/${f}`)))); // game의 모든 파일(새로 생긴 파일도). look-demo.js는 본보기 화면(look.html)의 것이라 게임이 부르지 않고, 공개 묶음에도 들지 않는다
  for (const k of used) assert.ok(OPEN_KEYS.includes(k) || TEST_KEYS.includes(k), `목록에 없는 주소 값: ${k}`);
  for (const k of TEST_KEYS) assert.ok(used.has(k) || k === 'round', `이제 읽지 않는 값이 목록에 남았다: ${k}`); // round는 round.js가 query.get('round')로 읽는다
  assert.match(read('../game/round.js'), /query\.get\('round'\)/);
  // 시험 손잡이 둘(__bottariTest: 시험이 건네는 상태, __app: 시험이 들여다보는 창)도 로컬 주소에서만
  assert.match(main, /isLocalHost\(location\.hostname\) && globalThis\.__bottariTest/);
  assert.deepEqual(main.match(/^.*window\.__app = .*$/gm).map((l) => l.trim().startsWith('if (isLocalHost(location.hostname)) window.__app = app;')), [true], '공개 주소에서도 __app 손잡이가 붙는다');
  for (const f of readdirSync(new URL('../game/', import.meta.url)).filter((x) => x.endsWith('.js') && !['main.js', 'look-demo.js'].includes(x))) assert.ok(!/(window|globalThis|self)\.__\w+\s*=[^=]/.test(read(`../game/${f}`).replace(/window\.__bootError = /, '')), `${f}: 창에 손잡이를 붙인다`);
  // 주소를 따로 읽는 곳은 boot.js 하나뿐이다(시연 화면 look-demo.js는 게임이 아니다)
  for (const f of readdirSync(new URL('../game/', import.meta.url)).filter((x) => x.endsWith('.js') && !['boot.js', 'look-demo.js'].includes(x))) assert.ok(!/location\.(search|hash|href)|URLSearchParams\(location/.test(read(`../game/${f}`).replace(/^\s*\/\/.*$/gm, '')) || f === 'round.js', `${f}가 주소를 따로 읽는다`);
});

test('회차·길 씨앗·소금을 기기나 주소에 쓰는 길이 없다', () => {
  const round = read('../game/round.js').replace(/^\s*(\/\/|\*|\/\*\*).*$/gm, '');
  assert.ok(!/localStorage|sessionStorage|indexedDB|cookie|document\.|window\.|location|history\.|fetch\(|navigator|postMessage/.test(round), 'round.js는 순수 함수만 둔다');
  // 주소를 고쳐 쓰는 곳은 boot.js의 한 줄뿐이다: 받은 엽서의 # 뒤를 읽기 전에 주소창에서 뗀다(값을 쓰는 것이 아니라 떼는 것이고, hash.js의 cleanHref가 돌려준 주소만 넣는다)
  const ERASE = "history.replaceState(history.state, '', cleanHref(location.href, { strip: noteLike(tail) }))";
  assert.equal(read('../game/boot.js').split(ERASE).length - 1, 1, 'boot.js의 주소 지우기 한 줄이 달라졌다');
  const RENEW_GETS = ["const res = await fetch('sw.js', { cache: 'no-cache' }); if (!res.ok) return false;", "list.map((f) => fetch(f, { cache: 'no-cache' }).then((r) => r.arrayBuffer()).catch(() => null))"]; // 받는 이름 f는 바로 앞에서 거른 목록(list)의 것뿐이다
  for (const f of readdirSync(new URL('../game/', import.meta.url)).filter((x) => x.endsWith('.js'))) {
    let src = f === 'boot.js' ? read(`../game/${f}`).replace(ERASE, '') : read(`../game/${f}`);
    if (f === 'renew.js') { // 옛 파일과 새 파일이 섞였을 때 게임 파일을 서버에 다시 묻는 두 줄만 둔다: 정해진 파일을 받아 오기만 하고, 보내는 것(꼬리표·몸통·머리말)이 없다
      src = src.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''); // 풀이 글을 뺀 코드에서 본다
      for (const line of RENEW_GETS) { assert.equal(src.split(line).length - 1, 1, `renew.js: 파일을 다시 묻는 줄이 달라졌다: ${line}`); src = src.replace(line, ''); }
      assert.ok(src.includes("const list = [...m[1].matchAll(/'([^'?#:]+)'/g)].map((x) => x[1]).filter((f) => !f.startsWith('/') && !f.includes('..'));"), 'renew.js: 다시 묻는 파일 이름에 꼬리표(?·#)나 다른 곳의 주소가 들어갈 수 있게 됐다');
      assert.ok(!/method|body|headers|credentials|location\.(search|hash|href|pathname)|__app|answers|encodeURI|URLSearchParams|new URL|new Request|query|\bsrc\b|href/.test(src), 'renew.js: 받아 오는 것 말고 다른 것을 한다');
    }
    assert.ok(!/\.setItem\(|document\.cookie\s*=|indexedDB\.|pushState|replaceState|sendBeacon|XMLHttpRequest|WebSocket|\bfetch\(|BroadcastChannel|window\.name\s*=/.test(src), `${f}: 기기나 밖으로 쓰는 길이 생겼다`);
    for (const m of src.matchAll(/location\.(replace|assign)\(([^;]*);/g)) assert.match(m[2], /^location\.pathname \+ \(app\.query\.get\('nosw'\) \? '\?nosw=1' : ''\)\)$/, `${f}: 주소를 바꾸는 곳은 「처음으로」 하나뿐이고 nosw만 남긴다`);
    assert.ok(!/location\.(href|hash|search)\s*=[^=]/.test(src), `${f}: 주소에 쓴다`);
  }
  // 태어난 날에서 씨앗을 만드는 식은 round.js 한 곳에만 있고, 회차 0일 때만 불린다
  for (const f of readdirSync(new URL('../game/', import.meta.url)).filter((x) => x.endsWith('.js') && x !== 'round.js')) { const src = read(`../game/${f}`); assert.ok(!/birthSeed|seedOf|year \* 372/.test(src), `${f}: 태어난 날에서 씨앗을 만든다`); }
  // 「지난 여정」 기록에 회차와 소금이 들어 있어, 다시 열 때 그 여정의 값이 쓰인다(창의 메모리에만)
  assert.match(read('../game/trail.js'), /const KEYS = \[[^\]]*'seed', 'round', 'cardSalt'/);
  // 여정을 새로 시작하는 자리에서 뽑는다: 3D는 판을 도는 고리의 머리, 글자 화면은 첫 줄(태어난 때를 묻기 전)
  const main = read('../game/main.js'), flat = read('../game/flat.js');
  assert.ok(main.indexOf('Object.assign(app, drawRound(app.query') < main.indexOf('new app.Intake(app)') && main.indexOf('Object.assign(app, drawRound(app.query') > main.indexOf('for (;;) {'));
  assert.ok(flat.indexOf('Object.assign(app, drawRound(app.query))') < flat.indexOf('STORY.intro') && flat.indexOf('Object.assign(app, drawRound(app.query))') > 0);
  assert.equal((main.match(/roadSeed\(app\.round, app\.answers\)/g) || []).length, 3); assert.match(flat, /app\.seed = roadSeed\(app\.round, a\)/);
  // 태어난 때를 받기 전에는 회차 0이면 옛 씨앗을 셈하지 않는다(답이 아직 없다). 회차가 있을 때만 길 씨앗을 미리 둔다
  for (const [f, src] of [['main.js', main], ['flat.js', flat]]) assert.equal((src.match(/app\.seed = app\.round \? roadSeed\(app\.round\) : 1;/g) || []).length, 1, `${f}: 여정 머리의 씨앗 자리`);
  assert.throws(() => roadSeed(0), TypeError); assert.equal(roadSeed(0, SAMPLE), birthSeed(SAMPLE));
});

// ───────── 엔진을 불러 잰다 ─────────
const HABITS = { 차례대로: (i) => inOrder(i), '아무렇게나(고정 씨앗)': (i) => anyhow(7000 + i), '한결같은 응답자': (i) => steady(person('mixed', i)), '곧이곧대로 읽는 응답자': (i) => exact(person('clear', i)) };
const cardsOf = (result, salt, birth) => resultCards(saltedResult(result, salt), { animal: 'horse', color: 'white', saju: sajuOf(birth), age: ageOf(birth) });
const fronts = (cards, skip = []) => JSON.stringify(cards.filter((c) => !skip.includes(c.id)).map((c) => [c.id, c.front]));

test('(1) 같은 회차와 같은 답이면 길과 결과가 같다', () => {
  const B = births(6);
  for (const road of ['short', 'full', 'deep']) for (const [name, mk] of Object.entries(HABITS)) for (const round of [0, 7, 2654435761]) {
    const one = walkRound({ round, birth: B[2], plan: ROADS[road], habit: mk(2) }), two = walkRound({ round, birth: B[2], plan: ROADS[road], habit: mk(2) });
    assert.deepEqual(two.asked, one.asked, `${road} ${name} 회차 ${round}: 길이 다르다`);
    assert.equal(JSON.stringify(two.result), JSON.stringify(one.result), `${road} ${name} 회차 ${round}: 결과가 다르다`);
    assert.equal(fronts(cardsOf(two.result, 99, B[2])), fronts(cardsOf(one.result, 99, B[2])));
    assert.equal(one.s.seed, String(roadSeed(round, B[2])));
  }
});

test('(2) 회차가 다르면 길이 달라진다: 어느 고장에서나 만나는 장면이 바뀐다', () => {
  const B = births(8), RL = rounds(12, 300); let same = 0, slots = 0;
  for (const [name, mk] of Object.entries(HABITS)) {
    const seen = Object.fromEntries(REGIONS.map((r) => [r.id, new Set()]));
    for (let i = 0; i < 2; i++) {
      const runs = RL.map((round) => walkRound({ round, birth: B[i], plan: ROADS.short, habit: mk(i) }).scenes);
      for (const run of runs) for (const r of REGIONS) seen[r.id].add(run.filter((x) => x.region === r.id).map((x) => x.id).join('+'));
      for (let a = 0; a < runs.length; a++) for (let b = a + 1; b < runs.length; b++) runs[a].forEach((x, k) => { slots++; if (runs[b][k].id === x.id) same++; });
    }
    for (const r of REGIONS) assert.ok(seen[r.id].size >= 2, `${name}: ${r.title}의 장면이 회차를 바꿔도 그대로다`);
  }
  const changed = 1 - same / slots; assert.ok(changed > 0.3 && changed < 0.95, `같은 자리의 장면이 바뀐 비율 ${changed.toFixed(3)}`);
  // 화면 시험(game_e2e.py --only round)이 기대는 값: 회차 7과 8은 첫 장면부터 다르다(답과 무관하게 씨앗만으로 갈린다)
  const first = (round) => walkRound({ round, birth: SAMPLE, plan: ROADS.short, habit: inOrder(0) }).scenes[0].id;
  assert.equal(first(7), first(7)); assert.notEqual(first(7), first(8));
});

// 회차 0(태어난 날 씨앗)을 기준선으로 놓고, 같은 태어난 날·같은 답 버릇에 회차만 넣어 견준다
function arms(road, per) {
  const names = Object.keys(HABITS).slice(0, 3), n = per * names.length, B = births(n), RL = rounds(n, 1000);
  const list = (withRound) => B.map((birth, i) => ({ round: withRound ? RL[i] : 0, birth, habit: HABITS[names[i % names.length]](i) }));
  return { base: balance(ROADS[road], list(false)), now: balance(ROADS[road], list(true)) };
}
function sameMeasure(road, { base, now }) {
  assert.ok(now.thin <= base.thin + 0.03, `${road}: 한 글자를 가르는 장면이 둘 이하인 판이 기준선 ${(base.thin * 100).toFixed(1)}%에서 ${(now.thin * 100).toFixed(1)}%로 늘었다`);
  for (const d of AXIS_KEYS) assert.ok(Math.abs(now.mean[d] - base.mean[d]) <= 0.2, `${road} ${d}: 그 축을 가르는 장면 수 평균이 기준선 ${base.mean[d].toFixed(2)}에서 ${now.mean[d].toFixed(2)}로 달라졌다`);
  // 길의 짜임(고장마다 장면 수)은 회차와 무관하게 똑같다
  assert.deepEqual(Object.keys(now.perRegion), Object.keys(base.perRegion)); assert.equal(Object.keys(now.perRegion).length, 1);
}
test('(3) 지름길: 한 글자를 가르는 장면이 둘 이하인 판의 비율이 기준선 +3%p 안, 축별 평균 장면 수 차이 0.2 안', () => {
  const a = arms('short', 300); sameMeasure('지름길', a);
  assert.deepEqual(Object.keys(a.now.perRegion), ['2,2,2,2,2,2,2']);
});
test('(3) 긴 길: 같은 기준', () => {
  const a = arms('full', 110); sameMeasure('긴 길', a);
  assert.deepEqual(Object.keys(a.now.perRegion), ['3,3,3,3,3,3,3']); assert.ok(a.now.least >= 2, `긴 길에서 가장 덜 잰 축의 장면 수 ${a.now.least}`);
});
test('(3) 깊은 길: 결마다 짧은 물음 수의 분포가 기준선과 같다', () => {
  const { base, now } = arms('deep', 40);
  assert.equal(now.quickPerWalk, 56); assert.equal(base.quickPerWalk, 56); // 고장마다 여덟, 스무 결에 쉰여섯
  assert.deepEqual(Object.keys(now.grainShare).sort(), Object.keys(base.grainShare).sort(), '결 하나에 묻는 수의 범위가 달라졌다');
  for (const k of Object.keys(base.grainShare)) assert.ok(Math.abs(now.grainShare[k] - base.grainShare[k]) <= 0.04, `결 하나에 ${k}번 묻는 비율이 기준선 ${base.grainShare[k].toFixed(3)}에서 ${now.grainShare[k].toFixed(3)}로 달라졌다`);
  const mean = (g) => Object.entries(g).reduce((s, [k, v]) => s + k * v, 0); assert.ok(Math.abs(mean(now.grainShare) - 2.8) < 1e-9 && Math.abs(mean(base.grainShare) - 2.8) < 1e-9);
  assert.deepEqual(Object.keys(now.perRegion), ['2,2,2,2,2,2,2']);
});

test('(4) 태어난 날이 달라도 회차가 같으면 같은 길을 걷는다(나이가 같을 때). 회차 0에서는 태어난 날마다 길이 달랐다', () => {
  const b1 = { year: 1990, month: 5, day: 15, hour: 15, minute: 20, timeUnknown: false, gender: 'F' }, b2 = { year: 1990, month: 11, day: 2, hour: 4, minute: 0, timeUnknown: false, gender: 'M' };
  for (const road of ['short', 'deep']) for (const round of rounds(3, 40)) {
    const p = person('mixed', 5), one = walkRound({ round, birth: b1, plan: ROADS[road], habit: steady(p) }), two = walkRound({ round, birth: b2, plan: ROADS[road], habit: steady(p) });
    assert.equal(one.s.seed, two.s.seed); assert.deepEqual(two.asked, one.asked); assert.equal(measured(two.result), measured(one.result));
  }
  const old = births(12).map((b) => walkRound({ round: 0, birth: { ...b, year: 1990 }, plan: ROADS.short, habit: inOrder(0) }).scenes.map((x) => x.id).join());
  assert.ok(new Set(old).size > 6, '회차 0에서는 태어난 날이 길을 갈랐다');
});

test('(5) 같은 답·다른 태어난 날·같은 소금이면 카드 앞면이 같다(사주 카드만 태어난 때를 따른다). 소금은 글만 바꾸고 잰 값은 그대로다', () => {
  const b1 = { year: 1990, month: 5, day: 15, hour: 15, minute: 20, timeUnknown: false, gender: 'F' }, b2 = { year: 1990, month: 11, day: 2, hour: 4, minute: 0, timeUnknown: false, gender: 'M' };
  assert.notEqual(birthSeed(b1), birthSeed(b2)); let differ = 0;
  for (const [road, i] of [['short', 1], ['full', 2], ['deep', 3], ['short', 4], ['full', 5]]) {
    const habit = steady(person('mixed', i)), one = walkRound({ round: 7, birth: b1, plan: ROADS[road], habit }).result, two = walkRound({ round: 7, birth: b2, plan: ROADS[road], habit }).result;
    assert.equal(JSON.stringify(two), JSON.stringify(one), '같은 회차와 같은 답인데 결과가 다르다');
    const before = JSON.stringify(one), salts = [1, 2, 3, 12345, 0xffffffff];
    for (const salt of salts) {
      assert.equal(fronts(cardsOf(one, salt, b1), ['saju']), fronts(cardsOf(two, salt, b2), ['saju']), `${road} 소금 ${salt}: 태어난 날에 따라 카드 앞면이 달라졌다`);
      const c = cardsOf(one, salt, b1), pot = (cs) => JSON.stringify(cs.find((x) => x.id === 'gukbap').items.map((x) => [x.dim ?? x.dims, x.tier, x.level, x.value]));
      assert.equal(pot(c), pot(cardsOf(one, 1, b1)), '국밥의 분량(기질 넷의 잰 값)이 소금에 따라 달라졌다');
      assert.deepEqual(c.map((x) => x.id), cardsOf(one, 1, b1).map((x) => x.id), '카드의 장 수와 차례가 소금에 따라 달라졌다');
    }
    assert.equal(JSON.stringify(one), before, '카드를 지으면서 결과를 건드렸다'); // 눈금, 네 글자, 결은 그대로
    // 소금을 넣은 것은 얕은 사본이고 씨앗 자리만 다르다
    const s = saltedResult(one, 12345); assert.notEqual(s, one); assert.equal(s.seed, '12345'); assert.equal(one.seed, String(mix32(7)));
    for (const k of Object.keys(one)) if (k !== 'seed') assert.equal(s[k], one[k], k);
    assert.equal(saltedResult(one, null), one); assert.equal(saltedResult(one, undefined), one); assert.equal(saltedResult(null, 5), null);
    if (new Set(salts.map((salt) => fronts(cardsOf(one, salt, b1)))).size > 1) differ++;
  }
  assert.ok(differ >= 3, '소금을 바꿔도 카드의 글이 그대로다(소금이 글 고르기에 닿지 않는다)');
});
