import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const listeners = new Map();
const els = new Map();
function mk(id = '') {
  const e = {
    id, children: [], style: {}, parentElement: { style: {} }, value: '', textContent: '', innerHTML: '', className: '', checked: false, disabled: false,
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener(type, fn) { listeners.set(id + ':' + type, fn); },
    append(...c) { this.children.push(...c); }, appendChild(c) { this.children.push(c); }, removeChild() {},
    replaceChildren() { this.children = []; }, insertAdjacentHTML(_p, m) { this.innerHTML += m; },
    scrollIntoView() {}, focus() {}, click() {}, closest() { return null; },
    getContext() { return new Proxy({}, { get: (t, k) => k === 'measureText' ? (() => ({ width: 10 })) : (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }); },
    toDataURL: () => 'data:image/png;base64,cG5n'
  };
  return e;
}
const sandbox = {
  console, setTimeout() {}, clearTimeout() {}, alert() {}, requestAnimationFrame(fn) { fn(); },
  localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
  document: { getElementById(id) { if (!els.has(id)) els.set(id, mk(id)); return els.get(id); }, createElement: () => mk(), body: mk('body'), addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; } },
  window: { addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
const html = fs.readFileSync('index.html', 'utf8');
vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], sandbox);


const run = (file, speaker) => {
  els.get('rawChatInput').value = fs.readFileSync('tests/fixtures/quality/' + file, 'utf8');
  (listeners.get('rawChatInput:input') || (() => {}))();
  listeners.get('speakerSelect:change')({ target: { value: speaker } });
  listeners.get('btnAnalyze:click')();
  return vm.runInContext('v2State.mbti', sandbox);
};
const profiles = vm.runInContext('TYPE_PROFILES', sandbox);
const allItems = Object.values(profiles).flatMap(p => ['strengths','blindspots','relationships','work','growth'].flatMap(k => Array.isArray(p[k]) ? p[k] : [p[k]]));
const drawCard = () => {
  const drawn = [];
  els.get('shareCanvas').getContext = () => new Proxy({}, { get: (t, k) => k === 'fillText' ? (s => drawn.push(String(s))) : k === 'measureText' ? (s => ({ width: String(s).length * 10 })) : (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  vm.runInContext("drawShareCard(v2State.mbti, lastReportMetrics, '나')", sandbox);
  return drawn;
};

// 1) 보류 1축(c4: ?SFJ, c6: E?FJ) — 부분 유형·정해진 글자 설명·확인 질문
for (const [file, speaker, code, held] of [['c4_isfj.txt', '은서', '?SFJ', '외향(E)·내향(I)'], ['c6_enfj.txt', '하린', 'E?FJ', '감각(S)·직관(N)']]) {
  const mbti = run(file, speaker);
  assert.equal(mbti.isLack, true, `${file}: 전제 — 한 축 보류`);
  const info = sandbox.partialTypeInfo(mbti);
  assert.equal(info.code, code);
  assert.equal(els.get('mbtiTypeDisplay').textContent, `${code}에 가까운 대화 패턴`, `${file}: 머리 표시`);
  assert(els.get('mbtiPersonaDisplay').textContent.includes(held) && els.get('mbtiPersonaDisplay').textContent.includes('보류'), `${file}: 보류 축 안내`);
  const box = { innerHTML: '' };
  sandbox.renderDeepMbtiAnalysis(box, mbti);
  const html = box.innerHTML;
  assert(html.includes(`정해진 글자의 설명 (${code})`), `${file}: 부분 설명 섹션`);
  assert(!html.includes('한 줄 요약'), `${file}: 네 글자 한 줄 요약은 싣지 않음`);
  const pair = held.includes('외향') ? 'EI' : 'SN';
  assert(html.includes(vm.runInContext('HOLD_AXIS_QUESTION', sandbox)[pair]), `${file}: 보류 축 확인 질문`);
  // 실린 항목은 모두 정해진 글자에만 기대야 한다
  const shown = allItems.filter(it => html.includes(it.text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')));
  assert(shown.length >= 4, `${file}: 실린 항목 ${shown.length}개`);
  for (const it of shown) assert([...it.axes].every(l => info.letters.includes(l)), `${file}: 보류 글자에 기댄 항목이 실림 — ${it.axes}`);
  // 통합 보고서(6절 안내)의 결과 문구도 부분 유형으로
  vm.runInContext('renderIntegratedReport()', sandbox);
  const allHtml = [...els.values()].map(e => e.innerHTML).join('\n');
  assert(allHtml.includes(`${code}에 가까운 대화 패턴(일부 축 보류)`), `${file}: 통합 보고서 결과 문구`);
  const card = drawCard();
  assert(card.includes(code), `${file}: 공유 카드에 부분 유형`);
  assert(!card.includes('판단 보류'), `${file}: 공유 카드에 판단 보류 대신 부분 유형`);
}

// 2) 네 축 모두 정해지면 기존 화면 그대로(c1 ESTJ)
{
  const mbti = run('c1_estj.txt', '서준');
  assert.equal(mbti.isLack, false);
  assert.equal(sandbox.partialTypeInfo(mbti), null);
  const box = { innerHTML: '' };
  sandbox.renderDeepMbtiAnalysis(box, mbti);
  assert(box.innerHTML.includes('유형 설명') && !box.innerHTML.includes('정해진 글자의 설명'));
}

// 3) 정해진 축이 1개 이하면 부분 유형을 만들지 않는다
{
  const mk = (isLack, dominant, isTie = false) => ({ isLack, dominant, isTie });
  const base = { isLack: true, substantiveMsgCount: 10 };
  assert.equal(sandbox.partialTypeInfo({ ...base, axisEI: mk(true), axisSN: mk(true), axisTF: mk(false, 'F'), axisJP: mk(true) }), null);
  const two = sandbox.partialTypeInfo({ ...base, axisEI: mk(true), axisSN: mk(true, null, true), axisTF: mk(false, 'F'), axisJP: mk(false, 'J') });
  assert.equal(two.code, '??FJ');
  assert.equal(two.candidates.length, 4);
  assert(two.heldText.includes('대화 근거가 모자라') && two.heldText.includes('양쪽 점수가 같아'), '보류 사유를 축별로 구분');
  assert.equal(sandbox.partialTypeInfo({ ...base, substantiveMsgCount: 1, axisEI: mk(true), axisSN: mk(false, 'S'), axisTF: mk(false, 'F'), axisJP: mk(false, 'J') }), null, '메시지 2개 미만은 부분 유형 없음');
}
// 4) 저장된 요약 복원도 부분 유형을 되살린다
{
  const ax = (dominant, extra = {}) => ({ dominant, leftRatio: 70, rightRatio: 30, isLack: false, ...extra });
  const held = { isLack: true, holdReason: 'noEvidence', dominant: 'E' };
  sandbox.jpjgRenderRestoredMbti({ isLack: true, mbtiType: '근거 부족', axes: { EI: held, SN: ax('S'), TF: ax('F'), JP: ax('J') } });
  const lines = els.get('jpjgRestoredMbti').textContent.split('\n');
  assert.equal(lines[1], '유형: ?SFJ (일부 축 보류)', '저장 요약 부분 유형');
  sandbox.jpjgRenderRestoredMbti({ isLack: true, mbtiType: '근거 부족', axes: { EI: held, SN: held, TF: held, JP: ax('J') } });
  assert.equal(els.get('jpjgRestoredMbti').textContent.split('\n')[1], '유형: 판단 보류', '정해진 축 1개면 판단 보류 유지');
  sandbox.jpjgRenderRestoredMbti({ isLack: true, mbtiType: '판단 보류', axes: { EI: ax('E', { isTie: true }), SN: ax('S'), TF: ax('F'), JP: ax('J') } });
  assert.equal(els.get('jpjgRestoredMbti').textContent.split('\n')[1], '유형: ?SFJ (일부 축 보류)', '옛 isTie 보류도 ? 로');
}
console.log('PASS: partial_type (부분 유형 머리·설명 필터·확인 질문·공유 카드·비대상 경우)');
