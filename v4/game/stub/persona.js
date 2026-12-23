// 임시 성향·장면·결합 자료 (E3). 진짜 엔진(v4/engine/persona.js, scenes.js, fusion.js)이 없을 때만 쓴다.
// 장면은 v4/docs/story.md 표의 장면 ①을 따른다. 세 장면뿐이라 거의 모든 것이 「아직 모름」으로 남는다.
export const VOCAB = { stub: true };

const SCENES = [
  { id: 'market_1', region: 'market', place: 'market', time: 'night', weather: 'clear',
    caption: '불 켜진 장터. 처음 보는 천막에서 낯선 냄새가 나고, 국밥집 솥에서는 김이 오른다.',
    cast: [{ id: 'gukbap', role: 'merchant', slot: 'right_near', pose: 'work' }],
    props: [{ id: 'tent', kind: 'lantern', slot: 'left_far' }, { id: 'sot', kind: 'pot', slot: 'right_near' }],
    choices: [
      { id: 'tent', action: 'walk', target: { type: 'prop', id: 'tent', slot: 'left_far' }, hint: '낯선 천막', label: '처음 보는 천막을 둘러본다',
        weights: { traits: { newness: 0.8 }, axes: { SN: -0.3 } },
        consequence: { caption: '천막 안에는 이름 모를 물건이 가득했다. 작은 등 하나를 얻어 들고 나왔다.', sets: { item: 'lantern', flags: ['saw_tent'] } } },
      { id: 'gukbap', action: 'approach', target: { type: 'cast', id: 'gukbap', slot: 'right_near' }, hint: '국밥집', label: '익숙한 국밥집에 먼저 들른다',
        weights: { traits: { newness: -0.8 }, axes: { SN: 0.3 } },
        consequence: { caption: '뜨끈한 국밥 한 그릇. 주인이 남은 주먹밥을 싸 주었다.', sets: { item: 'food', flags: ['ate_gukbap'] } } },
    ] },
  { id: 'bridge_1', region: 'bridge', place: 'bridge', time: 'night', weather: 'mist',
    caption: '안개 낀 다리. 건너편이 보이지 않는다. 물가를 따라 돌아가는 길도 있다.',
    cast: [], props: [{ id: 'post', kind: 'signpost', slot: 'left_near' }],
    choices: [
      { id: 'cross', action: 'walk', target: { type: 'path', id: 'bridge', slot: 'center_far' }, hint: '다리', label: '다리 상태를 살피며 건넌다',
        weights: { traits: { risk: 0.8 }, axes: { JP: -0.2 } },
        consequence: { caption: '널빤지를 하나씩 눌러 보며 건넜다. 삐걱거렸지만 버텨 주었다.', sets: { flags: ['crossed_bridge'] } } },
      { id: 'detour', action: 'walk', target: { type: 'path', id: 'detour', slot: 'left_near' }, hint: '돌아가는 길', label: '돌아가는 길을 확인한다',
        weights: { traits: { risk: -0.8 }, axes: { JP: 0.2 } },
        consequence: { caption: '물가를 따라 걸으니 얕은 여울이 나왔다. 길은 멀었지만 안개가 걷혔다.', sets: { weather: 'clear', flags: ['took_detour'] } } },
    ] },
  { id: 'inn_1', region: 'inn', place: 'inn', time: 'night', weather: 'clear',
    caption: '주막의 밤. 구석 자리 손님은 술잔만 내려다볼 뿐 말이 없다.',
    cast: [{ id: 'guest', role: 'traveler', slot: 'right_far', pose: 'sit' }],
    props: [{ id: 'seat', kind: 'bench', slot: 'left_near' }, { id: 'tbl', kind: 'table', slot: 'right_far' }],
    choices: [
      { id: 'talk', action: 'approach', target: { type: 'cast', id: 'guest', slot: 'right_far' }, hint: '말 없는 손님', label: '말 없는 손님에게 말을 건넨다',
        weights: { traits: { warmth: 0.6 }, axes: { EI: 0.5 } },
        consequence: { caption: '「먼 길 오셨소?」 손님이 고개를 들었다. 고개까지는 같이 가기로 했다.', sets: { companion: 'traveler', flags: ['talked'] } } },
      { id: 'stay', action: 'wait', target: { type: 'prop', id: 'seat', slot: 'left_near' }, hint: '곁자리', label: '곁에서 조용히 자리를 지킨다',
        weights: { traits: { warmth: 0.6 }, axes: { EI: -0.5 } },
        consequence: { caption: '말없이 곁에 앉아 있었다. 손님이 일어서며 차 한 잔을 밀어 주었다.', sets: { item: 'tea', flags: ['stayed'] } } },
    ] },
];
const A = (id, text, axes = {}, traits = {}) => ({ id, text, weights: { axes, traits } });
const RECALL = { id: 'recall_childhood', kind: 'recall', stage: 'childhood', region: 'market', place: 'well', time: 'night', weather: 'clear', ageFrom: 4, ageTo: 12, cast: [], props: [], choices: [],
  caption: '장터 끝에 우물이 있다. 들여다보니 어린 날이 수면에 비친다.',
  recall: { title: '우물에 비친 어린 날', intro: ['물이 흔들리다 잠잠해진다.', '교실, 골목, 방학. 오래된 날들이 하나씩 떠오른다.'],
    items: [
      { id: 'r1', scene: 'rain', text: '비가 와서 밖에 못 나간 날, 교실은 시끌시끌했다. 그때 나는 —', answers: [A('a', '떠드는 아이들 한가운데에 끼어 있었다', { EI: .4 }), A('b', '짝이랑 둘이 창가에서 놀았다', { EI: -.2 }), A('c', '책상에 엎드려 빗소리를 들었다', { EI: -.4 })], next: { a: 'r2', b: 'r2b', c: 'r2b' } },
      { id: 'r2', scene: 'play', text: '누가 새 놀이를 하자고 했다. 규칙은 아무도 몰랐다. 나는 —', answers: [A('a', '일단 해 보면서 규칙을 만들었다', { JP: -.4 }, { newness: .3 }), A('b', '규칙부터 정하자고 했다', { JP: .4 }), A('c', '한 판 구경하고 나서 끼었다', {}, { risk: -.3 })], next: { '*': 'r3' } },
      { id: 'r2b', scene: 'alone', text: '혼자 있는 오후가 길었다. 그럴 때 내가 자주 하던 것은 —', answers: [A('a', '뭔가를 만들거나 그렸다', { SN: -.3 }), A('b', '모으고 줄 세우고 정리했다', { JP: .3, SN: .2 }), A('c', '누워서 이런저런 생각을 했다', { SN: -.3 })], next: { '*': 'r3' } },
      { id: 'r3', scene: 'tear', text: '친구가 울고 있었다. 왜 우는지는 몰랐다. 나는 —', answers: [A('a', '옆에 가서 왜 그러냐고 물었다', { TF: -.3 }, { warmth: .4 }), A('b', '말없이 옆에 앉아 있었다', {}, { warmth: .4 }), A('c', '어른을 불러왔다', { TF: .3 })] },
      { id: 'r4', scene: 'homework', text: '방학 숙제가 한가득이었다. 나는 대개 —', answers: [A('a', '처음 며칠에 몰아서 끝냈다', { JP: .4 }), A('b', '날마다 조금씩 했다', { JP: .4 }, { endure: .3 }), A('c', '개학 전날 밤에 했다', { JP: -.5 })] },
      { id: 'r5', scene: 'alley', text: '처음 가 보는 동네에서 골목이 두 갈래로 갈렸다. 나는 —', answers: [A('a', '가 본 적 없는 쪽으로 들어갔다', {}, { newness: .5 }), A('b', '큰길이 보이는 쪽으로 갔다', {}, { newness: -.4 }), A('c', '누가 지나가길 기다렸다가 물어봤다', {}, { steer: -.3 })] },
      { id: 'r6', scene: 'stones', memory: true, text: '그 무렵, 크게 기억에 남은 일이 있었다면 돌을 놓는다.', answers: [] },
    ] } };
const STAGE = { market: 'childhood', bridge: 'youth', inn: 'twenties' };
const DEFAULT_PLAN = [{ region: 'market', count: 1 }, { region: 'bridge', count: 1 }, { region: 'inn', count: 1 }];
const sceneById = id => id === RECALL.id ? RECALL : SCENES.find(x => x.id === id);
// 회상에서 다음에 물을 것: 앞 답에 따라 갈린다
function recallNext(answers) {
  const items = RECALL.recall.items; let cur = items[0]; const done = new Map(answers.map(a => [a.itemId, a.answer]));
  for (let guard = 0; guard < 20 && cur; guard++) {
    if (!done.has(cur.id)) return cur;
    const ans = done.get(cur.id), nx = cur.next && (cur.next[ans] || cur.next['*']);
    if (nx) cur = items.find(i => i.id === nx); else { let i = items.indexOf(cur) + 1; while (items[i] && Object.values(items.map(x => x.next || {})).some(n => Object.values(n).includes(items[i].id)) && !done.has(items[i].id) && items[i].id !== 'r3') i++; cur = items[i]; }
  }
  return null;
}
function walk(s) { // 지난 장면 수와 현재 회상의 답을 센다
  let idx = 0, rec = [];
  for (const p of s.picks) { if (p.itemId) { rec.push(p); if (!recallNext(rec)) { idx++; rec = []; } } else idx++; }
  return { idx, rec };
}
function stateOf(s) {
  const st = { companions: [], items: [], weather: 'clear', time: 'night', flags: [], region: null, step: 0, total: s.queue.length };
  for (const p of s.picks) {
    if (p.itemId) continue;
    const sc = SCENES.find(x => x.id === p.sceneId), ch = sc && sc.choices.find(c => c.id === p.choiceId); if (!ch) continue;
    const z = ch.consequence.sets || {};
    if (z.companion) st.companions.push(z.companion);
    if (z.item) st.items.push(z.item);
    if (z.dropItem) st.items = st.items.filter(i => i !== z.dropItem);
    if (z.weather) st.weather = z.weather; if (z.time) st.time = z.time;
    if (z.flags) st.flags.push(...z.flags);
  }
  const { idx } = walk(s); st.step = idx; const nx = sceneById(s.queue[idx]); st.region = nx ? nx.region : 'dawn';
  return st;
}
const mk = (s, picks) => { const n = { seed: s.seed, queue: s.queue.slice(), picks, untilAge: s.untilAge }; n.state = stateOf(n); return n; };
export function createSession({ seed = 1, plan = DEFAULT_PLAN, untilAge = 30 } = {}) {
  const queue = [];
  for (const p of plan) queue.push(...SCENES.filter(s => s.region === p.region).slice(0, p.count).map(s => s.id));
  if (untilAge >= 6 && queue.includes('market_1')) queue.splice(queue.indexOf('market_1') + 1, 0, RECALL.id);
  return mk({ seed, queue, untilAge }, []);
}
export function nextScene(s) {
  const id = s.queue[walk(s).idx]; if (!id) return null;
  if (id === RECALL.id) return JSON.parse(JSON.stringify({ ...RECALL, ageTo: Math.min(12, s.untilAge ?? 12) }));
  const sc = JSON.parse(JSON.stringify(SCENES.find(x => x.id === id))); sc.kind = 'choice'; sc.stage = STAGE[sc.region]; return sc;
}
export function nextItem(s, sceneId) { if (s.queue[walk(s).idx] !== sceneId) return null; const it = recallNext(walk(s).rec); return it ? JSON.parse(JSON.stringify(it)) : null; }
export function answerItem(s, sceneId, itemId, answer) { return mk(s, s.picks.concat([{ sceneId, itemId, answer }])); }
export function applyChoice(s, sceneId, choiceId) { return mk(s, s.picks.concat([{ sceneId, choiceId }])); }
export function undo(s) { return mk(s, s.picks.slice(0, -1)); }
export function memories(s) { const out = []; for (const p of s.picks) if (p.itemId && Array.isArray(p.answer)) out.push(...p.answer); return out; }

const AXES = ['EI', 'SN', 'TF', 'JP'], TRAITS = ['newness', 'risk', 'warmth', 'endure', 'steer', 'together', 'beyond'];
const LETTER = { EI: ['E', 'I'], SN: ['S', 'N'], TF: ['T', 'F'], JP: ['J', 'P'] };
export function result(s) {
  const fresh = () => { const a = {}; for (const k of [...AXES, ...TRAITS]) a[k] = { sum: 0, n: 0 }; return a; };
  const acc = fresh(), src = { recall: fresh(), action: fresh() }, evidence = [], arc = [];
  const add = (w, from, sceneId, choiceId, label) => { for (const g of ['traits', 'axes']) for (const [k, v] of Object.entries((w && w[g]) || {})) { for (const a of [acc, src[from]]) { a[k].sum += v; a[k].n++; } evidence.push({ sceneId, choiceId, key: k, delta: v, label, source: from }); } };
  for (const p of s.picks) {
    if (p.itemId) { const it = RECALL.recall.items.find(i => i.id === p.itemId), an = it && it.answers.find(a => a.id === p.answer); if (an) { add(an.weights, 'recall', p.sceneId, p.itemId + ':' + an.id, an.text); arc.push({ sceneId: p.sceneId, region: 'market', stage: 'childhood', source: 'recall', label: an.text, caption: it.text }); } continue; }
    const sc = SCENES.find(x => x.id === p.sceneId), ch = sc.choices.find(c => c.id === p.choiceId);
    add(ch.weights, 'action', sc.id, ch.id, ch.label);
    arc.push({ sceneId: sc.id, region: sc.region, stage: STAGE[sc.region], source: 'action', choiceId: ch.id, label: ch.label, caption: ch.consequence.caption });
  }
  const pack = (a) => { const lean = a.n ? Math.max(-1, Math.min(1, a.sum / Math.max(2, a.n))) : 0, w = a.n ? 0.85 / Math.sqrt(a.n) : 1; return { lean, low: Math.max(-1, lean - w), high: Math.min(1, lean + w), decided: a.n >= 2 && Math.abs(lean) > w, n: a.n }; };
  const shape = (ac) => { const axes = {}, traits = {}; AXES.forEach(k => axes[k] = pack(ac[k])); TRAITS.forEach(k => traits[k] = pack(ac[k])); return { axes, traits }; };
  const all = shape(acc), type = AXES.map(k => all.axes[k].decided ? LETTER[k][all.axes[k].lean > 0 ? 0 : 1] : '?').join('');
  return { ...all, type, evidence, arc, sources: { recall: shape(src.recall), action: shape(src.action) }, stub: true };
}

// 회상만 따로 쓸 수 있게 내보낸다(진짜 성향 엔진에 회상이 아직 없을 때 화면이 덧붙여 쓴다).
export const RECALL_STORY = RECALL;
export const recallNextItem = (answers) => recallNext(answers);
export function recallLean(answers) {
  const acc = {}; for (const k of [...AXES, ...TRAITS]) acc[k] = { sum: 0, n: 0 }; const arc = [];
  for (const p of answers) { const it = RECALL.recall.items.find(i => i.id === p.itemId), an = it && it.answers.find(a => a.id === p.answer); if (!an) continue; arc.push({ itemId: it.id, text: it.text, label: an.text }); for (const g of ['axes', 'traits']) for (const [k, v] of Object.entries(an.weights[g] || {})) { acc[k].sum += v; acc[k].n++; } }
  const pack = (a) => { const lean = a.n ? Math.max(-1, Math.min(1, a.sum / Math.max(2, a.n))) : 0, w = a.n ? 0.85 / Math.sqrt(a.n) : 1; return { lean, low: Math.max(-1, lean - w), high: Math.min(1, lean + w), decided: false, seen: a.n, n: a.n }; };
  const axes = {}, traits = {}; AXES.forEach(k => axes[k] = pack(acc[k])); TRAITS.forEach(k => traits[k] = pack(acc[k])); return { axes, traits, arc };
}

const EL_NAME = { wood: ['나무 기운을', '나무 기운이'], fire: ['불 기운을', '불 기운이'], earth: ['흙 기운을', '흙 기운이'], metal: ['쇠 기운을', '쇠 기운이'], water: ['물 기운을', '물 기운이'] };
const WAYS = { newness: ['낯선 불빛 쪽으로 먼저 걷는', '아는 길부터 밟아 보는'], risk: ['안개 속으로도 발을 내딛는', '길을 살피고 나서 걷는'], warmth: ['곁에 가서 앉는', '한 걸음 두고 지켜보는'], endure: ['같은 걸음으로 끝까지 걷는', '쉴 자리를 골라 가며 걷는'], steer: ['제 손으로 방향을 잡는', '묻고 맞춰 가며 걷는'], together: ['짐을 나눠 들고 걷는', '제 몫을 지고 걷는'], beyond: ['먼 데를 보며 걷는', '발밑을 보며 걷는'] };
// 임시 결합 해석. 이름은 이야기 속 표현일 뿐 판정이 아니다.
export function fuse(saju, persona) {
  const el = saju && saju.ok ? saju.dayMaster.element : 'earth', arc = (persona && persona.arc) || [], tr = (persona && persona.traits) || {};
  let top = null; for (const k of Object.keys(WAYS)) { const v = tr[k]; if (v && (v.seen ?? v.n ?? 0) > 0 && (!top || Math.abs(v.lean) > Math.abs(tr[top].lean))) top = k; }
  const way = top ? WAYS[top][tr[top].lean >= 0 ? 0 : 1] : '제 걸음으로 걷는';
  const title = `${EL_NAME[el][0]} 메고 ${way} 나그네`;
  const said = (x) => x ? (x.label || (x.moment ? `${x.moment}, ${x.text || ''}` : x.text) || '') : '';
  const basisS = saju && saju.ok ? `태어난 날의 글자 ${saju.dayMaster.stem}(${saju.dayMaster.stemKo || ''})` : '보따리', first = arc[0], last = arc[arc.length - 1];
  return { title, stub: true,
    sameness: [{ text: '보따리에 든 것과 길에서 고른 것이 한 방향을 가리킨 대목은 아직 찾지 못했습니다. 세 고장으로는 모자랍니다.', saju: [basisS], choices: first ? [said(first)] : [] }],
    difference: [{ text: '보따리는 떠날 때 받은 것이고, 길은 오늘 밤 직접 고른 것입니다. 둘이 다르게 보여도 어느 쪽이 틀린 것은 아닙니다.', saju: [basisS], choices: last ? [said(last)] : [] }],
    advice: [{ text: '일곱 고장을 다 지나면 더 또렷해집니다. 오늘 밤은 맛보기입니다.', saju: [], choices: [] }],
    cards: [{ id: 'name', title: '고개에서 받은 이름', text: title, saju: [basisS], choices: first ? [said(first)] : [] }],
    elderLines: ['용케 넘어왔구먼. 밤새 기다렸네.', `보따리에는 ${EL_NAME[el][1]} 가장 짙게 들었고,`, `오는 길에 자네는 ${way} 쪽이었지.`, `그러니 오늘은 이렇게 부르겠네. 「${title}」`] };
}
