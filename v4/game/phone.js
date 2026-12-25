// 휴대폰에서 흔한 탈을 막는다: 글 칸에서 나온 뒤 밀려 있는 화면, 돌린 화면, 다른 앱에 다녀온 뒤 사라진 3D 그림,
// 뒤로 가기로 돌아온 화면, 멎은 소리. 여기서는 기기에 아무것도 남기지 않는다.
const FIELD = /^(INPUT|SELECT|TEXTAREA)$/;

export function guardPhone(app) {
  const st = app.stage || null;
  // 글 칸에서 나오면(자판이 내려가면) 밀려 올라간 화면을 제자리로 돌린다
  addEventListener('focusout', (e) => { if (!e.target || !FIELD.test(e.target.tagName || '')) return; setTimeout(() => { const a = document.activeElement; if (!a || !FIELD.test(a.tagName || '')) scrollTo(0, 0); }, 80); });
  // 화면을 돌리면 3D 그림도 다시 맞춘다(돌린 직후에는 크기가 늦게 잡히는 기기가 있어 몇 번 더 본다)
  const fit = () => { if (st && !app.dead) st.resize(); };
  addEventListener('orientationchange', () => { for (const ms of [60, 320, 800]) setTimeout(fit, ms); });
  // 소리: 다른 앱에 다녀오면 멎어 있다. 돌아왔을 때와 다음 손길에 다시 깨운다
  const wake = () => { const a = app.dead ? null : app.audio; if (a && a.on && a.ctx && a.ctx.state !== 'running') { try { const p = a.ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) { /* 못 깨우면 다음 손길에 다시 해 본다 */ } } };
  addEventListener('pointerdown', wake, { passive: true, capture: true });

  // 3D 그림: 기기가 그림판을 거두어 가면(다른 앱에 오래 다녀왔을 때) 먼저 저절로 돌아오기를 기다리고, 안 돌아오면 새 그림판을 깔아 잇는다
  let timer = 0, tries = 0, asking = false;
  const lostNow = () => { try { return st.renderer.getContext().isContextLost(); } catch (_) { return true; } };
  const repaint = () => { st.lost = false; st.applyTier(); st.resize(); st.applyMood(st.mood); };
  const giveUp = () => { // 새 그림판도 못 얻었다: 결과를 읽는 중이면 그대로 두고, 길 위라면 사정을 알리고 고르게 한다
    if (asking || document.querySelector('.res,.cards')) { tries = 0; return; } asking = true;
    app.ui.sheet((sh, close) => {
      sh.innerHTML = '<h3>그림이 멈췄습니다</h3><p class="d">다른 앱에 다녀오는 사이 이 기기가 3D 그림을 거두어 갔고, 다시 그리지 못했습니다. 새로 고치면 처음부터 다시 걷습니다. 지금까지 고른 길은 이 창에만 있어 함께 사라집니다.</p><div class="acts"><button type="button" class="btn sub" data-x="c">그대로 두기</button><button type="button" class="btn" data-x="r">새로 고침</button></div>';
      sh.querySelector('[data-x=c]').onclick = () => close(false); sh.querySelector('[data-x=r]').onclick = () => close(true);
    }).then((yes) => { asking = false; tries = 0; if (yes) { app.walking = false; location.reload(); } });
  };
  const revive = async () => {
    if (app.dead) return; if (!lostNow()) { repaint(); return; }
    const { THREE } = await import('./kit.js'); if (app.dead) return; if (!lostNow()) { repaint(); return; } /* 불러오는 사이 저절로 돌아왔거나 처음으로 돌아갔다 */
    const prev = st.renderer, old = prev.domElement, cv = document.createElement('canvas'); cv.className = 'stage2'; cv.setAttribute('aria-hidden', 'true');
    let r = null; try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); if (r.getContext().isContextLost()) throw new Error('lost'); } catch (_) { r = null; }
    if (!r) { if (++tries < 3) timer = setTimeout(() => { if (!document.hidden) revive(); }, 2500); else giveUp(); return; }
    r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.debug.onShaderError = () => { st.washBad = true; };
    // 처음 그림판은 손길을 받는 자리로 남기고(걸어 둔 손길 받이가 거기 있다) 보이지 않게만 한다. 새 그림판은 그 아래에 깐다
    st.canvas.before(cv); st.canvas.style.opacity = '0'; if (old !== st.canvas) old.remove();
    try { prev.dispose(); } catch (_) { /* 이미 사라진 그림판이라 치울 것이 없다 */ }
    if (st.pen) { try { st.pen.dispose(); } catch (_) { /* 위와 같다 */ } st.pen = null; } /* 선을 긋는 마지막 한 장은 옛 그림판에 묶여 있다. 비워 두면 다음 그림 때 새 그림판으로 다시 짓는다 */
    st.renderer = r; tries = 0; app.glRevived = (app.glRevived || 0) + 1; watch(cv); repaint();
  };
  const check = () => { clearTimeout(timer); if (!st || app.dead) return; /* 처음으로 돌아가 끝난 판은 새 판에 맡긴다 */ if (!lostNow()) { if (st.lost) repaint(); return; } st.lost = true; timer = setTimeout(() => { if (document.hidden) return; if (lostNow()) revive(); else repaint(); }, 1800); };
  function watch(cv) {
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (app.dead) return; st.lost = true; app.glLost = (app.glLost || 0) + 1; check(); });
    cv.addEventListener('webglcontextrestored', () => { clearTimeout(timer); if (!app.dead) repaint(); });
  }
  if (st) watch(st.canvas);

  // 다른 앱이나 다른 쪽에 다녀왔을 때
  const back = () => { if (app.dead) return; fit(); wake(); check(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) back(); });
  addEventListener('pageshow', (e) => { if (!e.persisted) return; app.cameBack = (app.cameBack || 0) + 1; back(); }); // 뒤로 가기로 돌아오면 멈춰 있던 화면이 그대로 깨어난다
}
