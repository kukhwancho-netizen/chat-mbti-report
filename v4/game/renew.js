// 옛 파일과 새 파일이 섞여 열리지 않을 때, 사람이 손대지 않아도 한 번 새로 불러와 푼다. boot.js가 가장 먼저 부른다.
//
// 왜 섞이나: 서버가 「얼마 동안은 다시 묻지 말라」고 일러 주지 않으면 브라우저는 파일마다 제 어림으로 옛것을 다시 쓴다(고친 지 오래된 파일일수록 오래).
// 옛 세대의 서비스 워커는 그 옛것을 그대로 건넸다. 그래서 새 판을 올린 뒤 처음 열면 어떤 파일은 옛것, 어떤 파일은 새것이 와서 「문제가 생겨 열지 못했습니다」가 떴다.
// 지금 세대의 서비스 워커(sw.js)는 파일을 받을 때마다 서버에 바뀌었는지 묻는다. 그러니 새 서비스 워커가 이 창을 맡게 한 뒤 한 번 새로 불러오면 풀린다.
//
// 되풀이하지 않는 까닭(기기에도 주소에도 적어 두지 않는다):
// - 새로 불러오는 때는 「이 창을 맡은 서비스 워커가 바뀐 때」와 「옛 세대에서 갈아탄다는 인사를 받은 때」다. 그 일은 판마다 한 번만 일어난다.
//   (본체를 시작한 뒤에는 그런 일이 있어도 새로 불러오지 않는다: 걷던 길이 사라지지 않게)
// - 그런 일이 없는데 열지 못했으면, 이번에 열린 것이 「새로 불러온 것」이 아닐 때만(브라우저가 알려 주는 값이다) 게임 파일을 서버에 하나씩 다시 물어
//   브라우저에 남은 옛것을 새것으로 바꾼 뒤 한 번 새로 불러온다(그냥 새로 불러오기만 하면 브라우저가 속 파일은 옛것을 그대로 쓰는 일이 있다).
//   새로 불러온 뒤에도 안 열리면 알림을 남기고 멈춘다. 서비스 워커를 못 쓰는 창(앱 안 브라우저 등)도 이 길로 풀린다.
// 받은 엽서를 보고 있는 창은 엽서를 덮을 때까지 새로 불러오지 않는다(엽서는 주소에서 지워 메모리에만 있어, 새로 불러오면 사라진다).
// 이 파일은 서버로 무엇도 보내지 않는다(아래 fresh()의 두 줄은 게임 파일을 받아 오기만 한다: 보내는 글·꼬리표·몸통이 없다). 화면의 값·주소·엽서를 읽지 않는다.
const NAV = (() => { try { return performance.getEntriesByType('navigation')[0].type; } catch (_) { return 'reload'; } })();
const CAP = 30000;  // 파일을 다시 묻는 데 쓰는 시간의 한도
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('late')), ms))]); // 답이 오지 않는 통신에서 끝없이 기다리지 않는다
/** 게임 파일을 모두 서버에 다시 묻는다(바뀌지 않은 것은 서버가 「그대로」라고만 답한다). 목록은 sw.js에 적힌 것을 읽는다. → 다 물었는가 */
async function fresh() {
  const res = await fetch('sw.js', { cache: 'no-cache' }); if (!res.ok) return false;
  const m = (await res.text()).match(/const FILES = \[([\s\S]*?)\];/); if (!m) return false;
  const list = [...m[1].matchAll(/'([^'?#:]+)'/g)].map((x) => x[1]).filter((f) => !f.startsWith('/') && !f.includes('..'));
  await Promise.race([Promise.all(list.map((f) => fetch(f, { cache: 'no-cache' }).then((r) => r.arrayBuffer()).catch(() => null))), new Promise((r) => setTimeout(r, CAP))]);
  return true;
}
const WAIT = 25000; // 새 서비스 워커가 파일을 다 받아 자리를 잡을 때까지 기다리는 시간. 넘으면 기다리지 않고 그대로 간다

/**
 * framed: 다른 문서에 끼워진 창인가. nosw: 주소에 nosw=1을 붙여 서비스 워커를 끈 창인가. 둘 다 서비스 워커를 쓰지 않는다.
 * say(글): 기다리는 화면의 한 줄을 바꾼다. gate(): 받은 엽서를 덮을 때까지 기다리는 약속(엽서가 없으면 곧바로 풀린다).
 * was: boot.js가 맨 처음 본, 이 창을 맡은 서비스 워커(없었으면 null). 이 파일을 받는 사이에 바뀐 것을 놓치지 않으려고 받는다.
 * → { hold(): Promise<boolean>(본체를 시작하기 직전에 부른다. 새 판으로 바꾸고 새로 불러오는 중이면 true: 시작하지 않는다),
 *     fail(): Promise<boolean>(열지 못했을 때 부른다. 새로 불러오면 true, 더 할 수 있는 것이 없으면 false) }
 */
export function guard({ framed = false, nosw = false, say = () => {}, gate = () => Promise.resolve(), was = null } = {}) {
  let SW = null; try { SW = !framed && !nosw && navigator.serviceWorker ? navigator.serviceWorker : null; } catch (_) { SW = null; }
  // changed: 이 창을 맡은 서비스 워커가 바뀌었다. moved: 옛 세대에서 갈아탄다는 인사를 받았다(이 창이 받은 파일에 옛것이 섞였을 수 있다)
  let failed = false, going = false, changed = false, moved = false, tell = null; const turned = new Promise((r) => { tell = r; });
  const go = () => { if (!going) { going = true; Promise.resolve().then(gate).catch(() => {}).then(() => location.reload()); } return true; };
  const turn = (hello) => { changed = true; if (hello) moved = true; tell(); if (failed) go(); };
  // 새 서비스 워커가 자리를 잡을 때까지 기다린다 → 잡았는가. 깔다가 그만두었거나 너무 오래 걸리면 기다리지 않는다
  const coming = (reg) => !!reg && !!(reg.installing || reg.waiting || (reg.active && reg.active.state === 'activating' && reg.active !== SW.controller)); // 새 서비스 워커가 오는 중인가(받는 중·기다리는 중·자리 잡는 중). 이미 이 창을 맡은 것이면 기다릴 「바뀜」이 없다
  const taken = (reg) => new Promise((res) => {
    if (changed) return res(true); const t = setTimeout(() => res(false), WAIT); turned.then(() => { clearTimeout(t); res(true); });
    const w = reg && (reg.installing || reg.waiting); if (w) w.addEventListener('statechange', () => { if (w.state === 'redundant') { clearTimeout(t); res(changed); } });
  });
  if (SW) {
    // 옛 세대에서 갈아타는 서비스 워커의 인사: 「이 화면은 스스로 맞춘다」고 답한다(답이 없는 옛 화면은 서비스 워커가 한 번 새로 불러온다: sw.js)
    SW.addEventListener('message', (e) => { if (e.data && e.data.hello && e.ports && e.ports[0]) { e.ports[0].postMessage({ here: 1 }); turn(true); } });
    SW.addEventListener('controllerchange', () => turn(!!was)); /* 처음 까는 창(was 없음)은 받은 파일이 모두 새것이라 그대로 간다. 맡은 것이 있던 창에서 바뀌었으면 옛 파일이 섞였을 수 있으니, 시작하기 전이면 새로 불러온다 */
    try { SW.startMessages(); } catch (_) { /* 옛 브라우저 */ }
    // 이 파일을 받는 사이에 맡은 서비스 워커가 이미 바뀌었다(그 알림과 인사는 놓쳤다): 그때까지 받은 파일에 옛것이 섞였을 수 있으니 갈아탄 것으로 본다
    try { if (was && SW.controller !== was) turn(true); } catch (_) { /* 알 수 없으면 그대로 간다 */ }
  }
  // 이 창을 맡은 서비스 워커에게 세대를 묻는다. 지금 세대는 fresh를 함께 답하고, 옛 세대는 목록만 답한다. 답이 없으면 모르는 것으로 두고 그대로 간다
  const ask = (ctl) => new Promise((res) => { const h = (e) => { if (e.data && e.data.files) { SW.removeEventListener('message', h); res(e.data); } }; SW.addEventListener('message', h); try { ctl.postMessage('files'); } catch (_) { res(null); } setTimeout(() => res(null), 2000); });
  const old = (async () => {
    const ctl = SW && SW.controller; if (!ctl) return false;
    const got = await ask(ctl); if (changed) return go(); // 묻는 사이에 바뀌었다
    if (!got || got.fresh) return false;
    say('새 판으로 바꾸는 중');
    const reg = await within(SW.register('sw.js'), CAP / 3); await within(reg.update(), CAP / 3).catch(() => {}); if (changed) return go();
    if (!coming(reg)) return false; // 서버에 새 서비스 워커가 아직 없다: 그대로 가고, 열지 못하면 fail()이 파일을 다시 물어 맞춘다
    return (await taken(reg)) ? go() : false;
  })().catch(() => false);
  const hold = async () => (await old) || going || (moved ? go() : false);
  async function fail() {
    if (await old || going) return true;
    if (changed) return go(); // 여는 사이에 서비스 워커가 바뀌었다: 그 바람에 섞였을 수 있다
    if (SW) {
      try {
        const reg = await within(SW.register('sw.js'), CAP / 3); await within(reg.update(), CAP / 3).catch(() => {}); if (changed) return go();
        if (coming(reg)) { say('새 판을 다시 받는 중'); if (await taken(reg)) return go(); } // 새 서비스 워커가 오는 중이다: 자리를 잡으면 새로 불러온다
      } catch (_) { /* 인터넷이 끊겼거나 서비스 워커를 막아 둔 창 */ }
    }
    if (NAV !== 'reload' && navigator.onLine !== false) { // 바뀐 것이 없는데 열지 못했다: 한 번만 파일을 다시 물어 맞추고 새로 불러온다
      say('새 판을 다시 받는 중'); try { await within(fresh(), CAP + CAP / 3); } catch (_) { /* 못 물었어도 한 번은 새로 불러와 본다 */ }
      return go();
    }
    failed = true; return false; // 더 할 수 있는 것이 없다: 알림을 남긴다. 나중에 서비스 워커가 바뀌면 그때 한 번 새로 불러온다
  }
  return { hold, fail };
}
