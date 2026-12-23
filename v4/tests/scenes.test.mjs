// 장면 자료가 화면과 맺은 약속(SPEC 「장면 자료 공통 약속」)을 지키는지 본다. 실행: node v4/tests/scenes.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { SCENES, WEIGHTS, VOCAB, AXES, TRAITS, REGIONS, PLANS, ITEM_NAMES, MEMORY_KINDS, MEMORY_ESCAPES, SOURCE_WEIGHTS } from '../engine/scenes.js';
import { RECALLS } from '../engine/scenes-recall.js';

const choices = SCENES.filter((s) => s.kind === 'choice');
const each = (fn) => { for (const s of choices) for (const c of s.choices) fn(s, c, `${s.id}/${c.id}`); };
const inVocab = (key, v, at) => assert.ok(VOCAB[key].includes(v), `${at}: ${key}에 없는 낱말 ${v}`);

test('SPEC에 적힌 낱말이 그대로 들어 있다', async () => {
  const { readFile } = await import('node:fs/promises');
  const spec = await readFile(new URL('../SPEC.md', import.meta.url), 'utf8');
  const line = (start) => spec.split('\n').find((l) => l.startsWith(start));
  const words = (text) => text.replace(/\([^)]*\)/g, ' ').match(/[a-z_]+/g);
  assert.deepEqual([...VOCAB.place].sort(), words(line('- place:').slice(8)).sort());
  const props = words(line('- props:').split('kind:')[1]);
  assert.deepEqual(props.filter((k) => !VOCAB.kind.includes(k)), []);
});

test('장면의 모든 낱말이 약속 안에 있다', () => {
  const ids = new Set();
  for (const s of SCENES) {
    assert.ok(!ids.has(s.id), `장면 id 겹침 ${s.id}`); ids.add(s.id);
    const region = REGIONS.find((r) => r.id === s.region);
    assert.equal(s.place, region.place); assert.equal(s.stage, region.stage);
    inVocab('place', s.place, s.id); inVocab('time', s.time, s.id); inVocab('weather', s.weather, s.id);
    const objects = new Set();
    for (const c of s.cast) { inVocab('role', c.role, s.id); inVocab('pose', c.pose, s.id); }
    for (const p of s.props) inVocab('kind', p.kind, s.id);
    for (const x of [...s.cast, ...s.props]) {
      inVocab('slot', x.slot, s.id); if (x.look) inVocab('look', x.look, s.id);
      assert.ok(!objects.has(x.id), `${s.id}: id 겹침 ${x.id}`); objects.add(x.id);
    }
    const slots = [...s.cast, ...s.props].map((x) => x.slot);
    assert.equal(new Set(slots).size, slots.length, `${s.id}: 한 자리에 둘을 놓았다`);
    for (const e of s.echoes ?? []) {
      if (e.weather) inVocab('weather', e.weather, s.id);
      for (const p of e.cast ?? []) { assert.ok(s.cast.some((c) => c.id === p.id)); if (p.role) inVocab('role', p.role, s.id); }
    }
  }
});

test('선택은 2~4개이고 서로 다른 자리의 실제 대상에 붙는다', () => {
  for (const s of choices) {
    assert.ok(s.choices.length >= 3 && s.choices.length <= 4, `${s.id}: 선택 ${s.choices.length}개`);
    const slots = s.choices.map((c) => c.target.slot);
    assert.equal(new Set(slots).size, slots.length, `${s.id}: 선택 자리가 겹친다 ${slots}`);
    assert.equal(new Set(s.choices.map((c) => c.id)).size, s.choices.length);
  }
  each((s, c, at) => {
    inVocab('action', c.action, at); inVocab('targetType', c.target.type, at); inVocab('slot', c.target.slot, at);
    const objects = c.target.type === 'cast' ? s.cast : c.target.type === 'prop' ? s.props : null;
    if (objects) assert.equal(objects.find((x) => x.id === c.target.id)?.slot, c.target.slot, at);
    else assert.ok(![...s.cast, ...s.props].some((x) => x.slot === c.target.slot), `${at}: 물건이 있는 자리로 길을 냈다`);
  });
});

test('결과가 남기는 것도 약속된 낱말만 쓴다', () => {
  const allowed = ['companion', 'item', 'dropItem', 'weather', 'time', 'flags'];
  each((s, c, at) => {
    const { sets } = c.consequence;
    for (const k of Object.keys(sets)) assert.ok(allowed.includes(k), `${at}: ${k}`);
    if (sets.companion) inVocab('role', sets.companion, at);
    for (const k of ['item', 'dropItem']) if (sets[k]) { inVocab('kind', sets[k], at); assert.ok(ITEM_NAMES[sets[k]], `${at}: ${sets[k]} 이름 없음`); }
    if (sets.weather) inVocab('weather', sets.weather, at);
  });
});

test('뒤에서 찾는 표시는 모두 앞에서 남길 수 있다', () => {
  const order = Object.fromEntries(REGIONS.map((r, i) => [r.id, i]));
  const made = [];
  each((s, c) => {
    const { sets } = c.consequence;
    for (const f of sets.flags ?? []) made.push(['flags', f, order[s.region]]);
    if (sets.item) made.push(['items', sets.item, order[s.region]]);
    if (sets.companion) made.push(['companions', sets.companion, order[s.region]]);
  });
  REGIONS.forEach((r, i) => RECALLS[r.id].items.forEach((it) => it.answers.forEach((x) => { if (x.flag) made.push(['flags', x.flag, i]); })));
  for (const s of choices) for (const cond of [s.requires, ...(s.echoes ?? []).map((e) => e.when)].filter(Boolean)) {
    for (const [key, list] of Object.entries(cond)) for (const v of list) {
      const k = key === 'anyFlags' ? 'flags' : key;
      assert.ok(made.some(([mk, mv, mo]) => mk === k && mv === v && mo <= order[s.region]), `${s.id}: ${key} ${v}를 남기는 앞 선택이 없다`);
    }
  }
});

test('글 길이: 자막 두 문장 안, 표시 두 낱말 안', () => {
  const short = (text, at) => {
    assert.ok(text.length <= 62, `${at}: ${text.length}자 「${text}」`);
    assert.ok((text.match(/[.?!”](\s|$)/g) ?? []).length <= 3, `${at}: 문장이 많다`);
  };
  for (const s of SCENES) { short(s.caption, s.id); for (const e of s.echoes ?? []) if (e.caption) short(e.caption, `${s.id} 되돌아옴`); }
  each((s, c, at) => {
    short(c.consequence.caption, at);
    assert.ok(c.hint.split(' ').length <= 2 && c.hint.length <= 8, `${at}: 표시 「${c.hint}」`);
    assert.ok(c.label.length <= 34, `${at}: 행동 문장 ${c.label.length}자`);
    assert.match(c.label, /다$/, at);
    assert.match(c.moment, /[을를]$/, at);
  });
});

test('글에 모르는 사람을 성별로 부르는 말과 단정하는 말이 없다', () => {
  const bad = /그녀|(^|\s)그(는|가|를|의|에게)\s|아저씨|아줌마|총각|처녀|운명|반드시|틀림없이|진단|성격 검사/;
  for (const s of SCENES) assert.doesNotMatch(s.caption, bad, s.id);
  each((s, c, at) => assert.doesNotMatch([c.label, c.hint, c.moment, c.consequence.caption, WEIGHTS[s.id][c.id].read].join(' / '), bad, at));
});

test('가중치: 모든 선택에 있고, 두 축에 걸리면 까닭이 있으며, 주로 보는 특성이 양쪽으로 갈린다', () => {
  assert.deepEqual(Object.keys(WEIGHTS).sort(), choices.map((s) => s.id).sort());
  for (const s of choices) {
    assert.deepEqual(Object.keys(WEIGHTS[s.id]).sort(), s.choices.map((c) => c.id).sort(), s.id);
    const main = REGIONS.find((r) => r.id === s.region).trait;
    const pulls = s.choices.map((c) => WEIGHTS[s.id][c.id].traits[main] ?? 0);
    assert.ok(Math.max(...pulls) - Math.min(...pulls) >= 0.5, `${s.id}: ${main}을 가르지 못한다`);
    const axisSpread = Object.keys(AXES).some((a) => {
      const v = s.choices.map((c) => WEIGHTS[s.id][c.id].axes[a] ?? 0);
      return Math.max(...v) - Math.min(...v) >= 0.5;
    });
    assert.ok(axisSpread, `${s.id}: 가르는 축이 없다`);
  }
  each((s, c, at) => {
    const { axes, traits, read, why } = WEIGHTS[s.id][c.id];
    for (const [k, v] of Object.entries(axes)) assert.ok(AXES[k] && Math.abs(v) <= 1, at);
    for (const [k, v] of Object.entries(traits)) assert.ok(TRAITS[k] && Math.abs(v) <= 1, at);
    assert.ok(Object.keys(axes).length < 2 || why, `${at}: 두 축에 걸린 까닭이 없다`);
    assert.match(read, /습니다$/, at);
  });
});

test('회상 이야기: 고장마다 하나, 질문 10개 이상, 차례마다 두 개 이상에서 고른다', () => {
  assert.deepEqual(MEMORY_KINDS.map((k) => k.kind), ['move', 'illness', 'bond', 'parting', 'win', 'turn', 'none']);
  assert.deepEqual(MEMORY_ESCAPES.map((k) => k.id), ['unknown', 'skip']);
  assert.ok(SOURCE_WEIGHTS.action > 0 && SOURCE_WEIGHTS.recall > 0);
  for (const r of REGIONS) {
    const [scene, ...more] = SCENES.filter((s) => s.region === r.id && s.kind === 'recall');
    assert.equal(more.length, 0); assert.ok(scene.recall.items.at(-1).memory);
    const { items, title, intro } = RECALLS[r.id];
    assert.ok(title && intro && items.length >= 10, `${r.id} 질문 ${items.length}개`);
    assert.equal(new Set(items.map((it) => it.id)).size, items.length);
    for (let at = 1; at <= 5; at++) assert.ok(items.filter((it) => it.at === at && !it.follow).length >= 2, `${r.id} 차례 ${at}`);
    for (const it of items) for (const x of it.answers.filter((y) => y.next)) assert.equal(items.find((y) => y.id === x.next)?.at, it.at + 1, `${r.id}/${it.id} 이어짐`);
    for (const it of items.filter((y) => y.follow)) assert.ok(items.some((y) => y.answers.some((x) => x.next === it.id)), `${it.id}로 가는 답이 없다`);
  }
});

test('회상의 글: 한 문장 답, 직접 성격을 묻지 않고 아픈 일을 캐묻지 않는다', () => {
  const bad = /그녀|(^|\s)그(는|가|의|에게)\s|아저씨|아줌마|성격|성향|편인가|운명|죽|때리|맞았|학대|사고|장례|아버지|어머니|엄마|아빠|남편|아내|군대|핸드폰|오락실/;
  for (const [region, { title, intro, imagined, memory, items }] of Object.entries(RECALLS)) {
    for (const t of [title, intro, imagined, memory]) { assert.doesNotMatch(t, bad); assert.ok(t.length <= 62, t); }
    for (const it of items) {
      const at = `${region}/${it.id}`;
      assert.ok(it.text.length <= 70 && /나는 —$/.test(it.text), at);
      assert.match(it.when, /(날|밤|때|저녁|아침|시간|봄|하굣길|산책길|자리|첫날|녘|오후)$/, at);
      assert.ok(it.answers.length >= 2 && it.answers.length <= 4, at);
      assert.equal(new Set(it.answers.map((x) => x.id)).size, it.answers.length, at);
      assert.doesNotMatch(it.text, bad, at);
      for (const x of it.answers) {
        assert.doesNotMatch(x.text, bad, at); assert.match(x.text, /다\.$/, at);
        assert.ok(x.text.length <= 34, `${at}/${x.id} ${x.text.length}자`);
        assert.equal((x.text.match(/\./g) ?? []).length, 1, at);
        const dims = Object.entries(x.weights);
        assert.ok(dims.length >= 1 && dims.length <= 3, `${at}/${x.id}`);
        for (const [d, v] of dims) assert.ok((AXES[d] || TRAITS[d]) && v && Math.abs(v) <= 1, `${at}/${x.id} ${d}`);
      }
    }
  }
});

test('회상의 답은 열한 갈래를 양쪽으로 고루 묻는다', () => {
  const all = Object.values(RECALLS).flatMap((r) => r.items.flatMap((it) => it.answers.map((x) => x.weights)));
  for (const d of [...Object.keys(AXES), ...Object.keys(TRAITS)]) {
    const [plus, minus] = [1, -1].map((k) => all.reduce((n, w) => n + Math.max(0, k * (w[d] ?? 0)), 0));
    assert.ok(Math.min(plus, minus) / Math.max(plus, minus) >= 0.6, `${d} ${plus.toFixed(1)} : ${minus.toFixed(1)}`);
  }
});

test('고장마다 선택 장면 후보가 6개 이상, 확정안 ①②를 담은 장면이 있다', { skip: !process.env.ALL && choices.length < 40 && '뒤 고장을 쓰는 중' }, () => {
  for (const r of REGIONS) {
    const own = choices.filter((s) => s.region === r.id);
    assert.ok(own.filter((s) => !s.requires).length >= 6, `${r.id}: ${own.length}`);
    for (const p of ['a', 'b']) assert.ok(own.filter((s) => s.part === p && !s.requires).length >= 3, `${r.id} ${p}`);
    assert.ok(own.some((s) => s.story === 1 && s.part === 'a') && own.some((s) => s.story === 2 && s.part === 'b'), r.id);
  }
  assert.equal(PLANS.full.reduce((n, p) => n + p.count, 0), 21);
  assert.equal(PLANS.full.reduce((n, p) => n + p.recall, 0), 42);
  assert.equal(PLANS.short.reduce((n, p) => n + p.count, 0), 14);
  assert.equal(PLANS.short.reduce((n, p) => n + p.recall, 0), 14);
});
