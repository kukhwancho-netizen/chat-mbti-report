// 가장 먼저 도는 작은 파일: 진행 상태를 보여 주며 나머지를 불러온다.
// 글꼴, 3D 묶음, 본체를 차례로 기다리지 않고 한꺼번에 받는다. 받을 모듈 이름은 index.html의 meta에 찍혀 있다(tests/preload_stamp.mjs).
// 이 파일은 화면 꾸밈(app.css)이 온 뒤에 돌므로, 기다리는 화면이 먼저 뜨고 그다음에 모듈을 받기 시작한다.
const pre = (name) => { for (const f of ((document.querySelector(`meta[name=${name}]`) || {}).content || '').split(' ').filter(Boolean)) { const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = f; document.head.append(l); } };
pre('preload-main');
const fill = document.getElementById('ld-fill'), step = document.getElementById('ld-step'), bar = fill.parentElement;
let shown = 0;
const set = (p, t) => { shown = Math.max(shown, p); fill.style.width = shown + '%'; bar.setAttribute('aria-valuenow', String(Math.round(shown))); if (t) step.textContent = t; };
const q = new URLSearchParams(location.search);
// 받은 파일 수만큼 막대를 민다. 느린 통신에서도 멈춘 것처럼 보이지 않게 한다
const LABEL = [[0, '글씨를 꺼내는 중'], [.3, '붓과 물감을 챙기는 중'], [.62, '마당을 쓰는 중']];
let got = 0, counting = true, need = 60;
const seen = (n) => { if (!counting) return; got += n; const k = Math.min(1, got / need); set(8 + 76 * k, LABEL.filter((l) => k >= l[0]).pop()[1]); };
try { new PerformanceObserver((l) => seen(l.getEntries().length)).observe({ type: 'resource', buffered: true }); } catch (_) { /* 셀 수 없는 브라우저에서는 단계마다 민다 */ }
const slow = setTimeout(() => { const p = document.createElement('p'); p.className = 'ld-slow'; p.textContent = '통신이 느리면 조금 더 걸립니다. 그대로 두면 열립니다.'; step.after(p); }, 7000);
const face = (font, ch = '가') => { try { return document.fonts.load(font, ch).catch(() => {}); } catch (_) { return Promise.resolve(); } }; // 글꼴을 못 받아도 멈추지 않는다(기기 글꼴로 보인다)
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
    const fonts = Promise.race([Promise.all([face('700 20px "Nanum Myeongjo Sub"'), face('700 20px "Hanja Serif"', '甲')]), new Promise(r => setTimeout(r, 4000))]);
    const [m] = await Promise.all([import('./main.js'), gl ? import('../vendor/three-0.170.0.module.min.js') : null, fonts]);
    counting = false; set(86, '등불을 켜는 중');
    face('400 18px "Look Round"'); // 말풍선과 단추의 둥근 글꼴: 기다리지 않고 받기만 시작한다(오기 전에는 기기 글꼴로 보인다)
    await m.start({ gl, query: q, progress: set });
    set(100, ''); clearTimeout(slow);
    if (window.__app && window.__app.mark) window.__app.mark('loaded');
    document.getElementById('loading').classList.add('out');
    setTimeout(() => document.getElementById('loading').remove(), 900);
    setTimeout(() => face('400 20px "Nanum Myeongjo Sub"'), 1500); // 우물과 풀이에서 쓰는 가는 글꼴은 첫 화면이 뜬 뒤에 받는다
  } catch (e) {
    clearTimeout(slow); counting = false;
    step.textContent = '문제가 생겨 열지 못했습니다. 새로 고쳐 주세요.';
    window.__bootError = String(e && e.stack || e);
  }
})();
