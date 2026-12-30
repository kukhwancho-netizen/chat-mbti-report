// P4·P6: 축 카드 근거 칩의 극 표시·우세 쪽 우선, 공유 카드 대표 문장, 근거 수에 따른 축 설명 문구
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

// c3(ENTP 의도) 합성 대화: E 축 대표 인용 2개가 서로 다른 극에서 뽑힌다(기준선 측정에서 확인)
const chat = fs.readFileSync('tests/fixtures/quality/c3_entp.txt', 'utf8');
els.get('rawChatInput').value = chat;
(listeners.get('rawChatInput:input') || (() => {}))();
listeners.get('speakerSelect:change')({ target: { value: '태오' } });
listeners.get('btnAnalyze:click')();
const mbti = vm.runInContext('v2State.mbti', sandbox);
const ax = mbti.axisEI;
assert.equal(ax.isLack, false);
const poles = ax.evidenceQuotes.map(q => q.pole);
assert(poles.includes('left') && poles.includes('right'), '전제: E 축 인용이 양쪽 극에서 뽑힘');
const chips = els.get('evidenceChipsE').children;
assert.equal(chips.length, 2);
const tag = c => c.children[0].textContent;
assert.equal(tag(chips[0]), '외향(E) 낱말', '우세 쪽(E) 문장이 먼저, 극 이름 표시');
assert.equal(tag(chips[1]), '반대쪽 · 내향(I) 낱말', '반대쪽 문장은 반대쪽으로 표시');
assert(chips[1].className.includes('evidence-counter'));
assert(!chips[0].className.includes('evidence-counter'));

// P6: 근거 문장 수가 적으면 '더 자주 보였습니다'를 쓰지 않는다
const box = { innerHTML: '' };
sandbox.renderDeepMbtiAnalysis(box, mbti);
const lineOf = label => box.innerHTML.split('<strong>').find(s => s.startsWith(label)) || '';
for (const [label, a] of [['에너지 방향', mbti.axisEI], ['정보 인식', mbti.axisSN], ['의사 결정', mbti.axisTF], ['생활 양식', mbti.axisJP]]) {
  const line = lineOf(label);
  if (a.validQuotes <= 2) {
    assert(!line.includes('더 자주 보였습니다'), `${label}: 근거 ${a.validQuotes}개인데 '더 자주'`);
    assert(line.includes(`근거 문장 ${a.validQuotes}개라 참고 정도로`), `${label}: 참고 안내`);
  } else {
    assert(line.includes('더 자주 보였습니다'), `${label}: 근거 ${a.validQuotes}개면 기존 문장 유지`);
  }
}
assert(mbti.axisTF.validQuotes <= 2 && mbti.axisSN.validQuotes > 2, '전제: 적은 축과 많은 축이 모두 있음');

// 공유 카드 대표 문장: 우세 쪽 인용을 고른다
const drawn = [];
const canvas = els.get('shareCanvas');
canvas.getContext = () => new Proxy({}, { get: (t, k) => k === 'fillText' ? (s => drawn.push(String(s))) : k === 'measureText' ? (s => ({ width: String(s).length * 10 })) : (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
canvas.width = 800; canvas.height = 960;
// 반대쪽 인용이 맨 앞에 오는 경우를 만들어(가중치 순 정렬 결과에 따라 실제로 생김) 대표 문장 선택을 검사한다
vm.runInContext(`(() => { const m = JSON.parse(JSON.stringify(v2State.mbti)); const a = m.axisEI; const dom = a.dominant === a.leftKey ? 'left' : 'right';
  a.evidenceQuotes.sort((x, y) => (x.pole === dom) - (y.pole === dom)); globalThis.__cardMbti = m; drawShareCard(m, lastReportMetrics, '나'); })()`, sandbox);
assert.notEqual(sandbox.__cardMbti.axisEI.evidenceQuotes[0].pole, ax.dominant === ax.leftKey ? 'left' : 'right', '전제: 반대쪽 인용이 맨 앞');
assert(drawn.length > 0, '공유 카드가 실제로 그려짐');
{
  const domPole = ax.dominant === ax.leftKey ? 'left' : 'right';
  const counter = ax.evidenceQuotes.find(q => q.pole !== domPole).text;
  const dom = ax.evidenceQuotes.find(q => q.pole === domPole).text;
  assert(!drawn.some(s => s.includes(counter.slice(0, 10))), '공유 카드 대표 문장에 반대쪽 인용이 나오지 않음');
  assert(drawn.some(s => s.includes(dom.slice(0, 8))), '공유 카드 대표 문장은 우세 쪽 인용');
}
console.log('PASS: evidence_display (극 표시·우세 쪽 우선·근거 수 문구·공유 카드 대표 문장)');
