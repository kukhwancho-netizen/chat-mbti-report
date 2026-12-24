// 세계의 표: 세계마다의 무대·소품·만남 파일이 장면 자료와 맞고, 만남은 어느 길에서나 세계마다 한 번, 그 세계의 물음이 끝난 뒤에만 나온다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCENES, REGIONS, PLANS } from '../engine/scenes.js';
import * as P from '../engine/persona.js';
import { WORLDS, worldStages, thingOf, propOf, doorLook } from '../game/worlds.js';
import { MEETINGS, meetOf, meetNow, selvesOf, headOf } from '../game/meet.js';
import { MEET_LINES } from '../game/meet-text.js';
import { DOORS } from '../game/door.js';
import { TINTS } from '../game/tints.js';
import { FOREST_PROPS } from '../game/props-forest.js';

const ids = REGIONS.map((r) => r.id), acts = SCENES.filter((s) => s.kind === 'choice'), of = (r) => acts.filter((s) => s.region === r);
// 글이 아직 없는 세계에도 임시 글을 넣어 짜임만 본다(끝나면 치운다)
const withLines = (fn) => { const put = []; for (const s of acts) if (!MEET_LINES[s.id]) { MEET_LINES[s.id] = Object.fromEntries(s.choices.map((c) => [c.id, ['여기 앉아 있다.', '왔구나.']])); put.push(s.id); } try { return fn(); } finally { for (const k of put) delete MEET_LINES[k]; } };

test('일곱 세계가 장면 자료의 차례와 자리 그대로 표에 있다', () => {
  assert.deepEqual(Object.keys(WORLDS), ids); assert.deepEqual(Object.keys(MEETINGS), ids);
  for (const r of REGIONS) { assert.equal(WORLDS[r.id].place, r.place); assert.ok(TINTS[r.id]); assert.ok(of(r.id).every((s) => s.place === r.place)); }
  const st = worldStages(); assert.equal(typeof st.market, 'function');
  for (const [id, W] of Object.entries(WORLDS)) { assert.ok(W.stage === null || typeof W.stage === 'function', id); assert.equal(W.place in st, !!W.stage, `${id}: 안 지은 세계는 표를 덮지 않는다`); }
});

test('세계마다의 소품 표는 있는 장면, 있는 소품, 있는 모습만 가리킨다', () => {
  for (const [id, W] of Object.entries(WORLDS)) { if (!W.props) continue; const { PROPS, BY_ID, BY_KIND, DOOR } = W.props, name = (v) => (Array.isArray(v) ? v[0] : v);
    for (const [sid, row] of Object.entries(BY_ID)) { const sc = of(id).find((s) => s.id === sid); assert.ok(sc, `${id}: ${sid}`); for (const [pid, v] of Object.entries(row)) { assert.ok((sc.props || []).some((p) => p.id === pid), `${sid}: ${pid}`); assert.equal(typeof PROPS[name(v)], 'function', `${sid}: ${name(v)}`); } }
    for (const v of Object.values(BY_KIND)) assert.equal(typeof PROPS[name(v)], 'function', name(v));
    assert.ok(DOOR === null || typeof DOOR === 'object'); assert.equal(thingOf(id, '없는 이름'), null); assert.equal(propOf(id, '', { id: 'x', kind: '없는 것' }), null); }
  assert.equal(thingOf('market', 'stool').userData.forest, 'stool'); assert.ok(DOORS[doorLook('bridge')] || typeof doorLook('bridge') === 'object');
});

test('만남의 차림은 있는 답과 있는 소품만 가리키고, 만나는 나의 나이가 정해져 있다', () => {
  for (const [id, W] of Object.entries(MEETINGS)) {
    assert.ok(W.self.age >= 3 && W.self.age <= 100, id); const pairs = new Set(of(id).flatMap((s) => s.choices.map((c) => `${s.id}:${c.id}`))), has = (k) => (id === 'market' ? FOREST_PROPS.includes(k) : typeof WORLDS[id].props.PROPS[k] === 'function');
    for (const [k, [thing, size]] of Object.entries(W.sets)) { assert.ok(pairs.has(k), k); assert.ok(size > 0, k); if (thing) assert.ok(has(thing), `${k}: ${thing}`); }
    if (W.hide) assert.ok(has(W.hide.thing), id);
  }
  assert.ok(MEETINGS.starpass.self.age > 62, '들판에서는 백발의 나를 만난다');
});

test('만남 글이 없는 세계는 만남 없이 지나간다', () => {
  for (const s of acts) for (const c of s.choices) { const m = meetNow(s.region, [{ sceneId: s.id, choiceId: c.id }], 3), row = MEET_LINES[s.id]; assert.equal(!!m, !!(row && row[c.id]), `${s.id}:${c.id}`); }
  for (const id of ids) { const h = headOf(id); assert.ok(h.who); assert.equal(typeof h.open, 'string'); assert.equal(typeof h.found, 'string'); }
});

test('어느 길에서나 그 세계의 물음이 다 끝난 뒤 세계마다 꼭 한 번 만난다', () => withLines(() => {
  for (const [name, plan] of Object.entries(PLANS)) for (const seed of [1, 7, 42]) {
    let s = P.createSession({ seed, plan, untilAge: 80 }), sc, done = null, n = 0; const met = new Set(), log = [], asked = [];
    const meet = () => { const m = meetNow(done, s.history, seed, { met }); if (m) { met.add(m.key); log.push(m.region); asked.push(done); } };
    while ((sc = P.nextScene(s))) { // journey.js의 run과 같은 차례
      if (done && sc.region !== done && !(sc.recall && sc.recall.more)) { meet(); done = null; }
      assert.ok(!asked.includes(sc.region), `${name}: ${sc.region}에서 만난 뒤에 물음이 또 나왔다`);
      if (sc.kind === 'recall') { let it; while ((it = P.nextItem(s, sc.id))) s = P.answerItem(s, sc.id, it.id, it.memory ? 'skip' : it.answers[n++ % it.answers.length].id); } else s = P.applyChoice(s, sc.id, sc.choices[n++ % sc.choices.length].id);
      done = sc.region;
    }
    if (done) meet();
    const want = plan.map((p) => p.region); assert.deepEqual(log, want, name);
    const sv = selvesOf(s.history, seed, met); assert.deepEqual(sv.map((m) => m.region), want); assert.deepEqual(sv.map((m) => m.age), want.map((r) => MEETINGS[r].self.age)); assert.ok(sv.every((m) => m.say && m.who && met.has(m.key)));
  }
}));

test('되돌린 뒤 같은 답이면 다시 만나지 않고, 답을 바꾸면 만난 나들의 목록도 바뀐 답을 따른다', () => withLines(() => {
  const s = of('bridge')[0], [a, b] = s.choices, h = (c) => [{ sceneId: s.id, choiceId: c.id }], met = new Set(), one = meetNow('bridge', h(a), 1, { met }); met.add(one.key);
  assert.equal(meetNow('bridge', h(a), 1, { met }), null); assert.equal(meetNow('bridge', h(b), 1, { met, again: true }), null); const two = meetNow('bridge', h(b), 1, { met }); met.add(two.key);
  assert.deepEqual(selvesOf(h(b), 1, met).map((m) => m.key), [`${s.id}:${b.id}`]); assert.deepEqual(selvesOf([], 1, met), []);
  assert.deepEqual(selvesOf(h(a), 1, new Set()), []); assert.equal(selvesOf(h(a), 1).length, 1);
}));

test('만난 나들의 목록은 기기와 주소에 남지 않고, 하늘 빛을 못 바꿔도 답하는 단계는 이어진다', () => {
  const read = (f) => readFileSync(new URL('../game/' + f, import.meta.url), 'utf8');
  for (const f of ['meet.js', 'worlds.js', ...ids.map((r) => `meet-${r === 'market' ? 'forest' : r}.js`)]) for (const w of ['localStorage', 'sessionStorage', 'indexedDB', 'document.cookie', 'fetch(', 'http']) assert.ok(!read(f).includes(w), `${f}: ${w}`);
  const it = read('intake.js').split('\n').filter((l) => /moodTo\(|applyMood\(/.test(l)); assert.ok(it.length >= 5); for (const l of it) assert.equal((l.match(/calmly\(\(\) => (st|this\.stage)\.(moodTo|applyMood)\(/g) || []).length, (l.match(/\.(moodTo|applyMood)\(/g) || []).length, l.slice(0, 90));
});

test('소품의 크기는 묶음이든 메시 하나든 먹고, 문은 적은 값만 바뀐다', async () => {
  const { THREE } = await import('../game/kit.js'), W = WORLDS.bridge, keep = W.props, one = () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()), wide = (g) => new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()).x;
  try { W.props = { PROPS: { a: one, b: () => new THREE.Group().add(one()) }, BY_ID: { s: { x: ['a', 2], y: ['b', 2], z: 'a' } }, BY_KIND: { box: ['b'] }, DOOR: { wood: 1 } };
    for (const [id, w] of [['x', 2], ['y', 2], ['z', 1]]) { const g = propOf('bridge', 's', { id, kind: 'box' }); assert.equal(wide(g), w, id); assert.equal(g.scale.x, 1); assert.equal(g.userData.kind, 'box'); }
    assert.equal(wide(propOf('bridge', '짧은 물음', { id: 'x', kind: 'box' })), 1); assert.equal(propOf('bridge', 's', { id: '없음', kind: 'box' }), null);
    const d = doorLook('bridge'); assert.equal(d.wood, 1); assert.equal(d.mark, DOORS.bridge.mark);
  } finally { W.props = keep; }
});
