// 끊겨도 이어지게, 끝난 판은 다시 깨어나지 않게.
// 1) 그림을 그리라는 부름(requestAnimationFrame)은 화면이 가려지거나 다른 앱에 다녀오는 사이 끊길 수 있다. 움직임과 나타나기를 그 부름에만 맡기면 단계가 멈춘 것처럼 보인다.
//    그래서 시계로도 지킨다: soon은 「다음 그림 때」를 시계로 받쳐 주고, keepPulse는 그림 부름이 끊긴 동안 무대의 시간을 대신 흘려보낸다.
// 2) 「처음으로 돌아가기」는 창을 새로 열지 않는다. 옛 판의 무대와 화면은 retire로 잠재워, 기다리던 손길이나 시계가 뒤늦게 와도 새 판에 손대지 못하게 한다.
// 여기서는 기기에 아무것도 남기지 않는다. 모두 이 창의 메모리에서만 일어난다.

/** 다음 그림 때 한 번 부른다. 그림 부름이 끊겨 있으면 ms 뒤에 시계가 대신 부른다(먼저 온 쪽이 한 번만) */
export function soon(fn, ms = 120) {
  let done = false, tm = 0; const go = () => { if (done) return; done = true; clearTimeout(tm); fn(); };
  tm = setTimeout(go, ms); requestAnimationFrame(go);
}

/** 무대의 움직임을 시계로 지킨다. 화면은 보이는데 그림 부름만 gap(ms) 넘게 끊기면, 그동안 흐른 시간을 0.05초씩 나눠 대신 돌린다.
 *  긴 일 뒤에 잠깐 늦은 것과 가르려고 한 번 더 지켜본 뒤에 나선다. 그림 부름이 돌아오면 물러난다. 멈춤 창·그림판을 잃은 때·화면이 안 보일 때는 돌리지 않는다. */
export function keepPulse(stage, { gap = 400, every = 200, now = () => performance.now() } = {}) {
  const proto = stage.frame; let last = now(), mark = -1, driving = false, byClock = false; const P = { drives: 0 };
  stage.frame = function (dt, raw) { if (!driving) byClock = false; last = now(); const r = proto.call(this, dt, raw); last = now(); return r; };
  const idleNow = () => stage.running === true && !stage.paused && !stage.lost && !(typeof document !== 'undefined' && document.hidden);
  const back = () => { last = now(); mark = -1; byClock = false; }; // 다른 앱에 다녀온 사이(시계마저 멈춘 기기) 흐른 시간은 따라잡지 않는다
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', back);
  P.stop = () => { clearInterval(P.timer); if (typeof document !== 'undefined' && document.removeEventListener) document.removeEventListener('visibilitychange', back); };
  P.tick = () => {
    if (stage.running !== true) return 'stop';
    if (stage.paused || stage.lost || (typeof document !== 'undefined' && document.hidden)) { mark = -1; last = now(); byClock = false; return 'rest'; } // 쉬는 동안 흐른 시간은 따라잡지 않는다
    const idle = now() - last;
    if (!byClock) { if (idle < gap) { mark = -1; return 'ok'; } if (mark !== last) { mark = last; return 'watch'; } } else if (idle < 30) return 'ok';
    let left = Math.min(.5, idle / 1000); driving = true; byClock = true; P.drives++;
    try { while (left > .001 && idleNow()) { const dt = Math.min(.05, left); stage.frame(dt, 0); left -= dt; } } finally { driving = false; } // 돌리는 사이 멈춤 창이 뜨거나 판이 끝나면 거기서 그친다
    return 'drive';
  };
  P.timer = setInterval(() => { if (P.tick() === 'stop') P.stop(); }, every);
  return P;
}

// ---------- 끝난 판 잠재우기 ----------
// 아무 일도 하지 않고 아무것도 돌려주지 않는 것. 무엇을 읽어도, 불러도 자기 자신이고, 기다리면(await) 끝나지 않는다.
const never = () => new Promise(() => {}); // .then(…).catch(…)로 이어 쓴 자리도 깨지지 않고, 끝나지 않는 약속을 받는다
export const VOID = new Proxy(function () {}, {
  get: (t, k) => (k === 'then' ? never : k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : typeof k === 'symbol' ? undefined : k === 'length' ? 0 : VOID),
  apply: () => VOID, construct: () => VOID, set: () => true, deleteProperty: () => true, has: () => false,
});
const GONE = new Proxy({}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' || typeof k === 'symbol' ? undefined : VOID), set: () => true });
/** 끝난 판의 물건(화면 도구, 무대)을 잠재운다: 가진 것은 모두 비우고, 어떤 일을 시켜도 아무 일도 일어나지 않으며, 그 일을 기다리던 흐름은 거기서 멈춘다. keep은 남겨 둘 값 */
export function retire(o, keep = {}) {
  if (!o || (typeof o !== 'object' && typeof o !== 'function') || o === VOID) return;
  for (const k of Object.keys(o)) { try { o[k] = VOID; } catch (_) { /* 얼린 값은 그대로 둔다 */ } }
  try { Object.assign(o, keep); Object.setPrototypeOf(o, GONE); } catch (_) { /* 바꿀 수 없는 것은 비운 것으로 충분하다 */ }
}
