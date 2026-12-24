// 그림 부름이 끊겨도 단계가 이어지는지, 끝난 판이 다시 깨어나지 않는지. 실행: node --test v4/tests/pulse.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const frames = []; globalThis.requestAnimationFrame = (f) => { frames.push(f); return frames.length; }; // 시험이 부를 때만 그림 부름이 온다
const { soon, keepPulse, retire, VOID } = await import('../game/pulse.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('soon: 그림 부름이 오면 그때, 끊겨 있으면 시계로. 어느 쪽이든 한 번만', async () => {
  let a = 0, b = 0;
  frames.length = 0; soon(() => a++, 30); frames.splice(0).forEach((f) => f(0)); assert.equal(a, 1, '그림 부름이 왔는데 부르지 않았다'); await wait(60); assert.equal(a, 1, '시계가 한 번 더 불렀다');
  frames.length = 0; soon(() => b++, 30); assert.equal(b, 0); await wait(60); assert.equal(b, 1, '그림 부름이 끊겼을 때 시계가 부르지 않았다'); frames.splice(0).forEach((f) => f(0)); assert.equal(b, 1, '뒤늦은 그림 부름이 한 번 더 불렀다');
});

const fakeStage = () => ({ running: true, paused: false, lost: false, t: 0, calls: 0, frame(dt) { this.t += dt; this.calls++; } });

test('keepPulse: 그림 부름이 이어지는 동안에는 나서지 않는다', () => {
  let now = 0; const st = fakeStage(), P = keepPulse(st, { now: () => now, every: 1e9 }); clearInterval(P.timer);
  for (let i = 0; i < 100; i++) { now += 16; st.frame(.016, 16); if (!(i % 12)) assert.equal(P.tick(), 'ok'); }
  assert.equal(P.drives, 0); assert.equal(st.calls, 100);
});

test('keepPulse: 긴 일 뒤에 한 번 늦은 것은 지켜보기만 하고, 그림 부름이 돌아오면 물러난다', () => {
  let now = 0; const st = fakeStage(), P = keepPulse(st, { now: () => now, every: 1e9 }); clearInterval(P.timer);
  st.frame(.016, 16); now += 900; assert.equal(P.tick(), 'watch'); now += 5; st.frame(.05, 905); now += 195; assert.equal(P.tick(), 'ok'); assert.equal(P.drives, 0);
});

test('keepPulse: 그림 부름이 끊기면 흐른 시간만큼 무대를 대신 돌린다', () => {
  let now = 0; const st = fakeStage(), P = keepPulse(st, { now: () => now, every: 1e9 }); clearInterval(P.timer);
  st.frame(.016, 16); const t0 = st.t;
  now += 450; assert.equal(P.tick(), 'watch'); now += 200; assert.equal(P.tick(), 'drive'); assert.ok(st.t - t0 > .45 && st.t - t0 <= .5001, `한 번에 돌린 시간 ${st.t - t0}`); // 한 번에 0.5초까지만
  const t1 = st.t; for (let i = 0; i < 10; i++) { now += 200; assert.equal(P.tick(), 'drive'); }
  assert.ok(Math.abs(st.t - t1 - 2) < .02, `2초 동안 무대가 ${st.t - t1}초 흘렀다`);
  const c = st.calls; now += 16; st.frame(.016, 16); now += 184; assert.equal(P.tick(), 'ok', '그림 부름이 돌아왔는데 물러나지 않았다'); assert.equal(st.calls, c + 1);
});

test('keepPulse: 한 걸음은 0.05초를 넘지 않는다(움직임이 건너뛰지 않게)', () => {
  let now = 0; const st = fakeStage(), steps = []; const base = st.frame; st.frame = function (dt, raw) { steps.push(dt); return base.call(this, dt, raw); };
  const P = keepPulse(st, { now: () => now, every: 1e9 }); clearInterval(P.timer);
  now += 3000; P.tick(); now += 200; P.tick(); assert.ok(steps.length >= 10 && steps.every((d) => d > 0 && d <= .05 + 1e-9), JSON.stringify(steps));
});

test('keepPulse: 멈춤 창·그림판을 잃은 때·화면이 안 보일 때는 돌리지 않고, 그동안의 시간을 따라잡지도 않는다', () => {
  for (const how of ['paused', 'lost', 'hidden']) {
    let now = 0; const st = fakeStage(), P = keepPulse(st, { now: () => now, every: 1e9 }); clearInterval(P.timer);
    if (how === 'hidden') globalThis.document = { hidden: true }; else st[how] = true;
    for (let i = 0; i < 20; i++) { now += 1000; assert.equal(P.tick(), 'rest', how); }
    assert.equal(st.calls, 0, how);
    if (how === 'hidden') delete globalThis.document; else st[how] = false;
    now += 200; assert.notEqual(P.tick(), 'drive', `${how}: 돌아오자마자 한꺼번에 돌렸다`); now += 200; P.tick(); now += 200; P.tick();
    assert.ok(st.t <= .61, `${how}: 쉬는 동안 흐른 20초를 따라잡았다(${st.t})`);
  }
});

test('keepPulse: 무대가 끝나면 그만둔다', () => {
  let now = 0; const st = fakeStage(), P = keepPulse(st, { now: () => now, every: 1e9 }); clearInterval(P.timer);
  st.running = false; now += 5000; assert.equal(P.tick(), 'stop'); assert.equal(st.calls, 0);
});

test('retire: 끝난 판의 물건은 무엇을 시켜도 아무 일도 하지 않고, 그 일을 기다리던 흐름은 거기서 멈춘다', async () => {
  let said = 0; class UI { constructor() { this.root = { append() { said++; } }; this.reduced = false; } say() { said++; return Promise.resolve('next'); } sleep() { return Promise.resolve(); } }
  const ui = new UI(); retire(ui);
  ui.root.append('x'); ui.say('안녕'); ui.layer.querySelector('.a').classList.add('on'); ui.nothing.at.all(); new ui.Thing(); ui.reduced = true;
  assert.equal(said, 0, '끝난 판이 화면에 손을 댔다');
  let went = false; (async () => { await ui.say('…'); went = true; })(); (async () => { await ui.sleep(1); went = true; })(); (async () => { for (;;) { await ui.fade(true); went = true; } })();
  await wait(40); assert.equal(went, false, '끝난 판의 흐름이 이어졌다');
  assert.deepEqual([...ui.list], []); assert.equal(ui.count * 3 + 1, 1); assert.equal(`${ui.name}`.length >= 0, true); assert.equal(ui.items.length, 0);
  for (const x of ui.things) assert.fail(`끝난 판에 남은 것이 있다: ${x}`);
  assert.equal(await Promise.race([Promise.resolve(ui).then(() => 'ok'), wait(30).then(() => 'hang')]), 'ok', '잠재운 물건 자체를 기다리면 멈추지 않는다(물건은 값이다)');
});

test('retire: 이어 쓴 약속(.then.catch)과 글자로 바꾸기도 깨지지 않는다', async () => {
  class UI { sheet() { return Promise.resolve(1); } } const ui = new UI(); retire(ui); let went = false;
  assert.doesNotThrow(() => { ui.sheet().then(() => { went = true; }).catch(() => { went = true; }).finally(() => { went = true; }); }, '끝난 판의 일을 .then으로 이었더니 터졌다');
  (async () => { await ui.sheet().then(() => 1); went = true; })();
  await wait(40); assert.equal(went, false, '끝난 판의 흐름이 .then을 지나 이어졌다');
  assert.doesNotThrow(() => `${ui}` + (ui + 1) + (ui == 0) + `${VOID}`, '끝난 판의 물건을 글자로 바꾸다 터졌다');
});

test('keepPulse: 돌리는 사이 멈춤 창이 뜨거나 판이 끝나면 거기서 그친다. 돌아온 직후에는 자리를 비운 시간을 따라잡지 않는다', () => {
  let now = 0; const st = fakeStage(), P = keepPulse(st, { now: () => now, every: 1e9 }); clearInterval(P.timer);
  const frame = st.frame; let n = 0; st.frame = function (dt, raw) { if (++n === 3) this.paused = true; return frame.call(this, dt, raw); }; // 세 번째 걸음에서 멈춤 창이 뜬다
  st.frame(.016, 16); n = 0; now += 450; P.tick(); now += 200; assert.equal(P.tick(), 'drive'); assert.equal(n, 3, `멈춤 창이 뜬 뒤에도 ${n - 3}걸음을 더 돌렸다`);
  assert.equal(typeof P.stop, 'function'); P.stop();
});

test('retire: 남겨 둘 값은 남는다(무대의 running=false: 그림 부름과 시계가 이것을 보고 그만둔다)', () => {
  const st = { running: true, paused: true, frame() { throw new Error('끝난 무대가 돌았다'); }, tweens: { tick() { throw new Error('x'); } } };
  retire(st.tweens); retire(st, { running: false });
  assert.equal(st.running, false); assert.equal(st.running !== true, true); st.frame(.016, 16); st.tweens.tick(.016); st.resize(); st.paused = false;
  assert.equal(VOID.anything.at.all, VOID);
});

test('이 파일은 기기와 주소에 손대지 않는다', () => {
  const src = readFileSync(new URL('../game/pulse.js', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/localStorage|sessionStorage|indexedDB|document\.cookie|location\.|history\.|fetch\(|XMLHttpRequest|sendBeacon|caches\./.test(src));
});

test('나타나기를 그림 부름에만 맡긴 자리가 없다(화면을 띄우는 파일들)', () => {
  // 창·말풍선·카드·결과·알림이 뜨는 자리는 soon(그림 부름 또는 시계)으로 켠다. 그림 부름만 쓰면 끊긴 동안 안 보이는 가림막이 화면을 막는다
  for (const f of ['ui.js', 'draw.js', 'cards.js', 'result.js', 'share.js', 'note.js', 'journey.js']) {
    const src = readFileSync(new URL(`../game/${f}`, import.meta.url), 'utf8');
    const raw = [...src.matchAll(/requestAnimationFrame\(([^)]*)/g)].filter((m) => !/^go$/.test(m[1].trim()));
    assert.deepEqual(raw.map((m) => m[0]), [], `${f}: 그림 부름에만 기대는 자리`);
  }
});
