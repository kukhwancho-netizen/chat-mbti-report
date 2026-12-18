import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';

// VM 동적 import 콜백이 실제 실행되도록 별도 Node 프로세스에서 검사한다.
if (!process.execArgv.includes('--experimental-vm-modules')) {
  const child = spawnSync(process.execPath, ['--experimental-vm-modules', import.meta.filename], { stdio: 'inherit' });
  assert.equal(child.status, 0, '격리 실행 검사가 실패했습니다');
  process.exit(0);
}
const source = fs.readFileSync('index.html', 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
function environment() {
  let attempts = 0;
  const trap = name => { attempts++; throw new Error(`blocked ${name}`); };
  const el = () => ({value:'', textContent:'', innerHTML:'', style:{}, classList:{add(){},remove(){}}, addEventListener(){}, appendChild(){}, removeChild(){}, getContext(){return null}});
  const els = new Map();
  const navigator = {};
  Object.defineProperty(navigator, 'sendBeacon', {value: (...args) => trap('sendBeacon')});
  const sandbox = {console, navigator, document:{getElementById(id){if(!els.has(id)) els.set(id,el()); return els.get(id)}, createElement:el, body:el()}, localStorage:{getItem(){return null},setItem(){},removeItem(){}}, alert(){},setTimeout(){}};
  for (const name of ['fetch','XMLHttpRequest','WebSocket','EventSource','require']) {
    Object.defineProperty(sandbox, name, {value: function () { return trap(name); }, enumerable: true});
  }
  vm.createContext(sandbox);
  const options = {importModuleDynamically(){ return trap('import'); }};
  return {sandbox, options, get attempts(){return attempts;}};
}
// 각 전역 속성의 호출·생성을 차단하므로 별칭과 Reflect.get도 우회하지 못한다.
for (const code of ['fetch()', "Reflect.get(globalThis, 'fetch')()", 'const alias = fetch; alias()', 'new XMLHttpRequest()', 'new WebSocket()', 'new EventSource()', "Reflect.get(navigator, 'sendBeacon')()", ...['http','https','net'].map(x => `require('${x}')`)]) {
  const env = environment();
  assert.throws(() => vm.runInContext(code, env.sandbox, env.options), /blocked/, code);
  assert.equal(env.attempts, 1, code);
}
{
  const env = environment();
  await assert.rejects(vm.runInContext("import('node:net')", env.sandbox, env.options), /blocked import/);
  assert.equal(env.attempts, 1, '동적 import 트랩 동작');
}
const env = environment();
vm.runInContext(source, env.sandbox, env.options);
const app = env.sandbox;
const text = ['나: 나는 혼자 생각하고 계획을 세워', '상대: 응 알겠어', '나: 오빠가 속상해. 나는 고마워', '상대: 그래', '나: 새로운 가설과 데이터를 검증하자'].join('\n');
const parsed = app.parseChatText(text, '나');
assert(parsed.messages.length >= 5, '분석할 대화가 실제로 파싱되어야 함');
const target = parsed.messages.filter(m => m.isTarget);
assert(target.length >= 3, '분석 대상 발화 최소 3건');
const first = app.scoreMBTI(target, app.calculateMetrics(parsed.messages));
const second = app.scoreMBTI(target, app.calculateMetrics(parsed.messages));
assert.equal(JSON.stringify(first), JSON.stringify(second), '동일 입력 결정론');
assert.equal(env.attempts, 0, '초기화와 분석 실행 중 외부 API 접근 0건');
// 정적 검사는 실행 검사에 대한 보조 신호다.
for (const fn of [app.parseChatText, app.calculateMetrics, app.scoreMBTI]) {
  assert.doesNotMatch(fn.toString(), /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|require)\s*\(|\bimport\s*\(/);
}
console.log('PASS: 외부 호출 트랩과 실제 MBTI 분석 접근 0건');
