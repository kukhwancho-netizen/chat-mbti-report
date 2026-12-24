// 옛 파일과 새 파일이 섞여 열리지 않을 때, 사람이 손대지 않아도 한 번 새로 불러와 푼다. boot.js가 가장 먼저 부른다.
//
// 왜 섞이나: 서버가 「얼마 동안은 다시 묻지 말라」고 일러 주지 않으면 브라우저는 파일마다 제 어림으로 옛것을 다시 쓴다(고친 지 오래된 파일일수록 오래).
// 옛 세대의 서비스 워커는 그 옛것을 그대로 건넸다. 그래서 새 판을 올린 뒤 처음 열면 어떤 파일은 옛것, 어떤 파일은 새것이 와서 「문제가 생겨 열지 못했습니다」가 떴다.
// 지금 세대의 서비스 워커(sw.js)는 파일을 받을 때마다 서버에 바뀌었는지 묻는다. 그러니 푸는 길은 하나다: 새 서비스 워커가 이 창을 맡게 한 뒤 한 번 새로 불러온다.
//
// 되풀이하지 않는 까닭(기기에도 주소에도 적어 두지 않는다):
// - 새로 불러오는 때는 「이 창을 맡은 서비스 워커가 바뀐 때」뿐이다. 그 일은 판마다 한 번만 일어난다. 새로 불러온 뒤에도 안 열리면 바뀔 것이 없으므로 알림을 남기고 멈춘다.
// - 서비스 워커를 못 쓰는 창(앱 안 브라우저 등)에서는 이번에 열린 것이 「새로 불러온 것」이 아닐 때만, 게임 파일을 서버에 하나씩 다시 물어 브라우저에 남은 옛것을 새것으로 바꾼 뒤 한 번 새로 불러온다
//   (새로 불러왔는지는 브라우저가 알려 주는 값이다. 그냥 새로 불러오기만 하면 브라우저가 속 파일은 옛것을 그대로 쓰는 일이 있다).
// 이 파일은 서버로 무엇도 보내지 않는다(아래 fresh()의 두 줄은 게임 파일을 받아 오기만 한다: 보내는 글·꼬리표·몸통이 없다). 화면의 값·주소·엽서를 읽지 않는다.
const NAV = (() => { try { return performance.getEntriesByType('navigation')[0].type; } catch (_) { return 'reload'; } })();
const CAP = 30000;  // 파일을 다시 묻는 데 쓰는 시간의 한도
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
 * framed: 다른 문서에 끼워진 창인가. nosw: 주소에 nosw=1을 붙여 서비스 워커를 끈 창인가. 둘 다 서비스 워커를 깔지 않는다. say(글): 기다리는 화면의 한 줄을 바꾼다.
 * → { old: Promise<boolean>(옛 세대가 맡은 창이라 새 판으로 바꾸고 새로 불러오는 중이면 true), fail(): Promise<boolean>(열지 못했을 때 부른다. 새로 불러오면 true, 더 할 수 있는 것이 없으면 false) }
 */
export function guard({ framed = false, nosw = false, say = () => {} } = {}) {
  let SW = null; try { SW = !framed && !nosw && navigator.serviceWorker ? navigator.serviceWorker : null; } catch (_) { SW = null; }
  let failed = false, going = false, changed = false;
  const go = () => { if (!going) { going = true; location.reload(); } return true; };
  const taken = () => new Promise((res) => { if (changed) return res(true); const t = setTimeout(() => res(false), WAIT); SW.addEventListener('controllerchange', () => { clearTimeout(t); res(true); }, { once: true }); });
  if (SW) {
    // 새로 자리 잡은 서비스 워커의 인사에는 「이 화면은 스스로 맞춘다」고 답한다(답이 없는 옛 화면은 서비스 워커가 한 번 새로 불러온다: sw.js)
    SW.addEventListener('message', (e) => { if (e.data && e.data.hello && e.ports && e.ports[0]) e.ports[0].postMessage({ here: 1 }); });
    // 열지 못하고 멈춰 있는데 서비스 워커가 바뀌었다: 이제 새 파일만 온다. 한 번 새로 불러온다
    SW.addEventListener('controllerchange', () => { changed = true; if (failed) go(); });
    try { SW.startMessages(); } catch (_) { /* 옛 브라우저 */ }
  }
  // 이 창을 맡은 서비스 워커에게 세대를 묻는다. 지금 세대는 fresh를 함께 답하고, 옛 세대는 목록만 답한다. 답이 없으면 모르는 것으로 두고 그대로 간다
  const ask = (ctl) => new Promise((res) => { const h = (e) => { if (e.data && e.data.files) { SW.removeEventListener('message', h); res(e.data); } }; SW.addEventListener('message', h); try { ctl.postMessage('files'); } catch (_) { res(null); } setTimeout(() => res(null), 2000); });
  const old = (async () => {
    const ctl = SW && SW.controller; if (!ctl) return false;
    const got = await ask(ctl); if (!got || got.fresh) return false;
    say('새 판으로 바꾸는 중');
    await SW.register('sw.js'); if (!(await taken())) return false;
    return go();
  })().catch(() => false);
  async function fail() {
    if (await old || going) return true;
    if (!SW) { // 서비스 워커가 없는 창: 한 번만 파일을 다시 물어 맞추고 새로 불러온다
      if (NAV === 'reload' || navigator.onLine === false) return false;
      say('새 판을 다시 받는 중'); try { if (!(await fresh())) return false; } catch (_) { return false; }
      return go();
    }
    if (changed) return go(); // 여는 사이에 서비스 워커가 바뀌었다: 그 바람에 섞였을 수 있다
    try {
      const reg = await SW.register('sw.js'); await reg.update().catch(() => {});
      if (reg.installing || reg.waiting) { say('새 판을 다시 받는 중'); if (await taken()) return go(); } // 새 서비스 워커가 오는 중이다: 자리를 잡으면 새로 불러온다
    } catch (_) { /* 인터넷이 끊겼거나 서비스 워커를 막아 둔 창 */ }
    failed = true; return false; // 더 바뀔 것이 없다: 알림을 남긴다. 나중에 서비스 워커가 바뀌면 그때 한 번 새로 불러온다
  }
  return { old, fail };
}
