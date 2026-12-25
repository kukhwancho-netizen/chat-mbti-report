#!/usr/bin/env python3
"""링크를 받은 사람의 휴대폰에서 생기는 일을 본다(game_e2e.py의 도구를 빌려 쓴다).

쓰는 법:  python3 v4/tests/share_e2e.py --only <이름> [--engine chromium|webkit] [--shots 폴더]
  touch    손길과 글 칸: 두 번 눌러 확대·길게 눌러 고르기 막기, 글 칸 글씨 16px 이상, 높이 단위
  sizes    320x568, 430x932, 768x1024에서 첫 화면·길·카드·풀이가 화면 안에 드는지, 눕힌 844x390에서는 세로로 돌리라는 안내가 뜨고 세우면 이어지는지
  turn     길 위에서 화면을 돌렸다가 되돌린다
  lost     3D 그림판을 잃었다가 되찾는다(저절로 돌아올 때, 안 돌아와 새로 깔 때)
  back     다른 쪽에 갔다가 뒤로 가기로 돌아온다
  savepic  그림 저장: 공유 창이 되는 휴대폰, 안 되는 휴대폰, 앱 안 창, 컴퓨터
  link     친구에게 링크 보내기: 엽서를 만들 수 없는 판(카드 글 고르기 값이 없는 판)에서는 첫 화면 주소만 나간다
  note_send  친구에게 엽서 보내기: 보내기 전 종이(미리 보기, 이름·그림 고르기, 막을 낱말, 태어난 해·달 동물 경고), 보낸 주소, 보내는 사람의 주소창, 지난 여정
  note_get   받은 엽서: 고정 본보기 링크 셋(390·320), 주소창에서 지워짐, 여섯 장 넘기기, 「나도 해 보기」 뒤 흔적 없음, 3D 없는 기기, 두 번 연속
  note_edge  받은 엽서의 가장자리: 내 카드 위에 덮였을 때, 구겨진·바랜·새 우표 엽서, 걷는 중, 주소를 못 지웠을 때, 엽서 화면 파일이 끊기거나 대답이 없을 때, 끼워진 창
  (이름을 쉼표로 이으면 한 번에 차례로 돈다: --only note_send,link)
  subpath  /a/b/v4/ 처럼 겹친 경로에서 모든 요청이 그 아래에서 200, 바깥 요청 0, 서비스 워커 범위, 미리보기 그림·아이콘·매니페스트
  fontlook 글꼴과 줄바꿈: 화면의 글이 모두 고운돋움인지, 낱말 가운데서 줄이 바뀌거나 제목 끝줄에 한 글자만 남는 곳이 없는지(폭 320·390)
  own      권리 표시: 이름이 비어 있으면 어디에도 없고, 적으면 첫 화면 아래·결과 아래·카드·저장 그림 구석·「만든 것들」에 찍힌다(이름은 시험용 자리 채움)
  bundle   공개 묶음(make_release.mjs)만 깊은 하위 경로에 띄워 처음부터 결과까지: 첫 화면 아래의 작은 글과 「만든 것들」, 바깥 요청 0, 경로 밖 요청 0, 기기에 갖춘 파일
  update   한 번 다녀간 사람이 새 판이 올라간 뒤 다시 열면 새로 고침 없이 새 판을 본다
  oldsw    옛 판(4398327)의 서비스 워커가 깔린 브라우저에서 새 판을 처음 연다: 브라우저에 남은 옛 파일과 새 파일이 섞여도 손대지 않고 한 번 새로 불러와 열리고, 되풀이하지 않는다(--case 로 하나만)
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


# 받는 쪽 시험에 쓰는 고정 본보기 엽서(가상의 결과로 만든 것. 표가 바뀌어 읽히지 않으면 tests/note_code.test.mjs가 먼저 알린다)
NOTE_FULL = 'r12V7PrCm0Zy4O000AP'  # 카드 넉 장과 눈금 열하나가 다 있고 이름과 그림은 없다
NOTE_NAMED = 'r1IV7PrCm0Zy4O04CzWw-40Do3kuRMDkXi8L0'  # 이름 여덟 자(여덟글자짜리이름)와 토끼 그림
NOTE_WIDE = 'r1EV7PrCm0Zy4O048uAE2ZWeuAE2ZWeuAE2C9'  # 가장 넓은 한글 여덟 자(뷁 여덟)와 호랑이
NOTE_WIDE_W = 'r1cV7PrCm0Zy4O04LtLTrNTLtLTrNTLtLTqIE'  # 가장 넓은 영문 여덟 자(W 여덟)와 원숭이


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
    r = run('link_share', STUB); pg = r.pg; assert '?' in pg.url and '#' not in pg.url and 'at=result' in pg.url, f'엽서가 아닌 # 꼬리는 지우고 물음표 뒤는 그대로 둔다: {pg.url}'
    assert pg.evaluate("__app.cardSalt") is None, '이 조각은 카드 글 고르기 값이 없는 판(round=0)에서 돈다'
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


# ---------- 결과 엽서(링크) ----------
A64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'


def note_seal(head):
    """검사 두 글자를 붙인다(engine/persona-cards-note.js의 check2와 같은 셈). 판 글자만 다른 엽서를 지어 볼 때 쓴다."""
    h = 2166136261
    for ch in head: h = ((h ^ ord(ch)) * 16777619) & 0xffffffff
    h ^= h >> 15; h = (h * 2246822507) & 0xffffffff; h ^= h >> 13
    return head + A64[(h >> 5) & 31] + A64[h & 31]


# 받은 엽서 덮개의 지금 모습. small: 44px보다 낮은 단추, spill: 글이 제 칸을 옆으로 넘친 곳, covers: 화면 가운데를 짚으면 덮개가 잡히는가
NOTE_LOOK = """(() => { const r = document.querySelector('.postcard'); if (!r) return null; const t = (s) => { const e = r.querySelector(s); return e && e.getClientRects().length ? e.textContent.trim() : null; }, c = r.querySelector('.pcard'), mid = document.elementFromPoint(innerWidth / 2, innerHeight / 2), i = r.querySelector('.peek');
  const small = [...r.querySelectorAll('button')].filter((b) => { const q = b.getBoundingClientRect(); return q.width && q.height < 43.5; }).map((b) => b.textContent.trim());
  const spill = [...r.querySelectorAll('.pc-who p, .pc-foot, .pcard p, .pcard h2, .pcard summary, .pcard, .pc-row')].filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map((e) => (e.className || e.tagName) + ' «' + e.textContent.trim().slice(0, 14) + '» ' + e.scrollWidth + '>' + e.clientWidth);
  return { count: document.querySelectorAll('.postcard').length, n: t('.cd-n'), kick: t('.pc-kick'), from: t('.pc-from'), sure: t('.pc-sure'), title: t('.pcard .ribbon'), card: c.dataset.card, text: c.innerText, foot: t('.pc-foot'), start: t('.cd-top [data-a=start]'), peek: !!i && i.complete && i.naturalWidth > 0, kept: t('[data-note=kept]'),
    covers: !!(mid && mid.closest('.postcard')), small, spill, wide: r.scrollWidth > innerWidth + 1, hash: location.hash, search: location.search, inert: document.getElementById('ui').inert, bar: !!r.querySelector('.cd-bar').getClientRects().length, nextOff: r.querySelector('[data-a=next]').disabled, prevOff: r.querySelector('[data-a=prev]').disabled }; })()"""
NOTE_BOXES = ['.postcard .pcard', '.postcard button', '.postcard .pc-who p', '.postcard .pc-foot', '.postcard .cd-n']
# 메모리와 화면에 친구 엽서의 흔적이 남았는가: 받은 글자열, 카드 글, 이름을 __app(얕게 네 겹)과 문서 글에서 찾는다
NOTE_TRACE = """(words) => { const hit = [], seen = new Set(); const walk = (v, path, d) => { if (v == null || d > 4) return; if (typeof v === 'string') { for (const w of words) if (v.includes(w)) hit.push(path + ': ' + w); return; } if (typeof v !== 'object' || seen.has(v)) return; const p = Object.getPrototypeOf(v); if (p !== Object.prototype && p !== Array.prototype && d > 0) return; seen.add(v); for (const k of Object.keys(v)) { let x; try { x = v[k]; } catch (_) { continue; } walk(x, path + '.' + k, d + 1); } };
  walk(window.__app, '__app', 0); const doc = document.documentElement.outerHTML; for (const w of words) if (doc.includes(w)) hit.push('문서: ' + w); for (const w of words) if (location.href.includes(w) || document.title.includes(w)) hit.push('주소나 제목: ' + w); return hit; }"""
# 엽서가 뜬 때를 적어 둔다(게임이 열린 때와 견준다)
NOTE_WATCH = "window.__noteAt = null; new MutationObserver(() => { if (window.__noteAt == null && document.querySelector('.postcard .pcard')) window.__noteAt = Math.round(performance.now()); }).observe(document, { childList: true, subtree: true });"


class Bad(list):
    """어긋난 것을 모았다가 끝에 한꺼번에 알린다(한 번 돌려 모두 보려고)."""
    def need(self, cond, msg):
        if not cond: self.append(str(msg)[:400]); print('  ✗', str(msg)[:400], flush=True)
        return bool(cond)


def note_open(br, base, name, code, shots, size=(390, 844), query='nosw=1&rm=1', init=None, ctx=None, wait=True, until='load'):
    """엽서 링크를 처음 여는 창. 주소에는 시험용 값과 꼬리표도 일부러 섞는다(엽서를 연 창에서는 nogl·rm·nosw만 남아야 한다)."""
    c = ctx or touch_ctx(br, size); c.add_init_script(NOTE_WATCH + (init or ''))
    r = G.Run(br, base, name, size, query, shots, offline_ctx=c, draw=True); r.url += '#' + code; r.pg.goto(r.url, wait_until=until)
    if wait: r.pg.wait_for_selector('.postcard .pcard', timeout=30000); time.sleep(.5)
    return r


def note_page(r, bad, label, shot=True):
    """지금 장을 살핀다: 넘침, 작은 단추, 화면 밖."""
    pg = r.pg; time.sleep(.55); L = pg.evaluate(NOTE_LOOK)
    if not bad.need(L is not None, f'{label}: 엽서가 없다'): return None
    bad.need(not L['spill'], f"{label}: 글이 칸을 넘친다 {L['spill']}"); bad.need(not L['small'], f"{label}: 작은 단추 {L['small']}"); bad.need(not L['wide'], f'{label}: 덮개가 옆으로 넘친다')
    out = pg.evaluate(INVIEW, NOTE_BOXES); bad.need(not out, f'{label}: 화면 밖 {out}'); bad.need(L['covers'] and L['count'] == 1, f"{label}: 덮개가 화면을 덮지 않았거나 둘이다 {L['covers']} {L['count']}")
    bad.need(L['foot'] and '확인할 수 없습니다' in L['foot'] and '정식 검사가 아닙니다' in L['foot'], f"{label}: 장마다 있어야 할 두 줄이 없다 {L['foot']}")
    if shot: r.shot(label)
    return L


def t_note_get(br, base, shots, out):
    rep = out['note_get'] = {}; bad = Bad()
    # 가) 카드와 눈금이 다 있는 엽서(이름·그림 없음), 390x844. 주소에 시험용 값과 꼬리표를 섞어 연다
    r = note_open(br, base, 'get_full', NOTE_FULL, shots, query='q=high&nosw=1&rm=1&at=result&plan=short&name=x&utm_source=kakao&fbclid=abc'); pg = r.pg
    rep['url_after'] = pg.url; bad.need(pg.url == base + 'index.html?rm=1&nosw=1', f'엽서를 연 창의 주소에 # 나 다른 값이 남았다: {pg.url}')
    L = note_page(r, bad, 'p1_nick') or {}
    bad.need(L.get('n') == '1 / 6' and L.get('title') == '별호' and L.get('card') == 'nickname', f"첫 장 {L.get('n')} {L.get('title')}")
    bad.need(L.get('kick') == '여행길에서 엽서가 한 장 왔습니다' and L.get('from') == '친구의 엽서' and L.get('sure') is None, f"머리 줄 {L.get('kick')} / {L.get('from')} / {L.get('sure')}")
    bad.need('쉬는 시간부터 정해 놓고 일하는 여행자' in (L.get('text') or ''), f"별호 글 {L.get('text')}")
    bad.need(L.get('kept') and '주소창에서도 지웠습니다' in L['kept'] and '방문 기록에 남아 있을 수 있습니다' in L['kept'] and '한 번 더 누르면' in L['kept'], f"첫 장 안내 {L.get('kept')}")
    bad.need(L.get('start') == '나도 해 보기' and L.get('peek') is False and L.get('inert') is True and L.get('prevOff') is True, f"단추·그림·뒤쪽 화면 {L.get('start')} {L.get('peek')} {L.get('inert')}")
    bad.need('1990' not in json.dumps(L, ensure_ascii=False), '엽서에 태어난 해가 보인다')
    titles = [L.get('title')]
    for i, want in enumerate(['나라는 국밥', '이럴 때 나는', '길동무', '걸음이 기운 쪽', '엽서는 여기까지']):
        pg.locator('.postcard [data-a=next]').click(); P = note_page(r, bad, f'p{i + 2}_{["bowl", "daily", "mates", "scale", "end"][i]}') or {}; titles.append(P.get('title'))
        if want == '이럴 때 나는': bad.need(pg.locator('.postcard .pcard .fr').count() == 2 and '고른 답으로 그려 본 모습' in P.get('text', ''), f"이럴 때 나는 {P.get('text')}")
        if want == '걸음이 기운 쪽':
            S = rep['scale'] = pg.evaluate("(() => { const c = document.querySelector('.postcard .pcard'), rows = (root) => [...root.querySelectorAll('.pc-row')].filter((e) => !e.closest('details:not([open])')).map((e) => ({ label: e.getAttribute('aria-label'), on: [...e.querySelectorAll('.pc-cells i')].map((i) => i.classList.contains('on') ? 1 : 0).join(''), bold: [...e.querySelectorAll('.pc-sides .on')].map((x) => x.textContent) })); const first = rows(c); c.querySelector('details summary').click(); return { letters: [...c.querySelectorAll('.pc-ltrs b')].map((b) => b.textContent + ':' + b.className), say: c.querySelector('.pc-ltrs').getAttribute('aria-label'), first, all: rows(c), text: c.innerText }; })()")
            bad.need([x.split(':')[0] for x in S['letters']] == list('ISFJ') and S['letters'][0].endswith('t-leaning') and S['letters'][1].endswith('t-clear'), f"네 글자 {S['letters']}")
            bad.need(len(S['first']) == 4 and len(S['all']) == 11 and all(x['on'].count('1') == 1 for x in S['all']), f"다섯 칸 줄 {len(S['first'])} {len(S['all'])} {[x['on'] for x in S['all']]}")
            bad.need(S['all'][0]['on'] == '01000' and S['all'][1]['on'] == '00001' and S['all'][2]['on'] == '10000' and '조금' in S['all'][0]['label'] and '뚜렷' in S['all'][1]['label'], f"칸의 자리 {S['all'][:3]}")
            bad.need('다른 사람과 견준 값이 아닙니다' in S['text'] and '다른 길을 걸으면 자주 달라집니다' in S['text'], '눈금 장의 안내가 없다'); note_page(r, bad, 'p5_scale_open')
        if want == '엽서는 여기까지': bad.need('21걸음' in P.get('text', '') and '나도 해 보기' in P.get('text', '') and '이 창 안에서만 씁니다' in P.get('text', '') and P.get('nextOff') is True and P.get('kept'), f"끝 장 {P.get('text')}")
    rep['titles'] = titles; bad.need(titles == ['별호', '나라는 국밥', '이럴 때 나는', '길동무', '걸음이 기운 쪽', '엽서는 여기까지'], titles)
    bad.need('살며 기른 것' not in titles and pg.locator('.postcard details.fold, .postcard details.why, .postcard [data-ask], .postcard [data-share]').count() == 0, '엽서에 접힌 줄이나 「왜?」, 더 묻기, 그림 저장이 있다')
    # 글쇠와 밀기로 넘긴다
    pg.keyboard.press('ArrowLeft'); time.sleep(.4); bad.need(pg.evaluate(NOTE_LOOK)['n'] == '5 / 6', '왼쪽 화살표로 넘어가지 않는다')
    vw, vh = pg.viewport_size['width'], pg.viewport_size['height']; pg.mouse.move(vw * .25, vh * .5); pg.mouse.down(); pg.mouse.move(vw * .8, vh * .5, steps=6); pg.mouse.up(); time.sleep(.5); bad.need(pg.evaluate(NOTE_LOOK)['n'] == '4 / 6', f"밀어서 넘어가지 않는다 {pg.evaluate(NOTE_LOOK)['n']}")
    # 게임은 그 밑에서 다 열리고, 엽서를 덮을 때까지 첫 인사를 시작하지 않는다
    wait_ready(pg); time.sleep(4.0); p = pg.evaluate(G.PROBE); marks = dict(pg.evaluate("__app.marks")); rep['note_shown_ms'] = pg.evaluate("window.__noteAt"); rep['game_loaded_ms'] = marks.get('loaded')
    bad.need(not p['bubble'] and not p['res'] and not p['cards'] and pg.evaluate("__app.walking") is False, f'엽서를 보는 동안 게임이 시작했다 {p}'); bad.need(rep['note_shown_ms'] is not None and rep['game_loaded_ms'] and rep['note_shown_ms'] < rep['game_loaded_ms'], f"엽서가 게임보다 늦게 떴다 {rep['note_shown_ms']} / {rep['game_loaded_ms']}")
    for key in ['Enter', 'Space', 'Escape']: pg.keyboard.press(key)
    pg.mouse.click(vw / 2, vh * .45); time.sleep(.6); p = pg.evaluate(G.PROBE); bad.need(not p['bubble'] and not p['sheet'] and pg.locator('.postcard').count() == 1, f'엽서 위의 손길과 글쇠가 게임으로 샜다 {p}')
    st = rep['stores'] = pg.evaluate(G.STORES); bad.need(all(v == 0 for v in st.values()), f'기기나 주소에 남은 것이 있다 {st}'); rep['history_len'] = pg.evaluate("history.length")
    # 「나도 해 보기」: 덮개를 떼고 첫 인사가 시작한다. 친구 엽서의 흔적은 메모리에도 화면에도 주소에도 없다
    pg.locator('.postcard .cd-top [data-a=start]').click(); time.sleep(.3); bad.need(pg.locator('.postcard').count() == 0 and pg.evaluate("document.getElementById('ui').inert") is False, '덮개가 남았거나 뒤쪽 화면이 막혀 있다')
    try:
        # 첫 인사는 「어떤 그림으로 볼까」를 먼저 묻는다(그 대목이 생긴 뒤로 말풍선은 그림을 고른 다음에 뜬다). 고르고 나서 할아버지의 말이 이어지는지까지 본다
        G.wait_js(pg, "!!document.querySelector('.bubble.on, .draw-ask.on [data-a=draw-go]')", 25); rep['greeting_first'] = 'draw' if pg.locator('.draw-ask.on [data-a=draw-go]').count() else 'bubble'
        if rep['greeting_first'] == 'draw': time.sleep(.5); pg.locator('.draw-ask.on [data-a=draw-go]').click(timeout=8000); G.wait_js(pg, "!document.querySelector('.draw-ask')", 10)
        G.wait_js(pg, "!!document.querySelector('.bubble.on') && !document.querySelector('.draw-ask')", 25); rep['greeting_after_close'] = True
    except Exception as e: bad.need(False, f'「나도 해 보기」 뒤 첫 인사가 시작하지 않았다 ({type(e).__name__})')
    time.sleep(.5); r.shot('after_start'); tr = rep['trace_after'] = pg.evaluate(NOTE_TRACE, [NOTE_FULL, '쉬는 시간부터', '얼큰 왁자', 'postcard']); bad.need(not tr, f'친구 엽서의 흔적이 남았다 {tr}')
    bad.need(pg.url == base + 'index.html?rm=1&nosw=1' and pg.evaluate("__app.look") is None and not pg.evaluate("Object.keys(__app.cardFaces || {}).length"), f'주소나 내 모습이 달라졌다 {pg.url}')
    st2 = pg.evaluate(G.STORES); bad.need(all(v == 0 for v in st2.values()), f'닫은 뒤 기기에 남은 것이 있다 {st2}')
    try: quiet_errors(r)
    except AssertionError as e: bad.need(False, e)
    r.close(); r.ctx.close()
    # 나) 이름 여덟 자와 토끼 그림. 이름 줄 바로 밑에 「보낸 사람이 적은 것」이 붙고, 3D가 준비되면 얼굴이 올라온다(흰빛)
    r = note_open(br, base, 'get_named', NOTE_NAMED, shots); pg = r.pg; L = note_page(r, bad, 'p1_before_face', shot=False) or {}
    bad.need(L.get('from') == '여덟글자짜리이름의 엽서' and L.get('sure') and '이름은 보낸 사람이 적은 것입니다' in L['sure'] and '확인할 수 없습니다' in L['sure'], f"이름 줄 {L.get('from')} / {L.get('sure')}")
    bad.need('일하는 토끼' in (L.get('text') or '') and '여덟글자짜리이름' not in (L.get('text') or ''), f"별호 글 {L.get('text')}")
    try: G.wait_js(pg, "(() => { const i = document.querySelector('.postcard .peek'); return !!i && i.complete && i.naturalWidth > 0; })()", 40); rep['face'] = True
    except AssertionError: rep['face'] = False; bad.need(False, '동물을 고른 엽서인데 얼굴이 올라오지 않았다')
    L = note_page(r, bad, 'p1_named') or {}; pg.locator('.postcard [data-a=next]').click(); P = note_page(r, bad, 'p2_named', shot=False) or {}
    bad.need(P.get('from') == '여덟글자짜리이름의 엽서' and P.get('sure') is None and P.get('kick') is None and P.get('peek') is False, f"둘째 장의 이름 줄 {P}")
    pg.locator('.postcard .cd-top [data-a=start]').click(); time.sleep(.4); tr = pg.evaluate(NOTE_TRACE, [NOTE_NAMED, '여덟글자짜리이름', '일하는 토끼']); bad.need(not tr and pg.evaluate("__app.look") is None and not pg.evaluate("Object.keys(__app.cardFaces || {}).length"), f'닫은 뒤 흔적 {tr}')
    try: quiet_errors(r)
    except AssertionError as e: bad.need(False, e)
    r.close(); r.ctx.close()
    # 다) 320x568, 3D 없는 기기, 가장 넓은 이름. 떠 있을 때 다른 엽서가 오면 내용만 바뀐다(두 번 연속)
    r = note_open(br, base, 'get_small', NOTE_WIDE, shots, size=(320, 568), query='nogl=1&nosw=1&rm=1&at=result'); pg = r.pg
    bad.need(pg.url == base + 'index.html?nogl=1&rm=1&nosw=1', f'주소 {pg.url}'); L = note_page(r, bad, 's1_wide_ko') or {}; bad.need(L.get('from') == '뷁뷁뷁뷁뷁뷁뷁뷁의 엽서' and L.get('peek') is False, f"좁은 화면 이름 줄 {L.get('from')}")
    pg.evaluate(f"location.hash = '#{NOTE_WIDE_W}'"); time.sleep(.9); L = note_page(r, bad, 's1_wide_en') or {}
    bad.need(L.get('from') == 'WWWWWWWW의 엽서' and L.get('n') == '1 / 6' and L.get('count') == 1 and '#' not in pg.url and '일하는 원숭이' in (L.get('text') or ''), f"두 번째 엽서 {L.get('from')} {L.get('n')} {pg.url}")
    for i in range(5):
        pg.locator('.postcard [data-a=next]').click(); P = note_page(r, bad, f's{i + 2}')
        if i == 3: pg.locator('.postcard details summary').click(); note_page(r, bad, 's5_open')
    time.sleep(2.5); p = pg.evaluate(G.PROBE); bad.need(not p['bubble'], '글자 화면이 엽서를 보는 동안 첫 인사를 시작했다')
    pg.locator('.postcard .pcard [data-a=start]').click(); time.sleep(.3); bad.need(pg.locator('.postcard').count() == 0, '끝 장의 단추로 닫히지 않는다')
    try: G.wait_js(pg, "!!document.querySelector('.bubble.on')", 20)
    except AssertionError: bad.need(False, '글자 화면에서 「나도 해 보기」 뒤 첫 인사가 시작하지 않았다')
    bad.need(pg.locator('.res, .cards').count() == 0, '엽서 링크에 섞인 시험용 값(at=result)이 먹었다'); tr = pg.evaluate(NOTE_TRACE, [NOTE_WIDE, NOTE_WIDE_W, 'WWWWWWWW', '뷁']); bad.need(not tr, f'닫은 뒤 흔적 {tr}')
    try: quiet_errors(r)
    except AssertionError as e: bad.need(False, e)
    r.close(); r.ctx.close()
    print(json.dumps(rep, ensure_ascii=False, indent=1), flush=True); assert not bad, f'받은 엽서: {len(bad)}곳이 어긋났다\n' + '\n'.join(bad)


def t_note_send(br, base, shots, out):
    rep = out['note_send'] = {}; bad = Bad(); q = 'q=high&nosw=1&rm=1&plan=short&at=result&round=7&pick=1&name=' + G.urllib.parse.quote('보름')  # pick=1: 예시 답을 한 칸 밀어야 아는 갈래가 생긴다(pick=0인 판은 아는 갈래가 0이라 엽서를 만들지 않는다)
    MODS = "location.origin + location.pathname.replace(/index\\.html$/, '')"
    SHEET = """(() => { const s = document.querySelector('.sheet.notesheet'); if (!s) return null; const t = (k) => { const e = s.querySelector(k); return e && e.getClientRects().length ? e.textContent.trim() : null; };
      const small = [...s.querySelectorAll('button, select, input[type=checkbox]')].filter((b) => { const q = (b.type === 'checkbox' ? b.closest('label') : b).getBoundingClientRect(); return q.width && q.height < 43.5; }).map((b) => b.textContent.trim() || b.id);
      const spill = [...s.querySelectorAll('p, h3, small, label, .nt-pv, .pc-row')].filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map((e) => (e.className || e.tagName) + ' «' + e.textContent.trim().slice(0, 12) + '»');
      return { h3: t('h3'), open: t('.nt-open'), head: t('.nt-h'), from: t('.nt-from'), body: s.querySelector('.nt-body').innerText, omit: t('.nt-omit'), on: s.querySelector('#nt-on').checked, name: s.querySelector('#nt-name').value, nameShown: !!s.querySelector('.nt-name').getClientRects().length, bad: t('.nt-bad'), pic: s.querySelector('#nt-pic').value, pics: s.querySelectorAll('#nt-pic option').length, warn: t('.nt-warn'), same: t('.nt-same'), fail: t('.nt-fail'), go: s.querySelector('[data-x=s]').textContent.trim(), goOff: s.querySelector('[data-x=s]').disabled, plain: t('[data-x=g]'), rows: s.querySelectorAll('.nt-pv .pc-row').length, small, spill, wide: s.scrollWidth > s.clientWidth + 1, font: Math.min(...[...s.querySelectorAll('input:not([type=checkbox]), select')].map((e) => parseFloat(getComputedStyle(e).fontSize))), bottom: Math.round(s.getBoundingClientRect().bottom), inner: innerHeight }; })()"""
    def run(name, init, perms=None):
        c = touch_ctx(br, (390, 844)); c.add_init_script(init)
        if perms and G.PHONE['engine'] == 'chromium': c.grant_permissions(perms, origin=base.rstrip('/'))
        r = G.Run(br, base, name, (390, 844), q, shots, offline_ctx=c); r.keep_cards = True; r.pg.goto(r.url); wait_ready(r.pg); G.wait_js(r.pg, "!!document.querySelector('.cards .pcard')", 60); time.sleep(.8); return r
    def pick(pg, sel, value): pg.select_option(sel, value); time.sleep(.25); return pg.evaluate(SHEET)
    # 가) 공유 창이 있는 기기
    r = run('send', STUB); pg = r.pg; url0 = pg.url
    one = rep['first_card'] = pg.evaluate("(() => { const c = document.querySelector('.cards .pcard'), n = c.querySelector('[data-note=road]'); return { road: n && n.textContent, spill: [...c.querySelectorAll('p, h2')].filter((e) => e.scrollWidth > e.clientWidth + 1).length, big: c.querySelector('.nm').textContent, salt: __app.cardSalt, year: __app.look && __app.look.animal }; })()")
    bad.need(one['road'] and '다른 길을 걸으면' in one['road'] and '자주 달라집니다' in one['road'] and not one['spill'], f'별호 카드의 한 줄 {one}'); bad.need(one['salt'] is not None, '카드 글 고르기 값이 비었다'); r.shot('card_nick')
    to_share_card(pg); time.sleep(.3); card = pg.inner_text('.cards .pcard'); bad.need(pg.inner_text('.cards [data-link]').strip() == '친구에게 엽서 보내기' and '태어난 때는 적지 않습니다' in card, f'끝 장의 단추와 한 줄 {card[-120:]}'); r.shot('card_share')
    pg.locator('.cards [data-link]').click(); pg.wait_for_selector('.sheet.on.notesheet'); time.sleep(.6); S = rep['sheet'] = pg.evaluate(SHEET); r.shot('sheet_top')
    bad.need(S['h3'] == '친구에게 엽서 보내기' and S['open'] and '링크를 가진 사람은 누구나 아래 내용을 볼 수 있고' in S['open'] and '거둘 수 없습니다' in S['open'], f"봉투 안내 {S['open']}")
    bad.need(S['head'] == '엽서에 적히는 것' and S['from'] == '보내는 이: 적지 않음' and '그림: 없음' in S['body'] and '별호' in S['body'] and '나라는 국밥' in S['body'] and '이럴 때 나는' in S['body'] and '길동무' in S['body'] and '길에서 드러난 네 글자' in S['body'] and S['rows'] == 11, f"미리 보기 {S['from']} / {S['body'][:160]} / {S['rows']}")
    bad.need(S['on'] is False and S['nameShown'] is False and S['pic'] == '' and S['pics'] == 13 and S['warn'] is None and S['bad'] is None and S['fail'] is None and S['goOff'] is False, f"처음 고름 {S['on']} {S['pic']} {S['pics']} {S['warn']} {S['fail']}")
    bad.need('띠와 나이' in S['omit'] and '살며 기른 것' in S['omit'] and '여덟 글자' in S['omit'] and S['same'] and '같은 사람의 것임을' in S['same'] and S['plain'] == '결과 없이 게임 주소만 보내기', f"적지 않는 것 {S['omit']}")
    bad.need(not S['small'] and not S['spill'] and not S['wide'] and S['font'] >= 16 and S['bottom'] <= S['inner'] + 1, f"종이 꼴 {S['small']} {S['spill']} {S['wide']} {S['font']}")
    # 이름: 꺼진 채 시작, 켜면 길에서 쓴 이름. 막을 낱말은 칸 밑에 알리고 싣지 않는다. 숫자와 빈칸은 걸러진다
    pg.locator('#nt-on').check(); time.sleep(.3); S = pg.evaluate(SHEET); bad.need(S['nameShown'] and S['name'] == '보름' and S['from'] == '보내는 이: 보름', f"이름 켜기 {S['name']} {S['from']}")
    pg.fill('#nt-name', 'Admin'); time.sleep(.3); S = pg.evaluate(SHEET); bad.need(S['bad'] == '이 낱말은 엽서 이름에 쓸 수 없습니다.' and S['from'] == '보내는 이: 적지 않음' and S['goOff'] is False, f"막을 낱말 {S['bad']} {S['from']}"); r.shot('sheet_blocked')
    pg.fill('#nt-name', '달빛1 2<b>'); time.sleep(.3); S = pg.evaluate(SHEET); bad.need(S['bad'] is None and S['from'] == '보내는 이: 달빛b' and S['name'] == '달빛1 2<b>', f"거른 이름 {S['from']} {S['name']}")
    pg.fill('#nt-name', '달빛 12'); pg.locator('#nt-pic').focus(); time.sleep(.3); S = pg.evaluate(SHEET); bad.need(S['name'] == '달빛' and S['from'] == '보내는 이: 달빛', f"칸에서 나간 뒤 {S['name']} {S['from']}")
    # 그림: 「그리지 않음」에서 시작. 태어난 해나 달의 동물을 고르면 그 자리에서 알린다
    born = rep['born'] = pg.evaluate(f"import({MODS} + 'game/cast.js').then((m) => m.bornLooks(__app.saju).map((l) => [l.animal, l.tag]))"); year = born[0][0]; month = next((a for a, t in born if t == '태어난 달'), year)
    S = pick(pg, '#nt-pic', year); bad.need(S['warn'] and '태어난 해' in S['warn'] and '짐작할 수 있습니다' in S['warn'] and '직접 고른 그림 말고는 띠와 나이를 적지 않습니다' in S['omit'], f"해의 동물 {S['warn']} / {S['omit'][-40:]}"); r.shot('sheet_year_animal')
    if month != year: S = pick(pg, '#nt-pic', month); bad.need(S['warn'] and '태어난 달' in S['warn'] and '태어난 해' not in S['warn'], f"달의 동물 {S['warn']}")
    other = next(a for a in ['rabbit', 'pig', 'ox'] if a not in (year, month)); ko = {'rabbit': '토끼', 'pig': '돼지', 'ox': '소'}[other]
    S = rep['sheet_final'] = pick(pg, '#nt-pic', other); bad.need(S['warn'] is None and f'그림: {ko}' in S['body'] and ko in S['body'].split('별호')[1][:60] and not S['small'] and not S['spill'] and not S['wide'], f"다른 동물 {S['warn']} {S['body'][:120]} {S['spill']}")
    pg.evaluate("document.querySelector('.sheet.notesheet').scrollTop = 1e5"); time.sleep(.3); r.shot('sheet_bottom'); pg.evaluate("document.querySelector('.sheet.notesheet .nt-pv').scrollTop = 1e5"); pg.evaluate("document.querySelector('.sheet.notesheet').scrollTop = 0"); time.sleep(.3); r.shot('sheet_preview_rows')
    # 엽서 보내기: 공유 창에는 제목과 주소만 넘어간다. 보내는 사람의 주소창은 그대로다
    pg.evaluate("document.querySelector('.sheet.notesheet [data-x=s]').click()"); G.wait_js(pg, "window.__shared.length === 1", 10); a = rep['shared'] = pg.evaluate("window.__shared[0]"); url = a['url'] or ''; code = url.split('#')[-1]
    bad.need(a['keys'] == ['title', 'url'] and a['title'] == '나를 찾아가는 여행' and not a['files'] and url.startswith(base + '#r1') and url.count('#') == 1 and '?' not in url and len(code) == 23 and all(ch in A64 for ch in code), f'넘긴 것 {a}')
    bad.need(not any(s in json.dumps(a, ensure_ascii=False) for s in G.SECRETS + ['보름', '달빛']), f'넘긴 것에 태어난 때나 이름 글자가 날것으로 있다 {a}')
    time.sleep(.6); bad.need(pg.url == url0 and '#' not in pg.url and pg.locator('.sheet.notesheet').count() == 0, f'보내는 사람의 주소창이 달라졌거나 종이가 남았다 {pg.url}')
    st = rep['stores'] = pg.evaluate(G.STORES); bad.need(all(v == 0 for v in st.values()), f'기기나 주소에 남은 것이 있다 {st}')
    # 받는 쪽이 푼 것이 내 화면의 카드와 같다(같은 그림, 털빛 없음)
    same = rep['decoded'] = pg.evaluate("(async ([root, code, animal]) => { const N = await import(root + 'engine/persona-cards-note.js'), C = await import(root + 'game/cards.js'), got = N.readNote(code), v = got.ok ? N.noteCards(got.picks) : null; return { ok: got.ok, name: v && v.name, animal: v && v.animal, same: !!v && N.frontsOf(v.cards) === N.frontsOf(C.buildCards(__app, { animal, color: null })), nick: v && v.cards[0].front[0].big, picks: got.ok ? Object.keys(got.picks).sort() : null }; })", [base, code, other])
    bad.need(same['ok'] and same['same'] and same['name'] == '달빛' and same['animal'] == other and same['nick'].endswith(ko) and same['picks'] == ['animal', 'bowl', 'daily', 'mates', 'name', 'nick', 'st'], f'푼 엽서 {same}')
    # 그 주소를 새 창에서 연다: 같은 별호가 보이고 주소창에서 지워진다
    pg2 = r.ctx.new_page(); pg2.goto(url); pg2.wait_for_selector('.postcard .pcard', timeout=30000); time.sleep(.6); L = rep['received'] = pg2.evaluate(NOTE_LOOK)
    bad.need(L['from'] == '달빛의 엽서' and same['nick'].replace(' ', '') in L['text'].replace(' ', '').replace('\n', '') and pg2.url == base and L['start'] == '나도 해 보기', f"받은 엽서 {L['from']} {L['text'][:60]} {pg2.url}")
    if shots: pg2.screenshot(path=str(Path(shots) / 'send_received.png'))
    pg2.close()
    # 지난 여정을 다시 보는 화면에는 엽서 단추가 없다(게임 주소만)
    pg.locator('.cards [data-a=detail]').click(); G.wait_js(pg, "!!document.querySelector('.res.on .tabs [role=tab]')", 20); time.sleep(.6); keep = pg.inner_text('.res .keep'); bad.need('내가 보낸 그림과 엽서만 받은 사람에게 남습니다' in keep, f'결과 밑의 약속 글 {keep}')
    pg.locator('.res-top [data-a=share]').click(); pg.wait_for_selector('.sheet.on'); time.sleep(.4); bad.need(pg.inner_text('.sheet [data-x=l]').strip() == '친구에게 엽서 보내기', '풀이의 공유 종이 단추'); pg.locator('.sheet [data-x=l]').click(); time.sleep(.6); bad.need(pg.locator('.sheet.notesheet').count() == 1, '풀이의 공유 종이에서 엽서 종이가 열리지 않는다')
    pg.keyboard.press('Escape'); time.sleep(.6); bad.need(pg.locator('.sheet').count() == 0, '종이가 닫히지 않는다')
    pg.locator('.res [data-a=again]').click(); r.until(lambda p: p['bubble'] and not p['res'], timeout=40, advance=False)
    pg.evaluate("import('./game/trail.js').then(m => { m.pastSheet(__app); })"); pg.wait_for_selector('.sheet.on'); time.sleep(.4); pg.locator('.sheet [data-open]').first.click(); time.sleep(1.4)
    if pg.locator('.cards').count() == 0: pg.evaluate("(() => { const b = [...document.querySelectorAll('.res')].pop().querySelector('[data-a=cards]'); if (b) b.click(); })()"); time.sleep(.8)
    to_share_card(pg); past = rep['past'] = pg.evaluate("({ view: !!__app.viewPast, salt: __app.cardSalt, label: document.querySelector('.cards [data-link]').textContent.trim(), card: document.querySelector('.cards .pcard').innerText })")
    bad.need(past['view'] and past['salt'] is not None and past['label'] == '친구에게 링크 보내기' and '첫 화면 주소만' in past['card'], f'지난 여정의 끝 장 {past}'); r.shot('past_share_card')
    pg.locator('.cards [data-link]').click(); G.wait_js(pg, "window.__shared.length === 2", 10); bad.need(pg.evaluate("window.__shared[1].url") == base, '지난 여정에서 보낸 주소에 결과가 실렸다')
    try: quiet_errors(r)
    except AssertionError as e: bad.need(False, e)
    r.close(); r.ctx.close()
    # 나) 공유 창이 없는 기기: 엽서 주소를 복사하고 알린다. 「결과 없이 게임 주소만」은 첫 화면 주소만. 복사도 막히면 주소를 보여 준다
    r = run('send_copy', NOSHARE + " window.__copied = []; try { const w = navigator.clipboard.writeText.bind(navigator.clipboard); navigator.clipboard.writeText = (t) => { if (window.__noCopy) return Promise.reject(new Error('no')); window.__copied.push(t); return w(t).catch(() => undefined); }; } catch (_) { const ex = document.execCommand.bind(document); document.execCommand = (c, ...a) => { if (window.__noCopy) return false; if (c === 'copy') { const e = document.activeElement; window.__copied.push(e && e.value); } return ex(c, ...a) || true; }; }", perms=['clipboard-read', 'clipboard-write']); pg = r.pg
    to_share_card(pg); pg.locator('.cards [data-link]').click(); pg.wait_for_selector('.sheet.on.notesheet'); time.sleep(.5)
    pg.evaluate("document.querySelector('.sheet.notesheet [data-x=g]').click()"); pg.wait_for_selector('.toast.on', timeout=8000); time.sleep(.3); t1 = pg.inner_text('.toast'); bad.need(pg.evaluate("window.__copied") == [base] and '주소를 복사했습니다' in t1, f'게임 주소만 보내기 {pg.evaluate("window.__copied")} {t1}')
    pg.evaluate("document.querySelector('.sheet.notesheet [data-x=s]').click()"); G.wait_js(pg, "window.__copied.length === 2", 8); time.sleep(.5); t2 = rep['toast'] = pg.inner_text('.toast'); c2 = pg.evaluate("window.__copied[1]")
    bad.need('엽서 링크를 복사했습니다' in t2 and c2.startswith(base + '#r1') and len(c2.split('#')[1]) == 19 and '#' not in pg.url, f'엽서 복사 {t2} {c2}'); r.shot('copied_toast'); time.sleep(.5); bad.need(pg.locator('.sheet.notesheet').count() == 0, '복사한 뒤 종이가 닫히지 않았다')
    pg.evaluate("window.__noCopy = true; if (!navigator.clipboard) document.execCommand = () => false; else document.execCommand = () => false;"); pg.locator('.cards [data-link]').click(); pg.wait_for_selector('.sheet.on.notesheet'); time.sleep(.5); pg.evaluate("document.querySelector('.sheet.notesheet [data-x=s]').click()")
    pg.wait_for_selector('.sheet.on .urlbox', timeout=8000); time.sleep(.4); box = rep['url_shown'] = pg.evaluate("(() => { const i = document.querySelector('.sheet .urlbox'); return { value: i.value, label: i.getAttribute('aria-label'), font: parseFloat(getComputedStyle(i).fontSize), note: i.nextElementSibling.textContent }; })()")
    bad.need(box['value'] == c2 and box['label'] == '엽서 주소' and box['font'] >= 16 and '태어난 때는 적지 않습니다' in box['note'], f'주소 상자 {box}'); r.shot('url_shown')
    try: quiet_errors(r)
    except AssertionError as e: bad.need(False, e)
    r.close(); r.ctx.close()
    print(json.dumps(rep, ensure_ascii=False, indent=1), flush=True); assert not bad, f'엽서 보내기: {len(bad)}곳이 어긋났다\n' + '\n'.join(bad)


def t_note_edge(br, base, shots, out):
    rep = out['note_edge'] = {}; bad = Bad(); HASH = "(h) => { location.hash = '#' + h; }"
    # 가) 내 결과 카드 2장째를 보던 중에 엽서가 온다(같은 창, 새로 불러오지 않음): 엽서를 넘겨도 내 카드는 그대로, 단추는 「닫기」
    c = touch_ctx(br, (390, 844)); c.add_init_script(NOTE_WATCH); r = G.Run(br, base, 'edge_mine', (390, 844), 'q=high&nosw=1&rm=1&plan=short&at=result&round=7&pick=1&name=' + G.urllib.parse.quote('보름'), shots, offline_ctx=c); r.keep_cards = True; pg = r.pg; pg.goto(r.url); wait_ready(pg); G.wait_js(pg, "!!document.querySelector('.cards .pcard')", 60); time.sleep(.8)
    pg.locator('.cards [data-a=next]').click(); time.sleep(.6); MINE = "({ n: document.querySelector('.cards .cd-n').textContent, title: document.querySelector('.cards .pcard .ribbon').textContent, text: document.querySelector('.cards .pcard').innerText, look: JSON.stringify(__app.look), faces: Object.keys(__app.cardFaces || {}).sort().join(), type: __app.persona.type, salt: __app.cardSalt, name: __app.name })"; m0 = rep['mine_before'] = pg.evaluate(MINE); url0 = pg.url
    pg.evaluate(HASH, NOTE_NAMED); pg.wait_for_selector('.postcard .pcard', timeout=15000); time.sleep(.8); L = note_page(r, bad, 'over_cards') or {}
    bad.need(L.get('start') == '닫기' and L.get('from') == '여덟글자짜리이름의 엽서' and '#' not in pg.url, f"내 결과 위의 엽서 {L.get('start')} {L.get('from')} {pg.url}"); bad.need('at=result' not in pg.url and pg.url == base + 'index.html?rm=1&nosw=1', f'엽서를 받은 창의 주소 {pg.url}')
    try: G.wait_js(pg, "(() => { const i = document.querySelector('.postcard .peek'); return !!i && i.complete && i.naturalWidth > 0; })()", 10); rep['face_over_cards'] = True
    except AssertionError: rep['face_over_cards'] = False; bad.need(False, '게임이 열린 창에서 받은 엽서에 얼굴이 없다')
    for key in ['ArrowRight', 'ArrowRight', 'Enter', 'Space']: pg.keyboard.press(key); time.sleep(.25)
    vw, vh = pg.viewport_size['width'], pg.viewport_size['height']; pg.mouse.move(vw * .8, vh * .5); pg.mouse.down(); pg.mouse.move(vw * .2, vh * .5, steps=6); pg.mouse.up(); time.sleep(.5)
    bad.need(pg.evaluate(NOTE_LOOK)['n'] == '4 / 6', f"엽서가 넘어가지 않았다 {pg.evaluate(NOTE_LOOK)['n']}"); m1 = pg.evaluate(MINE); bad.need(m1 == m0, f'엽서를 넘기는 동안 내 카드가 달라졌다 {m0} → {m1}')
    pg.locator('.postcard [data-a=next]').click(); pg.locator('.postcard [data-a=next]').click(); P = note_page(r, bad, 'over_cards_end') or {}; bad.need('닫기' in P.get('text', '') and '21걸음' not in P.get('text', ''), f"내 결과 위 끝 장 {P.get('text')}")
    pg.locator('.postcard .cd-top [data-a=start]').click(); time.sleep(.4); m2 = pg.evaluate(MINE); bad.need(pg.locator('.postcard').count() == 0 and m2 == m0 and pg.evaluate("document.getElementById('ui').inert") is False, f'닫은 뒤 내 카드 {m2}')
    pg.keyboard.press('ArrowRight'); time.sleep(.6); bad.need(pg.evaluate("document.querySelector('.cards .cd-n').textContent").startswith('3 /'), '닫은 뒤 내 카드가 화살표로 넘어가지 않는다')
    tr = pg.evaluate(NOTE_TRACE, [NOTE_NAMED, '여덟글자짜리이름']); bad.need(not tr, f'닫은 뒤 흔적 {tr}')
    # 구겨진·바랜·새 우표 엽서: 안내 한 장. 주소에서 온 글자는 화면에 찍히지 않는다
    for why, code, title in [('broken', NOTE_FULL[:-1] + ('0' if NOTE_FULL[-1] != '0' else '1'), '엽서가 조금 구겨졌습니다'), ('broken2', 'r1' + 'A' * 240, '엽서가 조금 구겨졌습니다'), ('older', note_seal('r0' + NOTE_FULL[2:-2]), '글씨가 바랜 엽서입니다'), ('newer', note_seal('r2' + 'x' * 30), '새 우표가 붙은 엽서입니다')]:
        pg.evaluate(HASH, code); pg.wait_for_selector('.postcard .pcard', timeout=10000); time.sleep(.5); L = pg.evaluate(NOTE_LOOK); rep[why] = {'title': L['title'], 'text': L['text'], 'start': L['start']}
        bad.need(L['title'] == title and L['count'] == 1 and L['bar'] is False and L['n'] is None and L['from'] is None and '#' not in pg.url and code[:12] not in L['text'], f'{why}: {L}')
        if why == 'newer': bad.need('한 번 더 누르면' not in L['text'] and '아직 읽지 못합니다' in L['text'], f"새 우표 글 {L['text']}")
        if why != 'broken2': r.shot('sorry_' + why)
        pg.locator('.postcard .pcard [data-a=start]').click(); time.sleep(.3); bad.need(pg.locator('.postcard').count() == 0, f'{why}: 닫히지 않는다')
    # 엽서가 아닌 꼬리, 12자가 안 되는 것: 안내 없이 # 만 지운다
    for tail in ['top', 'r1abc', G.urllib.parse.quote('1990-05-15'), 'r']:
        pg.evaluate(HASH, tail); time.sleep(.5); bad.need(pg.locator('.postcard').count() == 0 and '#' not in pg.url and pg.locator('.toast').count() == 0, f'엽서가 아닌 꼬리 #{tail}: {pg.url}')
    # 길을 걷는 중: 덮지 않고 한 줄만 알린다
    pg.evaluate("__app.walking = true"); pg.evaluate(HASH, NOTE_FULL); time.sleep(.8); busy = rep['busy'] = pg.inner_text('.toast') if pg.locator('.toast').count() else None; bad.need(busy and '이 길을 마친 뒤에 다시 눌러 주세요' in busy and pg.locator('.postcard').count() == 0 and '#' not in pg.url, f'걷는 중 {busy} {pg.url}'); pg.evaluate("__app.walking = false"); r.shot('busy_toast')
    st = pg.evaluate(G.STORES); bad.need(all(v == 0 for v in st.values()), f'기기나 주소에 남은 것이 있다 {st}'); bad.need(pg.evaluate("__app.persona.type") == m0['type'] and pg.evaluate("__app.cardSalt") == m0['salt'], '내 결과가 달라졌다')
    try: quiet_errors(r)
    except AssertionError as e: bad.need(False, e)
    r.close(); r.ctx.close()
    # 나) 주소를 고쳐 쓰지 못하는 창: 엽서는 보이되 「주소창에서도 지웠습니다」는 적지 않는다. 시험용 값도 먹지 않는다
    r = note_open(br, base, 'edge_noerase', NOTE_FULL, shots, query='nogl=1&nosw=1&rm=1&at=result&plan=short', init="History.prototype.replaceState = function () { throw new DOMException('no', 'SecurityError'); };"); pg = r.pg; L = note_page(r, bad, 'noerase') or {}
    rep['noerase'] = {'kept': L.get('kept'), 'hash': L.get('hash')}; bad.need(L.get('kept') and '주소창에서도 지웠습니다' not in L['kept'] and '따로 저장하지 않습니다' in L['kept'] and '방문 기록에 남아 있을 수 있습니다' in L['kept'] and L.get('hash') == '#' + NOTE_FULL, f"주소를 못 지운 창 {L.get('kept')} {L.get('hash')}")
    for _ in range(5): pg.locator('.postcard [data-a=next]').click(); time.sleep(.25)
    end = pg.evaluate(NOTE_LOOK); bad.need(end['kept'] and '주소창에서도 지웠습니다' not in end['kept'], f"끝 장 {end['kept']}"); pg.locator('.postcard .pcard [data-a=start]').click()
    try: G.wait_js(pg, "!!document.querySelector('.bubble.on')", 20)
    except AssertionError: bad.need(False, '주소를 못 지운 창에서 게임이 시작하지 않았다')
    bad.need(pg.locator('.res, .cards').count() == 0, '주소를 못 지운 창에서 시험용 값(at=result)이 먹었다')
    try: quiet_errors(r)
    except AssertionError as e: bad.need(False, e)
    r.close(); r.ctx.close()
    # 다) 엽서 화면 파일을 받지 못한다(끊김): 엽서 없이 곧바로 평소의 첫 화면
    c = touch_ctx(br, (390, 844)); c.route('**/game/note.js', lambda route: route.abort()); t0 = time.time(); r = note_open(br, base, 'edge_abort', NOTE_FULL, shots, query='nogl=1&nosw=1&rm=1', ctx=c, wait=False, until='commit'); pg = r.pg
    try: G.wait_js(pg, "!!document.querySelector('.bubble.on')", 25); rep['abort_start_s'] = round(time.time() - t0, 1)
    except AssertionError: bad.need(False, '엽서 화면 파일이 끊겼을 때 게임이 시작하지 않았다')
    bad.need(pg.locator('.postcard').count() == 0 and '#' not in pg.url and not pg.evaluate("window.__bootError"), f'끊겼을 때 {pg.url}'); r.shot('abort_first_screen')
    try: quiet_errors(r, allow=('note.js', 'ERR_FAILED', 'Failed to load resource', 'Importing a module script failed', 'error loading dynamically imported module'))
    except AssertionError as e: bad.need(False, e)
    r.close(); r.ctx.close()
    # 라) 엽서 화면 파일이 대답하지 않는다: 게임은 준비된 뒤 3초쯤 기다리다 시작한다
    c = touch_ctx(br, (390, 844)); c.route('**/game/note.js', lambda route: None); t0 = time.time(); r = note_open(br, base, 'edge_hang', NOTE_FULL, shots, query='nogl=1&nosw=1&rm=1', ctx=c, wait=False, until='commit'); pg = r.pg
    try: wait_ready(pg); t1 = time.time(); G.wait_js(pg, "!!document.querySelector('.bubble.on')", 25); rep['hang_wait_s'] = round(time.time() - t1, 1); rep['hang_start_s'] = round(time.time() - t0, 1)
    except AssertionError: bad.need(False, '엽서 화면 파일이 대답하지 않을 때 게임이 시작하지 않았다')
    bad.need(pg.locator('.postcard').count() == 0 and '#' not in pg.url and rep.get('hang_wait_s', 99) < 9, f"대답이 없을 때 {rep.get('hang_wait_s')}초 {pg.url}")
    try: quiet_errors(r)
    except AssertionError as e: bad.need(False, e)
    r.close(); r.ctx.close()
    # 마) 다른 문서 안에 끼워진 창: # 만 지우고 엽서는 띄우지 않는다
    c = touch_ctx(br, (390, 844)); pg = c.new_page(); pg.set_content(f'<iframe src="{base}index.html?nogl=1&nosw=1&rm=1#{NOTE_FULL}" style="width:380px;height:800px;border:0"></iframe>'); fr = None; t0 = time.time()
    while time.time() - t0 < 25:
        fr = next((f for f in pg.frames if f.url.startswith(base)), None)
        try:
            if fr and fr.evaluate("!!document.querySelector('.bubble.on')"): break
        except Exception: pass
        time.sleep(.3)
    try: inner = rep['framed'] = fr.evaluate("({ note: document.querySelectorAll('.postcard').length, hash: location.hash, bubble: !!document.querySelector('.bubble.on') })") if fr else None
    except Exception as e: inner = rep['framed'] = None; print('끼워진 창을 읽지 못했다', e)
    bad.need(inner and inner['note'] == 0 and inner['hash'] == '' and inner['bubble'], f'끼워진 창 {inner}'); pg.close(); c.close()
    print(json.dumps(rep, ensure_ascii=False, indent=1), flush=True); assert not bad, f'받은 엽서의 가장자리: {len(bad)}곳이 어긋났다\n' + '\n'.join(bad)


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
        sw = (d / 'sw.js').read_text(); import re; (d / 'sw.js').write_text(re.sub(r"const VERSION = '[^']+'", "const VERSION = 'bottari-v4b-newbuild0002'", sw))
        server_log(base, reset=True)
        # 같은 사람이 다시 연다(새로 고침이 아니라 주소로 들어온다)
        pg = ctx.new_page(); pg.on('console', lambda m: errors.append(m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto(home); wait_ready(pg)
        first = rep['second_visit'] = pg.evaluate("({ build: document.documentElement.dataset.build || 'v1', meta: (document.querySelector('meta[name=build]') || {}).content || 'v1' })")
        assert first == {'build': 'v2', 'meta': 'v2'}, f'다시 열었는데 옛 판이 보인다: {first}'
        t0 = time.time()
        while True:
            v = pg.evaluate(ver); ks = pg.evaluate("caches.keys()")
            if v == 'bottari-v4b-newbuild0002' and ks == ['bottari-v4b-newbuild0002']: break
            assert time.time() - t0 < 60, f'새 서비스 워커가 자리를 잡지 못했다: {v} {ks}'; time.sleep(.5)
        rep['v2'] = v; rep['takeover_sec'] = round(time.time() - t0, 1); rep['requests_on_return'] = len(server_log(base))
        # 새 판이 자리 잡은 뒤에는 인터넷이 끊겨도 새 판이 열린다
        t0 = time.time()
        while not pg.evaluate("caches.open('bottari-v4b-newbuild0002').then((c) => c.keys()).then((k) => k.length)") >= 60: assert time.time() - t0 < 30; time.sleep(.3)
        ctx.set_offline(True); pg.goto(home); wait_ready(pg); rep['offline_build'] = pg.evaluate("document.documentElement.dataset.build || 'v1'"); assert rep['offline_build'] == 'v2'; ctx.set_offline(False)
        assert not errors, errors[:5]; pg.close(); ctx.close()
    finally:
        stop(proc)


# ---------- oldsw ----------
OLD_REV = '4398327'  # 옛 판: 서비스 워커가 서버에 다시 묻지 않고, 브라우저에 남아 있던 파일을 그대로 주던 때
BOOT_STATE = """({ gone: !document.getElementById('loading'), step: (document.getElementById('ld-step') || {}).textContent || '', err: !!window.__bootError, fresh: !!document.querySelector('meta[name=preload-main]'), app: !!window.__app, nav: (performance.getEntriesByType('navigation')[0] || {}).type || '', ctl: !!(navigator.serviceWorker && navigator.serviceWorker.controller) })"""
FAIL_TEXT = '문제가 생겨 열지 못했습니다'


def old_site(dst):
    """옛 판의 v4 폴더를 git에서 꺼낸다."""
    import io, tarfile
    got = subprocess.run(['git', '-C', os.environ.get('V4_REPO') or str(V4.parent), 'archive', OLD_REV, 'v4'], capture_output=True)  # V4_REPO: 저장소 밖에 떠 둔 사본에서 돌릴 때 저장소 자리
    assert got.returncode == 0, f'옛 판({OLD_REV})을 꺼내지 못했다: {got.stderr.decode()[:200]}'
    tarfile.open(fileobj=io.BytesIO(got.stdout)).extractall(dst); return dst / 'v4'


def t_oldsw(br, tmp, shots, out, only=None, root=None, old_at=None):
    """옛 판을 열어 두었던 브라우저에서 새 판을 처음 연다.
    서버는 nginx·python http.server처럼 cache-control 없이 last-modified만 보낸다. 그러면 브라우저는 「고친 지 오래된 파일일수록 오래」 서버에 다시 묻지 않는다.
    옛 판의 서비스 워커는 그 파일을 그대로 건넸으므로, 새 판을 올려도 어떤 파일은 옛것, 어떤 파일은 새것이 섞여 온다(고치기 전에는 여기서 「문제가 생겨 열지 못했습니다」가 떴다).
    fresh에 적은 파일은 「방금 고친」 것으로 올려 다시 열 때 새것이 오고, 나머지는 300일 전에 고친 것으로 올려 옛것이 남는다."""
    rep = out['oldsw'] = {'site': str(root or V4)}; old = Path(old_at) if old_at else old_site(tmp / 'oldsrc'); aged = 300 * 86400; bad = []
    ENTRY = {'index.html', 'game/boot.js', 'game/main.js'}

    def case(name, fresh, query='', broken=False, navs_max=2, must=True):
        if only and name not in only.split(','): return
        site = tmp / ('o_' + name); copy_site(site / 'v4', old); now = time.time()
        for f in (site / 'v4').rglob('*'):
            if f.is_file(): t = now if (fresh == 'all' or f.relative_to(site / 'v4').as_posix() in fresh) else now - aged; os.utime(f, (t, t))
        proc, base = node_server(site, maxage=-1); home = base + 'v4/' + (('?' + query) if query else ''); one = rep[name] = {}
        try:
            ctx = touch_ctx(br, (390, 844)); pg = ctx.new_page(); pg.goto(home); wait_ready(pg); t0 = time.time()
            while 'nosw' not in query and pg.evaluate("document.documentElement.dataset.offline") != 'ready': assert time.time() - t0 < 60, '옛 판의 파일 모으기가 끝나지 않았다'; time.sleep(.3)
            if 'nosw' in query: time.sleep(1.5)
            one['old_title'] = pg.title(); one['old_sw'] = pg.evaluate("caches.keys()"); pg.close()
            # 새 판을 올린다
            shutil.rmtree(site / 'v4'); copy_site(site / 'v4', root)
            if broken: m = site / 'v4/game/main.js'; m.write_text("import { nothing_here } from './ui.js';\n" + m.read_text())  # 정말로 깨진 판: 새로 불러와도 안 열린다
            server_log(base, reset=True)
            pg = ctx.new_page(); errors = []; navs = []; steps = []
            pg.on('console', lambda m: errors.append(m.text[:200]) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: errors.append(str(e)[:200]))
            pg.on('framenavigated', lambda f: navs.append(round(time.time() - t0, 1)) if f == pg.main_frame else None)
            t0 = time.time(); pg.goto(home, wait_until='commit'); st = None; ok_at = None; last_nav = 0
            while time.time() - t0 < 50:
                try: st = pg.evaluate(BOOT_STATE)
                except Exception: time.sleep(.2); continue  # 새로 불러오는 사이
                if st['step'] and (not steps or steps[-1] != st['step']): steps.append(st['step'])
                done = (st['err'] and FAIL_TEXT in st['step']) if broken else (st['gone'] and st['fresh'] and st['app']) or (not must and st['err'] and FAIL_TEXT in st['step'])
                if len(navs) != last_nav: last_nav = len(navs); ok_at = None
                if done and ok_at is None: ok_at = time.time()
                if ok_at and time.time() - ok_at > (9 if broken else 5): break  # 그 뒤로도 다시 불러오지 않는지 지켜본다
                if not done: ok_at = None
                time.sleep(.2)
            one.update(state=st, navigations=navs, steps=steps[-6:], saw_fail_text=any(FAIL_TEXT in s for s in steps), sec=round((ok_at or time.time()) - t0, 1), errors=errors[:4])
            if shots: pg.screenshot(path=str(Path(shots) / f'oldsw_{name}.png'))
            fonts = [e for e in errors if 'font' in e.lower() or 'OTS' in e]
            if fonts: bad.append(f'{name}: 글꼴을 풀지 못했다 {fonts[:2]}')
            if broken:
                if not (st and st['err'] and FAIL_TEXT in st['step']): bad.append(f'{name}: 깨진 판인데 알림이 남지 않았다 {st}')
                if len(navs) > navs_max: bad.append(f'{name}: 되풀이해 새로 불러왔다 {navs}')
            else:
                one['recovered'] = bool(ok_at)
                if must and not ok_at: bad.append(f'{name}: 손대지 않고는 새 판이 열리지 않았다 {st} steps={steps[-4:]}')
                if len(navs) > navs_max: bad.append(f'{name}: 새로 불러오기가 한 번을 넘었다 {navs}')
                if st and st['fresh'] and st['gone']:
                    one['caches_after'] = pg.evaluate("caches.keys()")
                    mixed = [x['path'] for x in server_log(base) if x['status'] == 404]; one['missing'] = mixed[:5]
            pg.close(); ctx.close(); print(f'-- {name}', json.dumps(one, ensure_ascii=False), flush=True)
        finally:
            stop(proc)

    case('mixed', ENTRY)                       # 들머리 파일은 새것, 속 파일은 옛것: 새 판의 첫 파일이 알아채고 한 번 새로 불러온다
    case('entry_old', {'game/main.js'})        # 들머리(index.html·boot.js)까지 옛것이고 본체만 새것: 옛 화면은 스스로 못 고친다. 새 서비스 워커가 자리 잡으며 한 번 새로 불러온다
    case('all_old', set())                     # 모두 옛것: 옛 판이 그대로 뜬다. 새 서비스 워커가 자리 잡으며 새 판으로 바꾼다
    case('nosw_mixed', ENTRY, query='nosw=1')  # 서비스 워커를 못 쓰는 창(앱 안 브라우저 등)에서 섞였을 때: 파일을 서버에 다시 물어 맞추고 한 번 새로 불러온다
    case('nosw_broken', 'all', query='nosw=1', broken=True)  # 그런 창에서 새 판이 정말 깨졌을 때: 한 번만 새로 불러오고 알림을 남긴다
    case('broken', 'all', broken=True)         # 새 판이 정말 깨졌을 때: 한 번만 다시 불러오고 알림을 남긴다(끝없이 되풀이하지 않는다)
    print(json.dumps(rep, ensure_ascii=False, indent=1), flush=True)
    assert not bad, bad



# ---------- fontlook ----------
# 보이는 글마다: 첫 글꼴이 무엇인지, 한 낱말이 두 줄로 갈라졌는지, 제목의 마지막 줄이 한 글자인지
WRAP = """() => {
  const out = { words: 0, split: [], lone: [], off: [], mark: [], face: {} }, R = document.createRange(), vis = (e) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return c.visibility !== 'hidden' && +c.opacity > .01 && r.width > 1 && r.height > 1; };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const e = n.parentElement; if (!e || e.closest('script,style,noscript,.sr,svg,select,[hidden]') || !n.data.trim() || !vis(e)) continue;
    const fam = getComputedStyle(e).fontFamily.split(',').map((x) => x.replace(/"/g, '').trim()).filter((x) => x !== 'Hanja Serif')[0]; out.face[fam] = (out.face[fam] || 0) + 1;
    R.selectNodeContents(n); if (!e.closest('.pcard:not(.on),.wells,.draws')) for (const r of R.getClientRects()) if (r.width && (r.right > innerWidth + 1 || r.left < -1) && r.top < innerHeight && r.bottom > 0) { out.off.push(n.data.trim().slice(0, 20) + ' @' + (e.className || e.tagName)); break; }
    for (const m of n.data.matchAll(/[」』”’)]\u2060?[가-힣]/g)) { R.setStart(n, m.index); R.setEnd(n, m.index + 1); const a = R.getClientRects()[0], z = m.index + m[0].length; R.setStart(n, z - 1); R.setEnd(n, z); const b = R.getClientRects()[0]; if (a && b && b.top - a.top > a.height * .6) out.mark.push(n.data.slice(Math.max(0, m.index - 6), z + 2)); }
    for (const m of n.data.matchAll(/[가-힣]{2,}/g)) { out.words++; let y0 = null; for (let i = 0; i < m[0].length; i++) { R.setStart(n, m.index + i); R.setEnd(n, m.index + i + 1); const r = R.getClientRects()[0]; if (!r || !r.height) continue; const y = r.top + r.height / 2; if (y0 !== null && Math.abs(y - y0) > r.height * .6) { out.split.push(m[0] + ' @' + (e.className || e.tagName)); break; } y0 = y; } } }
  for (const h of document.querySelectorAll('.pg h1,.name-card h2,.pcard .nm')) { if (!vis(h)) continue; const rows = {}; const t = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); while ((n = t.nextNode())) for (let i = 0; i < n.data.length; i++) { if (!n.data[i].trim()) continue; R.setStart(n, i); R.setEnd(n, i + 1); const r = R.getClientRects()[0]; if (r) { const k = Math.round(r.top / 8); rows[k] = (rows[k] || '') + n.data[i]; } } const v = Object.values(rows); if (v.length > 1 && v[v.length - 1].length < 2) out.lone.push(v.join(' / ')); }
  out.loaded = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')).sort(); return out; }"""


def t_fontlook(br, base, shots, out):
    """글꼴과 줄바꿈: 카드, 세 풀이, 길 장면을 폭 320과 390에서 열어 본다."""
    rep = out['fontlook'] = {}
    for vw, vh in ((390, 844), (320, 568)):
        for at in ('result', 'journey'):
            r = G.Run(br, base, f'fontlook_{vw}_{at}', (vw, vh), f'q=high&nosw=1&rm=1&plan=short&at={at}', shots); r.keep_cards = True; pg = r.pg; pg.goto(r.url); wait_ready(pg)
            steps = [('scene', None)] if at == 'journey' else [('cards', None)] + [(f'tab{i}', i) for i in range(3)]
            if at == 'journey': r.until(lambda q: q['tgt'] > 1 and not q['title'], timeout=60)
            else: G.wait_js(pg, "!!document.querySelector('.cards .pcard')", 60)
            for name, tab in steps:
                if tab == 0: pg.evaluate("[...document.querySelectorAll('.cards button')].find((b) => b.textContent.includes('자세한 풀이')).click()"); G.wait_js(pg, "!!document.querySelector('.res.on .tabs')", 20)
                if tab is not None: pg.evaluate("(i) => document.querySelectorAll('.tabs [role=tab]')[i].click()", tab)
                time.sleep(1.0); got = pg.evaluate(WRAP); key = f'{vw}_{name}'; rep[key] = {k: (v if k != 'split' else v[:12]) for k, v in got.items()}; r.shot(name)
                assert got['words'] > 4, f'[{key}] 읽은 글이 없다: {got}'
                assert set(got['face']) == {'Gowun Dodum'} and 'Gowun Dodum' in got['loaded'], f"[{key}] 다른 글꼴이 섞였다: {got['face']} {got['loaded']}"
                assert not got['split'], f"[{key}] 낱말 가운데서 줄이 바뀐다: {got['split'][:8]}"
                assert not got['mark'], f"[{key}] 닫는 묶음표와 토씨가 갈라진다: {got['mark'][:6]}"
                assert not got['off'], f"[{key}] 글이 화면 옆으로 넘친다: {got['off'][:6]}"
                assert not got['lone'], f"[{key}] 제목 끝줄에 한 글자만 남는다: {got['lone']}"
            quiet_errors(r); r.close()


# ---------- own ----------
OWN_NAME = '시험용 이름'  # 시험에서만 쓰는 자리 채움. 실제 이름은 소유자가 game/owner.js에 적는다
OWN_AT = """(() => { const t = (s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => e.textContent.trim()); return { load: (document.getElementById('ld-own') || {}).textContent || '', foot: t('.own.foot .own-c'), footBtn: t('.own.foot .own-b'), res: t('.res .own .own-c'), resBtn: t('.res .own .own-b'), card: t('.cards .own .own-c'), cardBtn: t('.cards .own .own-b') }; })()"""
CORNER = """async (kind) => { const cv = kind === 'share' ? (await import('./game/result.js')).drawShare(__app, '', false) : await (await import('./game/cards.js')).drawCard(__app, 'nickname');
  const W = cv.width, H = cv.height, g = cv.getContext('2d'), d = g.getImageData(W - 520, H - 60, 500, 50).data; let s = 0; for (let i = 0; i < d.length; i += 4) s = (s * 31 + d[i] * 7 + d[i + 1] * 3 + d[i + 2]) >>> 0;
  return { w: W, h: H, corner: s, url: cv.toDataURL('image/png') }; }"""


# 첫 화면 아래의 작은 글이 보이는가, 화면 안에 있는가, 누를 수 있는가(그 자리를 다른 것이 덮지 않았는가), 주어진 것들과 겹치지 않는가
FOOT = """(sels) => { const e = document.querySelector('.own.foot'); if (!e) return null; const r = e.getBoundingClientRect(), b = e.querySelector('.own-b'), q = b.getBoundingClientRect(), c = e.querySelector('.own-c'), cs = getComputedStyle(e);
  const line = (c || b).getBoundingClientRect(), box = { left: Math.min(line.left, q.left), right: Math.max(line.right, q.right), top: r.top, bottom: r.bottom }, top = document.elementFromPoint(q.left + q.width / 2, r.top + r.height / 2), over = [];
  for (const sel of sels) for (const x of document.querySelectorAll(sel)) { const k = x.getBoundingClientRect(); if (k.width && k.height && !(box.right <= k.left || box.left >= k.right || box.bottom <= k.top || box.top >= k.bottom)) over.push(sel); }
  return { shown: cs.visibility === 'visible' && +cs.opacity > .95 && r.height > 0, bottom: Math.round(innerHeight - r.bottom), font: parseFloat(cs.fontSize), tapH: Math.round(q.height), inside: box.left >= 0 && box.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, hit: top === b || (!!top && b.contains(top)), over, button: b.textContent.trim(), owner: c ? c.textContent.trim() : '' }; }"""


def first_foot(pg, shot=None):
    """첫 화면(문과 자막) → 「어떤 그림으로 볼까」에서 아래의 작은 글을 재고, 거기서 「만든 것들」을 열었다 닫는다 → { cap, draw, text(종이의 글), back(닫은 뒤 제자리인가) }"""
    G.wait_js(pg, "!!document.querySelector('.own.foot') && !!document.querySelector('.cap.on .more')", 25); time.sleep(.5)
    cap = pg.evaluate(FOOT, ['.cap.on p', '.cap.on .more', '.hud button'])
    if shot: shot('first_caption')
    G.wait_js(pg, "!!document.querySelector('.draw-ask.on [data-a=draw-go]')", 25); time.sleep(.7)
    draw = pg.evaluate(FOOT, ['.draw-ask .go', '.draw-ask .draw-b', '.draw-ask h2', '.hud button'])
    if shot: shot('first_draw')
    for name, f in (('자막', cap), ('그림 고르기', draw)): assert f and f['shown'] and f['inside'] and f['hit'] and not f['over'] and f['button'] == '만든 것들' and f['tapH'] >= 44 and f['font'] <= 13 and 0 <= f['bottom'] <= 24, f'첫 화면({name}) 아래의 작은 글: {f}'
    before = pg.evaluate("({ draw: !!document.querySelector('.draw-ask.on'), picked: (document.querySelector('.draw-ask [aria-checked=true]') || {}).dataset && document.querySelector('.draw-ask [aria-checked=true]').dataset.draw })")
    pg.locator('.own.foot .own-b').click(); pg.wait_for_selector('.sheet.credits.on', timeout=8000); time.sleep(.5); text = pg.inner_text('.sheet.credits')
    if shot: shot('credits')
    return {'cap': cap, 'draw': draw, 'text': text, 'before': before}


def close_credits(pg, before=None):
    pg.locator('.sheet.credits [data-x=c]').click(); pg.wait_for_selector('.sheet.credits', state='detached', timeout=8000); time.sleep(.4)
    if before is not None:
        after = pg.evaluate("({ draw: !!document.querySelector('.draw-ask.on'), picked: (document.querySelector('.draw-ask [aria-checked=true]') || {}).dataset && document.querySelector('.draw-ask [aria-checked=true]').dataset.draw })"); assert after == before and after['draw'], f'「만든 것들」을 닫았는데 보던 자리가 아니다: {before} → {after}'


def t_own(br, base, shots, out):
    """권리 표시: 이름이 비어 있으면 어디에도 찍히지 않고, 이름을 적으면 첫 화면 아래·결과 화면 아래·저장 그림의 구석·「만든 것들」에 찍힌다.
    이름은 game/owner.js 한 곳에서 읽으므로, 그 파일만 시험용으로 바꿔 건넨다."""
    import base64
    import re
    rep = out['own'] = {}; src = (V4 / 'game/owner.js').read_text(encoding='utf-8'); line = f'© 2026 {OWN_NAME}'
    put = lambda name: re.subn(r"name:\s*(?:'[^']*'|\"[^\"]*\")", lambda m: 'name: ' + json.dumps(name, ensure_ascii=False), re.sub(r"year:\s*[^,}]+", 'year: 2026', src, 1), 1)
    assert put('')[1] == 1, 'owner.js의 이름 자리를 찾지 못했다'
    def run(tag, with_name):
        one = rep[tag] = {}; ctx = touch_ctx(br, (390, 844))
        body = put(OWN_NAME if with_name else '')[0]; ctx.route('**/game/owner.js', lambda route: route.fulfill(status=200, content_type='text/javascript; charset=utf-8', body=body))  # 저장소에 이름이 적힌 뒤에도 두 쪽을 모두 본다
        r = G.Run(br, base, 'own_' + tag, (390, 844), 'q=high&nosw=1&rm=1', shots, offline_ctx=ctx); pg = r.pg
        pg.add_init_script("window.__ldOwn = ''; new MutationObserver(() => { const e = document.getElementById('ld-own'); if (e && e.textContent) window.__ldOwn = e.textContent; }).observe(document, { childList: true, subtree: true, characterData: true });")
        pg.goto(r.url); wait_ready(pg); f = first_foot(pg, r.shot); one['loading'] = pg.evaluate('window.__ldOwn'); one['foot_caption'] = f['cap']; one['foot_draw'] = f['draw']; text = f['text']; a = {'foot': [x['owner'] for x in (f['cap'], f['draw'])]}
        for must in ['three.js', 'MIT 라이선스', 'SIL Open Font License 1.1', '재미로 보는 이야기입니다. 진단이나 예언이 아닙니다.', '입력한 것은 기기 밖으로 나가지 않습니다']: assert must in text, f'「만든 것들」에 「{must}」가 없다'
        if shots: pg.evaluate("document.querySelector('.sheet.credits').scrollTop = 99999"); time.sleep(.3); r.shot('credits_end')
        close_credits(pg, f['before'])
        r.close()
        r = G.Run(br, base, 'own_' + tag, (390, 844), 'q=high&nosw=1&rm=1&plan=short&at=result', shots, offline_ctx=ctx); r.n = 10; r.keep_cards = True; pg = r.pg; pg.goto(r.url); wait_ready(pg); to_share_card(pg); time.sleep(.5)
        b = one['card'] = pg.evaluate(OWN_AT); r.shot('share_card')
        for kind in ('share', 'card'):
            got = pg.evaluate(CORNER, kind); one['pic_' + kind] = {'w': got['w'], 'h': got['h'], 'corner': got['corner']}
            if shots: Path(shots, f'own_{tag}_pic_{kind}.png').write_bytes(base64.b64decode(got['url'].split(',', 1)[1]))
        pg.evaluate("(() => { const b = document.querySelector('.cards [data-a=detail]'); if (b) b.click(); })()"); G.wait_js(pg, "!!document.querySelector('.res.on')", 20); time.sleep(.8)
        pg.evaluate("(() => { const e = document.querySelector('.res.on'); const sc = [...e.querySelectorAll('*')].find((x) => x.scrollHeight > x.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(x).overflowY)) || e; sc.scrollTop = sc.scrollHeight; })()"); time.sleep(.5)
        c = one['result'] = pg.evaluate(OWN_AT); r.shot('result_end')
        if with_name:
            assert one['loading'] == line and a['foot'] == [line, line] and b['card'] == [line] and c['res'] == [line], (one['loading'], a, b, c)
            assert '모든 권리 보유' in text and '허락 없이 옮기거나 고쳐 쓸 수 없습니다' in text and line in text, text[:200]
        else:
            assert one['loading'] == '' and a['foot'] == ['', ''] and not b['card'] and not c['res'], (one['loading'], a, b, c)
            assert '모든 권리 보유' not in text and OWN_NAME not in text
        assert b['cardBtn'] == ['만든 것들'] and c['resBtn'] == ['만든 것들'], (b, c)
        pg.locator('.res.on .panel:not([hidden]) .own-b').first.click(); pg.wait_for_selector('.sheet.credits.on', timeout=8000); pg.locator('.sheet.credits [data-x=c]').click(); pg.wait_for_selector('.sheet.credits', state='detached', timeout=8000); assert pg.evaluate("!!document.querySelector('.res.on')"), '「만든 것들」을 닫았는데 결과 화면이 아니다'
        quiet_errors(r); r.checks(); r.close(); ctx.close()
    run('empty', False); run('named', True)
    # 저장 그림: 이름이 있을 때만 구석에 글이 생긴다(나머지 그림은 같다)
    for kind in ('share', 'card'): assert rep['empty']['pic_' + kind]['corner'] != rep['named']['pic_' + kind]['corner'], f'{kind}: 이름을 적어도 저장 그림의 구석이 그대로다'


# ---------- bundle ----------
def plain_intake(r):
    """첫 물음들을 단추와 숫자판으로만 답한다. 손으로 밀고 돌리는 것(두루마리·해시계·지도)은 game_e2e.py의 intake()가 따로 본다.
    묶음 시험이 보려는 것은 「묶음만으로 처음부터 결과까지 가는가」이므로, 3D 물건이 놓인 자리에 기대지 않는 길로 걷는다."""
    pg = r.pg; B = G.BIRTH; time.sleep(2.2); r.shot('first5s')
    r.until(lambda p: '이날이에요' in p['go']); time.sleep(.8)
    r.keypad({'#kp-y': B['year'], '#kp-m': B['month'], '#kp-d': B['day']}); time.sleep(.5); r.shot('date'); r.click_text('이날이에요')
    r.until(lambda p: '이때요' in p['go'], advance=False); time.sleep(.9)
    r.keypad({'#kp-h': B['hour'], '#kp-mi': B['minute']}); time.sleep(.3); r.shot('time'); r.click_text('이때요')
    r.until(lambda p: '여자' in p['chips'], advance=False); time.sleep(.6); r.click_text('여자', '.bar .chip')
    r.until(lambda p: any('모르는 대로' in g or '여기요' in g for g in p['go']), advance=False); time.sleep(.9)
    r.keypad(select=('#kp-p', B['city'])); r.until(lambda p: '여기요' in p['go'], advance=False); r.click_text('여기요')
    r.until(lambda p: '보따리를 싸 주세요' in p['go'], advance=False); time.sleep(.5); r.shot('confirm'); r.click_text('보따리를 싸 주세요')
    r.until(lambda p: any('메고 떠나기' in g for g in p['go']), timeout=120); time.sleep(.6)
    a = pg.evaluate('__app.answers'); assert [str(a[k]) for k in ('year', 'month', 'day', 'hour', 'minute')] == [str(int(B[k])) for k in ('year', 'month', 'day', 'hour', 'minute')] and a['gender'] == 'F' and not a.get('timeUnknown') and a['place']['name'] == B['city'], a
    r.click_text('메고 떠나기')


def t_bundle(br, tmp, shots, out):
    """공개 묶음만 띄워 처음부터 결과까지. make_release.mjs로 뽑은 폴더를 깊은 하위 경로에 두고, 저장소의 다른 파일 없이 돈다.
    서버는 cache-control 없이 last-modified만 보낸다(흔한 정적 서버). 서비스 워커를 켠 채로 걷는다."""
    rep = out['bundle'] = {}; pre = 'x/y/journey/'; site = tmp / 'rel'; dst = site / pre; meta = 'https://example.com/' + pre
    own = subprocess.run(['node', '--input-type=module', '-e', 'const m = await import(process.argv[1]); console.log(m.ownerLine())', (V4 / 'game/owner.js').resolve().as_uri()], capture_output=True, text=True); assert own.returncode == 0, own.stderr
    line = rep['owner'] = own.stdout.strip()  # owner.js에 적힌 대로의 권리 줄. 비어 있으면 어디에도 없어야 하고, 적혀 있으면 그대로 보여야 한다
    made = subprocess.run(['node', str(HERE / 'make_release.mjs'), '--out', str(dst), '--base', meta, '--search', 'deny', *([] if line else ['--no-owner'])], capture_output=True, text=True)
    rep['made'] = made.stdout.strip().splitlines(); assert made.returncode == 0, made.stdout + made.stderr
    names = sorted(x.name for x in dst.iterdir()); rep['top'] = names; assert names == ['assets', 'engine', 'game', 'index.html', 'manifest.webmanifest', 'sw.js', 'vendor'], names
    listed = subprocess.run(['node', '-e', "const s=require('fs').readFileSync(process.argv[1],'utf8');console.log(JSON.stringify([...s.match(/const FILES = \\[([\\s\\S]*?)\\];/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1])))", str(dst / 'sw.js')], capture_output=True, text=True)
    files = json.loads(listed.stdout); proc, base = node_server(site, maxage=-1)
    try:
        home = base + pre; r = G.Run(br, home, 'bundle', (390, 844), 'q=high&rm=1&plan=first', shots); pg = r.pg
        bad_status = []; pg.on('response', lambda rs: bad_status.append((rs.status, rs.url)) if rs.status >= 400 else None)
        pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
        # 첫 화면: 주소와 검색 표시는 묶음을 뽑을 때 찍은 그대로이고, 아래의 작은 글에서 「만든 것들」로 한 번에 간다
        head = rep['head'] = pg.evaluate("({ canonical: document.querySelector('link[rel=canonical]').href, og: document.querySelector('meta[property=\"og:image\"]').content, robots: (document.querySelector('meta[name=robots]') || {}).content || '', title: document.title })")
        assert head['canonical'] == meta and head['og'].startswith(meta) and 'noindex' in head['robots'], head
        f = first_foot(pg, r.shot); rep['foot'] = f['draw']; text = f['text']; assert f['cap']['owner'] == line and f['draw']['owner'] == line, f'첫 화면의 권리 줄이 owner.js와 다르다({line!r}): {f}'
        for must in ['만든 것들', 'three.js', 'MIT', 'SIL Open Font License 1.1', '재미로 보는 이야기입니다. 진단이나 예언이 아닙니다.', '입력한 것은 기기 밖으로 나가지 않습니다']: assert must in text, f'「만든 것들」에 「{must}」가 없다'
        if line: assert '모든 권리 보유' in text and line in text, '「만든 것들」에 권리 대목이 없다'
        else: assert '모든 권리 보유' not in text and '©' not in text.replace('© 2010-2024 three.js authors', '').replace('© 2014-2021 Adobe', '').replace('© 2021 The Gowun Dodum Project Authors', ''), '이름이 비어 있는데 권리 대목이 찍혔다'
        pg.locator('.sheet.credits details summary').first.click(); G.wait_js(pg, "(() => { const f = document.querySelector('.sheet.credits details[open] iframe'); try { return !!f && f.contentDocument && f.contentDocument.body && f.contentDocument.body.innerText.includes('Permission is hereby granted'); } catch (_) { return false; } })()", 15)
        rep['license_frame'] = pg.evaluate("document.querySelector('.sheet.credits details[open] iframe').contentWindow.location.href"); assert rep['license_frame'] == home + 'vendor/three-LICENSE.txt', rep['license_frame']
        r.shot('bundle_license'); close_credits(pg, f['before']); rep['back_in_place'] = True
        # 파일을 기기에 다 갖춘 뒤에 걷는다(갖추는 동안에는 화면이 버벅여 손으로 미는 시험이 흔들린다)
        t0 = time.time()
        while pg.evaluate("document.documentElement.dataset.offline") != 'ready': assert time.time() - t0 < 60, f"서비스 워커가 파일을 다 모으지 못했다: {pg.evaluate('__app.offline')}"; time.sleep(.3)
        # 처음부터 결과까지
        plain_intake(r); rep['foot_gone'] = pg.evaluate("!document.querySelector('.own.foot')"); assert rep['foot_gone'], '첫 물음이 시작됐는데 아래의 작은 글이 남아 있다'
        r.journey(limit=300, quick=True); r.mute = False; assert r.probe()['res'], '결과까지 가지 못했다'; r.result_seen(); time.sleep(.6)
        res = rep['result'] = pg.evaluate("({ title: __app.fusion.title, own: [...document.querySelectorAll('.res .own')].length, ownText: [...document.querySelectorAll('.res .own .own-c')].map(e => e.textContent).join(''), foot: !!document.querySelector('.own.foot') })")
        assert res['title'] and res['own'] >= 1 and res['ownText'] == line * res['own'] and not res['foot'], res
        r.shot('bundle_result')
        sw = rep['sw'] = pg.evaluate("navigator.serviceWorker.getRegistration().then((r) => ({ scope: r.scope, script: r.active && r.active.scriptURL, controlled: !!navigator.serviceWorker.controller }))"); assert sw['scope'] == home and sw['script'] == home + 'sw.js', sw
        cached = pg.evaluate("caches.keys().then(async (ks) => { const urls = []; for (const k of ks) for (const q of await (await caches.open(k)).keys()) urls.push(q.url); return { keys: ks, urls }; })")
        rep['cache'] = {'keys': cached['keys'], 'n': len(cached['urls'])}; assert len(cached['keys']) == 1 and cached['keys'][0].startswith('bottari-v4b-'), cached['keys']
        lost = [f for f in files if (home if f == './' else home + f) not in cached['urls']]; assert not lost, f'기기에 갖춰 두지 못한 파일: {lost[:5]}'
        assert all(u.startswith(home) for u in cached['urls']), '경로 밖의 파일이 갖춰졌다'
        log = server_log(base); rep['requests'] = len(log); rep['statuses'] = sorted(set(x['status'] for x in log))
        stray = [x for x in log if not x['path'].startswith('/' + pre)]; assert not stray, f'경로 밖으로 나간 요청: {stray[:5]}'
        notok = [x for x in log if x['status'] not in (200, 304)]; assert not notok, f'200이 아닌 응답: {notok[:5]}'
        assert not bad_status, bad_status[:5]
        r.checks(privacy=True); rep['scenes'] = len(r.scenes)
        # 서버를 끄고 다시 열어도 첫 화면이 뜬다(기기에 갖춘 파일만으로). 창의 인터넷만 끊으면 서비스 워커의 요청은 그대로 나가므로, 서버를 아예 끈다
        stop(proc); r.ctx.set_offline(True); r.errors.clear(); pg.reload(); pg.wait_for_selector('#loading', state='detached', timeout=30000)
        G.wait_js(pg, "!!window.__app && !!document.querySelector('.cap.on, .draw-ask.on')", 25); time.sleep(.8); rep['offline_reopen'] = {'first': True, 'errors': r.errors[:3]}
        assert not r.errors and not bad_status, (rep['offline_reopen'], bad_status[:5]); r.shot('bundle_offline'); r.ctx.set_offline(False)
        r.close(); r.ctx.close()
    finally:
        stop(proc)


# ---------- slow ----------
WATCH = """(() => { const T = window.__t = { samples: [] }; const tick = () => { const l = document.getElementById('loading'), f = document.getElementById('ld-fill'), s = document.getElementById('ld-step'), now = Math.round(performance.now());
  if (l && !T.title && document.querySelector('.ld-title')) T.title = now; if (!T.out && (!l || l.classList.contains('out'))) T.out = now;
  const g = document.querySelector('.draw-ask.on [data-a=draw-go]'); if (g && !T.ask) { T.ask = now; setTimeout(() => g.click(), 400); } /* 첫 인사 앞의 「어떤 그림으로 볼까」: 처음 누를 수 있는 때로 적고 기본 그림으로 넘어간다 */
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
            run = {'first_paint_ms': paint and round(paint), 'loading_gone_ms': T['out'], 'can_tap_ms': T.get('ask') or T['bubble'], 'first_bubble_ms': T['bubble'], 'first_line_done_ms': T['wait'], 'progress_steps': len(T['samples']), 'longest_still_ms': max(gaps) if gaps else None, 'files': len(log), 'kb': round(sum(x['bytes'] for x in log) / 1024)}
            rep['runs'].append(run); print(json.dumps(run, ensure_ascii=False), flush=True); pg.close(); ctx.close()
        mid = lambda k: sorted(r[k] for r in rep['runs'])[len(rep['runs']) // 2]
        rep['median'] = {k: mid(k) for k in ('first_paint_ms', 'loading_gone_ms', 'can_tap_ms', 'longest_still_ms', 'kb')}
    finally:
        br.close(); stop(proc)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--only', required=True); ap.add_argument('--shots'); ap.add_argument('--engine', default='chromium', choices=['chromium', 'webkit']); ap.add_argument('--size'); ap.add_argument('--rounds', type=int, default=3); ap.add_argument('--site', help='slow·update·oldsw: 이 폴더(v4)를 올린 것으로 보고 잰다. 고치기 전 판과 견줄 때 쓴다'); ap.add_argument('--link', action='store_true', help='slow: 서버 쪽에서 막는다'); ap.add_argument('--nosw', action='store_true', help='slow: 서비스 워커 없이 잰다'); ap.add_argument('--case', help='oldsw: 이 경우 하나만'); ap.add_argument('--old', help='oldsw: 이미 꺼내 둔 옛 판의 v4 폴더(없으면 git에서 꺼낸다)'); a = ap.parse_args()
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
                    elif a.only == 'oldsw': t_oldsw(br, tmp, a.shots, out, a.case, a.site, a.old)
                    elif a.only == 'bundle': t_bundle(br, tmp, a.shots, out)
                    else:
                        srv, base = G.serve()
                        if a.only == 'sizes': t_sizes(br, base, a.shots, out, a.size)
                        else:
                            failed = []  # 여러 조각을 이어 돌릴 때는 하나가 어긋나도 나머지를 마저 돌리고 끝에 알린다
                            for one in a.only.split(','):
                                try: {'own': t_own, 'fontlook': t_fontlook, 'touch': t_touch, 'turn': t_turn, 'lost': t_lost, 'back': t_back, 'savepic': t_savepic, 'link': t_link, 'note_send': t_note_send, 'note_get': t_note_get, 'note_edge': t_note_edge}[one](br, base, a.shots, out); print(f'-- {one} 통과', flush=True)
                                except Exception as e:
                                    if ',' not in a.only: raise
                                    failed.append(one); print(f'-- {one} 어긋남: {type(e).__name__}: {e}', flush=True)
                            assert not failed, f'어긋난 조각: {failed}'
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
