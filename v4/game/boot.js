// 가장 먼저 도는 작은 파일: 진행 상태를 보여 주며 나머지를 불러온다.
// 글꼴, 3D 묶음, 본체를 차례로 기다리지 않고 한꺼번에 받는다. 받을 모듈 이름은 index.html의 meta에 찍혀 있다(tests/preload_stamp.mjs).
// 이 파일은 화면 꾸밈(app.css)이 온 뒤에 돌므로, 기다리는 화면이 먼저 뜨고 그다음에 모듈을 받기 시작한다.
// 주소의 # 뒤(결과 엽서가 실려 오는 자리)는 여기서 가장 먼저, 읽기 전에 주소창에서 지운다. 주소를 고쳐 쓰는 곳은 이 파일의 take() 한 줄뿐이다.
import { tailOf, cleanHref, noteLike } from './hash.js';

/**
 * 주소의 # 뒤를 메모리로 옮기고 주소창에서 지운다 → { tail, erased }. erased는 지운 것을 다시 읽어 확인한 값이다.
 * 엽서 꼴(r로 시작)이면 물음표 뒤도 nogl·rm·nosw만 남긴다(시험용 값이나 꼬리표가 엽서를 연 창에 남지 않게). 새로 불러오지 않는다.
 */
function take() {
  if (!location.href.includes('#')) return { tail: '', erased: true };
  const tail = tailOf(location.href); let erased = false;
  try { history.replaceState(history.state, '', cleanHref(location.href, { strip: noteLike(tail) })); erased = !location.href.includes('#'); } catch (_) { /* 못 지우는 창(막아 둔 창)에서는 그대로 두고, 「지웠다」고 말하지 않는다 */ }
  return { tail, erased };
}
const framed = (() => { try { return top !== self; } catch (_) { return true; } })(); // 다른 문서 안에 끼워진 창: # 만 지우고 엽서는 띄우지 않는다
const first = take();

// 받은 엽서. 엽서 화면(note.js)은 엽서가 왔을 때만 받는다. 게임은 그 밑에서 계속 열리고, 첫 인사는 엽서를 덮을 때까지 기다린다(gate).
// 엽서 파일이 대답하지 않거나 덮개가 뜨지 못해도 게임은 시작한다: gate는 게임이 준비된 뒤 3초까지만 기다리고, 그 뒤에 온 처음 엽서는 버린다.
let noteMod = null, loading = null, showing = null, painter = null;
const notes = {
  busy: () => false, // 길을 걷는 중인가(main.js가 채운다)
  setPainter(fn) { painter = fn; if (noteMod) noteMod.setPainter(fn); }, // 동물 얼굴 그리는 함수(3D가 준비되면 main.js가 넘긴다)
  async gate() { const job = loading; if (job) { await Promise.race([job.done, new Promise((r) => setTimeout(r, 3000))]); job.late = true; } while (showing) await showing; },
};
function deliver({ tail, erased }) {
  if (framed || !noteLike(tail)) return;
  const job = { late: false, done: null };
  job.done = (async () => {
    try {
      const m = noteMod || await import('./note.js'); if (!noteMod) { noteMod = m; m.setPainter(painter); }
      if (job.late) return; // 기다리다 게임이 먼저 시작했다: 뒤늦게 덮지 않는다
      const shut = m.openNote(tail, { erased, busy: notes.busy() });
      if (shut) { const mine = shut.then(() => { if (showing === mine) showing = null; }); showing = mine; }
    } catch (_) { /* 엽서 화면을 받지 못했다: 엽서 없이 평소의 첫 화면으로 간다 */ }
    finally { if (loading === job) loading = null; }
  })();
  if (!noteMod) loading = job;
}
deliver(first);
// 게임이 이미 열린 창에서 엽서 링크를 눌렀을 때(새로 불러오지 않는다): 같은 차례로 지우고 띄운다
addEventListener('hashchange', () => deliver(take()));

const pre = (name) => { for (const f of ((document.querySelector(`meta[name=${name}]`) || {}).content || '').split(' ').filter(Boolean)) { const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = f; document.head.append(l); } };
pre('preload-main');
const fill = document.getElementById('ld-fill'), step = document.getElementById('ld-step'), bar = fill.parentElement;
// 기다리는 화면 아래의 권리 줄: 이름이 비어 있으면 아무것도 적지 않는다. 못 받아도 멈추지 않는다
import('./owner.js').then((m) => { const el = document.getElementById('ld-own'); if (el) el.textContent = m.ownerLine(); }).catch(() => {});
let shown = 0;
const set = (p, t) => { shown = Math.max(shown, p); fill.style.width = shown + '%'; bar.setAttribute('aria-valuenow', String(Math.round(shown))); if (t) step.textContent = t; };
// 물음표 뒤의 값. 엽서를 연 창에서는 주소창에서 뗀 것과 같게 nogl·rm·nosw만 읽는다(주소를 못 지운 창에서도 같다)
const q = new URLSearchParams(noteLike(first.tail) ? ((cleanHref(location.href, { strip: true }) || '').split('?')[1] || '') : location.search);
// 받은 파일 수만큼 막대를 민다. 느린 통신에서도 멈춘 것처럼 보이지 않게 한다
const LABEL = [[0, '글씨를 꺼내는 중'], [.3, '붓과 물감을 챙기는 중'], [.62, '마당을 쓰는 중']];
let got = 0, counting = true, need = 60;
const seen = (n) => { if (!counting) return; got += n; const k = Math.min(1, got / need); set(8 + 76 * k, LABEL.filter((l) => k >= l[0]).pop()[1]); };
try { new PerformanceObserver((l) => seen(l.getEntries().length)).observe({ type: 'resource', buffered: true }); } catch (_) { /* 셀 수 없는 브라우저에서는 단계마다 민다 */ }
const slow = setTimeout(() => { const p = document.createElement('p'); p.className = 'ld-slow'; p.textContent = '통신이 느리면 조금 더 걸립니다. 그대로 두면 열립니다.'; step.after(p); }, 7000);
const face = (font, ch = '가') => { try { return document.fonts.load(font, ch).catch(() => {}); } catch (_) { return Promise.resolve(); } }; // 글꼴을 못 받아도 멈추지 않는다(기기 글꼴로 보인다)
// 옛 파일과 새 파일이 섞여 열리지 않을 때 스스로 푸는 일(renew.js). 못 받아도 게임은 열린다.
// hold(): 새 판으로 바꾸고 새로 불러오는 중인가(그러면 시작하지 않는다). fail(): 열지 못했을 때 한 번 새로 불러와 볼 수 있는가. 받은 엽서를 보고 있으면 덮을 때까지 새로 불러오지 않는다(gate)
const ctl0 = (() => { try { return navigator.serviceWorker.controller; } catch (_) { return null; } })(); // 이 창을 처음 맡고 있던 서비스 워커(renew.js를 받는 사이에 바뀌었는지 견주어 본다)
const mend = import('./renew.js').then((m) => m.guard({ framed, nosw: q.get('nosw') === '1', was: ctl0, say: (t) => { counting = false; step.textContent = t; }, gate: () => notes.gate() })).catch(() => ({ hold: () => Promise.resolve(false), fail: () => Promise.resolve(false) }));
(async () => {
  try {
    set(8, '글씨를 꺼내는 중');
    let gl = false;
    if (q.get('nogl') !== '1') { try { const c = document.createElement('canvas'); gl = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (_) {} }
    if (!gl) LABEL[1][1] = '그림책을 펴는 중';
    // 3D 장면에만 쓰는 모듈은 3D가 되는 기기에서만 미리 받는다(목록은 index.html의 meta preload-3d)
    else pre('preload-3d');
    need = document.querySelectorAll('link[rel=modulepreload]').length + 4;
    // 첫 화면의 그림 속 글씨(달력·해시계)에 쓰는 굵은 글꼴과 한자만 기다린다. 4초가 지나면 기기 글꼴로 간다
    const fonts = Promise.race([Promise.all([face('700 20px "Bottari Serif"'), face('700 20px "Hanja Serif"', '甲')]), new Promise(r => setTimeout(r, 4000))]);
    const [m] = await Promise.all([import('./main.js'), gl ? import('../vendor/three-0.170.0.module.min.js') : null, fonts]);
    if (await (await mend).hold()) return; /* 새 판으로 바꾸고 새로 불러오는 중이다: 옛 파일과 섞인 채로 시작하지 않는다 */
    counting = false; set(86, '등불을 켜는 중');
    face('400 18px "Look Round"'); // 말풍선과 단추의 둥근 글꼴: 기다리지 않고 받기만 시작한다(오기 전에는 기기 글꼴로 보인다)
    await m.start({ gl, query: q, progress: set, notes });
    set(100, ''); clearTimeout(slow);
    if (window.__app && window.__app.mark) window.__app.mark('loaded');
    document.getElementById('loading').classList.add('out');
    setTimeout(() => document.getElementById('loading').remove(), 900);
    setTimeout(() => face('400 20px "Bottari Serif"'), 1500); // 우물과 풀이에서 쓰는 가는 글꼴은 첫 화면이 뜬 뒤에 받는다
  } catch (e) {
    clearTimeout(slow); counting = false;
    if (await (await mend).fail()) return; /* 옛 파일과 새 파일이 섞였을 수 있다: 사람이 손대지 않아도 한 번만 새로 불러온다(renew.js) */
    step.textContent = '문제가 생겨 열지 못했습니다. 새로 고쳐 주세요.';
    window.__bootError = String(e && e.stack || e);
  }
})();
