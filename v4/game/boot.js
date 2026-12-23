// 가장 먼저 도는 작은 파일: 진행 상태를 보여 주며 나머지를 불러온다.
const fill = document.getElementById('ld-fill'), step = document.getElementById('ld-step'), bar = fill.parentElement;
const set = (p, t) => { fill.style.width = p + '%'; bar.setAttribute('aria-valuenow', String(p)); if (t) step.textContent = t; };
const q = new URLSearchParams(location.search);
(async () => {
  try {
    set(8, '글씨를 꺼내는 중');
    await Promise.race([Promise.all([document.fonts.load('700 20px "Nanum Myeongjo Sub"', '가'), document.fonts.load('400 20px "Nanum Myeongjo Sub"', '가'), document.fonts.load('700 20px "Hanja Serif"', '甲')]), new Promise(r => setTimeout(r, 4000))]);
    let gl = false;
    if (q.get('nogl') !== '1') { try { const c = document.createElement('canvas'); gl = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (_) {} }
    set(30, gl ? '붓과 물감을 챙기는 중' : '그림책을 펴는 중');
    if (gl) await import('../vendor/three-0.170.0.module.min.js');
    set(62, '마당을 쓰는 중');
    const m = await import('./main.js');
    set(86, '등불을 켜는 중');
    await m.start({ gl, query: q, progress: set });
    set(100, '');
    if (window.__app && window.__app.mark) window.__app.mark('loaded');
    document.getElementById('loading').classList.add('out');
    setTimeout(() => document.getElementById('loading').remove(), 900);
  } catch (e) {
    step.textContent = '문제가 생겨 열지 못했습니다. 새로 고쳐 주세요.';
    window.__bootError = String(e && e.stack || e);
  }
})();
