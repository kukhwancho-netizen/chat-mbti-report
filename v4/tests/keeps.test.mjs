// 「한 겹씩 더 안쪽으로」(겹의 표시)와 「길에서 생긴 것」의 순수한 셈을 본다.
// 실행: node --test v4/tests/keeps.test.mjs
// 길에서 생긴 것의 규칙은 한 줄이다: 걸어온 기록에서 답을 고른 기록만 읽어, 고장마다 마지막으로 고른 장면의 답 하나에 이름 하나.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { SCENES, SCENE_BY_ID, REGIONS, PLANS } from '../engine/scenes.js';
import * as P from '../engine/persona.js';
import { STORY, NEXT } from '../game/story.js';
import { KEEP_NAMES, KEEP_TAIL } from '../game/keeps-text.js';
import { keepsOf, keepOf, keepFor, keptLine, shapeOf } from '../game/keeps.js';
import { KEEP_ART, keepIcon, noteHtml, rowsHtml, rowsSay, keepsStrip } from '../game/keeps-art.js';
import { LAMPS, layerOf, layerName, lamps, lampsLabel, walkedCount, doorplate, plateHold, restLine, stoneAt, pocketLine, dawnTalk } from '../game/layers.js';
import { roadSeed, side } from '../game/round.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const code = (rel) => read(rel).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/([;{}),])\s*\/\/.*$/gm, '$1'); // 주석을 뺀 글
const IDS = REGIONS.map((r) => r.id);
const ROADS = { full: PLANS.full, short: PLANS.short, deep: PLANS.deepLetters, first: PLANS.first };
const picks = (s) => s.history.filter((h) => h.choiceId && !h.itemId);

// 고장의 마지막 장면이 될 수 있는 것: 장면이 둘 넘는 길에서는 떠날 무렵(b), 하나뿐인 길(맛보기)에서는 들머리(a)
const LAST = new Set();
for (const plan of Object.values(PLANS)) for (const p of plan) for (const s of SCENES) if (s.kind === 'choice' && s.region === p.region && s.part === (p.count === 1 ? 'a' : 'b')) LAST.add(s.id);

// 답 버릇: 늘 첫째, 늘 끝, 가운데, 번갈아
const HABITS = [() => 0, (c) => c.choices.length - 1, (c) => Math.floor(c.choices.length / 2), (c, n) => n % c.choices.length];
const ITEM = (q, n) => (q.kind === 'memory' || q.memory ? 'skip' : q.answers[n % q.answers.length].id);
function fill(s, n = 0) { for (let c; (c = P.nextScene(s));) { if (c.kind === 'choice') return s; for (let q; (q = P.nextItem(s, c.id));) s = P.answerItem(s, c.id, q.id, ITEM(q, n++)); } return s; }
function walk(plan, round, habit, { until = Infinity, onStep = null } = {}) {
  let s = P.createSession({ seed: roadSeed(round, { year: 1990, month: 5, day: 15, hour: 15 }), plan, untilAge: 36 }), n = 0;
  for (let c; (c = P.nextScene(s)) && n < until;) {
    if (c.kind === 'choice') { s = P.applyChoice(s, c.id, c.choices[habit(c, n)].id); n++; if (onStep) onStep(s, c); }
    else for (let q; (q = P.nextItem(s, c.id));) s = P.answerItem(s, c.id, q.id, ITEM(q, n));
  }
  return s;
}

// ───────── 이름 표 ─────────
test('이름 표는 엔진의 장면·답과 하나씩 맞는다: 고장의 마지막 장면이 될 수 있는 37장면, 113답(빠짐도 남음도 없다)', () => {
  assert.deepEqual(Object.keys(KEEP_NAMES).sort(), [...LAST].sort());
  let answers = 0; const per = {};
  for (const id of LAST) { const sc = SCENE_BY_ID[id], row = KEEP_NAMES[id]; assert.deepEqual(Object.keys(row.names).sort(), sc.choices.map((c) => c.id).sort(), id); answers += sc.choices.length; (per[sc.region] ??= [0, 0])[0]++; per[sc.region][1] += sc.choices.length; }
  assert.equal(LAST.size, 37); assert.equal(answers, 113);
  // 내가 센 값: 숲과 다리, 달은 맛보기 길의 들머리 장면까지 든다
  assert.deepEqual(per, { market: [8, 24], bridge: [7, 22], inn: [6, 19], stairs: [4, 12], ferry: [4, 12], flood: [4, 12], starpass: [4, 12] });
  assert.deepEqual(Object.keys(KEEP_TAIL), IDS); assert.deepEqual(Object.keys(NEXT.pocket.shape), IDS); assert.deepEqual(Object.keys(KEEP_ART), IDS);
});

test('이름은 그 답의 글에 있는 행동으로만 짓는다: 적어 둔 줄기 낱말이 답의 글과 이름에 글자 그대로 들어 있다', () => {
  const seen = new Map();
  for (const [id, row] of Object.entries(KEEP_NAMES)) for (const c of SCENE_BY_ID[id].choices) {
    const [name, ...stems] = row.names[c.id];
    assert.ok(stems.length >= 1 && [...stems[0].replace(/\s/g, '')].length >= 3, `${id}/${c.id}: 줄기 낱말이 없거나 너무 짧다`);
    for (const st of stems) { assert.ok(c.label.includes(st), `${id}/${c.id}: 「${st}」가 답의 글에 없다 (${c.label})`); assert.ok(name.includes(st), `${id}/${c.id}: 「${st}」가 이름에 없다 (${name})`); }
    assert.ok(!seen.has(name), `같은 이름이 둘이다: ${name} (${id}, ${seen.get(name)})`); seen.set(name, id);
    assert.ok([...name].length <= 22, `이름이 길다(쪽지 두 줄을 넘는다): ${name}`);
  }
  assert.equal(seen.size, 113);
});

test('꼬리는 고장마다 한 가지이고, 한 장면의 이름들은 같은 꼴이다(「~던 + 고장의 꼬리」)', () => {
  assert.deepEqual(KEEP_TAIL, { market: '던 소리', bridge: '던 발판', inn: '던 밤의 그림자', stairs: '던 자리의 풀씨', ferry: '던 날의 반짝이', flood: '던 날의 노래', starpass: '던 때의 빛' });
  for (const [id, row] of Object.entries(KEEP_NAMES)) { const region = SCENE_BY_ID[id].region, tail = KEEP_TAIL[region];
    for (const [cid, [name]] of Object.entries(row.names)) { assert.ok(name.endsWith(tail), `${id}/${cid}: ${name}`); const head = name.slice(0, -tail.length); assert.ok(head.length >= 3 && !/던/.test(head.slice(-1)), `${id}/${cid}: ${name}`); assert.equal(name.split('던 ').length >= 2, true); }
    // 쪽지에 적는 「어느 장면에서 왔는지」: 장면 설명에 있는 것만 말한다(두 글자 넘게 겹친다)
    const core = row.from.replace(/(에게서|에서|에|때)$/, '').replace(/\s/g, ''), cap = SCENE_BY_ID[id].caption.replace(/\s/g, '');
    assert.ok([...core].some((_, i) => i + 2 <= core.length && cap.includes(core.slice(i, i + 2))), `${id}: 「${row.from}」가 장면 설명과 겹치지 않는다`);
    assert.match(row.from, /(에서|에게서|에|때)$/, id);
  }
  // 꼴의 끝 낱말이 꼬리의 끝 낱말과 맞는다(소리 한 병 → ~던 소리)
  for (const id of IDS) assert.ok(KEEP_TAIL[id].endsWith(NEXT.pocket.shape[id].replace(/^접은 /, '').split(' ')[0]), id);
});

const WORDS = Object.values(KEEP_NAMES).flatMap((row) => [row.from, ...Object.values(row.names).map((x) => x[0])]);
const NEW_TEXT = [...WORDS, ...Object.values(KEEP_TAIL), ...Object.values(NEXT.pocket.shape), NEXT.pocket.name, ...NEXT.pocket.rows, NEXT.pocket.first(NEXT.pocket.bottle), NEXT.pocket.second(NEXT.pocket.noMemory), NEXT.restAgain,
  NEXT.dawnAsk, NEXT.dawnPocket, NEXT.resultHead('일곱'), ...Object.values(NEXT.layer), ...Object.values(NEXT.enter), ...Object.values(NEXT.leave), ...Object.values(NEXT.leaveLight), NEXT.innCousin, NEXT.lampsAt('둘째 문'), NEXT.lampsLit(3)];
test('금지 낱말과 평하는 말, 더 좋고 덜 좋음을 가르는 말이 없다', () => {
  const none = (re, why) => { for (const t of NEW_TEXT) assert.ok(!re.test(t), `${why}: ${t}`); };
  none(/표지|징조|운명|팔자|자아|신화|우주|순례|구원|죄|축복|시련|시험|통과|용케|나그네|넘어야|동트기 전에|잃었|되찾|무겁|끝없는|마지막까지|길의 끝|반드시|타고났|진단|검사/, '말투 길잡이의 금지 낱말');
  none(/내려가|내려간|떨어지|아래로|층|지하|깊은 곳|가장 낮은|소리가 줄|조용해/, '문은 안쪽으로 이어진다(위아래와 줄어듦으로 말하지 않는다)');
  none(/벚꽃|석등|도리이|기모노|사무라이|닌자/, '일본 느낌');
  none(/그녀|그는 |그가 |그의 |그를 /, '성별 대명사');
  none(/[\u{1F300}-\u{1FAFF}☀-➿]|…|\.\.\./u, '이모지와 말줄임표');
  none(/등급|희귀|레어|전설|도감|수집|컬렉션|보상|획득|해금|달성|개 가운데|중에 \d|\d+\s*\/\s*\d+|새로 얻|귀한|드문|특별|최고|으뜸|더 좋은|덜 좋은|값진|보물/, '등급이나 우열, 모으기로 읽히는 말');
  // 이름과 쪽지 앞머리에는 뒷일이나 됨됨이를 평하는 말이 없다(한 일만 적는다)
  for (const t of WORDS) assert.ok(!/혼나|칭찬|꾸중|잘한|잘못|착한|착하|나쁜|못된|용감|씩씩|비겁|겁쟁이|멋진|훌륭|못난|똑똑|어리석|현명|바보|성공|실패|옳|틀린|다행|아쉽|안타깝|덕분|탓/.test(t), `평하는 말: ${t}`);
  // 별과 그림자, 밤은 정해 둔 자리에만: 별난(숲의 옆 나무), 그림자와 밤은 달 것의 꼬리에만 한 번
  for (const [id, row] of Object.entries(KEEP_NAMES)) { const inn = SCENE_BY_ID[id].region === 'inn';
    assert.ok(!/별(?!난)|그림자|밤/.test(row.from), `${id}: ${row.from}`);
    for (const [name] of Object.values(row.names)) { assert.ok(!/별(?!난)/.test(name), name); assert.equal((name.match(/밤/g) || []).length, inn ? 1 : 0, name); assert.equal((name.match(/그림자/g) || []).length, inn ? 1 : 0, name); } }
  // 꼴의 이름과 그릇의 이름은 정해 준 그대로다
  assert.deepEqual(NEXT.pocket.shape, { market: '소리 한 병', bridge: '발판 한 조각', inn: '접은 그림자 한 장', stairs: '풀씨 한 알', ferry: '반짝이 한 줌', flood: '노래 한 잎', starpass: '빛 한 병' });
  assert.equal(NEXT.pocket.name, '보따리 겉주머니'); assert.deepEqual(NEXT.pocket.rows, ['올 때부터 들고 있던 것', '길에서 생긴 것']);
});

// ───────── 셈 ─────────
test('길 넷 × 회차 여럿 × 답 버릇 넷으로 걸으면 지난 고장마다 꼭 하나가 나오고, 그것은 그 고장에서 마지막으로 고른 답의 이름이다', () => {
  let walks = 0; const used = new Set();
  for (const [road, plan] of Object.entries(ROADS)) for (const round of [0, 1, 7, 1224, 0x9e3779b9, 0xffffffff]) for (const habit of HABITS) {
    const regions = plan.map((p) => p.region), need = Object.fromEntries(plan.map((p) => [p.region, p.count])), got = {};
    const s = walk(plan, round, habit, { onStep: (now, c) => { // 걷는 동안: 지금까지 답을 고른 고장마다 꼭 하나, 고장의 차례대로
      got[c.region] = (got[c.region] || 0) + 1; const K = keepsOf(now.history);
      assert.deepEqual(K.map((k) => k.region), regions.filter((r) => got[r])); const mine = K.find((k) => k.region === c.region), h = picks(now).at(-1);
      assert.equal(mine.sceneId, h.sceneId); assert.equal(mine.choiceId, h.choiceId);
      if (got[c.region] === need[c.region]) assert.ok(mine.name, `${road}: ${c.id}/${h.choiceId}가 표에 없다`); // 고장을 다 지났을 때의 것은 늘 표에 있다
      assert.deepEqual(keepsOf(now.history, { except: c.region }).map((k) => k.region), regions.filter((r) => got[r] && r !== c.region)); // 지금 걷는 고장의 것은 아직 보이지 않게 뺄 수 있다
    } });
    assert.equal(P.nextScene(s), null); const K = keepsOf(s.history); walks++;
    assert.deepEqual(K.map((k) => k.region), regions, `${road} ${round}`);
    for (const k of K) { const last = picks(s).filter((h) => SCENE_BY_ID[h.sceneId].region === k.region).at(-1), [name] = KEEP_NAMES[last.sceneId].names[last.choiceId];
      assert.deepEqual(k, { region: k.region, sceneId: last.sceneId, choiceId: last.choiceId, shape: NEXT.pocket.shape[k.region], from: KEEP_NAMES[last.sceneId].from, name, text: `${KEEP_NAMES[last.sceneId].from} · ${NEXT.pocket.shape[k.region]} · ${name}` });
      assert.deepEqual(keepFor(s.history, k.region), k); used.add(`${k.sceneId}/${k.choiceId}`); }
    assert.equal(walkedCount(s.history), regions.length);
    assert.equal(keptLine(s.history), `궁금해서 나섰다가 ${['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱'][regions.length]}을 주워 왔습니다.`);
  }
  assert.equal(walks, 4 * 6 * 4); assert.ok(used.size >= 60, `걸어서 만난 이름이 적다: ${used.size}`);
});

test('멈춘 길과 맛보기 길은 지난 만큼만 센다. 하나도 없으면 줄이 없다', () => {
  assert.equal(keptLine([]), ''); assert.deepEqual(keepsOf([]), []); assert.deepEqual(keepsOf(null), []); assert.equal(keepFor([], 'market'), null);
  assert.equal(keptLine(walk(PLANS.first, 7, HABITS[0]).history), '궁금해서 나섰다가 셋을 주워 왔습니다.');
  assert.equal(keptLine([{ sceneId: 'market_broken', choiceId: 'tell' }]), '궁금해서 나섰다가 하나를 주워 왔습니다.');
  // 깊은 길에서 쉬는 자리에 멈춘다: 지난 고장만큼만
  let s = walk(PLANS.deepLetters, 7, HABITS[3], { until: 4 }); s = fill(s); assert.ok(P.canStop(s), '두 고장을 지나면 멈출 수 있다');
  const stopped = P.stopHere(s); assert.equal(P.nextScene(stopped), null);
  assert.deepEqual(keepsOf(stopped.history).map((k) => k.region), ['market', 'bridge']); assert.equal(keptLine(stopped.history), '궁금해서 나섰다가 둘을 주워 왔습니다.'); assert.deepEqual(keepsOf(stopped.history), keepsOf(s.history));
  // 되돌리면 규칙대로 다시 정해진다(굳혀 둔 것이 없다)
  const a = walk(PLANS.short, 7, HABITS[0], { until: 3 }), b = P.undo(a);
  assert.deepEqual(keepsOf(b.history).map((k) => k.region), ['market']); assert.deepEqual(keepsOf(b.history), keepsOf(walk(PLANS.short, 7, HABITS[0], { until: 2 }).history));
});

test('표에 없는 답은 고장의 꼴 이름만 낸다(모자랄 때 이름). 모르는 장면과 우물의 답은 세지 않는다', () => {
  assert.deepEqual(keepOf('bridge', 'bridge_split', 'no_such'), { region: 'bridge', sceneId: 'bridge_split', choiceId: 'no_such', shape: '발판 한 조각', from: '', name: '', text: '발판 한 조각' });
  assert.deepEqual(keepOf('market', 'market_tent', 'toString').name, ''); // 표의 틀에 원래 있는 이름에 속지 않는다
  const mid = SCENES.find((s) => s.kind === 'choice' && s.region === 'stairs' && s.part === 'a'); // 떠날 무렵이 아닌 장면에서 멈춘 기록
  assert.deepEqual(keepsOf([{ sceneId: mid.id, choiceId: mid.choices[0].id }]), [{ region: 'stairs', sceneId: mid.id, choiceId: mid.choices[0].id, shape: '풀씨 한 알', from: '', name: '', text: '풀씨 한 알' }]);
  assert.match(noteHtml(keepsOf([{ sceneId: mid.id, choiceId: mid.choices[0].id }])[0]), /<b>풀씨 한 알<\/b>/);
  assert.deepEqual(keepsOf([{ sceneId: 'nowhere', choiceId: 'x' }, { sceneId: 'market_recall', itemId: 'q1', answerId: 'a' }, { sceneId: 'market_broken', choiceId: 'tell', itemId: 'q' }, null, 3, 'x']), []);
  assert.equal(shapeOf('nowhere'), '');
});

test('점수나 사주, 회차를 바꿔도 값이 같다: 기록의 장면과 답만 읽는다', () => {
  const s = walk(PLANS.short, 1224, HABITS[3]), base = keepsOf(s.history);
  // 답을 고른 기록의 다른 칸(날씨, 메아리, 차례)을 바꾸고 점수 칸을 지어 붙여도 같다
  const noisy = s.history.map((h, i) => (h.choiceId ? { ...h, index: 99 - i, weather: 'storm', echo: `e${i}`, weights: { EI: i % 2 ? 1 : -1 }, score: i * 7, saju: { day: '甲子' }, round: i } : { ...h, answerId: 'skip', index: -1 }));
  assert.deepEqual(keepsOf(noisy), base);
  // 우물과 짧은 물음의 답(다른 판의 것까지)을 사이사이 끼워 넣어도, 답을 고른 기록이 같으면 같다
  const items = walk(PLANS.deepLetters, 99, HABITS[0]).history.filter((h) => h.itemId), only = picks(s);
  assert.ok(items.length > 10); assert.deepEqual(keepsOf(only), base); assert.deepEqual(keepsOf(only.flatMap((h, i) => [items[i % items.length], h, items[(i * 3 + 1) % items.length]])), base); assert.deepEqual(keepsOf([...items, ...only]), base);
  // 나이(사주에서 오는 값)를 달리 해도 고른 답이 같으면 같다
  const ages = [20, 36, 71].map((untilAge) => { let t = P.createSession({ seed: roadSeed(1224), plan: PLANS.short, untilAge }), n = 0; for (let c; (c = P.nextScene(t));) { if (c.kind === 'choice') { t = P.applyChoice(t, c.id, c.choices[HABITS[3](c, n)].id); n++; } else for (let q; (q = P.nextItem(t, c.id));) t = P.answerItem(t, c.id, q.id, 'skip'); } return t; });
  for (const t of ages) if (JSON.stringify(picks(t).map((h) => [h.sceneId, h.choiceId])) === JSON.stringify(picks(ages[0]).map((h) => [h.sceneId, h.choiceId]))) assert.deepEqual(keepsOf(t.history), keepsOf(ages[0].history));
  // 셈하는 파일은 점수, 사주, 회차, 씨앗, 저장소, 주소를 읽는 글자가 없고 장면 표와 글 표만 들여온다
  const calc = code('../game/keeps.js'), table = code('../game/keeps-text.js');
  assert.ok(!/saju|score|weights|axes|grain|persona|round|seed|cardSalt|localStorage|sessionStorage|indexedDB|cookie|location|pushState|replaceState|document|window|globalThis|fetch\(|Math\.random|Date/.test(calc), 'keeps.js가 읽지 않기로 한 것을 읽는다');
  assert.deepEqual([...calc.matchAll(/from '([^']+)'/g)].map((m) => m[1]).sort(), ['../engine/scenes.js', './keeps-text.js', './story.js']);
  assert.ok(!/\bimport\b|localStorage|sessionStorage|indexedDB|cookie|location|document|window|globalThis|fetch\(|Math\.random|=>|function/.test(table), '이름 표는 글만 담는다(들여오는 것도 셈도 없다)');
  const art = code('../game/keeps-art.js'), lay = code('../game/layers.js');
  for (const [f, src] of [['keeps-art.js', art], ['layers.js', lay]]) assert.ok(!/localStorage|sessionStorage|indexedDB|cookie|location\b|pushState|replaceState|document\.|window\.|fetch\(|Math\.random/.test(src), `${f}가 저장소나 주소, 화면을 건드린다`);
  assert.ok(!/https?:|url\(|<img|<image|href=|src=/.test(art), '꼴 그림은 바깥 파일을 부르지 않는다');
});

test('네 가지 더 걷기(우물 하나 더, 짧은 물음 더, 나머지 이어 걷기, 더 묻기) 뒤에도 값이 같다', () => {
  const answerAll = (s) => { let n = 0; for (let c; (c = P.nextScene(s));) { assert.notEqual(c.kind, 'choice', '더 걷기에는 고르는 장면이 없다'); for (let q; (q = P.nextItem(s, c.id));) s = P.answerItem(s, c.id, q.id, ITEM(q, n++)); } return s; };
  let tried = 0;
  for (const [road, plan] of Object.entries(ROADS)) {
    const done = walk(plan, 7, HABITS[3]), base = keepsOf(done.history), line = keptLine(done.history);
    const ways = { more: (s) => P.extendSession(s), well: (s) => P.openWell(s, P.wellsLeft(s)[0].id ?? P.wellsLeft(s)[0]), deepen: (s) => P.deepen(s), walkOn: (s) => P.walkOn(s) };
    let s = done;
    for (const [name, open] of Object.entries(ways)) {
      let next; try { next = open(s); } catch (e) { if (e instanceof RangeError || e instanceof TypeError) continue; throw e; } // 이 길에서는 열 수 없는 것은 건너뛴다
      assert.deepEqual(keepsOf(next.history), base, `${road}/${name}: 여는 순간`); s = answerAll(next); tried++;
      assert.deepEqual(keepsOf(s.history), base, `${road}/${name}: 다 답한 뒤`); assert.equal(keptLine(s.history), line); assert.deepEqual(picks(s), picks(done));
    }
  }
  assert.ok(tried >= 8, `더 걷기를 ${tried}번밖에 못 열었다`);
  // 네 가지가 저마다 한 번은 열렸는지 길을 골라 따로 본다
  const full = walk(PLANS.full, 3, HABITS[1]), deep = walk(PLANS.deepLetters, 3, HABITS[1]), first = walk(PLANS.first, 3, HABITS[1]);
  for (const [name, s, open] of [['더 묻기', full, (x) => P.extendSession(x)], ['우물', full, (x) => P.openWell(x, P.WELLS[0].id)], ['짧은 물음 더', deep, (x) => P.deepen(x)], ['나머지 이어 걷기', deep, (x) => P.walkOn(x)], ['맛보기 뒤 더 묻기', first, (x) => P.extendSession(x)]]) {
    const after = answerAll(open(s)); assert.ok(after.history.length > s.history.length, name); assert.deepEqual(keepsOf(after.history), keepsOf(s.history), name); }
});

// ───────── 문 ─────────
test('문: 세계 하나가 문 하나이고 이름이 적힌 문은 세지 않는다. 짧은 길도 지난 고장의 차례로 센다', () => {
  assert.equal(LAMPS, 7); assert.deepEqual(IDS.map((id) => layerOf(id)), [1, 2, 3, 4, 5, 6, 7]); assert.deepEqual(IDS.map((id) => layerName(id)), ['첫째 문', '둘째 문', '셋째 문', '넷째 문', '다섯째 문', '여섯째 문', '일곱째 문']);
  for (const plan of Object.values(PLANS)) plan.forEach((p, i) => { assert.equal(layerOf(p.region, plan), i + 1); assert.equal(layerName(p.region, plan), Object.values(NEXT.layer)[i]); });
  assert.equal(layerOf('dawn'), 0); assert.equal(layerName('dawn'), ''); assert.equal(layerOf('stairs', PLANS.first), 0); assert.equal(layerOf(undefined), 0);
  assert.deepEqual(lamps(3), [true, true, true, false, false, false, false]); assert.deepEqual(lamps(0).filter(Boolean), []); assert.equal(lamps(99).filter(Boolean).length, 7); assert.equal(lamps(-2).length, 7);
  assert.equal(lampsLabel(2), '일곱 문 가운데 둘째 문'); assert.equal(lampsLabel(1), '일곱 문 가운데 첫째 문'); assert.equal(lampsLabel(3, false), '등불 일곱 개 중 3개가 켜져 있어요'); assert.equal(lampsLabel(0), '등불 일곱 개 중 0개가 켜져 있어요');
  assert.equal(walkedCount([]), 0); assert.equal(walkedCount(walk(PLANS.first, 0, HABITS[0]).history), 3); assert.equal(walkedCount([{ sceneId: 'market_recall', itemId: 'q' }]), 0);
});

test('문패: 작은 글(문), 켜진 등불 수, 들어설 때의 한 줄. 이름이 적힌 문에는 문 번호와 한 줄이 없다', () => {
  for (const [i, id] of IDS.entries()) assert.deepEqual(doorplate(id), { layer: NEXT.layer[id], on: i + 1, line: NEXT.enter[id] });
  assert.deepEqual(doorplate('dawn', { walked: 3 }), { layer: '', on: 3, line: '' }); assert.deepEqual(doorplate('dawn'), { layer: '', on: 7, line: '' }); assert.deepEqual(doorplate('dawn', { plan: PLANS.first }), { layer: '', on: 3, line: '' });
  // 머무는 시간은 글 길이에 맞춘다: 바탕 1.7초 + 한 줄만큼(고장마다 0.5~1.1초), 많아야 3.2초
  assert.equal(plateHold(''), 1700); for (const id of IDS) { const ms = plateHold(doorplate(id).line); assert.ok(ms >= 2200 && ms <= 2800, `${id}: ${ms}`); } assert.equal(plateHold('가'.repeat(200)), 3200);
  // 곰의 사촌: 숲에서 열매지기 곰을 만났고 달의 첫 장면이 셈을 치르는 자리일 때만
  const bill = SCENE_BY_ID.inn_bill, met = [{ sceneId: 'market_errands', choiceId: 'order' }], alone = [{ sceneId: 'market_coin', choiceId: 'moon' }];
  assert.equal(doorplate('inn', { scene: bill, history: met }).line, `${NEXT.enter.inn} ${NEXT.innCousin}`);
  assert.equal(doorplate('inn', { scene: bill, history: alone }).line, NEXT.enter.inn, '숲에서 열매지기 곰을 못 만났다');
  assert.equal(doorplate('inn', { scene: SCENE_BY_ID.inn_book, history: met }).line, NEXT.enter.inn, '셈을 치르는 자리가 아니다');
  assert.equal(doorplate('inn', { scene: bill, history: [...met, { sceneId: 'inn_silent', choiceId: 'talk' }] }).line, NEXT.enter.inn, '달의 첫 장면이 아니다');
  assert.equal(doorplate('inn', { scene: { ...bill, cast: bill.cast.map((c) => (c.id === 'host' ? { ...c, role: 'traveler' } : c)) }, history: met }).line, NEXT.enter.inn, '주인이 상인 차림이 아니다');
  assert.equal(doorplate('inn', { history: met }).line, NEXT.enter.inn); assert.ok(plateHold(doorplate('inn', { scene: bill, history: met }).line) <= 3200);
});

test('쉬는 자리의 글: 떠나온 고장의 한 줄, 가벼운 한 줄은 많아야 한 번, 더 걷기 바퀴는 모닥불만 말한다', () => {
  for (const id of IDS.slice(0, 6)) { const t = restLine(id); assert.equal(t, `${NEXT.leave[id]} 모닥불 위 하늘에 별 하나가 켜질까 말까 한다.`); assert.ok([...t].length <= 62, `자막이 길다: ${t}`); }
  assert.equal(restLine('starpass'), STORY.rest.passed(STORY.regions.starpass.name)); assert.equal(restLine('nowhere'), STORY.rest.passed(''));
  for (const id of IDS) { assert.equal(restLine(id, { again: true }), '모닥불이 아까 그대로 타고 있다.'); assert.ok(!/별|주머니|겹/.test(restLine(id, { again: true }))); }
  // 가벼운 한 줄: 회차가 고른 판(짝수 곁가지 값)에서, 계단에서만, 돌을 놓지 않았고 웃지 않는 장면을 만나지 않았을 때만
  const even = 2, odd = 3, light = `${NEXT.leaveLight.stairs} 모닥불 위 하늘에 별 하나가 켜질까 말까 한다.`;
  assert.equal(restLine('stairs', { sideValue: even }), light); assert.equal(restLine('stairs', { sideValue: odd }), restLine('stairs')); assert.equal(restLine('stairs', { sideValue: even, stone: true }), restLine('stairs'));
  assert.equal(restLine('stairs', { sideValue: even, history: [{ sceneId: 'inn_farewell', choiceId: 'go' }] }), restLine('stairs'));
  for (const id of IDS.filter((x) => x !== 'stairs')) assert.equal(restLine(id, { sideValue: even }), restLine(id));
  assert.deepEqual(Object.keys(NEXT.leaveLight), ['stairs'], '가벼운 한 줄의 후보가 하나라서 한 여정에 많아야 한 번이다');
  const rounds = Array.from({ length: 400 }, (_, i) => i + 1).filter((r) => (side(r, 'light') % 2) === 0).length; assert.ok(rounds > 150 && rounds < 250, `회차의 절반쯤에서만 낸다: ${rounds}/400`);
  // 우물에 놓은 돌
  assert.equal(stoneAt([{ region: 'market', kind: 'meet' }], 'market'), true); assert.equal(stoneAt([{ region: 'market', kind: 'none' }, { region: 'market', kind: 'skip' }, { region: 'bridge', kind: 'meet' }], 'market'), false); assert.equal(stoneAt(null, 'market'), false);
});

test('주머니 속말은 첫째와 둘째 쉬는 자리에서 한 번씩만 나온다', () => {
  const bottle = keepOf('market', 'market_broken', 'tell'), plank = keepOf('bridge', 'bridge_fog', 'wait');
  assert.equal(pocketLine(1, bottle), '보따리 겉주머니에 뭐가 들어 있다. 작은 병이다.'); assert.equal(pocketLine(1, plank), '보따리 겉주머니에 뭐가 들어 있다.');
  assert.equal(pocketLine(2, plank), '겉주머니에 또 뭐가 들어 있다. 넣은 기억은 없다.'); assert.equal(pocketLine(2, plank, { stone: true }), '겉주머니에 또 뭐가 들어 있다.');
  for (const n of [0, 3, 4, 5, 6, 7]) assert.equal(pocketLine(n, bottle), ''); assert.equal(pocketLine(1, null), '');
  assert.deepEqual(dawnTalk(), { ask: '그 물건들, 어디에 쓰는지 알아냈니?', pocket: '아직 모른다. 대신 주머니가 불룩하다.' });
});

// ───────── 그림과 놓는 꼴 ─────────
test('꼴 그림 일곱은 크기와 놓이는 방식이 같고, 두 줄은 가진 것만 놓는다(빈 칸도 등급 표시도 없다)', () => {
  for (const id of IDS) { const g = KEEP_ART[id]; assert.match(g, /^<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">/); assert.ok(g.length < 1400, `${id}: 그림이 크다`); assert.equal(keepIcon(id), `<span class="kp" data-keep="${id}">${g}</span>`); }
  assert.equal(new Set(Object.values(KEEP_ART)).size, 7); assert.equal(keepIcon('nowhere'), '<span class="kp" data-keep="nowhere"></span>');
  const bundle = [{ char: '甲', item: { name: '나무 지팡이', color: '#7a5a36' } }, { char: '子', item: { name: '붓', color: '#2b3a55' } }], s = walk(PLANS.first, 7, HABITS[0]), K = keepsOf(s.history);
  const html = rowsHtml(bundle, K, { names: true });
  assert.equal((html.match(/class="kt"/g) || []).length, 2); assert.equal((html.match(/class="kp"/g) || []).length, 3); assert.match(html, /data-keeps="3"/);
  assert.ok(html.indexOf('올 때부터 들고 있던 것') < html.indexOf('길에서 생긴 것')); for (const k of K) assert.ok(html.includes(k.text.replace(/&/g, '&amp;')));
  assert.ok(!/empty|blank|locked|slot|\d\s*\/\s*7|빈 칸/.test(html), '빈 칸이나 「몇 개 가운데 몇 개」가 없다');
  assert.equal((rowsHtml(bundle, K, { fresh: 'inn' }).match(/class="kp new"/g) || []).length, 1); assert.ok(!rowsHtml(bundle, K).includes('kr-n'));
  assert.equal(rowsHtml([], []), ''); assert.ok(!rowsHtml(bundle, []).includes('길에서 생긴 것')); assert.ok(!rowsHtml([], K).includes('올 때부터'));
  assert.equal(rowsSay(bundle, K), `올 때부터 들고 있던 것: 나무 지팡이, 붓. 길에서 생긴 것: ${K.map((k) => k.name).join(', ')}`); assert.equal(rowsSay([], []), '');
  assert.equal(keepsStrip([]), ''); assert.equal((keepsStrip(K).match(/class="kp"/g) || []).length, 3);
  const note = noteHtml(K[0]); assert.ok(note.includes(`<small>${K[0].from} · 소리 한 병</small>`)); assert.ok(note.includes(`<b>${K[0].name}</b>`));
  assert.match(rowsHtml([{ char: '<b>', item: { name: '"x"', color: '"><i>' } }], []), /&lt;b&gt;/); assert.ok(!rowsHtml([{ char: 'x', item: { name: 'n', color: '"><i>' } }], []).includes('"><i>'));
});

// ───────── 어디에도 싣지 않는다 ─────────
test('길에서 생긴 것은 창의 메모리에만 있다: 저장하는 곳, 주소, 엽서, 공유 그림을 다루는 파일이 이것을 읽지 않는다', () => {
  for (const f of ['save.js', 'hash.js', 'note.js', 'share.js', 'card-front.js', 'cards.js', 'phone.js', 'boot.js']) { const src = read(`../game/${f}`); assert.ok(!/keeps|keepsOf|keptLine|keepHold|KEEP_NAMES|KEEP_TAIL|KEEP_ART|길에서 생긴 것|겉주머니/.test(src), `${f}가 길에서 생긴 것을 읽는다`); }
  for (const f of ['persona-cards-note.js', 'persona-cards.js', 'fusion.js', 'persona.js']) assert.ok(!/keeps|겉주머니|길에서 생긴 것/.test(read(`../engine/${f}`)), `엔진의 ${f}가 길에서 생긴 것을 안다`);
  // 지난 여정에 담는 값에 따로 넣지 않는다(그 여정의 기록에서 다시 셈한다)
  const trail = read('../game/trail.js'), keys = /const KEYS = \[([^\]]+)\]/.exec(trail)[1]; assert.ok(/'session'/.test(keys)); assert.ok(!/keep/i.test(keys));
  // 화면 파일 가운데 이것을 읽는 곳은 정해져 있다
  const readers = ['journey.js', 'flat.js', 'trail.js', 'result.js'].filter((f) => /from '\.\/keeps\.js'/.test(read(`../game/${f}`))); assert.deepEqual(readers, ['journey.js', 'flat.js', 'trail.js', 'result.js']);
  // 결과의 그림 저장(drawShare)과 공유 글에는 한 줄이 들어가지 않는다
  const result = read('../game/result.js'); assert.equal((result.match(/keptLine\(/g) || []).length, 1); assert.equal((result.match(/\bkept\b/g) || []).length, 5, '한 줄은 결과 머리 한 곳에만 쓴다'); assert.match(result, /<h1 tabindex="-1">[^\n]{0,140}?<\/h1>\$\{kept \? `<p class="kept" data-note="kept">\$\{esc\(kept\)\}<\/p>` : ''\}/);
});

test('더 걷기 바퀴에서는 쉬는 자리에 떠날 때의 글, 주머니 글, 쪽지, 새 별이 나오지 않게 화면이 가른다', () => {
  const main = read('../game/main.js'), journey = read('../game/journey.js'), flat = read('../game/flat.js');
  assert.match(main, /more = new app\.Journey\(app\); more\.again = true;/); assert.match(main, /await more\.run\(\)/);
  assert.match(journey, /keep = again \? null : keepFor\(/); assert.match(journey, /lit = again \? total : done - 1/); assert.match(journey, /const ns = again \? null : stars\[done - 1\]/); assert.match(journey, /restLine\(prevId, \{ again,/);
  assert.match(flat, /await walk\(true\); finish\(app\)/); assert.match(flat, /keep = again \? null : keepFor\(/); assert.match(flat, /restLine\(prevId, \{ again,/);
});
