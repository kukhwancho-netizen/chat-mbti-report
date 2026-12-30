import fs from 'node:fs';
import vm from 'node:vm';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';

export function loadApp() {
  const html = fs.readFileSync('index.html', 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/);
  if (!script) throw new Error('script not found');
  const elements = new Map();
  const element = () => ({ addEventListener() {}, appendChild() {}, removeChild() {}, style: {}, classList: { add() {}, remove() {} }, value: '', textContent: '', innerHTML: '', scrollIntoView() {} });
  const storage = new Map();
  const sandbox = { console, document: { getElementById(id) { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); }, createElement: element, body: element() }, localStorage: { getItem: k => storage.has(k) ? storage.get(k) : null, setItem: (k,v) => storage.set(k,String(v)), removeItem: k => storage.delete(k), clear: () => storage.clear() }, alert() {} };
  vm.createContext(sandbox);
  vm.runInContext(script[1], sandbox);
  return sandbox;
}
export function syntheticChat(count) {
  const names = ['김민준', '이서연', '박지훈', '최수빈'];
  const sentences = ['친구들과 함께 만나서 이야기하자 ㅋㅋ 😊', '혼자 조용히 생각하고 계획을 세워요 👍', '사실과 근거를 확인하고 공감해요 ㅎㅎ', '새로운 가능성이 기대돼요! 자유롭게 해요 ✨', '계좌: 1234567890 전화 010-1234-5678'];
  const lines = [];
  for (let i = 0; i < count; i++) {
    if (i % 500 === 0) lines.push(`--------------- 2026년 11월 ${String(1 + Math.floor(i / 500) % 28).padStart(2, '0')}일 ---------------`);
    else { const minute = i % 720; lines.push(`[오전 ${Math.floor(minute / 60) % 12 + 1}:${String(minute % 60).padStart(2, '0')}] ${names[i % 4]} : ${sentences[(i * 7 + Math.floor(i / 13)) % sentences.length]} ${i % 97}`); }
  }
  return lines.join('\n');
}
export function pipeline(app, input, sampleHeap = () => {}) {
  const times = {};
  const measure = (name, fn) => { const start = performance.now(); const value = fn(); times[name] = performance.now() - start; sampleHeap(); return value; };
  // maskPII is measured separately; parsing itself also masks every message as in the app.
  const masked = measure('maskPII', () => app.maskPII(input));
  const parsed = measure('parseChatText', () => app.parseChatText(input, '김민준'));
  const metrics = measure('calculateMetrics', () => app.calculateMetrics(parsed.messages));
  const target = parsed.messages.filter(m => m.isTarget);
  const mbti = measure('scoreMBTI', () => app.scoreMBTI(target, metrics));
  const rendered = measure('render', () => { const box = { innerHTML: '' }; app.renderDeepMbtiAnalysis(box, mbti); const lines = []; let date = ''; for (const m of parsed.messages) { if (m.date !== date) { lines.push(`--------------- ${m.date} ---------------`); date = m.date; } lines.push(`[${m.timeString}] ${m.maskedSpeaker} : ${m.maskedContent}`); } return { report: box.innerHTML, preview: lines.join('\n') }; });
  return { masked, parsed, metrics, mbti, rendered, times };
}
function median(a) { return [...a].sort((x,y) => x-y)[1]; }
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!global.gc) throw new Error('Run with node --expose-gc scripts/bench_long_chat.mjs');
  const app = loadApp();
  console.log('| lines | maskPII ms | parse ms | metrics ms | score ms | render ms | pipeline ms* | heap delta MiB | sampled peak MiB |');
  console.log('|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const n of [10000, 50000, 100000]) {
    const input = syntheticChat(n), runs = [];
    for (let i = 0; i < 3; i++) {
      global.gc(); const startHeap = process.memoryUsage().heapUsed;
      let peakHeap = startHeap;
      const result = pipeline(app, input, () => { peakHeap = Math.max(peakHeap, process.memoryUsage().heapUsed); });
      const endHeap = process.memoryUsage().heapUsed;
      runs.push({ ...result.times, total: result.times.parseChatText + result.times.calculateMetrics + result.times.scoreMBTI + result.times.render, delta: (endHeap-startHeap)/1048576, peak: peakHeap/1048576 });
    }
    const val = k => median(runs.map(r => r[k])).toFixed(1);
    console.log(`| ${n} | ${['maskPII','parseChatText','calculateMetrics','scoreMBTI','render','total','delta','peak'].map(val).join(' | ')} |`);
  }
}
