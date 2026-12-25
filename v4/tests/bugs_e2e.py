"""다른 기기에서 사람이 해 본 시험에서 나온 지적의 되풀이 시험.

game_e2e.py가 부른다(혼자서는 돌지 않는다):
  python3 v4/tests/game_e2e.py --only sheets   # 창을 열고 닫는 모든 길 뒤에 아래 화면이 눌리는가
  python3 v4/tests/game_e2e.py --only pulse    # 그림 부름이 끊겨도 단계가 이어지는가(시계로 지킨다)
  python3 v4/tests/game_e2e.py --only home     # 「처음으로 돌아가기」 뒤에도 고른 그림이 남는가(창을 새로 열지 않는다, 기기에는 남기지 않는다)
  python3 v4/tests/game_e2e.py --only taps     # 누르는 자리가 겹치지 않고, 손에 든 두루마리·해시계·지도가 단추에 깔리지 않는가(390x844, 360x640)
  python3 v4/tests/game_e2e.py --only twice    # 결과의 카드 한 장, 풀이 한 갈래 안에서 같은 글이 두 번 나오지 않는가
  python3 v4/tests/game_e2e.py --only first30  # 처음 30초: 넘기는 법은 첫 말풍선에만, 안 남긴다는 줄은 태어난 때를 묻는 내내, 윤달 단추는 음력일 때만
  python3 v4/tests/game_e2e.py --only narrow   # 아주 좁은 화면(320x568, 300x650: 화면을 키워 보는 휴대폰)에서 동물·이름·길 고르는 단추가 넘치거나 겹치지 않는가
--engine webkit을 붙이면 아이폰 사파리와 같은 엔진으로 본다.
G는 game_e2e 모듈(Run, PROBE, STORES …), br은 열어 둔 브라우저, base는 임시 서버 주소, a는 명령줄 값.
"""
import json, time

# 그림 부름(requestAnimationFrame)을 끊는다: 부른 것은 쌓아만 두고, 풀 때 한꺼번에 돌려준다. 시계(setTimeout)는 그대로 간다.
FREEZE = "(() => { if (window.__thaw) return; const real = window.requestAnimationFrame.bind(window), q = []; window.requestAnimationFrame = (f) => { q.push(f); return 0; }; window.__thaw = () => { window.requestAnimationFrame = real; for (const f of q.splice(0)) real(f); window.__thaw = null; }; })()"
THAW = "(() => { if (window.__thaw) window.__thaw(); })()"
SHEET = "(() => { const s = document.querySelector('.sheet'), b = document.querySelector('.sheet-bg'); if (!s && !b) return null; const r = s ? s.getBoundingClientRect() : { top: 9999 }; return { on: !!s && s.classList.contains('on'), top: Math.round(r.top), seen: !!s && r.top < innerHeight - 120 && +getComputedStyle(s).opacity > .9, bg: b ? +getComputedStyle(b).opacity : 0 }; })()"
CHIP = "(t) => { const e = [...document.querySelectorAll('.bar .chip')].find(e => e.textContent.trim() === t); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, pressed: e.getAttribute('aria-pressed') }; }"
LOOK = "['line', 'wash', 'night'].filter(k => document.documentElement.classList.contains('ink-' + k))"


def _open(G, r, to='time'):
    """첫 화면에서 태어난 날(date)이나 시각(time)을 묻는 데까지 간다."""
    pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
    r.until(lambda p: '이날이에요' in p['go'], timeout=60); time.sleep(.8)
    if to == 'date': return
    r.click_text('이날이에요'); r.until(lambda p: '이때요' in p['go'], advance=False, timeout=20); time.sleep(.9)


def _tap(pg, x, y):
    if pg.context.browser.browser_type.name == 'chromium' or True:
        try: pg.touchscreen.tap(x, y); return
        except Exception: pass
    pg.mouse.click(x, y)


def _toggles(pg, text='시각을 모른다'):
    """아래 화면의 단추를 손가락으로 눌러 본다: 눌린 표시가 바뀌면 True. 본 뒤에는 처음 상태로 되돌린다."""
    c = pg.evaluate(CHIP, text); assert c, f'단추가 없다: {text}'
    _tap(pg, c['x'], c['y']); time.sleep(.3); d = pg.evaluate(CHIP, text); ok = bool(d) and d['pressed'] != c['pressed']
    if ok: _tap(pg, d['x'], d['y']); time.sleep(.3)
    return ok


def _gone(pg, limit=1.6):
    t0 = time.time()
    while time.time() - t0 < limit:
        if not pg.evaluate("!!document.querySelector('.sheet-bg, .sheet')"): return round(time.time() - t0, 2)
        time.sleep(.03)
    return None


def sheets(G, br, base, a):
    """창을 열고 닫는 모든 길: 닫힌 뒤에는 가림막이 남지 않고, 아래 화면(단추와 3D 그림)이 손가락에 답한다. 그림 부름이 끊긴 화면에서도 창은 뜨고 닫힌다."""
    rep = {}; r = G.Run(br, base, 'sheets', (390, 844), 'q=high&nosw=1&plan=first', a.shots); pg = r.pg; vw, vh = 390, 844
    _open(G, r, 'date')
    # ① 태어난 날: 창을 닫은 뒤 두루마리가 손가락에 밀린다(창이 3D 그림 쪽 손길을 막은 채 남지 않는다)
    for path in ('닫기', '바깥', 'Esc'):
        r.click_text('숫자로 넣기', '.bar .chip'); pg.wait_for_selector('.sheet.on', timeout=3000); time.sleep(.4)
        if path == '닫기': r.click_text('닫기', '.sheet .btn')
        elif path == '바깥': _tap(pg, vw / 2, 50)
        else: pg.keyboard.press('Escape')
        g = _gone(pg); assert g is not None, f'날짜 창을 {path}(으)로 닫았는데 가림막이 남았다: {pg.evaluate(SHEET)}'
        pr = pg.evaluate("__app.intake.scrollProbe()"); y0 = pg.evaluate('__app.answers.year'); pt = pr['cols'][0]['mid']
        pg.mouse.move(pt[0], pt[1]); pg.mouse.down()
        for i in range(1, 7): pg.mouse.move(pt[0], pt[1] + pr['px'] * i / 6); time.sleep(.03)
        time.sleep(.25); pg.mouse.up(); time.sleep(.7)
        y1 = pg.evaluate('__app.answers.year'); assert y1 == y0 - 1, f'날짜 창을 {path}(으)로 닫은 뒤 두루마리가 밀리지 않는다 {y0} → {y1}'
        rep['date ' + path] = g
    r.click_text('이날이에요'); r.until(lambda p: '이때요' in p['go'], advance=False, timeout=20); time.sleep(.9)
    # ② 태어난 시각: 닫는 길 다섯(닫기, 바깥 누르기, Esc, 모름, 넣기)
    for turn, path in enumerate(('닫기', '바깥', 'Esc', '모름', '넣기')):
        r.click_text('숫자로 넣기', '.bar .chip'); pg.wait_for_selector('.sheet.on', timeout=3000); time.sleep(.4)
        if path == '닫기': r.click_text('닫기', '.sheet .btn')
        elif path == '바깥': _tap(pg, vw / 2, 50)
        elif path == 'Esc': pg.keyboard.press('Escape')
        elif path == '모름': r.click_text('모름', '.sheet .btn')
        else: pg.fill('#kp-h', '7'); pg.fill('#kp-mi', '40'); r.click_text('넣기', '.sheet .btn')
        g = _gone(pg); assert g is not None, f'시각 창을 {path}(으)로 닫았는데 가림막이 남았다: {pg.evaluate(SHEET)}'
        if path == '모름':
            assert pg.evaluate('__app.answers.timeUnknown') is True and '시각 모름' in pg.inner_text('.bubble'), '모름을 눌렀는데 시각 모름이 되지 않았다'
            c = pg.evaluate(CHIP, '시각을 모른다'); assert c['pressed'] == 'true'; _tap(pg, c['x'], c['y']); time.sleep(.4); assert pg.evaluate('__app.answers.timeUnknown') is False, '모름으로 닫은 뒤 「시각을 모른다」가 눌리지 않는다'
        if path == '넣기': assert pg.evaluate('[__app.answers.hour, __app.answers.minute]') == [7, 40]
        assert _toggles(pg), f'시각 창을 {path}(으)로 닫은 뒤 아래 단추가 눌리지 않는다'
        hit = pg.evaluate("(() => { const b = document.querySelector('.bar .go'), r = b.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t === b || b.contains(t); })()"); assert hit, f'{path}: 「이때요」 위에 무엇이 덮여 있다'
        # 해시계(3D 그림)도 손가락에 돈다
        h0 = pg.evaluate('__app.answers.hour * 60 + __app.answers.minute'); q = pg.evaluate("__app.intake.handPoint('dial')")
        way = [(q[0] + 40 - i * 4, q[1] - 10 + i * 9) for i in range(9)]  # 바늘은 손가락을 따라가니, 번갈아 거꾸로 밀어야 앞 차례와 다른 시각에서 멈춘다
        if turn % 2: way.reverse()
        pg.mouse.move(*way[0]); pg.mouse.down()
        for x, y in way[1:]: pg.mouse.move(x, y); time.sleep(.03)
        pg.mouse.up(); time.sleep(.5); assert pg.evaluate('__app.answers.hour * 60 + __app.answers.minute') != h0, f'시각 창을 {path}(으)로 닫은 뒤 해시계가 돌지 않는다'
        rep['time ' + path] = g
    # ③ 쪽지로 앞 물음에 돌아갔다 오기(뒤로 가기): 창을 닫은 뒤에도 된다
    r.click_text('숫자로 넣기', '.bar .chip'); pg.wait_for_selector('.sheet.on', timeout=3000); time.sleep(.3); pg.keyboard.press('Escape'); assert _gone(pg) is not None
    r.click_text('날', '.bar .tag'); r.until(lambda p: '이날이에요' in p['go'], advance=False, timeout=10); time.sleep(.6)
    r.click_text('이날이에요'); r.until(lambda p: '이때요' in p['go'], advance=False, timeout=10); time.sleep(.8); assert _toggles(pg), '앞 물음에 다녀온 뒤 단추가 눌리지 않는다'; rep['back'] = 'ok'
    # ④ 그림 부름이 끊긴 화면: 창은 시계로 뜨고(안 보이는 가림막만 남아 화면을 막지 않는다), 닫으면 아래가 눌린다
    pg.evaluate(FREEZE); time.sleep(.2)
    r.click_text('숫자로 넣기', '.bar .chip'); time.sleep(.6); s = pg.evaluate(SHEET)
    assert s and s['on'] and s['seen'] and s['bg'] > .5, f'그림이 멈춘 화면에서 창이 보이지 않는다(가림막만 남는다): {s}'
    r.click_text('닫기', '.sheet .btn'); assert _gone(pg) is not None, f'그림이 멈춘 화면에서 창이 닫히지 않는다: {pg.evaluate(SHEET)}'
    assert _toggles(pg), '그림이 멈춘 화면에서 창을 닫은 뒤 아래 단추가 눌리지 않는다'
    pg.get_by_role('button', name='멈춤').first.click(); time.sleep(.6); s = pg.evaluate(SHEET); assert s and s['on'] and s['seen'], f'그림이 멈춘 화면에서 멈춤 창이 보이지 않는다: {s}'
    r.click_text('이어 가기', '.sheet .menu button'); assert _gone(pg) is not None; pg.evaluate(THAW); time.sleep(.5); assert _toggles(pg); rep['frozen'] = 'ok'
    r.shot('sheets_end'); r.checks(); r.close(); r.ctx.close(); print(json.dumps({'sheets': rep}, ensure_ascii=False)); return rep


def pulse(G, br, base, a):
    """그림 부름이 끊긴 동안에도(다른 앱에 다녀온 직후, 그림만 멈춘 화면) 단계가 넘어간다. 화면이 안 보이는 동안에는 돌리지 않고, 돌아오면 이어진다."""
    rep = {}; r = G.Run(br, base, 'pulse', (390, 844), 'q=high&nosw=1&plan=first', a.shots); pg = r.pg
    _open(G, r, 'time')
    STATE = "({ chips: [...document.querySelectorAll('.bar .chip')].map(e => e.textContent.trim()), go: [...document.querySelectorAll('.bar .go')].map(e => e.textContent.trim()), op: +getComputedStyle(document.querySelector('.bubble')).opacity, t: __app.stage.t, drives: __app.pulse.drives })"
    def wait_for(cond, limit, what):
        t0 = time.time(); s = None
        while time.time() - t0 < limit:
            s = pg.evaluate(STATE)
            if cond(s): return round(time.time() - t0, 1)
            time.sleep(.2)
        raise AssertionError(f'{what}: {s}')
    d0 = pg.evaluate(STATE); assert d0['drives'] == 0, f'그림 부름이 멀쩡한데 시계가 무대를 돌렸다 {d0}'
    # ① 그림 부름을 끊고 답한다: 다음 물음과 말풍선이 뜬다
    pg.evaluate(FREEZE); time.sleep(.3); r.click_text('이때요', '.bar .go')
    rep['next_step'] = wait_for(lambda s: '여자' in s['chips'] and s['op'] > .9, 8, '그림이 멈춘 화면에서 다음 물음이 뜨지 않는다'); s1 = pg.evaluate(STATE); assert s1['drives'] > 0 and s1['t'] > d0['t'] + .5, f'시계가 무대를 돌리지 않았다 {s1}'
    time.sleep(.6); r.click_text('여자', '.bar .chip')
    rep['step_after'] = wait_for(lambda s: any('모르는 대로' in g or '여기요' in g for g in s['go']) and s['op'] > .9, 10, '그림이 멈춘 화면에서 그다음 물음이 뜨지 않는다'); r.shot('pulse_frozen')
    # ② 멈춤 창을 연 동안에는 무대를 돌리지 않는다. 닫으면 다시 돈다
    pg.get_by_role('button', name='멈춤').first.click(); time.sleep(.7); s = pg.evaluate(SHEET); assert s and s['on'] and s['seen'], f'멈춤 창이 보이지 않는다 {s}'
    ta = pg.evaluate(STATE)['t']; time.sleep(1.2); tb = pg.evaluate(STATE)['t']; assert tb == ta, f'멈춤 창을 연 동안 무대가 흘렀다 {ta} → {tb}'
    r.click_text('이어 가기', '.sheet .menu button'); assert _gone(pg) is not None; time.sleep(1.2); tc = pg.evaluate(STATE)['t']; assert tc > tb + .5, f'멈춤 창을 닫았는데 무대가 다시 돌지 않는다 {tb} → {tc}'
    # ③ 그림 부름이 돌아오면 시계는 물러난다
    pg.evaluate(THAW); time.sleep(1.0); da = pg.evaluate(STATE)['drives']; time.sleep(1.5); db = pg.evaluate(STATE); assert db['drives'] == da, f'그림 부름이 돌아왔는데 시계가 계속 무대를 돌린다 {da} → {db["drives"]}'
    # ④ 화면이 안 보이는 동안(다른 앱, 화면 잠금)에는 돌리지 않고, 돌아오면 누른 것이 이어진다
    pg.evaluate("(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); })()")
    time.sleep(.3); t1 = pg.evaluate(STATE)['t']; pg.evaluate("document.querySelector('.bar .go').click()"); time.sleep(2.0); t2 = pg.evaluate(STATE)['t']; assert t2 - t1 < .1, f'화면이 안 보이는 동안 무대가 흘렀다 {t1} → {t2}'
    pg.evaluate("(() => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); })()")
    rep['back_from_hidden'] = wait_for(lambda s: any('보따리를 싸' in g for g in s['go']), 10, '돌아온 뒤 단계가 이어지지 않는다')
    # ⑤ 돌아온 직후 그림 부름이 아직 안 오는 기기: 시계가 이어 준다(보따리 싸는 연출이 끝까지 간다)
    pg.evaluate(FREEZE); time.sleep(.2); r.click_text('보따리를 싸 주세요', '.bar .go')
    t0 = time.time(); r.until(lambda p: any('길을 떠난다' in g for g in p['go']), timeout=120); rep['pack_frozen'] = round(time.time() - t0, 1)  # 말풍선은 눌러 넘긴다(사람이 하듯). 그림 부름은 끝까지 끊긴 채다
    d5 = pg.evaluate(STATE); assert d5['drives'] > db['drives'] + 20, f'보따리 싸는 동안 시계가 무대를 돌리지 않았다 {d5}'; pg.evaluate(THAW); time.sleep(.5)
    r.shot('pulse_end'); r.checks(); r.close(); r.ctx.close(); print(json.dumps({'pulse': rep}, ensure_ascii=False)); return rep


def _first_screen(G, r, want_look, why):
    """첫 화면(그림 고르기)이 떴는가, 고른 그림이 그대로인가, 창을 새로 열지 않았는가, 손가락에 답하는가."""
    pg = r.pg; r.keep_draw = True; r.until(lambda p: p['draw'], timeout=60); time.sleep(.7)
    s = pg.evaluate("({ cls: " + LOOK + ", on: (document.querySelector('.draw-ask .draw-b[aria-checked=true]') || { dataset: {} }).dataset.draw || null, same: window.__sameWindow === 1, saju: !!__app.saju, session: !!__app.session, name: __app.name, sheets: document.querySelectorAll('.sheet, .sheet-bg').length, uis: document.querySelectorAll('#ui > .hud').length, fade: document.getElementById('fade').classList.contains('on') })")
    assert s['same'], f'{why}: 창을 새로 열었다(고른 그림이 메모리에서 사라진다)'
    assert s['cls'] == [want_look] and s['on'] == want_look, f'{why}: 고른 그림이 남지 않았다 {s}'
    assert not s['saju'] and not s['session'] and not s['name'] and not s['sheets'] and s['uis'] == 1 and not s['fade'], f'{why}: 앞 판의 것이 남았다 {s}'
    st = pg.evaluate(G.STORES); st.pop('url', None); assert not any(st.values()), f'{why}: 기기에 무엇이 남았다 {st}'
    assert pg.url == r.url, f'{why}: 주소가 바뀌었다 {pg.url}'  # 주소에는 쓰지 않는다(시험이 연 주소 그대로)
    return s


def home(G, br, base, a):
    """「처음으로 돌아가기」: 고른 그림(펜 선/묽은 수채/깊은 밤)은 그 창 안에서 이어지고, 태어난 때·이름·길은 버린다. 기기와 주소에는 남기지 않는다."""
    rep = {}
    # ① 태어난 시각을 묻는 데서 돌아간다 → 다시 걸어도 손길이 겹치지 않는다(옛 판의 것이 남아 두 번 움직이지 않는다)
    r = G.Run(br, base, 'home', (390, 844), 'q=high&nosw=1&plan=first', a.shots, draw=True); pg = r.pg; r.keep_draw = True
    pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000); r.until(lambda p: p['draw'], timeout=60); time.sleep(.6)
    pg.evaluate('window.__sameWindow = 1'); pg.click('.draw-b[data-draw=night]'); time.sleep(.6); assert pg.evaluate(LOOK) == ['night']
    pg.click('.draw-ask .go'); r.keep_draw = False; r.until(lambda p: '이날이에요' in p['go'], timeout=60); time.sleep(.6)
    r.keypad({'#kp-y': '1961', '#kp-m': '3', '#kp-d': '9'}); time.sleep(.3); r.click_text('이날이에요'); r.until(lambda p: '이때요' in p['go'], advance=False, timeout=20); time.sleep(.8)
    geo = lambda: pg.evaluate("(() => { const m = __app.stage.renderer.info.memory; return [m.geometries, m.textures]; })()"); g0 = geo(); round0 = pg.evaluate('__app.round')
    def go_home():
        pg.get_by_role('button', name='멈춤').first.click(); pg.wait_for_selector('.sheet.on', timeout=4000); time.sleep(.4)
        r.click_text('처음으로 돌아가기', '.sheet .menu button')
    go_home(); _first_screen(G, r, 'night', '시각을 묻는 데서 돌아감'); r.shot('home_first')
    a1 = pg.evaluate('__app.answers'); assert a1['year'] != 1961, f'앞 판에 적은 태어난 해가 남았다 {a1}'
    assert pg.evaluate('__app.round') != round0, '처음으로 돌아왔는데 회차를 새로 뽑지 않았다'
    pg.click('.draw-ask .go'); r.keep_draw = False; r.until(lambda p: '이날이에요' in p['go'], timeout=60); time.sleep(1.0)
    pr = pg.evaluate("__app.intake.scrollProbe()"); y0 = pg.evaluate('__app.answers.year'); pt = pr['cols'][0]['mid']
    pg.mouse.move(pt[0], pt[1]); pg.mouse.down()
    for i in range(1, 7): pg.mouse.move(pt[0], pt[1] + pr['px'] * i / 6); time.sleep(.03)
    time.sleep(.25); pg.mouse.up(); time.sleep(.7); y1 = pg.evaluate('__app.answers.year'); assert y1 == y0 - 1, f'돌아온 뒤 두루마리를 한 줄 밀었는데 {y0} → {y1}'
    r.click_text('이날이에요'); r.until(lambda p: '이때요' in p['go'], advance=False, timeout=20); time.sleep(.8)
    g1 = geo(); assert g1[0] <= g0[0] * 1.15 + 20 and g1[1] <= g0[1] * 1.3 + 20, f'돌아올 때 앞 판의 그림이 쌓였다 {g0} → {g1}'
    # 그림이 비어 있지 않다(같은 그림판을 이어 쓴다)
    from PIL import Image
    import io
    im = Image.open(io.BytesIO(pg.screenshot(clip={'x': 0, 'y': 240, 'width': 390, 'height': 300}))).convert('L'); lo, hi = im.getextrema(); assert hi - lo > 60, f'돌아온 뒤 3D 그림이 비어 있다(밝기 {lo}~{hi})'
    # 한 번 더 돌아가도 같다. 멈춤 창에서 그림을 바꾼 것도 따라온다
    pg.get_by_role('button', name='멈춤').first.click(); pg.wait_for_selector('.sheet.on .draw-b', timeout=4000); time.sleep(.4); pg.click('.sheet .draw-b[data-draw=line]'); time.sleep(.5)
    r.click_text('처음으로 돌아가기', '.sheet .menu button'); _first_screen(G, r, 'line', '두 번째로 돌아감')
    pg.click('.draw-ask .go'); r.keep_draw = False; r.until(lambda p: '이날이에요' in p['go'], timeout=60); g2 = geo(); assert g2[0] <= g0[0] * 1.15 + 20, f'돌아올 때마다 그림이 쌓인다 {g0} → {g1} → {g2}'
    assert pg.evaluate('document.querySelectorAll("canvas").length') == 1; rep['time'] = {'geo': [g0, g1, g2]}; st = pg.evaluate(G.STORES); assert not any(st.values()), f'기기나 주소에 무엇이 남았다 {st}'; r.checks(); r.close(); r.ctx.close()
    # ② 길을 걷는 중에 돌아간다(시험 길로 건너뛴 자리에서도 진짜 첫 화면으로)
    r = G.Run(br, base, 'home_walk', (390, 844), 'q=high&nosw=1&rm=1&plan=first&at=scene2&look=line', a.shots); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('.tgt', timeout=60000); time.sleep(1.0); pg.evaluate('window.__sameWindow = 1')
    assert pg.evaluate(LOOK) == ['line'] and pg.evaluate('!!__app.session'); pg.get_by_role('button', name='멈춤').first.click(); pg.wait_for_selector('.sheet.on', timeout=4000); time.sleep(.4); r.click_text('처음으로 돌아가기', '.sheet .menu button')
    _first_screen(G, r, 'line', '길에서 돌아감'); assert pg.evaluate("document.querySelectorAll('.tgt, .where, .cinecut, .title-card').length") == 0, '앞 판의 길 화면이 남았다'
    pg.click('.draw-ask .go'); r.keep_draw = False; r.until(lambda p: '이날이에요' in p['go'], timeout=60); time.sleep(.5); pg.keyboard.press('Enter'); time.sleep(.5); r.shot('home_walk'); rep['walk'] = 'ok'; r.checks(); r.close(); r.ctx.close()
    # ③ 글자 화면(3D가 안 되는 기기)
    r = G.Run(br, base, 'home_flat', (390, 844), 'nogl=1&nosw=1&rm=1&plan=first', a.shots); pg = r.pg; r.keep_draw = True; pg.goto(r.url); r.until(lambda p: p['draw'], timeout=60); time.sleep(.4)
    pg.evaluate('window.__sameWindow = 1'); pg.click('.draw-b[data-draw=night]'); time.sleep(.3); pg.click('.draw-ask .go'); r.keep_draw = False; r.intake_flat(); time.sleep(.6)
    t0 = time.time()
    while not pg.get_by_role('button', name='멈춤').count() or r.probe()['sheet']:
        assert time.time() - t0 < 30, f'글자 화면에서 멈춤 단추가 나오지 않는다 {r.probe()}'; time.sleep(.3)
    pg.get_by_role('button', name='멈춤').first.click(); pg.wait_for_selector('.sheet.on', timeout=4000); time.sleep(.4); r.click_text('처음으로 돌아가기', '.sheet .menu button')
    r.keep_draw = True; r.until(lambda p: p['draw'], timeout=30); time.sleep(.5)
    s = pg.evaluate("({ cls: " + LOOK + ", same: window.__sameWindow === 1, art: document.querySelectorAll('.flat-art').length, saju: !!__app.saju })"); assert s == {'cls': ['night'], 'same': True, 'art': 1, 'saju': False}, f'글자 화면에서 돌아감: {s}'
    pg.click('.draw-ask .go'); r.keep_draw = False; r.until(lambda p: p['sheet'], timeout=30); rep['flat'] = 'ok'; r.checks(); r.close(); r.ctx.close()
    print(json.dumps({'home': rep}, ensure_ascii=False)); return rep


# 누르는 자리와 글 판을 잰다: 단추끼리 겹침, 단추와 말풍선·머리 줄의 겹침, 손가락 크기(44px), 화면 밖, 덮인 단추, 이름과 말이 붙은 말풍선
MEASURE = """(o) => { const W = innerWidth, H = innerHeight, bad = [], vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < .05) return false; } return true; };
  const nm = (e) => (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 18) || e.className, box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  const cut = (a, b) => [Math.min(a[2], b[2]) - Math.max(a[0], b[0]), Math.min(a[3], b[3]) - Math.max(a[1], b[1])];
  const sheet = document.querySelector('.sheet.on'), root = sheet || document.getElementById('ui');
  const btns = [...root.querySelectorAll('button, select, input, [role=radio], [role=tab]')].filter((e) => vis(e) && !e.classList.contains('bubble') && !e.disabled).map((e) => ({ e, n: nm(e), r: box(e) }));
  for (const b of btns) { const [l, t, rr, bt] = b.r; if (rr - l < 44 - .5 || bt - t < 44 - .5) bad.push(`작다 ${Math.round(rr - l)}x${Math.round(bt - t)}: ${b.n}`); if (l < -1 || t < -1 || rr > W + 1 || bt > H + 1) bad.push(`화면 밖: ${b.n} [${b.r.map(Math.round)}]`);
    const cx = (l + rr) / 2, cy = (t + bt) / 2, top = document.elementFromPoint(cx, cy); if (top && top !== b.e && !b.e.contains(top) && !top.contains(b.e)) bad.push(`덮였다: ${b.n} ← ${nm(top)}`); }
  for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) { const a = btns[i], b = btns[j]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue; const [x, y] = cut(a.r, b.r); if (x > .5 && y > .5) bad.push(`단추 겹침 ${Math.round(x)}x${Math.round(y)}: ${a.n} / ${b.n}`); }
  if (!sheet) { const panels = [...document.querySelectorAll('.bubble.on, .cap.on p, .recall .rq, .hud .where')].filter(vis).map((e) => ({ e, n: nm(e), r: box(e) }));
    for (const p of panels) { if (p.r[0] < -1 || p.r[2] > W + 1 || p.r[1] < -1 || p.r[3] > H + 1) bad.push(`글 판이 화면 밖: ${p.n} [${p.r.map(Math.round)}]`); for (const b of btns) { if (p.e.contains(b.e) || b.e.contains(p.e)) continue; const [x, y] = cut(p.r, b.r); if (x > 1 && y > 1) bad.push(`글 판과 단추 겹침 ${Math.round(x)}x${Math.round(y)}: ${p.n} / ${b.n}`); } }
    for (let i = 0; i < panels.length; i++) for (let j = i + 1; j < panels.length; j++) { const [x, y] = cut(panels[i].r, panels[j].r); if (x > 1 && y > 1) bad.push(`글 판끼리 겹침 ${Math.round(x)}x${Math.round(y)}: ${panels[i].n} / ${panels[j].n}`); }
    const bu = document.querySelector('.bubble.on'); if (bu && vis(bu)) { const who = bu.querySelector('.who').textContent.trim(), all = bu.textContent; const wb = box(bu.querySelector('.who')); for (const b of btns) if (b.e.closest('.hud')) { const [x, y] = cut([wb[0] - 3, wb[1] - 3, wb[2] + 3, wb[3] + 3], b.r); if (x > 0 && y > 0) bad.push(`이름표가 머리 줄 단추에 붙었다: ${who} / ${b.n}`); } if (who && !new RegExp('^\\\\s*' + who + '\\\\s').test(all)) bad.push(`말풍선의 이름과 말이 붙었다: ${all.slice(0, 16)}`); for (const s of bu.querySelectorAll('small')) { const p = s.previousSibling; if (p && p.nodeType === 3 ? !/\\s$/.test(p.textContent) : p) bad.push(`말풍선의 글이 붙었다: ${bu.textContent.slice(-24)}`); } } }
  // 손에 든 것(두루마리·해시계·지도)의 점들: 3D 그림 위에 있어야 하고(단추·말풍선에 깔리지 않는다) 화면 안이어야 한다
  for (const [name, x, y] of (o && o.points) || []) { const t = document.elementFromPoint(x, y); if (!(x > 2 && x < W - 2 && y > 2 && y < H - 2)) bad.push(`${name}: 화면 밖 (${Math.round(x)}, ${Math.round(y)})`); else if (!t || t.id !== 'stage') bad.push(`${name}: 다른 것에 깔렸다 ← ${t ? nm(t) : '없음'} (${Math.round(x)}, ${Math.round(y)})`); }
  return bad; }"""
# 돌 단추: 이름표의 네 귀와 가운데, 돌 자리를 짚으면 제 단추가 잡힌다
STONES = """() => { const bad = []; for (const b of document.querySelectorAll('.stone-b:not(.away)')) { const s = b.querySelector('span'), r = s.getBoundingClientRect(), k = b.getBoundingClientRect(), n = b.textContent.trim();
    for (const [x, y] of [[r.left + 3, r.top + 3], [r.right - 3, r.top + 3], [r.left + 3, r.bottom - 3], [r.right - 3, r.bottom - 3], [(r.left + r.right) / 2, (r.top + r.bottom) / 2], [(k.left + k.right) / 2, k.top + 6]]) { const t = document.elementFromPoint(x, y); if (!t || !b.contains(t)) { bad.push(`${n}: (${Math.round(x)}, ${Math.round(y)})를 짚으면 ${(t && (t.textContent || t.className) || '없음').toString().trim().slice(0, 12)}`); break; } } }
  return bad; }"""


def taps(G, br, base, a):
    """물음 화면마다 누르는 자리를 잰다(휴대폰 두 크기). 손에 든 두루마리·해시계·지도는 그려진 자리에서 눌리고 단추에 깔리지 않는다."""
    rep = {}
    for size in ((390, 844), (360, 640)):
        nm = f'taps{size[0]}'; r = G.Run(br, base, nm, size, 'q=high&nosw=1&rm=1&plan=first', a.shots); pg = r.pg; found = []
        def see(tag, points=None):
            bad = pg.evaluate(MEASURE, {'points': points or []}); r.shot(f'{tag}')
            found.extend(f'{tag}: {b}' for b in bad)
        hp = lambda name, pts: [[f'{name}{i}', *pg.evaluate("([n, x, y, z]) => __app.intake.handPoint(n, x, y, z)", [name, *p])] for i, p in enumerate(pts)]
        _open(G, r, 'date'); pr = pg.evaluate("__app.intake.scrollProbe()")
        see('date', [[f'두루마리{c}{k}', *col[k]] for c, col in enumerate(pr['cols']) for k in ('mid', 'above', 'below')])
        r.click_text('숫자로 넣기', '.bar .chip'); pg.wait_for_selector('.sheet.on'); time.sleep(.5); see('date_sheet'); pg.keyboard.press('Escape'); assert _gone(pg) is not None
        r.click_text('이날이에요'); r.until(lambda p: '이때요' in p['go'], advance=False, timeout=20); time.sleep(.9)
        R = pg.evaluate('__app.intake.objs.dial.R'); see('time', hp('dial', [[0, 0, 0], [R * .9, 0, 0], [-R * .9, 0, 0], [0, 0, R * .9], [0, 0, -R * .9]]))
        # 그려진 자리를 끌면 돈다(그림과 누르는 자리가 어긋나지 않는다)
        h0 = pg.evaluate('__app.answers.hour * 60 + __app.answers.minute'); c = pg.evaluate("__app.intake.handPoint('dial', 0, 0, 0)"); e = pg.evaluate("([x, z]) => __app.intake.handPoint('dial', x, 0, z)", [R * .8, 0]); s2 = pg.evaluate("([x, z]) => __app.intake.handPoint('dial', x, 0, z)", [0, R * .8])
        pg.mouse.move(e[0], e[1]); pg.mouse.down()
        for i in range(1, 9): pg.mouse.move(e[0] + (s2[0] - e[0]) * i / 8, e[1] + (s2[1] - e[1]) * i / 8); time.sleep(.03)
        pg.mouse.up(); time.sleep(.5); h1 = pg.evaluate('__app.answers.hour * 60 + __app.answers.minute'); assert h1 != h0, f'[{nm}] 해시계의 그려진 자리를 끌어도 돌지 않는다'
        r.click_text('시각을 모른다', '.bar .chip'); time.sleep(.5); see('time_unknown'); r.click_text('시각을 모른다', '.bar .chip'); time.sleep(.3)
        r.click_text('숫자로 넣기', '.bar .chip'); pg.wait_for_selector('.sheet.on'); time.sleep(.5); see('time_sheet'); pg.keyboard.press('Escape'); assert _gone(pg) is not None
        r.click_text('이때요'); r.until(lambda p: '여자' in p['chips'], advance=False, timeout=20); time.sleep(.6); see('gender'); r.click_text('여자', '.bar .chip')
        r.until(lambda p: any('모르는 대로' in g or '여기요' in g for g in p['go']), advance=False, timeout=20); time.sleep(.9)
        m = pg.evaluate('(() => { const o = __app.intake.objs.map; return [o.w, o.h]; })()'); see('place', hp('map', [[0, 0, 0], [m[0] * .42, m[1] * .42, 0], [-m[0] * .42, m[1] * .42, 0], [m[0] * .42, -m[1] * .42, 0], [-m[0] * .42, -m[1] * .42, 0]]))
        # 지도의 그려진 자리를 짚으면 그 자리가 잡힌다(서울을 짚었는데 먼 고장이 잡히지 않는다)
        sp = pg.evaluate("(() => { const o = __app.intake.objs.map, l = (o.labels || []).find(l => l.n === '서울') || (o.labels || [])[0]; if (!l) return null; const x = ((l.x0 + l.x1) / 2 / o.W - .5) * o.w, y = (.5 - (l.y0 + l.y1) / 2 / o.H) * o.h; return { at: __app.intake.handPoint('map', x, y, 0), lo: l.lo, la: l.la }; })()")
        if sp:
            pg.mouse.click(sp['at'][0], sp['at'][1]); time.sleep(.5); got = pg.evaluate('__app.answers.place'); assert got and abs(got['lon'] - sp['lo']) < .6 and abs(got['lat'] - sp['la']) < .6, f'[{nm}] 지도에서 짚은 고장과 잡힌 고장이 다르다: {sp} → {got}'
        see('place_set'); r.click_text('목록에서 고르기', '.bar .chip'); pg.wait_for_selector('.sheet.on'); time.sleep(.5); see('place_sheet'); pg.keyboard.press('Escape'); assert _gone(pg) is not None
        r.close()
        # 회상의 돌 놓기: 돌 단추끼리 겹치지 않고, 이름표를 짚으면 제 돌이 잡힌다
        r2 = G.Run(br, base, nm + 's', size, 'q=high&nosw=1&rm=1&plan=first&at=journey', a.shots, offline_ctx=r.ctx); pg = r2.pg; pg.goto(r2.url); pg.wait_for_selector('#loading', state='detached', timeout=30000); t0 = time.time(); k = 0
        while True:
            assert time.time() - t0 < 70, f'[{nm}] 돌 놓는 물음까지 가지 못했다 {r2.probe()}'
            p = r2.probe()
            if p['stones']: break
            if p['tgt'] and not p['fade']:
                time.sleep(1.0); bad = pg.evaluate(MEASURE, {'points': []}); found.extend(f'scene: {b}' for b in bad)
                bx = pg.evaluate("[...document.querySelectorAll('.tgt')].map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })")[0]; _tap(pg, *bx); time.sleep(.6); bad = pg.evaluate(MEASURE, {'points': []}); found.extend(f'scene_focus: {b}' for b in bad); _tap(pg, *bx); time.sleep(2.5); continue
            if p['slipsOn'] and p['slips']:
                time.sleep(.5); k += 1
                if k == 1: bad = pg.evaluate(MEASURE, {'points': []}); found.extend(f'recall: {b}' for b in bad); r2.shot('recall')
                pg.evaluate("document.querySelector('.slip').click()"); time.sleep(1.4); continue
            if p['wait']: pg.evaluate("document.querySelector('.bubble').click()")
            elif p['capMore']: pg.mouse.click(size[0] / 2, size[1] * .45)
            elif p['title']: pg.mouse.click(size[0] / 2, 3)
            time.sleep(.3)
        time.sleep(1.0); bad = pg.evaluate(MEASURE, {'points': []}) + pg.evaluate(STONES); r2.shot('stones'); found.extend(f'stones: {b}' for b in bad)
        b0 = pg.locator('.stone-b').nth(4).bounding_box(); sp = pg.evaluate("(() => { const r = document.querySelectorAll('.stone-b')[4].querySelector('span').getBoundingClientRect(); return [(r.left + r.right) / 2, r.bottom - 4]; })()"); _tap(pg, *sp); time.sleep(.6)
        assert pg.evaluate("document.querySelectorAll('.stone-b')[4].getAttribute('aria-pressed')") == 'true', f'[{nm}] 돌 이름표의 아래쪽을 짚었는데 그 돌이 골라지지 않았다'
        bad = pg.evaluate(MEASURE, {'points': []}) + pg.evaluate(STONES); r2.shot('stone_picked'); found.extend(f'stone_picked: {b}' for b in bad)
        # 작은 화면에서 나이 고르는 판에 깔리는 돌 단추는 잠깐 감춘다. 고른 돌을 한 번 더 누르면 모두 돌아온다
        seen = pg.evaluate("[...document.querySelectorAll('.stone-b')].map(b => !b.classList.contains('away'))"); assert seen[4], f'[{nm}] 고른 돌의 단추가 사라졌다 {seen}'
        sp = pg.evaluate("(() => { const r = document.querySelectorAll('.stone-b')[4].querySelector('span').getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2]; })()"); _tap(pg, *sp); time.sleep(.6)
        seen = pg.evaluate("[...document.querySelectorAll('.stone-b')].map(b => !b.classList.contains('away') && b.getAttribute('aria-pressed') === 'false')"); assert all(seen), f'[{nm}] 고른 돌을 다시 눌렀는데 돌 단추가 다 돌아오지 않았다 {seen}'
        bad = pg.evaluate(MEASURE, {'points': []}) + pg.evaluate(STONES); found.extend(f'stone_back: {b}' for b in bad)
        assert not found, f'[{nm}] 누르는 자리: ' + ' | '.join(found[:14])
        r.errors.extend(r2.errors); r.external.extend(r2.external); r.checks(); r2.close(); r.ctx.close(); rep[nm] = 'ok'
    print(json.dumps({'taps': rep}, ensure_ascii=False)); return rep


# 한 화면 안에서 같은 글이 두 번 보이는가. 카드는 눈에 보이는 글 줄 모두(접어 둔 것은 뺀다), 풀이 갈래는 안내·머리 글(.fine .lead .one .body .note)을 본다.
# 대목마다 붙는 표시(.fine.maybe: 「…까지 넣으면 이 글은 달라집니다」)는 그 대목을 가리키는 말이라 뺀다.
DUP_CARD = """() => { const c = document.querySelector('.pcard'); if (!c) return null; const seen = new Map(), out = [];
  for (const e of c.querySelectorAll('p, b, span, h2, h3, li, summary')) { const shut = e.closest('details:not([open])'); if (e.children.length || !e.getClientRects().length || (shut && !e.closest('summary'))) continue; /* 접어 둔 글(더 보기, 왜?)은 눈에 보이지 않는다 */ const t = e.textContent.replace(/\\s+/g, ' ').trim(); if (t.length < 10) continue; seen.set(t, (seen.get(t) || 0) + 1); }
  for (const [t, n] of seen) if (n > 1) out.push(n + '번: ' + t.slice(0, 40)); return out; }"""
DUP_TAB = """() => { const p = document.querySelector('.res .panel:not([hidden])'); if (!p) return null; const seen = new Map(), out = [];
  for (const e of p.querySelectorAll('p.fine:not(.maybe), p.lead, p.one, p.body, p.note, p.kept')) { const t = e.textContent.replace(/\\s+/g, ' ').trim(); if (t.length < 10) continue; seen.set(t, (seen.get(t) || 0) + 1); }
  for (const [t, n] of seen) if (n > 1) out.push(n + '번: ' + t.slice(0, 40)); return out; }"""


def twice(G, br, base, a):
    """결과 화면에서 같은 안내 글이 두 번 나오지 않는다: 카드 일곱 장을 넘기며 한 장씩, 자세한 풀이의 갈래마다 본다."""
    rep = {}; found = []
    for nm, q in (('first', 'q=high&nosw=1&rm=1&at=result'), ('short', 'q=high&nosw=1&rm=1&plan=short&at=result')):
        r = G.Run(br, base, 'twice_' + nm, (390, 844), q, a.shots); pg = r.pg
        pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000); pg.wait_for_selector('.pcard', timeout=60000); time.sleep(1.0); n = 0
        for i in range(9):
            nx = pg.locator('[data-a=next]')
            if not nx.count() or not nx.first.is_visible(): break
            time.sleep(.6); d = pg.evaluate(DUP_CARD); n += 1; title = pg.evaluate("(document.querySelector('.pcard .ribbon') || {}).textContent || ''")
            if d: found.extend(f'[{nm}] 카드 「{title}」 {x}' for x in d); r.shot(f'card{i}')
            last = '자세한' in nx.first.inner_text(); nx.first.click(); time.sleep(.8)
            if last: break
        assert n >= 6, f'[{nm}] 카드를 다 넘기지 못했다({n}장)'
        pg.wait_for_selector('.res .tabs [role=tab]', timeout=8000); tabs = pg.locator('.res .tabs [role=tab]'); assert tabs.count() >= 3, f'[{nm}] 풀이 갈래가 셋이 안 된다'
        for i in range(tabs.count()):
            tabs.nth(i).click(); time.sleep(.5); d = pg.evaluate(DUP_TAB); name = tabs.nth(i).inner_text().strip()
            if d: found.extend(f'[{nm}] 갈래 「{name}」 {x}' for x in d)
        r.checks(); r.close(); r.ctx.close(); rep[nm] = n
    assert not found, '같은 글이 두 번 나온다: ' + ' | '.join(found[:12])
    print(json.dumps({'twice': rep}, ensure_ascii=False)); return rep


# 고르는 판(.pick)의 단추와 글 칸: 화면 밖으로 나가지 않고 서로 겹치지 않는다
PICKS = """() => { const W = innerWidth, bad = [], es = [...document.querySelectorAll('.pick button, .pick input')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'), nm = (e) => (e.getAttribute('aria-label') || e.textContent || e.id || '').trim().slice(0, 14);
  const bs = es.map(e => e.getBoundingClientRect());
  bs.forEach((r, i) => { if (r.left < -.5 || r.right > W + .5) bad.push(nm(es[i]) + ' 화면 밖 ' + Math.round(r.left) + '~' + Math.round(r.right)); });
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], b = bs[j], ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (ox > 1 && oy > 1 && !es[i].contains(es[j]) && !es[j].contains(es[i])) bad.push(nm(es[i]) + ' / ' + nm(es[j]) + ' 겹침 ' + Math.round(ox) + 'x' + Math.round(oy)); }
  return bad; }"""
# 길 고르기: 이름표 셋이 화면 안에 있고 서로, 또 말풍선과 겹치지 않는다. 이름표를 짚었을 때 다른 길이 잡히지 않고, 단추 한가운데는 제 단추다
ROADS = """() => { const W = innerWidth, bad = [], bs = [...document.querySelectorAll('.tgt.road')], bub = document.querySelector('.bubble.on'), bb = bub ? bub.getBoundingClientRect().bottom : 0;
  const hs = bs.map(b => b.querySelector('.hint').getBoundingClientRect()), nm = (i) => bs[i].dataset.road;
  hs.forEach((r, i) => { if (r.left < -.5 || r.right > W + .5) bad.push(nm(i) + ' 이름표가 화면 밖 ' + Math.round(r.left) + '~' + Math.round(r.right)); if (r.top < bb - 1) bad.push(nm(i) + ' 이름표가 말풍선에 깔림'); 
    const t = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2), o = t && t.closest('.tgt.road'); if (o && o !== bs[i]) bad.push(nm(i) + ' 이름표를 짚으면 ' + o.dataset.road);
    const c = bs[i].getBoundingClientRect(), u = document.elementFromPoint((c.left + c.right) / 2, (c.top + c.bottom) / 2); if (!u || u.closest('.tgt.road') !== bs[i]) bad.push(nm(i) + ' 단추 한가운데가 제 단추가 아니다'); });
  for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) { const a = hs[i], b = hs[j], ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (ox > 1 && oy > 1) bad.push(nm(i) + ' / ' + nm(j) + ' 이름표 겹침 ' + Math.round(ox) + 'x' + Math.round(oy)); }
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i].getBoundingClientRect(), b = bs[j].getBoundingClientRect(), ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (ox > 1 && oy > 1) bad.push(nm(i) + ' / ' + nm(j) + ' 단추 겹침 ' + Math.round(ox) + 'x' + Math.round(oy)); }
  return { n: bs.length, bad }; }"""


def narrow(G, br, base, a):
    """아주 좁은 화면에서 동물 고르기·이름 짓기·길 고르기의 단추가 화면 밖으로 나가거나 겹치지 않고, 고른 길이 그대로 잡힌다."""
    rep = {}
    for size, road in (((320, 568), 'full'), ((300, 650), 'deep'), ((390, 844), 'short')):
        nm = f'narrow{size[0]}'; r = G.Run(br, base, nm, size, 'q=high&nosw=1&rm=1&at=pack', a.shots); pg = r.pg; found = []; seen = set(); r.keep_pick = True; r.keep_name = True  # 고르는 판을 재고 나서 손수 넘긴다
        pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000); pg.evaluate('__app.planFixed = false'); t0 = time.time()  # 주소로 들어오면 길이 정해져 있으므로 고르는 자리를 연다
        while not pg.locator('.tgt.road').count():
            assert time.time() - t0 < 80, f'[{nm}] 길 고르기가 나오지 않았다: {r.probe()}'
            p = r.probe(); go = pg.locator('.bar .go')
            if p['naming'] or p['pick']:
                k = 'name' if p['naming'] else 'animal'
                if k not in seen:
                    seen.add(k); time.sleep(.8); found.extend(f'{k}: {b}' for b in pg.evaluate(PICKS)); r.shot(k)
                    if k == 'animal' and pg.locator('.pick [data-a=more]').count() and pg.locator('.pick [data-a=more]').first.is_visible():  # 다른 동물을 펼친 판도 잰다
                        pg.evaluate("document.querySelector('.pick [data-a=more]').click()"); time.sleep(1.2); found.extend(f'animal_more: {b}' for b in pg.evaluate(PICKS)); r.shot('animal_more')
                pg.evaluate("(() => { const b = document.querySelector('.pick.naming [data-a=skip]') || document.querySelector('.pick [data-a=go]'); if (b) b.click(); })()")
            elif go.count() and go.first.is_visible() and not p['sheet']: go.first.click()
            elif p['wait']: pg.evaluate("document.querySelector('.bubble').click()")
            time.sleep(.3)
        time.sleep(1.2); d = pg.evaluate(ROADS); r.shot('roads'); assert d['n'] == 3, d; found.extend(f'road: {b}' for b in d['bad'])
        assert 'animal' in seen, f'[{nm}] 동물 고르는 자리를 지나지 않았다 {seen}'
        assert not found, f'[{nm}] ' + ' | '.join(found[:12])
        bx = pg.locator(f'.tgt.road[data-road={road}]').bounding_box(); pg.touchscreen.tap(bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2); t0 = time.time()
        took = lambda: pg.evaluate("(() => { const g = [...document.querySelectorAll('.bar .go')].map(e => e.textContent.trim()); return document.querySelector('.tgt.road') ? '' : g.some(t => t.includes('스무 결')) ? 'deep' : __app.planName; })()")  # 깊은 길은 도막을 한 번 더 묻는다
        while took() != road:
            assert time.time() - t0 < 12, f"[{nm}] {road} 길을 눌렀는데 잡히지 않았다: {took()} {r.probe()['go']}"
            time.sleep(.3)
        r.checks(); r.close(); r.ctx.close(); rep[nm] = 'ok'
    print(json.dumps({'narrow': rep}, ensure_ascii=False)); return rep


def first30(G, br, base, a):
    """처음 30초: 「눌러서 넘기기」는 첫 말풍선에만 있고(찍히는 도중 건너뛰어도 남지 않는다), 「재미로 보는 것 · 어디에도 안 남김」은 태어난 때를 묻는 내내 보이고, 「음력 윤달」은 음력일 때만 나온다."""
    rep = {}; SEEN = "(q) => { const e = document.querySelector(q), r = e && e.getBoundingClientRect(); return !!r && r.height > 8 && r.left >= 0 && r.right <= innerWidth; }"
    for way in ('tap', 'skip'):
        r = G.Run(br, base, 'first30_' + way, (390, 844), 'q=high&nosw=1&plan=first', a.shots); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
        t0 = time.time()
        while not pg.evaluate(SEEN, '.bubble.on .tp'):  # 첫 인사까지: 속말은 누르고 그림은 고른다
            assert time.time() - t0 < 40, f'첫 말풍선에 넘기는 법이 없다 {r.probe()}'; p = r.probe()
            if p['capMore']: pg.mouse.click(195, 380)
            time.sleep(.08)
        if way == 'skip': pg.locator('.hud button', has_text='건너뛰기').click()
        else:
            r.shot('tip'); pg.evaluate("document.querySelector('.bubble').click()"); time.sleep(.2); pg.evaluate("document.querySelector('.bubble').click()"); time.sleep(.4)
            assert not pg.evaluate(SEEN, '.bubble .tp'), '둘째 말풍선에도 넘기는 법이 남았다'
        r.until(lambda p: '이날이에요' in p['go'], timeout=30); time.sleep(.6); chips = lambda: r.probe()['chips']
        def look(tag): assert pg.evaluate(SEEN, '.bubble.on .ft') and not pg.evaluate("!!document.querySelector('.bubble .tp, .bubble.tip')"), f'[{way}] {tag}: 안 남긴다는 줄이 없거나 넘기는 법이 남았다'
        look('date'); assert '음력 윤달' not in chips(); r.click_text('음력', '.bar .chip'); time.sleep(.2); assert '음력 윤달' in chips(); r.click_text('음력 윤달', '.bar .chip'); time.sleep(.2); assert pg.evaluate('__app.answers.leap') is True
        r.click_text('양력', '.bar .chip'); time.sleep(.2); assert '음력 윤달' not in chips() and pg.evaluate('__app.answers.leap') is False
        r.click_text('이날이에요'); r.until(lambda p: '이때요' in p['go'], advance=False, timeout=20); time.sleep(.6); look('time')
        r.click_text('이때요'); r.until(lambda p: '여자' in p['chips'], advance=False, timeout=20); time.sleep(.6); look('gender'); r.click_text('여자', '.bar .chip')
        r.until(lambda p: any('모르는 대로' in g for g in p['go']), advance=False, timeout=20); time.sleep(.6); look('place'); r.click_text('모르는 대로', '.bar .go')
        r.until(lambda p: '보따리를 싸 주세요' in p['go'], advance=False, timeout=20); time.sleep(.6); look('confirm'); r.click_text('보따리를 싸 주세요'); time.sleep(.6)
        assert not pg.evaluate("!!document.querySelector('.bubble .ft')"), '보따리를 싸는 동안에도 물음의 줄이 남았다'; r.checks(); r.close(); r.ctx.close(); rep[way] = 'ok'
    print(json.dumps({'first30': rep}, ensure_ascii=False)); return rep
