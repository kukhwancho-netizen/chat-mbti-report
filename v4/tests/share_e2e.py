#!/usr/bin/env python3
"""링크를 받은 사람의 휴대폰에서 생기는 일을 본다(game_e2e.py의 도구를 빌려 쓴다).

쓰는 법:  python3 v4/tests/share_e2e.py --only <이름> [--engine chromium|webkit] [--shots 폴더]
  touch    손길과 글 칸: 두 번 눌러 확대·길게 눌러 고르기 막기, 글 칸 글씨 16px 이상, 높이 단위
  sizes    320x568, 430x932, 768x1024에서 첫 화면·길·카드·풀이가 화면 안에 드는지, 눕힌 844x390에서는 세로로 돌리라는 안내가 뜨고 세우면 이어지는지
  turn     길 위에서 화면을 돌렸다가 되돌린다
  lost     3D 그림판을 잃었다가 되찾는다(저절로 돌아올 때, 안 돌아와 새로 깔 때)
  back     다른 쪽에 갔다가 뒤로 가기로 돌아온다
  savepic  그림 저장: 공유 창이 되는 휴대폰, 안 되는 휴대폰, 앱 안 창, 컴퓨터
  link     친구에게 링크 보내기: 첫 화면 주소만 나간다
  subpath  /a/b/v4/ 처럼 겹친 경로에서 모든 요청이 그 아래에서 200, 바깥 요청 0, 서비스 워커 범위, 미리보기 그림·아이콘·매니페스트
  update   한 번 다녀간 사람이 새 판이 올라간 뒤 다시 열면 새로 고침 없이 새 판을 본다
  slow     느린 4G에서 처음 열기: 첫 화면까지, 눌러서 시작할 수 있기까지(Chromium만)
- 무거운 실행이다. 한 번에 하나만: lockf -k ~/.kingdom/mbti.lock lockf -k ~/.kingdom/heavy.lock python3 v4/tests/share_e2e.py --only <이름>
- 실제 휴대폰을 대신하지 못한다. 공유 창과 길게 눌러 저장은 흉내 낸 손잡이로만 본다.
"""
import argparse, json, os, shutil, ssl, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import game_e2e as G  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

V4 = G.ROOT
SITE = ['index.html', 'look.html', 'sw.js', 'manifest.webmanifest', 'game', 'engine', 'vendor', 'assets']
SLOW4G = {'offline': False, 'latency': 562.5, 'downloadThroughput': 1.6 * 1024 * 1024 / 8 * .9, 'uploadThroughput': 750 * 1024 / 8 * .9}  # 크롬 개발자 도구의 「느린 4G」 값
# 기기의 공유 창을 흉내 낸다: 무엇을 넘겼는지 적어 두고, __shareFail에 적힌 이름으로 실패하게 할 수 있다
STUB = """window.__shared = []; window.__shareFail = null;
Object.defineProperty(navigator, 'canShare', { value: (d) => !!(d && d.files && d.files.length && !window.__noFiles), configurable: true });
Object.defineProperty(navigator, 'share', { value: (d) => { if (window.__shareFail) return Promise.reject(new DOMException('no', window.__shareFail));
  const rec = { keys: Object.keys(d).sort(), url: d.url || null, title: d.title || null, text: d.text || null, files: (d.files || []).map((f) => ({ name: f.name, type: f.type, size: f.size })) }; window.__shared.push(rec);
  return Promise.all((d.files || []).map((f) => createImageBitmap(f).then((b) => { rec.dims = [b.width, b.height]; }))).then(() => undefined); }, configurable: true });"""
NOSHARE = "Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });"
# 눕힌 휴대폰에 뜨는 「세로로 돌려 주세요」: 떠야 하는 화면인지(TURNQ)와 실제로 화면을 덮었는지(TURN)
TURNQ = "matchMedia('(orientation:landscape) and (max-height:480px) and (min-width:560px) and (pointer:coarse)').matches"
TURN = "(() => { const e = document.getElementById('turn'), r = e.getBoundingClientRect(), t = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return { shown: getComputedStyle(e).display !== 'none', covers: r.width >= innerWidth && r.height >= innerHeight, top: t ? (t.closest('#turn') ? 'turn' : t.id || String(t.className)) : null }; })()"
INVIEW = """(sels) => { const bad = [], W = innerWidth, H = innerHeight; for (const sel of sels) for (const e of document.querySelectorAll(sel)) { const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
  if (r.left < -.5 || r.top < -.5 || r.right > W + .5 || r.bottom > H + .5) bad.push(sel + ' «' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 14) + '» ' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(',')); } return bad; }"""


def wait_ready(pg, timeout=40):
    pg.wait_for_selector('#loading', state='detached', timeout=timeout * 1000)


def node_server(root, tls=None, rtt=0, kbps=0, maxage=600):
    """pages_server.mjs를 띄운다. (프로세스, 주소)를 돌려준다. 끝나면 stop()으로 끈다."""
    args = ['node', str(HERE / 'pages_server.mjs'), '--root', str(root), '--maxage', str(maxage)]
    if tls: args += ['--cert', tls[0], '--key', tls[1]]
    if rtt or kbps: args += ['--rtt', str(rtt), '--kbps', str(kbps)]
    proc = subprocess.Popen(args, stdout=subprocess.PIPE, text=True); line = proc.stdout.readline()
    assert line.startswith('PORT '), f'서버가 뜨지 않았다: {line!r}'
    return proc, f"{'https' if tls else 'http'}://127.0.0.1:{int(line.split()[1])}/"


def stop(proc):
    proc.terminate()
    try: proc.wait(timeout=5)
    except Exception: proc.kill()


def server_log(base, reset=False):
    ctx = ssl._create_unverified_context() if base.startswith('https') else None
    with urllib.request.urlopen(base + ('__reset' if reset else '__log'), context=ctx, timeout=10) as f:
        body = f.read().decode()
    return None if reset else json.loads(body)


def copy_site(dst, root=None):
    dst.mkdir(parents=True, exist_ok=True)
    for name in SITE:
        src = Path(root or V4) / name
        if not src.exists(): continue
        shutil.copytree(src, dst / name) if src.is_dir() else shutil.copy2(src, dst / name)
    return dst


def make_cert(tmp):
    cert, key = str(tmp / 'cert.pem'), str(tmp / 'key.pem')
    subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1'], check=True, capture_output=True)
    return cert, key


def touch_ctx(br, size, **more):
    """손가락으로 쓰는 기기(휴대폰·태블릿, 눕힌 휴대폰 포함)."""
    opts = dict(viewport={'width': size[0], 'height': size[1]}, device_scale_factor=G.PHONE['dpr'] if min(size) < 600 else 2, has_touch=True, is_mobile=True, **more)
    if G.PHONE['ua'] and 'user_agent' not in more: opts['user_agent'] = G.PHONE['ua']
    return br.new_context(**opts)


def quiet_errors(r, allow=()):
    """콘솔 오류가 없어야 한다(시험이 일부러 낸 것은 뺀다)."""
    bad = [e for e in r.errors if not any(a in e for a in allow)]
    assert not bad, f'[{r.name}] 콘솔 오류: {bad[:5]}'
    assert not r.external, f'[{r.name}] 외부 요청: {r.external[:5]}'


def canvas_look(pg, shots=None, label=None):
    """지금 화면이 그림으로 차 있는지 본다: 가운데 띠의 평균 빛깔과 고르지 않은 정도."""
    from PIL import Image, ImageStat
    import io
    im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB'); w, h = im.size
    if shots and label: im.resize((390, int(h * 390 / w))).save(Path(shots) / f'{label}.jpg', quality=78)
    small = im.crop((0, int(h * .2), w, int(h * .8))).resize((48, 64)); st = ImageStat.Stat(small)
    return {'mean': [round(v, 1) for v in st.mean], 'std': round(sum(st.stddev) / 3, 1), 'px': list(small.getdata())}


def look_diff(a, b):
    return round(sum(abs(x - y) for p, q in zip(a['px'], b['px']) for x, y in zip(p, q)) / (len(a['px']) * 3), 1)


# ---------- touch ----------
def t_touch(br, base, shots, out):
    rep = out['touch'] = {}
    r = G.Run(br, base, 'touch', (390, 844), 'q=high&nosw=1&rm=1', shots); pg = r.pg; pg.goto(r.url); wait_ready(pg)
    css = rep['css'] = pg.evaluate("""(() => { const cs = (e) => getComputedStyle(e), b = cs(document.body); return { html: cs(document.documentElement).touchAction, select: b.userSelect || b.webkitUserSelect, over: b.overscrollBehaviorY, stage: cs(document.getElementById('stage')).touchAction, viewport: document.querySelector('meta[name=viewport]').content, htmlH: cs(document.documentElement).height, inner: innerHeight, dvh: CSS.supports('height', '1dvh') }; })()""")
    assert css['html'] == 'manipulation', f"두 번 눌러 확대를 막는 값이 없다: {css['html']}"
    assert css['select'] == 'none' and css['over'] == 'none' and css['stage'] == 'none', css
    assert 'viewport-fit=cover' in css['viewport'] and 'user-scalable' not in css['viewport'] and 'maximum-scale' not in css['viewport'], f"꼬집어 키우기는 막지 않는다: {css['viewport']}"
    assert abs(float(css['htmlH'].replace('px', '')) - css['inner']) < 1, f"화면 높이를 100vh로 잡고 있다: {css}"
    # 글 칸: 16px보다 작으면 아이폰이 화면을 키운다. 화면에 나오는 모든 종류의 글 칸을 세워 놓고 잰다
    FONT = """(() => { const host = document.createElement('div'); host.innerHTML = '<div class="pk-in"><input></div><div class="f"><input><select><option>가</option></select></div><div class="sheet"><div class="f"><input></div><input class="urlbox"></div><input><input type="text"><textarea></textarea>'; document.body.append(host);
      const v = [...host.querySelectorAll('input,select,textarea')].map((e) => parseFloat(getComputedStyle(e).fontSize)); host.remove(); return v; })()"""
    kinds = rep['field_px_by_kind'] = pg.evaluate(FONT); assert min(kinds) >= 16, f'16px보다 작은 글 칸이 있다: {kinds}'
    r.until(lambda p: '이날이에요' in p['go']); time.sleep(.6)
    pg.locator('button', has_text='숫자로 넣기').first.click(); pg.wait_for_selector('.sheet.on'); time.sleep(.4)
    LIVE = "[...document.querySelectorAll('input:not([type=range]):not([type=checkbox]):not([type=radio]),select,textarea')].filter((e) => e.getClientRects().length).map((e) => [e.id, parseFloat(getComputedStyle(e).fontSize)])"
    live = rep['keypad_fields'] = pg.evaluate(LIVE); assert live and all(v >= 16 for _, v in live), live
    sh = rep['sheet'] = pg.evaluate("(() => { const s = document.querySelector('.sheet'), r = s.getBoundingClientRect(), c = getComputedStyle(s); return { top: Math.round(r.top), bottom: Math.round(r.bottom), maxH: parseFloat(c.maxHeight), over: c.overscrollBehaviorY, inner: innerHeight }; })()")
    assert sh['top'] >= 0 and sh['bottom'] <= sh['inner'] + 1 and sh['over'] == 'contain', sh
    if css['dvh']: assert abs(sh['maxH'] - sh['inner'] * .88) < 1.5, f"종이 높이가 보이는 높이를 따르지 않는다: {sh}"
    r.shot('keypad'); r.click_text('닫기', '.sheet .btn') if pg.locator('.sheet .btn', has_text='닫기').count() else pg.keyboard.press('Escape'); pg.wait_for_selector('.sheet', state='detached')
    # 글 칸에서 나오면 밀려 있던 화면이 제자리로 온다(자판이 내려간 뒤 화면이 올라간 채 남는 탈)
    pg.locator('.hud button[aria-label="멈춤"]').click(); pg.wait_for_selector('.sheet.on'); time.sleep(.3)
    sel2 = rep['pause_select'] = pg.evaluate("(() => { const cs = getComputedStyle(document.querySelector('.sheet h3')); return cs.userSelect || cs.webkitUserSelect; })()"); assert sel2 == 'none', sel2
    r.click_text('이어 가기', '.sheet button'); pg.wait_for_selector('.sheet', state='detached')
    quiet_errors(r); r.close(); r.ctx.close()
    # 풀이 글은 잡혀야 하고(베껴 갈 수 있게), 카드와 단추는 잡히지 않는다
    r = G.Run(br, base, 'touch', (390, 844), 'q=high&nosw=1&rm=1&plan=short&at=result', shots); r.keep_cards = True; pg = r.pg; pg.goto(r.url); wait_ready(pg); G.wait_js(pg, "!!document.querySelector('.cards .pcard')", 60); time.sleep(.6)
    US = "(s) => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e); return c.userSelect || c.webkitUserSelect; }"
    rep['cards_select'] = pg.evaluate(US, '.cards .pcard .nm'); assert rep['cards_select'] == 'none'
    pg.locator('.cards [data-a=detail]').click(); G.wait_js(pg, "!!document.querySelector('.res.on .tabs [role=tab]')", 20); time.sleep(.5)
    rep['result_select'] = pg.evaluate(US, '.res .panel .pg h1'); assert rep['result_select'] in ('text', 'auto'), rep['result_select']
    rep['result_scroll'] = pg.evaluate("getComputedStyle(document.querySelector('.res .panel')).overscrollBehaviorY"); assert rep['result_scroll'] == 'contain'
    quiet_errors(r); r.close(); r.ctx.close()
    # 3D가 안 되는 기기의 글자 화면: 태어난 때 칸
    r = G.Run(br, base, 'touch_flat', (320, 568), 'nogl=1&rm=1&nosw=1', shots); pg = r.pg; pg.goto(r.url); wait_ready(pg); r.until(lambda p: p['sheet']); time.sleep(.4)
    live = rep['flat_fields'] = pg.evaluate(LIVE); assert len(live) >= 6 and all(v >= 16 for _, v in live), live
    bad = pg.evaluate("(() => { const s = document.querySelector('.sheet'), r = s.getBoundingClientRect(); return r.top < -.5 || r.bottom > innerHeight + .5 || s.scrollWidth > s.clientWidth + 1; })()"); assert not bad, '글자 화면의 태어난 때 종이가 320 너비에서 넘친다'
    pg.evaluate("document.querySelector('.sheet [data-x=ok]').scrollIntoView()"); time.sleep(.3); assert not pg.evaluate(INVIEW, ['.sheet [data-x=ok]']), '「보따리를 싸 주세요」가 화면 밖이다'
    r.shot('flat_form_320'); quiet_errors(r); r.close(); r.ctx.close()


# ---------- sizes ----------
def t_sizes(br, base, shots, out, only=None):
    rep = out['sizes'] = {}
    for w, h in [(320, 568), (430, 932), (768, 1024), (844, 390)]:
        if only and f'{w}x{h}' != only: continue
        nm = f's{w}x{h}'; one = rep[nm] = {}
        if w > h:  # 눕힌 휴대폰: 세로로 돌리라는 안내가 화면을 덮고, 세우면 하던 데서 이어진다
            r = G.Run(br, base, nm, (w, h), 'q=high&nosw=1&rm=1', shots, offline_ctx=touch_ctx(br, (w, h))); pg = r.pg; pg.goto(r.url); wait_ready(pg); time.sleep(.8)
            want = pg.evaluate(TURNQ); seen = one['turn_prompt'] = pg.evaluate(TURN); one['asked_by_media'] = want; r.shot('lying')
            assert seen['shown'] == want, f'[{nm}] 세로로 돌리라는 안내: {seen}, 떠야 하는가 {want}'
            assert want or G.PHONE['engine'] != 'chromium', f'[{nm}] 눕힌 휴대폰인데 안내가 뜰 조건이 아니다'
            if want: bad = pg.evaluate(INVIEW, ['#turn p', '#turn i']); assert seen['covers'] and seen['top'] == 'turn' and not bad, f'[{nm}] 안내가 화면을 덮지 않거나 글이 화면 밖: {seen} {bad}'
            pg.set_viewport_size({'width': h, 'height': w}); time.sleep(.9); assert not pg.evaluate(TURN)['shown'], f'[{nm}] 세웠는데 안내가 남아 있다'
            r.until(lambda p: '이날이에요' in p['go']); time.sleep(.6); one['plays_upright'] = True; r.shot('upright'); quiet_errors(r); r.close(); r.ctx.close()
            print(nm, json.dumps(one, ensure_ascii=False), flush=True); continue
        # 첫 화면과 날짜 고르기
        r = G.Run(br, base, nm, (w, h), 'q=high&nosw=1&rm=1', shots, offline_ctx=touch_ctx(br, (w, h))); pg = r.pg; pg.goto(r.url); wait_ready(pg)
        r.until(lambda p: p['bubble'], timeout=30, advance=False); time.sleep(1.0); r.shot('first')
        r.until(lambda p: '이날이에요' in p['go']); time.sleep(.9)
        bad = pg.evaluate(INVIEW, ['.hud button', '.bar button', '.bubble']); assert not bad, f'[{nm}] 날짜 고르기에서 화면 밖: {bad[:4]}'
        lap = pg.evaluate("(() => { const b = document.querySelector('.bubble').getBoundingClientRect(); return [...document.querySelectorAll('.bar button')].filter((e) => { const q = e.getBoundingClientRect(); return q.height && q.top < b.bottom - 2 && q.bottom > b.top + 2 && q.left < b.right && q.right > b.left; }).map((e) => e.textContent.trim()); })()"); assert not lap, f'[{nm}] 말풍선이 단추를 덮는다: {lap}'
        small = pg.evaluate("[...document.querySelectorAll('.hud button, .bar button')].filter((e) => { const q = e.getBoundingClientRect(); return q.height && (q.height < 43.5 || q.width < 43.5); }).map((e) => e.textContent.trim() || e.getAttribute('aria-label'))"); assert not small, f'[{nm}] 44px보다 작은 단추: {small}'
        one['scroll_w'] = pg.evaluate("document.documentElement.scrollWidth - innerWidth"); assert one['scroll_w'] <= 0, f'[{nm}] 옆으로 밀린다'
        one['canvas'] = pg.evaluate("(() => { const c = document.getElementById('stage'), s = __app.stage; return [c.clientWidth, c.clientHeight, s.w, s.h, innerWidth, innerHeight]; })()"); assert one['canvas'][:2] == one['canvas'][2:4] == one['canvas'][4:], f"[{nm}] 3D 그림 크기가 화면과 다르다: {one['canvas']}"
        r.shot('date')
        pg.locator('button', has_text='숫자로 넣기').first.click(); pg.wait_for_selector('.sheet.on'); time.sleep(.5)
        bad = pg.evaluate("(() => { const s = document.querySelector('.sheet'), r = s.getBoundingClientRect(); return (r.top < -.5 || r.bottom > innerHeight + .5 || r.left < -.5 || r.right > innerWidth + .5) ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null; })()"); assert not bad, f'[{nm}] 숫자로 넣기 종이가 화면 밖: {bad}'
        pg.evaluate("document.querySelector('.sheet .acts').scrollIntoView({ block: 'end' })"); time.sleep(.3); bad = pg.evaluate(INVIEW, ['.sheet .acts button']); assert not bad, f'[{nm}] 종이의 단추가 화면 밖: {bad}'
        r.shot('keypad'); quiet_errors(r); r.close(); r.ctx.close()
        # 길 위의 한 장면
        r = G.Run(br, base, nm, (w, h), 'q=high&nosw=1&rm=1&plan=short&at=journey', shots, offline_ctx=touch_ctx(br, (w, h))); r.n = 10; pg = r.pg; pg.goto(r.url); wait_ready(pg)
        r.until(lambda p: p['tgt'] > 0 and not p['fade'], timeout=60); time.sleep(1.4)
        bad = pg.evaluate(INVIEW, ['.hud button', '.hud .where', '.cap p']); assert not bad, f'[{nm}] 길 위에서 화면 밖: {bad[:4]}'
        pts = one['targets'] = pg.evaluate("[...document.querySelectorAll('.tgt')].map((e) => { const q = e.getBoundingClientRect(); return [Math.round(q.left + q.width / 2), Math.round(q.top + q.height / 2)]; })")
        assert all(22 <= x <= w - 22 and 22 <= y <= h - 22 for x, y in pts), f'[{nm}] 고를 자리가 화면 가장자리 밖: {pts}'
        r.shot('scene')
        p0 = pts[0]; pg.touchscreen.tap(*p0); time.sleep(.7); pg.touchscreen.tap(*p0)
        r.until(lambda q: q['capMore'] or q['fade'] or q['tgt'] == 0, timeout=40, advance=False); one['picked'] = True
        quiet_errors(r); r.close(); r.ctx.close()
        # 결과 카드와 풀이
        r = G.Run(br, base, nm, (w, h), 'q=high&nosw=1&rm=1&plan=short&at=result', shots, offline_ctx=touch_ctx(br, (w, h))); r.n = 20; r.keep_cards = True; pg = r.pg; pg.goto(r.url); wait_ready(pg)
        G.wait_js(pg, "!!document.querySelector('.cards .pcard')", 60); time.sleep(1.0)
        bad = pg.evaluate(INVIEW, ['.cards .cd-top button', '.cards .cd-bar button', '.cards .pcard']); assert not bad, f'[{nm}] 카드 화면에서 화면 밖: {bad[:4]}'
        r.shot('card1')
        for _ in range(9):
            if pg.locator('.cards [data-link]').count(): break
            pg.locator('.cards [data-a=next]').click(); time.sleep(.45)
        assert pg.locator('.cards [data-link]').count() == 1, f'[{nm}] 공유 카드에 링크 보내기 단추가 없다'
        pg.evaluate("document.querySelector('.cards [data-link]').scrollIntoView({ block: 'center' })"); time.sleep(.3)
        bad = pg.evaluate(INVIEW, ['.cards [data-link]', '.cards [data-share]', '.cards .cd-bar button']); assert not bad, f'[{nm}] 공유 카드의 단추가 화면 밖: {bad}'
        lk = pg.evaluate("(() => { const q = document.querySelector('.cards [data-link]').getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height)]; })()"); assert lk[1] >= 44, lk
        r.shot('share_card')
        pg.locator('.cards [data-a=detail]').click(); G.wait_js(pg, "!!document.querySelector('.res.on .tabs [role=tab]')", 20); time.sleep(.8)
        bad = pg.evaluate(INVIEW, ['.res-top button', '.tabs [role=tab]', '.panel:not([hidden]) .pg.hero h1']); assert not bad, f'[{nm}] 풀이에서 화면 밖: {bad[:4]}'
        one['res_scroll_w'] = pg.evaluate("document.querySelector('.res .panel:not([hidden])').scrollWidth - document.querySelector('.res .panel:not([hidden])').clientWidth"); assert one['res_scroll_w'] <= 1, f'[{nm}] 풀이가 옆으로 밀린다'
        r.shot('detail')
        pg.locator('.res-top [data-a=share]').click(); pg.wait_for_selector('.sheet.on'); time.sleep(.5); pg.evaluate("document.querySelector('.sheet .linkrow').scrollIntoView({ block: 'end' })"); time.sleep(.3)
        bad = pg.evaluate(INVIEW, ['.sheet .linkrow button']); assert not bad, f'[{nm}] 그림 저장 종이의 링크 단추가 화면 밖: {bad}'
        r.shot('share_sheet'); quiet_errors(r); r.close(); r.ctx.close()
        print(nm, json.dumps(one, ensure_ascii=False), flush=True)


# ---------- turn ----------
def t_turn(br, base, shots, out):
    rep = out['turn'] = {}
    r = G.Run(br, base, 'turn', (390, 844), 'q=high&nosw=1&rm=1&plan=short&at=journey', shots, offline_ctx=touch_ctx(br, (390, 844))); pg = r.pg; pg.goto(r.url); wait_ready(pg)
    r.until(lambda p: p['tgt'] > 0 and not p['fade'], timeout=60); time.sleep(1.2); r.shot('upright')
    FIT = "(() => { const c = document.getElementById('stage'), s = __app.stage, d = s.renderer.domElement; return { css: [c.clientWidth, c.clientHeight], stage: [s.w, s.h], win: [innerWidth, innerHeight], ratio: +(d.width / d.height).toFixed(3), aspect: +s.camera.aspect.toFixed(3) }; })()"
    for label, size in [('lying', (844, 390)), ('upright_again', (390, 844)), ('wide', (430, 932))]:
        pg.set_viewport_size({'width': size[0], 'height': size[1]}); pg.evaluate("dispatchEvent(new Event('orientationchange'))"); time.sleep(1.3)
        f = rep[label] = pg.evaluate(FIT); assert f['css'] == f['stage'] == f['win'] == list(size), f'[{label}] 3D 그림이 화면 크기를 따라오지 않았다: {f}'
        assert abs(f['ratio'] - size[0] / size[1]) < .02 and abs(f['aspect'] - size[0] / size[1]) < .02, f'[{label}] 그림이 찌그러진다: {f}'
        bad = pg.evaluate(INVIEW, ['.hud button', '.cap p']); assert not bad, f'[{label}] 화면 밖: {bad}'
        tp = pg.evaluate(TURN); f['turn_prompt'] = tp['shown']; assert tp['shown'] == pg.evaluate(TURNQ) and (label == 'lying' or not tp['shown']), f'[{label}] 세로로 돌리라는 안내가 잘못 떴다: {tp}'
        if label == 'lying': assert tp['shown'] or G.PHONE['engine'] != 'chromium', '눕혔는데 안내가 뜨지 않았다'
        pts = pg.evaluate("[...document.querySelectorAll('.tgt')].map((e) => { const q = e.getBoundingClientRect(); return [Math.round(q.left + q.width / 2), Math.round(q.top + q.height / 2)]; })")
        assert pts and all(0 <= x <= size[0] and 0 <= y <= size[1] for x, y in pts), f'[{label}] 고를 자리가 화면 밖: {pts}'
        r.shot(label)
    p0 = pts[0]; pg.touchscreen.tap(*p0); time.sleep(.7); pg.touchscreen.tap(*p0)
    r.until(lambda q: q['capMore'] or q['fade'] or q['tgt'] == 0, timeout=40, advance=False); rep['picked_after'] = True
    quiet_errors(r); r.close(); r.ctx.close()


# ---------- lost ----------
LOSE = "(() => { const g = __app.stage.renderer.getContext(); window.__ext = g.getExtension('WEBGL_lose_context'); window.__ext.loseContext(); })()"
GLSTATE = "({ lost: !!__app.stage.lost, gl: __app.stage.renderer.getContext().isContextLost(), revived: __app.glRevived || 0, seen: __app.glLost || 0, second: !!document.querySelector('.stage2'), hidden: document.getElementById('stage').style.opacity })"
NOISE = ('CONTEXT_LOST', 'Context Lost', 'context lost', 'Context Restored', 'WebGL context was lost', 'loseContext', 'WebGL:')


def t_lost(br, base, shots, out):
    rep = out['lost'] = {}
    r = G.Run(br, base, 'lost', (390, 844), 'q=high&nosw=1&rm=1&plan=short&at=journey', shots); pg = r.pg; pg.goto(r.url); wait_ready(pg)
    r.until(lambda p: p['tgt'] > 0 and not p['fade'], timeout=60); time.sleep(1.5)
    a = canvas_look(pg, shots, 'lost_1_before'); assert a['std'] > 12, f"처음부터 그림이 비어 있다: {a['std']}"
    # 1) 기기가 그림판을 거두어 갔다가 곧 돌려준다
    pg.evaluate(LOSE); time.sleep(.5); s1 = rep['after_lose'] = pg.evaluate(GLSTATE); assert s1['lost'] and s1['gl'] and s1['seen'] == 1, s1
    pg.evaluate("window.__ext.restoreContext()"); t0 = time.time()
    while pg.evaluate("__app.stage.lost || __app.stage.renderer.getContext().isContextLost()"):
        assert time.time() - t0 < 6, '그림판이 돌아왔는데 다시 그리지 않는다'; time.sleep(.1)
    time.sleep(1.0); b = canvas_look(pg, shots, 'lost_2_restored'); s2 = rep['after_restore'] = pg.evaluate(GLSTATE); rep['restore_diff'] = look_diff(a, b)
    assert s2['revived'] == 0 and not s2['second'], f'저절로 돌아왔는데 새 그림판을 깔았다: {s2}'
    assert b['std'] > 12 and rep['restore_diff'] < 14, f"돌아온 그림이 앞과 다르다: 차이 {rep['restore_diff']}, 고르지 않은 정도 {b['std']}"
    # 2) 돌려주지 않는다: 잠깐 기다렸다가 새 그림판을 깔아 잇는다
    pg.evaluate(LOSE); t0 = time.time()
    while not pg.evaluate("(__app.glRevived || 0) > 0"):
        assert time.time() - t0 < 9, f'새 그림판을 깔지 않았다: {pg.evaluate(GLSTATE)}'; time.sleep(.2)
    rep['revive_sec'] = round(time.time() - t0, 1); time.sleep(1.2); c = canvas_look(pg, shots, 'lost_3_revived'); s3 = rep['after_revive'] = pg.evaluate(GLSTATE); rep['revive_diff'] = look_diff(a, c)
    assert s3['revived'] == 1 and s3['second'] and not s3['lost'] and not s3['gl'] and s3['hidden'] == '0', s3
    assert c['std'] > 12 and rep['revive_diff'] < 14, f"새로 깐 그림이 앞과 다르다: 차이 {rep['revive_diff']}, 고르지 않은 정도 {c['std']}"
    fit = pg.evaluate("(() => { const d = __app.stage.renderer.domElement; return [d.clientWidth, d.clientHeight, innerWidth, innerHeight]; })()"); assert fit[:2] == fit[2:], fit
    # 새 그림판에서도 고르고 이어 간다
    pts = pg.evaluate("[...document.querySelectorAll('.tgt')].map((e) => { const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; })")
    pg.touchscreen.tap(*pts[0]); time.sleep(.7); pg.touchscreen.tap(*pts[0]); r.until(lambda q: q['capMore'] or q['fade'] or q['tgt'] == 0, timeout=40, advance=False); rep['picked_after_revive'] = True
    r.until(lambda p: p['tgt'] > 0 and not p['fade'], timeout=60); time.sleep(1.0); d = canvas_look(pg, shots, 'lost_4_next_scene'); assert d['std'] > 12, '다음 장면이 그려지지 않았다'
    # 3) 새 그림판을 한 번 더 잃어도 다시 잇는다
    pg.evaluate(LOSE); t0 = time.time()
    while pg.evaluate("(__app.glRevived || 0)") < 2:
        assert time.time() - t0 < 9, f'두 번째로 깔지 않았다: {pg.evaluate(GLSTATE)}'; time.sleep(.2)
    time.sleep(1.0); e = canvas_look(pg); assert e['std'] > 12 and pg.evaluate("document.querySelectorAll('.stage2').length") == 1, '두 번째 새 그림판이 이상하다'
    quiet_errors(r, NOISE); r.close(); r.ctx.close()
    # 4) 첫 화면에서: 새 그림판을 깐 뒤에도 두루마리를 손으로 밀 수 있다(손길은 처음 그림판이 받는다)
    r = G.Run(br, base, 'lost_intake', (390, 844), 'q=high&nosw=1&rm=1', shots); pg = r.pg; pg.goto(r.url); wait_ready(pg)
    r.until(lambda p: '이날이에요' in p['go']); time.sleep(.9); pg.evaluate(LOSE); t0 = time.time()
    while not pg.evaluate("(__app.glRevived || 0) > 0"):
        assert time.time() - t0 < 9, '첫 화면에서 새 그림판을 깔지 않았다'; time.sleep(.2)
    time.sleep(1.0); y0 = pg.evaluate('__app.answers.year'); cx, cy = 390 * .3, 844 * .56
    pg.mouse.move(cx, cy); pg.mouse.down()
    for i in range(1, 9): pg.mouse.move(cx, cy - i * 14); time.sleep(.03)
    pg.mouse.up(); time.sleep(1.2); rep['scroll_after_revive'] = [y0, pg.evaluate('__app.answers.year')]; assert rep['scroll_after_revive'][1] != y0, '새 그림판을 깐 뒤 두루마리가 밀리지 않는다'
    f = canvas_look(pg, shots, 'lost_5_intake_revived'); assert f['std'] > 12
    quiet_errors(r, NOISE); r.close(); r.ctx.close()
    # 5) 새 그림판도 못 얻는 기기: 세 번 해 보고 사정을 알린 뒤 고르게 한다
    r = G.Run(br, base, 'lost_giveup', (390, 844), 'q=high&nosw=1&rm=1&plan=short&at=journey', shots); pg = r.pg; pg.goto(r.url); wait_ready(pg)
    r.until(lambda p: p['tgt'] > 0 and not p['fade'], timeout=60); time.sleep(1.0)
    pg.evaluate("(() => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : real.call(this, t, ...a); }; })()")
    pg.evaluate(LOSE); t0 = time.time(); pg.wait_for_selector('.sheet.on h3', timeout=20000); rep['give_up_sec'] = round(time.time() - t0, 1); time.sleep(.4)
    rep['give_up_title'] = pg.inner_text('.sheet h3'); assert rep['give_up_title'] == '그림이 멈췄습니다', rep['give_up_title']
    r.shot('give_up'); r.click_text('그대로 두기', '.sheet .btn'); pg.wait_for_selector('.sheet', state='detached'); assert pg.evaluate("(__app.glRevived || 0)") == 0
    quiet_errors(r, NOISE + ('WebGL context', 'WebGLRenderer')); r.close(); r.ctx.close()


# ---------- back ----------
def t_back(br, base, shots, out):
    rep = out['back'] = {}
    r = G.Run(br, base, 'back', (390, 844), 'q=high&nosw=1&rm=1', shots); pg = r.pg; pg.goto(r.url); wait_ready(pg)
    r.until(lambda p: p['bubble'], timeout=30, advance=False); time.sleep(.8)
    # 손잡이: 멈춰 있던 화면이 그대로 깨어났다고 알릴 때 3D 그림 크기를 다시 맞추고 그림판을 살핀다
    pg.evaluate("(() => { window.__mark = 1; const e = new Event('pageshow'); Object.defineProperty(e, 'persisted', { value: true }); dispatchEvent(e); })()"); time.sleep(.3)
    rep['came_back_handled'] = pg.evaluate("__app.cameBack || 0"); assert rep['came_back_handled'] == 1
    # 정말로 다른 쪽에 갔다가 뒤로 가기
    pg.goto(base + 'vendor/three-LICENSE.txt'); time.sleep(.6); pg.go_back(); time.sleep(1.0)
    kept = rep['kept_alive'] = pg.evaluate("window.__mark === 1")  # 참이면 멈춰 있던 화면이 그대로 깨어난 것, 거짓이면 새로 연 것
    if not kept: wait_ready(pg)
    r.until(lambda p: p['bubble'] or p['go'], timeout=40, advance=False); time.sleep(.6)
    t1 = pg.evaluate("__app.stage.t"); time.sleep(.6); t2 = pg.evaluate("__app.stage.t"); rep['stage_running'] = t2 > t1; assert t2 > t1, '돌아온 뒤 3D 그림이 멈춰 있다'
    assert not pg.evaluate("!!document.getElementById('loading')"), '돌아온 뒤 기다리는 화면이 남아 있다'
    if kept: rep['came_back_real'] = pg.evaluate("__app.cameBack || 0")
    r.until(lambda p: '이날이에요' in p['go'], timeout=40); rep['plays_on'] = True; r.shot('after_back')
    quiet_errors(r); r.close(); r.ctx.close()


# ---------- savepic ----------
def to_share_card(pg):
    G.wait_js(pg, "!!document.querySelector('.cards .pcard')", 60); time.sleep(.8)
    for _ in range(9):
        if pg.locator('.cards [data-link]').count(): return
        pg.locator('.cards [data-a=next]').click(); time.sleep(.45)
    raise AssertionError('공유 카드까지 가지 못했다')


def t_savepic(br, base, shots, out):
    rep = out['savepic'] = {}; q = 'q=high&nosw=1&rm=1&plan=short&at=result&name=' + G.urllib.parse.quote('보름')
    def run(name, size=(390, 844), init=STUB, ctx=None):
        c = ctx or (touch_ctx(br, size) if size[0] < 600 else br.new_context(viewport={'width': size[0], 'height': size[1]}))
        if init: c.add_init_script(init)
        r = G.Run(br, base, name, size, q, shots, offline_ctx=c); r.keep_cards = True; r.pg.goto(r.url); wait_ready(r.pg); to_share_card(r.pg); return r
    # 가) 공유 창이 되는 휴대폰: 누르면 곧바로 그림 파일 하나를 공유 창에 넘긴다
    r = run('pic_share'); pg = r.pg; pg.locator('.cards [data-share=nickname]').click(); pg.wait_for_selector('.sheet.on'); time.sleep(1.2); r.shot('sheet')
    pg.locator('.sheet [data-x=s]').click(); G.wait_js(pg, "window.__shared.length === 1 && !!window.__shared[0].dims", 10); pg.wait_for_selector('.sheet', state='detached')
    a = rep['share_card'] = pg.evaluate("window.__shared[0]"); assert a['keys'] == ['files'] and a['files'] == [{'name': 'bottari-nickname.png', 'type': 'image/png', 'size': a['files'][0]['size']}] and a['files'][0]['size'] > 20000 and a['dims'] == [1080, 1350], a
    # 공유 창을 그냥 닫으면(저장할 곳이 없는 기기일 수 있다) 그림을 띄운다: 길게 눌러 저장하거나, 내려받거나, 「공유하기」로 다시 연다
    pg.locator('.cards [data-share=gukbap]').click(); pg.wait_for_selector('.sheet.on'); time.sleep(1.0); pg.evaluate("window.__shareFail = 'AbortError'"); pg.locator('.sheet [data-x=s]').click(); pg.wait_for_selector('.sheet .shot-img'); time.sleep(.5)
    rep['after_cancel'] = pg.evaluate("[...document.querySelectorAll('.sheet .acts button')].map((b) => b.textContent)"); assert rep['after_cancel'] == ['닫기', '내려받기', '공유하기'], rep['after_cancel']
    bad = pg.evaluate(INVIEW, ['.sheet .acts button']); assert not bad, bad
    if G.PHONE['engine'] == 'chromium':
        with pg.expect_download(timeout=10000) as dl: pg.locator('.sheet [data-x=w]').click()
        assert dl.value.suggested_filename == 'bottari-gukbap.png'
    # 누른 뒤 시간이 지나 막힌 기기에서도 그림은 그대로 떠 있다
    pg.evaluate("window.__shareFail = 'NotAllowedError'"); pg.locator('.sheet [data-x=d]').click(); time.sleep(.5); assert pg.locator('.sheet .shot-img').count() == 1
    shown = rep['blocked_then_shown'] = pg.evaluate("(() => { const i = document.querySelector('.sheet .shot-img'), q = i.getBoundingClientRect(); return { natural: [i.naturalWidth, i.naturalHeight], inView: q.top >= 0 && q.bottom <= innerHeight, data: i.src.startsWith('data:image/png'), btn: document.querySelector('.sheet [data-x=d]').textContent, title: document.querySelector('.sheet h3').textContent, select: getComputedStyle(i).userSelect || getComputedStyle(i).webkitUserSelect, callout: getComputedStyle(i).webkitTouchCallout || null }; })()")
    assert shown['natural'] == [1080, 1350] and shown['inView'] and shown['data'] and shown['btn'] == '공유하기' and shown['select'] != 'none', shown; r.shot('shown_share')
    pg.evaluate("window.__shareFail = null"); pg.locator('.sheet [data-x=d]').click(); G.wait_js(pg, "window.__shared.length === 2", 10); pg.wait_for_selector('.sheet', state='detached')
    rep['share_again'] = pg.evaluate("window.__shared[1].files[0].name"); assert rep['share_again'] == 'bottari-gukbap.png'
    # 풀이 쪽의 「그림 저장」도 같은 길로 간다. 별명을 적고 바로 눌러도 된다
    pg.locator('.cards [data-a=detail]').click(); G.wait_js(pg, "!!document.querySelector('.res.on .tabs [role=tab]')", 20); time.sleep(.6)
    pg.locator('.res-top [data-a=share]').click(); pg.wait_for_selector('.sheet.on'); time.sleep(.6); assert pg.evaluate("document.querySelector('#with8').checked") is False, '여덟 글자 넣기가 처음부터 켜져 있다'
    pg.fill('#nick', '달빛'); pg.locator('.sheet [data-x=s]').click(); G.wait_js(pg, "window.__shared.length === 3 && !!window.__shared[2].dims", 10)
    b = rep['share_detail'] = pg.evaluate("window.__shared[2]"); assert b['keys'] == ['files'] and b['files'][0]['name'] == 'bottari.png' and b['dims'] == [1080, 1350], b
    names = ' '.join(f['name'] for s in pg.evaluate("window.__shared") for f in s['files']); assert not any(s in names for s in G.SECRETS), names
    quiet_errors(r); r.close(); r.ctx.close()
    # 나) 공유 창이 없는 휴대폰: 그림을 화면에 띄워 길게 눌러 저장하게 하고, 내려받기 단추를 곁에 둔다
    r = run('pic_noshare', init=NOSHARE); pg = r.pg; pg.locator('.cards [data-share=nickname]').click(); pg.wait_for_selector('.sheet.on'); time.sleep(1.0)
    pg.locator('.sheet [data-x=s]').click(); pg.wait_for_selector('.sheet .shot-img'); time.sleep(.5)
    ns = rep['no_share'] = pg.evaluate("(() => { const i = document.querySelector('.sheet .shot-img'); return { natural: [i.naturalWidth, i.naturalHeight], btn: document.querySelector('.sheet [data-x=d]').textContent, text: document.querySelector('.sheet p.d').textContent }; })()")
    assert ns['natural'] == [1080, 1350] and ns['btn'] == '내려받기' and '길게' in ns['text'] and '다른 브라우저' not in ns['text'] and pg.locator('.sheet [data-x=w]').count() == 0, ns; r.shot('shown_noshare')
    if G.PHONE['engine'] == 'chromium':
        with pg.expect_download(timeout=10000) as dl: pg.locator('.sheet [data-x=d]').click()
        rep['download_name'] = dl.value.suggested_filename; assert rep['download_name'] == 'bottari-nickname.png'
    pg.locator('.sheet [data-x=c]').click(); pg.wait_for_selector('.sheet', state='detached'); quiet_errors(r); r.close(); r.ctx.close()
    # 다) 메신저 앱 안의 창(공유 창 없음): 다른 브라우저로 열라는 한 줄이 붙는다
    r = run('pic_inapp', init=NOSHARE, ctx=touch_ctx(br, (390, 844), user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 25.9.0')); pg = r.pg
    pg.locator('.cards [data-share=nickname]').click(); pg.wait_for_selector('.sheet.on'); time.sleep(1.0); pg.locator('.sheet [data-x=s]').click(); pg.wait_for_selector('.sheet .shot-img'); time.sleep(.4)
    rep['in_app_text'] = pg.inner_text('.sheet p.d'); assert '다른 브라우저로 열기' in rep['in_app_text']; r.shot('shown_inapp'); quiet_errors(r); r.close(); r.ctx.close()
    # 라) 컴퓨터: 예전처럼 바로 내려받는다
    if G.PHONE['engine'] == 'chromium':
        r = run('pic_desktop', size=(1440, 900), init=None); pg = r.pg; pg.locator('.cards [data-share=nickname]').click(); pg.wait_for_selector('.sheet.on'); time.sleep(.8)
        with pg.expect_download(timeout=10000) as dl: pg.locator('.sheet [data-x=s]').click()
        rep['desktop_download'] = dl.value.suggested_filename; assert rep['desktop_download'] == 'bottari-nickname.png'
        if shots:
            from PIL import Image
            tmp = Path(shots) / '_card.png'; dl.value.save_as(str(tmp)); Image.open(tmp).convert('RGB').resize((540, 675)).save(Path(shots) / 'saved_card.jpg', quality=82); tmp.unlink()
        quiet_errors(r); r.close(); r.ctx.close()


# ---------- link ----------
def t_link(br, base, shots, out):
    rep = out['link'] = {}; q = 'q=high&nosw=1&rm=1&plan=short&at=result&name=' + G.urllib.parse.quote('보름')
    def run(name, init, perms=None):
        c = touch_ctx(br, (390, 844)); c.add_init_script(init)
        if perms and G.PHONE['engine'] == 'chromium': c.grant_permissions(perms, origin=base.rstrip('/'))
        r = G.Run(br, base, name, (390, 844), q, shots, offline_ctx=c); r.keep_cards = True; r.url += '#' + G.urllib.parse.quote('1990-05-15'); r.pg.goto(r.url); wait_ready(r.pg); to_share_card(r.pg); return r
    # 가) 공유 창이 있는 기기: 첫 화면 주소와 게임 이름만 넘긴다
    r = run('link_share', STUB); pg = r.pg; assert '?' in pg.url and '#' in pg.url
    assert pg.inner_text('.cards [data-link]').strip() == '친구에게 링크 보내기' and '첫 화면 주소만' in pg.inner_text('.cards .pcard'); r.shot('share_card')
    pg.locator('.cards [data-link]').click(); G.wait_js(pg, "window.__shared.length === 1", 10)
    a = rep['shared'] = pg.evaluate("window.__shared[0]"); assert a['url'] == base and a['keys'] == ['title', 'url'] and a['title'] == '나를 찾아가는 여행' and not a['files'], a
    assert '?' not in a['url'] and '#' not in a['url'] and not any(s in json.dumps(a, ensure_ascii=False) for s in G.SECRETS + ['보름']), a
    # 풀이 쪽 종이의 단추도 같다
    pg.locator('.cards [data-a=detail]').click(); G.wait_js(pg, "!!document.querySelector('.res.on .tabs [role=tab]')", 20); time.sleep(.6)
    pg.locator('.res-top [data-a=share]').click(); pg.wait_for_selector('.sheet.on'); time.sleep(.5); pg.locator('.sheet [data-x=l]').click(); G.wait_js(pg, "window.__shared.length === 2", 10)
    assert pg.evaluate("window.__shared[1].url") == base; quiet_errors(r); r.close(); r.ctx.close()
    # 나) 공유 창이 없는 기기: 주소를 복사하고 알린다
    r = run('link_copy', NOSHARE + " window.__copied = []; window.__copyPath = 'clipboard'; try { const w = navigator.clipboard.writeText.bind(navigator.clipboard); navigator.clipboard.writeText = (t) => { window.__copied.push(t); return w(t).catch(() => undefined); }; } catch (_) { window.__copyPath = 'execCommand'; const ex = document.execCommand.bind(document); document.execCommand = (c, ...a) => { if (c === 'copy') { const e = document.activeElement; window.__copied.push(e && e.value); } return ex(c, ...a) || true; }; }", perms=['clipboard-read', 'clipboard-write']); pg = r.pg
    pg.locator('.cards [data-link]').click(); pg.wait_for_selector('.toast.on', timeout=8000); time.sleep(.3)
    rep['toast'] = pg.inner_text('.toast'); rep['copied'] = pg.evaluate("window.__copied"); rep['copy_path'] = pg.evaluate("window.__copyPath"); assert '복사' in rep['toast'] and rep['copied'] == [base], rep
    if G.PHONE['engine'] == 'chromium': rep['clipboard'] = pg.evaluate("navigator.clipboard.readText()"); assert rep['clipboard'] == base, rep['clipboard']
    bad = pg.evaluate(INVIEW, ['.toast']); assert not bad, bad; r.shot('copied_toast'); quiet_errors(r); r.close(); r.ctx.close()
    # 다) 복사도 막힌 곳: 주소를 보여 주고 직접 복사하게 한다
    r = run('link_shown', NOSHARE + " Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); document.execCommand = () => false;"); pg = r.pg
    pg.locator('.cards [data-link]').click(); pg.wait_for_selector('.sheet.on .urlbox', timeout=8000); time.sleep(.4)
    rep['shown_value'] = pg.input_value('.sheet .urlbox'); assert rep['shown_value'] == base; assert pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.sheet .urlbox')).fontSize)") >= 16
    r.shot('url_shown'); pg.locator('.sheet [data-x=c]').click(); pg.wait_for_selector('.sheet', state='detached'); quiet_errors(r); r.close(); r.ctx.close()


# ---------- subpath ----------
def t_subpath(br, tmp, shots, out):
    rep = out['subpath'] = {}; site = tmp / 'sub'; pre = 'a/b/v4/'; copy_site(site / pre); proc, base = node_server(site)
    try:
        home = base + pre; ctx = touch_ctx(br, (390, 844)); outside = []
        ctx.route('**/*', lambda route: (outside.append(route.request.url), route.abort()) if not (route.request.url.startswith(home) or route.request.url == home.rstrip('/')) else route.continue_())
        pg = ctx.new_page(); errors = []; pg.on('console', lambda m: errors.append(m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: errors.append(str(e)))
        bad_status = []; pg.on('response', lambda rs: bad_status.append((rs.status, rs.url)) if rs.status >= 400 else None)
        pg.goto(base + pre.rstrip('/')); wait_ready(pg); rep['redirected_to'] = pg.url; assert pg.url == home, pg.url  # 끝 빗금 없이 들어와도 같은 곳으로 온다
        t0 = time.time()
        while pg.evaluate("document.documentElement.dataset.offline") != 'ready':
            assert time.time() - t0 < 60, f"서비스 워커가 파일을 다 모으지 못했다: {pg.evaluate('__app.offline')}"; time.sleep(.3)
        sw = rep['sw'] = pg.evaluate("navigator.serviceWorker.getRegistration().then((r) => ({ scope: r.scope, script: r.active && r.active.scriptURL, controlled: !!navigator.serviceWorker.controller }))")
        assert sw['scope'] == home and sw['script'] == home + 'sw.js', sw
        rep['game_url'] = pg.evaluate("import('./game/share.js').then((m) => m.gameUrl())"); assert rep['game_url'] == home
        # 미리보기·아이콘·매니페스트: 머리말에 적힌 것이 이 경로 아래에서 열리고, 매니페스트의 시작 주소와 범위도 이 아래다
        head = rep['head'] = pg.evaluate("""(async () => { const q = (s) => document.querySelector(s), abs = (u) => new URL(u, document.baseURI).href, out = { icon: abs(q('link[rel=icon]').getAttribute('href')), touch: abs(q('link[rel=apple-touch-icon]').getAttribute('href')), manifest: abs(q('link[rel=manifest]').getAttribute('href')), og: q('meta[property="og:image"]').content, ogUrl: q('meta[property="og:url"]').content };
          const m = await (await fetch(out.manifest)).json(); out.start = new URL(m.start_url, out.manifest).href; out.scope = new URL(m.scope, out.manifest).href; out.icons = m.icons.map((i) => new URL(i.src, out.manifest).href); out.name = m.name;
          out.status = {}; for (const u of [out.icon, out.touch, out.manifest, ...out.icons, abs('assets/share/' + out.og.split('/').pop())]) out.status[u.replace(document.baseURI, '')] = (await fetch(u)).status; return out; })()""")
        assert head['start'] == home and head['scope'] == home and all(u.startswith(home) for u in [head['icon'], head['touch'], head['manifest']] + head['icons']), head
        assert all(v == 200 for v in head['status'].values()), head['status']
        # 길과 결과까지: 뒤늦게 불러오는 파일도 이 아래에서 온다
        pg.goto(home + '?rm=1&plan=short&at=result'); wait_ready(pg); G.wait_js(pg, "!!document.querySelector('.cards .pcard')", 60); time.sleep(1.0)
        if shots: pg.screenshot(path=str(Path(shots) / 'subpath_cards.png'))
        log = server_log(base); rep['requests'] = len(log); rep['statuses'] = sorted(set(x['status'] for x in log))
        stray = [x for x in log if not x['path'].startswith('/' + pre) and x['path'] != '/' + pre.rstrip('/')]; assert not stray, f'경로 밖으로 나간 요청: {stray[:5]}'
        notok = [x for x in log if x['status'] not in (200, 304, 301)]; assert not notok, f'200이 아닌 응답: {notok[:5]}'
        rep['outside'] = outside; assert not outside, f'바깥 주소로 나간 요청: {outside[:5]}'
        assert not bad_status, bad_status[:5]; assert not errors, errors[:5]
        rep['cached'] = pg.evaluate("caches.keys().then(async (ks) => { let n = 0, bad = 0; for (const k of ks) for (const q of await (await caches.open(k)).keys()) { n++; if (!q.url.startsWith(location.origin + '/a/b/v4/')) bad++; } return [ks.length, n, bad]; })"); assert rep['cached'][0] == 1 and rep['cached'][2] == 0, rep['cached']
        # 인터넷을 끊고 다시 열어도 이 경로에서 열린다
        ctx.set_offline(True); pg.goto(home); wait_ready(pg); rep['offline_open'] = True; ctx.set_offline(False)
        pg.close(); ctx.close()
    finally:
        stop(proc)


# ---------- update ----------
def t_update(br, tmp, shots, out, root=None):
    rep = out['update'] = {'site': str(root or V4)}; site = tmp / 'upd'; copy_site(site / 'v4', root); proc, base = node_server(site, maxage=600)  # 올린 곳처럼 10분 동안 다시 묻지 않는 머리말을 보낸다
    try:
        home = base + 'v4/'; ctx = touch_ctx(br, (390, 844)); pg = ctx.new_page(); errors = []
        ready = lambda p: p.evaluate("document.documentElement.dataset.offline") == 'ready'
        ver = "new Promise((res) => { const h = (e) => { if (e.data && e.data.version) { navigator.serviceWorker.removeEventListener('message', h); res(e.data.version); } }; navigator.serviceWorker.addEventListener('message', h); navigator.serviceWorker.ready.then((r) => r.active.postMessage('files')); setTimeout(() => res(null), 4000); })"
        pg.goto(home); wait_ready(pg); t0 = time.time()
        while not ready(pg): assert time.time() - t0 < 60, '처음 온 사람의 파일 모으기가 끝나지 않았다'; time.sleep(.3)
        rep['v1'] = pg.evaluate(ver); rep['build1'] = pg.evaluate("document.documentElement.dataset.build || 'v1'"); assert rep['build1'] == 'v1'
        pg.close()  # 다녀간 사람이 창을 닫는다
        # 새 판을 올린다: 화면 파일 두 개와 서비스 워커의 판 이름이 바뀐다
        d = site / 'v4'; boot = (d / 'game/boot.js').read_text(); (d / 'game/boot.js').write_text("document.documentElement.dataset.build = 'v2';\n" + boot)
        idx = (d / 'index.html').read_text(); (d / 'index.html').write_text(idx.replace('<title>', '<meta name="build" content="v2">\n<title>'))
        sw = (d / 'sw.js').read_text(); import re; (d / 'sw.js').write_text(re.sub(r"const VERSION = '[^']+'", "const VERSION = 'bottari-v4-newbuild0002'", sw))
        server_log(base, reset=True)
        # 같은 사람이 다시 연다(새로 고침이 아니라 주소로 들어온다)
        pg = ctx.new_page(); pg.on('console', lambda m: errors.append(m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto(home); wait_ready(pg)
        first = rep['second_visit'] = pg.evaluate("({ build: document.documentElement.dataset.build || 'v1', meta: (document.querySelector('meta[name=build]') || {}).content || 'v1' })")
        assert first == {'build': 'v2', 'meta': 'v2'}, f'다시 열었는데 옛 판이 보인다: {first}'
        t0 = time.time()
        while True:
            v = pg.evaluate(ver); ks = pg.evaluate("caches.keys()")
            if v == 'bottari-v4-newbuild0002' and ks == ['bottari-v4-newbuild0002']: break
            assert time.time() - t0 < 60, f'새 서비스 워커가 자리를 잡지 못했다: {v} {ks}'; time.sleep(.5)
        rep['v2'] = v; rep['takeover_sec'] = round(time.time() - t0, 1); rep['requests_on_return'] = len(server_log(base))
        # 새 판이 자리 잡은 뒤에는 인터넷이 끊겨도 새 판이 열린다
        t0 = time.time()
        while not pg.evaluate("caches.open('bottari-v4-newbuild0002').then((c) => c.keys()).then((k) => k.length)") >= 60: assert time.time() - t0 < 30; time.sleep(.3)
        ctx.set_offline(True); pg.goto(home); wait_ready(pg); rep['offline_build'] = pg.evaluate("document.documentElement.dataset.build || 'v1'"); assert rep['offline_build'] == 'v2'; ctx.set_offline(False)
        assert not errors, errors[:5]; pg.close(); ctx.close()
    finally:
        stop(proc)


# ---------- slow ----------
WATCH = """(() => { const T = window.__t = { samples: [] }; const tick = () => { const l = document.getElementById('loading'), f = document.getElementById('ld-fill'), s = document.getElementById('ld-step'), now = Math.round(performance.now());
  if (l && !T.title && document.querySelector('.ld-title')) T.title = now; if (!T.out && (!l || l.classList.contains('out'))) T.out = now;
  const b = document.querySelector('.bubble.on'); if (b && !T.bubble) T.bubble = now; if (!T.wait && document.querySelector('.bubble.wait')) T.wait = now;
  if (l && !T.out) { const key = (f ? f.style.width : '') + '|' + (s ? s.textContent : ''); const last = T.samples[T.samples.length - 1]; if (!last || last[1] !== key) T.samples.push([now, key]); }
  if (!T.wait || now < (T.wait + 200)) requestAnimationFrame(tick); }; requestAnimationFrame(tick); })();"""


def t_slow(p, tmp, shots, out, rounds=3, root=None, link=False, nosw=False):
    """깃허브 페이지처럼 보내는 서버(HTTP/2, gzip)에 크롬 개발자 도구의 「느린 4G」를 걸고 처음 연다.
    - 크롬의 흉내는 화면이 보내는 요청만 막는다. 서비스 워커가 받는 것은 막히지 않고, 서비스 워커가 자리를 잡은 뒤에는 화면의 요청도 그쪽으로 빠져나간다.
      그래서 서비스 워커를 곧바로 켜는 옛 판은 nosw=True(주소에 nosw=1)로 재야 흉내가 끝까지 걸린다(실제보다 좋게 나온다).
    - link=True면 브라우저 대신 서버 쪽에서 막는다(요청마다 562ms, 모두 합쳐 1.44Mbps). 화면과 서비스 워커가 같은 줄을 나눠 쓰므로 실제에 가깝다."""
    rep = out['slow'] = {'net': '서버에서 막음(요청마다 562ms, 화면과 서비스 워커가 1.44Mbps를 나눠 씀), HTTP/2, gzip' if link else 'Chromium 느린 4G(내려받기 1.44Mbps, 올리기 675kbps, 요청마다 지연 562ms), HTTP/2, gzip', 'site': str(root or V4), 'service_worker': not nosw, 'runs': []}
    site = tmp / 'slow'; copy_site(site / 'v4', root); proc, base = node_server(site, tls=make_cert(tmp), **({'rtt': 562, 'kbps': 1440} if link else {})); home = base + 'v4/' + ('?nosw=1' if nosw else '')
    br = p.chromium.launch(headless=True, args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--ignore-certificate-errors'])
    try:
        for i in range(rounds):
            server_log(base, reset=True); ctx = br.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True, ignore_https_errors=True); ctx.add_init_script(WATCH)
            pg = ctx.new_page()
            if not link: cdp = ctx.new_cdp_session(pg); cdp.send('Network.enable'); cdp.send('Network.emulateNetworkConditions', SLOW4G)
            t0 = time.time(); pg.goto(home, wait_until='commit', timeout=60000)
            while not pg.evaluate("!!(window.__t && window.__t.wait)"):
                assert time.time() - t0 < 90, f"90초가 지나도 시작할 수 없다: {pg.evaluate('window.__t')}"; time.sleep(.25)
                if shots and i == 0 and not getattr(t_slow, 'shot', False) and time.time() - t0 > 2.0: t_slow.shot = True; pg.screenshot(path=str(Path(shots) / 'slow_waiting_2s.png'))
            T = pg.evaluate("window.__t"); paint = pg.evaluate("(performance.getEntriesByType('paint').find((e) => e.name === 'first-contentful-paint') || {}).startTime || null")
            gaps = [b[0] - a[0] for a, b in zip(T['samples'], T['samples'][1:])] + ([T['out'] - T['samples'][-1][0]] if T['samples'] else [])
            log = [x for x in server_log(base) if x['status'] == 200]
            run = {'first_paint_ms': paint and round(paint), 'loading_gone_ms': T['out'], 'can_tap_ms': T['bubble'], 'first_line_done_ms': T['wait'], 'progress_steps': len(T['samples']), 'longest_still_ms': max(gaps) if gaps else None, 'files': len(log), 'kb': round(sum(x['bytes'] for x in log) / 1024)}
            rep['runs'].append(run); print(json.dumps(run, ensure_ascii=False), flush=True); pg.close(); ctx.close()
        mid = lambda k: sorted(r[k] for r in rep['runs'])[len(rep['runs']) // 2]
        rep['median'] = {k: mid(k) for k in ('first_paint_ms', 'loading_gone_ms', 'can_tap_ms', 'longest_still_ms', 'kb')}
    finally:
        br.close(); stop(proc)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--only', required=True); ap.add_argument('--shots'); ap.add_argument('--engine', default='chromium', choices=['chromium', 'webkit']); ap.add_argument('--size'); ap.add_argument('--rounds', type=int, default=3); ap.add_argument('--site', help='slow·update: 이 폴더(v4)를 올린 것으로 보고 잰다. 고치기 전 판과 견줄 때 쓴다'); ap.add_argument('--link', action='store_true', help='slow: 서버 쪽에서 막는다'); ap.add_argument('--nosw', action='store_true', help='slow: 서비스 워커 없이 잰다'); a = ap.parse_args()
    if a.shots: os.makedirs(a.shots, exist_ok=True)
    if a.engine == 'webkit': G.PHONE.update(engine='webkit', dpr=3, ua=G.IPHONE_UA)
    out = {}; tmp = Path(tempfile.mkdtemp(prefix='v4share_')); srv = None
    try:
        with sync_playwright() as p:
            if a.only == 'slow': t_slow(p, tmp, a.shots, out, a.rounds, a.site, a.link, a.nosw)
            else:
                br = p.webkit.launch(headless=True) if a.engine == 'webkit' else p.chromium.launch(headless=True, args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'])
                try:
                    if a.only == 'subpath': t_subpath(br, tmp, a.shots, out)
                    elif a.only == 'update': t_update(br, tmp, a.shots, out, a.site)
                    else:
                        srv, base = G.serve()
                        if a.only == 'sizes': t_sizes(br, base, a.shots, out, a.size)
                        else: {'touch': t_touch, 'turn': t_turn, 'lost': t_lost, 'back': t_back, 'savepic': t_savepic, 'link': t_link}[a.only](br, base, a.shots, out)
                finally:
                    br.close()
    finally:
        if srv: srv.shutdown()
        shutil.rmtree(tmp, ignore_errors=True)
    for k in list(out):  # 그림 견줄 때 쓴 낱점은 적지 않는다
        if isinstance(out[k], dict): out[k].pop('px', None)
    print(json.dumps(out, ensure_ascii=False, indent=1)); print('PASS')


if __name__ == '__main__':
    main()
