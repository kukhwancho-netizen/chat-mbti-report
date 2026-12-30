#!/usr/bin/env python3
"""v4 게임 완주 자동 시험.

쓰는 법:  python3 v4/tests/game_e2e.py [--shots v4/docs/shots] [--engine chromium|webkit] [--only phone|desktop|flat|long|short|part1|part2|part3|part4|memory|again|round|animal|name|cards|resting|types|deep|keeps|sweep|leap|unknown|dawn|room|well|idle|dbl|fast|offline|fps]
- 127.0.0.1에 임시 서버를 띄워 v4/를 열고, 처음부터 결과까지 진행한다(휴대폰 390x844, 데스크톱 1440x900).
- 콘솔 오류 0, 외부 요청 0, 저장 흔적 0(저장 안 함 기본값), 인터넷을 끊고 다시 열어 완주, WebGL 없는 화면 완주를 확인한다.
- 설치된 Playwright(파이썬)와 chromium이 필요하다. 한 번에 하나만 돌린다.
- 회차(할 때마다 다른 길): 시험은 주소에 round=0을 붙여 옛 식(태어난 날에서 나온 씨앗)으로 돌린다. 그래야 같은 화면이 되풀이된다. 판마다 새로 뽑는 길과 0이 아닌 회차는 --only round에서 본다.
- --engine webkit: 아이폰 사파리와 같은 엔진으로 연다(휴대폰 크기 시험은 배율 3, 아이폰 이름표). 먼저 python3 -m playwright install webkit.
- 다른 기기에서 사람이 해 본 시험에서 나온 지적의 되풀이 시험은 v4/tests/bugs_e2e.py에 있고, 여기서 --only sheets|pulse|home|taps|twice|narrow|first30 으로 돌린다.
- 링크로 받은 사람의 휴대폰에서 생기는 일(그림 저장, 링크 보내기, 하위 경로, 새 판, 느린 통신 등)은 v4/tests/share_e2e.py에 있다.
"""
import re, urllib.parse
import argparse, http.server, json, os, socketserver, sys, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BIRTH = {'year': '1990', 'month': '5', 'day': '15', 'hour': '15', 'minute': '20', 'city': '부산'}
SECRETS = ['1990', '부산', '129.08', '15:20']  # 저장소·주소·콘솔에 남으면 안 되는 값

def wait_js(pg, expr, timeout=20, step=.05):
    """식이 참이 될 때까지 기다린다(CSP 때문에 wait_for_function은 쓸 수 없다)."""
    t0 = time.time()
    while not pg.evaluate(expr):
        assert time.time() - t0 < timeout, f'기다려도 참이 되지 않았다: {expr[:80]}'
        time.sleep(step)


# 기기에 남을 수 있는 자리 모두: 값이 0이 아니면 무언가 남은 것이다(서비스 워커의 파일 보관함은 nosw로 끄고 본다)
STORES = """(async () => ({ local: localStorage.length, session: sessionStorage.length, cookie: document.cookie.length, idb: (indexedDB.databases ? (await indexedDB.databases()).length : 0), caches: (self.caches ? (await caches.keys()).length : 0), url: (location.hash.length > 1 ? 1 : 0) + [...new URLSearchParams(location.search).keys()].filter(k => !['q', 'nosw', 'rm', 'plan', 'at', 'pick', 'n', 'nogl', 'name', 'animal', 'color', 'round'].includes(k)).length }))()"""

# 글씨와 바탕의 밝기 차이(4.5 이상이어야 읽힌다). 바탕은 글자를 감싼 가장 가까운 불투명 바탕을 쓴다. 바탕이 없으면(그림 위의 글) 재지 않는다.
CONTRAST = """(sels) => { const lum = (c) => { const m = c.match(/[\\d.]+/g).map(Number), f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return { L: .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]), a: m[3] == null ? 1 : m[3] }; };
  const out = []; for (const sel of sels) for (const e of document.querySelectorAll(sel)) { if (!e.textContent.trim() || !e.getBoundingClientRect().width) continue; const fg = lum(getComputedStyle(e).color); let bg = null; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const b = lum(getComputedStyle(n).backgroundColor); if (b.a > .8) { bg = b; break; } }
    if (!bg) continue; const r = (Math.max(fg.L, bg.L) + .05) / (Math.min(fg.L, bg.L) + .05); out.push({ sel, text: e.textContent.trim().slice(0, 16), ratio: Math.round(r * 10) / 10 }); } return out; }"""

PROBE = """() => {
  const vis = (s) => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0; };
  const txt = (s) => { const e = document.querySelector(s); return e ? e.textContent.trim() : ''; };
  return { loading: !!document.getElementById('loading'), bubble: vis('.bubble.on'), wait: vis('.bubble.wait'), bubbleText: txt('.bubble .tx'),
    go: [...document.querySelectorAll('.bar .go, .rbar .go')].filter(e => e.getClientRects().length).map(e => e.textContent.trim()),
    chips: [...document.querySelectorAll('.bar .chip')].filter(e => e.getClientRects().length).map(e => e.textContent.trim()),
    tgt: document.querySelectorAll('.tgt').length, slips: document.querySelectorAll('.slip:not(.sent)').length, slipsOn: vis('.slips.on'), stones: document.querySelectorAll('.stone-b').length,
    letter: vis('.letter.on'), name: vis('.name-card.on'), res: vis('.res.on'), capMore: vis('.cap.on .more'), pick: vis('.pick [data-a=go]'), naming: vis('.pick.naming [data-a=skip]'), cards: vis('.cards.on'), draw: vis('.draw-ask.on'), cap: txt('.cap p'), sheet: vis('.sheet.on'), title: vis('.title-card.on'),
    where: txt('.hud .where'), fade: document.getElementById('fade').classList.contains('on') };
}"""


# 글이 「있는지」가 아니라 「보이는지」를 본다: 조상까지 곱한 투명도, 화면 안 위치, 크기
VISIBLE = """(sels) => { const bad = [];
  for (const sel of sels) for (const e of document.querySelectorAll(sel)) { if (!e.textContent.trim()) continue; let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden') o = 0; o *= parseFloat(cs.opacity); }
    const r = e.getBoundingClientRect(), inside = r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    if (o < .6 || !inside) bad.push(sel + ' «' + e.textContent.trim().slice(0, 24) + '» 투명도 ' + o.toFixed(2) + (inside ? '' : ' 화면 밖')); }
  return bad; }"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = lambda *a, **k: Quiet(*a, directory=str(ROOT), **k)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f'http://127.0.0.1:{srv.server_address[1]}/'


# 어느 엔진, 어떤 휴대폰으로 볼지. --engine webkit이면 아이폰 사파리와 같은 엔진에 아이폰의 배율(3)과 이름표로 연다.
PHONE = {'engine': 'chromium', 'dpr': 2, 'ua': None}
IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1'


def phone_ctx(browser, size, **more):
    w, h = size; small = w < 600
    opts = dict(viewport={'width': w, 'height': h}, device_scale_factor=PHONE['dpr'] if small else 1, has_touch=small, is_mobile=small, **more)
    if small and PHONE['ua']: opts['user_agent'] = PHONE['ua']
    return browser.new_context(**opts)


class Run:
    def __init__(self, browser, base, name, size, query, shots=None, offline_ctx=None, draw=False):
        w, h = size
        # 회차: 주소에 round=가 없으면 round=0(옛 식: 태어난 날에서 나온 씨앗)을 붙여 같은 화면이 되풀이되게 한다. 판마다 새로 뽑는 길은 --only round에서 본다(draw=True면 붙이지 않는다)
        if not draw and 'round=' not in (query or ''): query = (query + '&' if query else '') + 'round=0'
        self.name, self.base, self.shots, self.n = name, base, shots, 0
        self.ctx = offline_ctx or phone_ctx(browser, size)
        self.pg = self.ctx.new_page()
        self.errors, self.external, self.logs, self.scenes = [], [], [], []
        self.pg.on('console', lambda m: (self.logs.append(m.text), self.errors.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None))
        self.pg.on('pageerror', lambda e: self.errors.append('pageerror: ' + str(e)))
        self.requests = []
        self.pg.on('request', lambda r: (self.requests.append(r.url + ' ' + (r.post_data or '')), self.external.append(r.url) if not r.url.startswith(base) and not r.url.startswith(('blob:', 'data:')) else None))
        self.url = base + 'index.html' + (('?' + query) if query else '')

    def shot(self, label):
        if not self.shots or getattr(self, 'mute', False):
            return
        self.n += 1
        from PIL import Image
        tmp = Path(self.shots) / f'_{self.name}.png'
        self.pg.screenshot(path=str(tmp))
        im = Image.open(tmp).convert('RGB')
        if im.width > 1500 and self.name != 'desktop':
            pass
        if self.name == 'phone' or (PHONE['dpr'] > 2 and im.width > 900 and self.name != 'desktop'):
            im = im.resize((585, int(im.height * 585 / im.width)), Image.LANCZOS)
        im.save(Path(self.shots) / f'{self.name}_{self.n:02d}_{label}.jpg', quality=78, optimize=True)
        tmp.unlink()

    def must_see(self, sels, need=None):
        time.sleep(.75)  # 나타나는 움직임이 끝난 뒤에 본다
        bad = self.pg.evaluate(VISIBLE, sels)
        assert not bad, f'[{self.name}] 글이 보이지 않는다: {bad[:4]}'
        for sel in (need or []):
            assert self.pg.evaluate("(s) => { const e = document.querySelector(s); return !!e && e.textContent.trim().length > 3; }", sel), f'[{self.name}] {sel} 글이 없다'

    def result_seen(self):
        """결과 첫 화면이 정말 눈에 보이는지: 가림막이 걷혔고, 이름과 한 줄이 불투명하게 화면 안에 있고, 그 자리를 짚으면 결과 화면이 잡힌다."""
        pg = self.pg; t0 = time.time(); last = None
        LOOK = """() => { const f = document.getElementById('fade'), fo = f ? parseFloat(getComputedStyle(f).opacity) : 0, fv = f && getComputedStyle(f).visibility !== 'hidden' && getComputedStyle(f).display !== 'none';
          const h = document.querySelector('.res.on .panel:not([hidden]) .pg.hero h1'); if (!h) return { ok: false, why: '이름이 없다' };
          let o = 1; for (let n = h; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden') o = 0; o *= parseFloat(cs.opacity); }
          const r = h.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), inside = r.width > 20 && r.height > 10 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
          const hit = !!top && !!top.closest('.res');
          return { ok: o > .95 && inside && hit && !(fv && fo > .05), opacity: +o.toFixed(2), fade: fv ? +fo.toFixed(2) : 0, inside, hit, text: h.textContent.trim().slice(0, 30), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }; }"""
        while time.time() - t0 < 8:
            last = pg.evaluate(LOOK)
            if last['ok']: break
            time.sleep(.25)
        assert last and last['ok'], f'[{self.name}] 결과 첫 화면이 보이지 않는다: {last}'
        assert len(last['text']) > 3, f'[{self.name}] 결과 이름이 비었다'
        self.must_see(['.panel:not([hidden]) .pg.hero h1', '.panel:not([hidden]) .pg.hero .one', '.tabs button'], need=['.pg.hero h1'])
        self.seen = {'name': last['text'], 'waited': round(time.time() - t0, 1)}; return last

    def probe(self):
        p = self.pg.evaluate(PROBE)
        if p.get('pick') and not getattr(self, 'keep_pick', False):  # 동물 고르기: 따로 시험할 때가 아니면 태어난 해의 동물 그대로 떠난다
            time.sleep(.5); self.pg.evaluate("(() => { const b = document.querySelector('.pick [data-a=go]'); if (b) b.click(); })()"); self.picked = self.pg.evaluate("__app.look"); time.sleep(.3); p = self.pg.evaluate(PROBE)
        if p.get('draw') and not getattr(self, 'keep_draw', False):  # 어떤 그림으로 볼까: 따로 시험할 때가 아니면 기본 그대로 이어 간다
            self.pg.evaluate("(() => { const b = document.querySelector('.draw-ask [data-a=draw-go]'); if (b) b.click(); })()"); time.sleep(.3); p = self.pg.evaluate(PROBE)
        if p.get('naming') and not getattr(self, 'keep_name', False):  # 이름 짓기: 따로 시험할 때가 아니면 이름 없이 간다
            self.pg.evaluate("(() => { const b = document.querySelector('.pick.naming [data-a=skip]'); if (b) b.click(); })()"); time.sleep(.3); p = self.pg.evaluate(PROBE)
        if p.get('cards') and not getattr(self, 'keep_cards', False):  # 결과 카드: 따로 시험할 때가 아니면 「자세한 풀이」로 건너간다
            self.pg.evaluate("(() => { const b = document.querySelector('.cards [data-a=detail]'); if (b) b.click(); })()"); time.sleep(.3); p = self.pg.evaluate(PROBE)
        return p

    def until(self, cond, timeout=40, step=0.25, advance=True):
        """cond(probe)가 참이 될 때까지 기다린다. 그동안 말풍선은 눌러 넘긴다."""
        t0 = time.time()
        while time.time() - t0 < timeout:
            p = self.probe()
            if cond(p):
                return p
            if advance and p['wait'] and not p['sheet']:
                self.pg.evaluate("document.querySelector('.bubble').click()")
            elif advance and p['capMore']:
                self.pg.mouse.click(self.pg.viewport_size['width'] / 2, self.pg.viewport_size['height'] * .45)
            elif advance and p['title']:  # 문패는 눌러 넘긴다(맨 위 가장자리: 문패가 걷힌 뒤에 눌려도 아무것도 누르지 않는 자리)
                self.pg.mouse.click(self.pg.viewport_size['width'] / 2, 3)
            time.sleep(step)
        raise AssertionError(f'[{self.name}] 기다리다 멈춤: {json.dumps(self.probe(), ensure_ascii=False)[:500]}')

    def click_text(self, text, sel='button'):
        self.pg.locator(sel, has_text=text).first.click(timeout=8000)

    def keypad(self, fields=None, select=None, press='넣기', seg=None):
        self.pg.locator('button', has_text=re.compile('숫자로 넣기|목록에서 고르기')).first.click(timeout=8000)
        self.pg.wait_for_selector('.sheet.on')
        if seg:
            self.click_text(seg, '.sheet .seg button')
        for k, v in (fields or {}).items():
            self.pg.fill(k, v)
        if select:
            self.pg.select_option(select[0], select[1])
        self.click_text(press, '.sheet .btn')
        self.pg.wait_for_selector('.sheet', state='detached')

    # ---------- 첫 장면: 태어난 때 ----------
    def intake(self, flat=False, load=True):
        pg = self.pg
        if load:  # 같은 창에서 두 번째 판을 볼 때는 다시 열지 않는다(다시 열면 메모리가 비워진다)
            pg.goto(self.url)
            pg.wait_for_selector('#loading', state='detached', timeout=30000)
        time.sleep(2.2)
        self.shot('first5s')
        if flat:
            return self.intake_flat()
        vw, vh = pg.viewport_size['width'], pg.viewport_size['height']
        self.until(lambda p: '이날이에요' in p['go'])
        time.sleep(.8)
        # 두루마리를 손으로 밀어 본다(해가 바뀌어야 한다)
        y0 = pg.evaluate('__app.answers.year')
        cx, cy = (vw * .3, vh * .56) if vw < 600 else (vw * .66, vh * .5)
        pg.mouse.move(cx, cy); pg.mouse.down()
        for i in range(1, 9):
            pg.mouse.move(cx, cy - i * 14); time.sleep(.03)
        pg.mouse.up(); time.sleep(1.2)
        assert pg.evaluate('__app.answers.year') != y0, '두루마리를 밀어도 해가 바뀌지 않았다'
        self.click_text('10년 ›'); self.click_text('‹ 10년')
        self.keypad({'#kp-y': BIRTH['year'], '#kp-m': BIRTH['month'], '#kp-d': BIRTH['day']})
        time.sleep(.5); self.shot('date_scroll')
        self.click_text('이날이에요')
        self.until(lambda p: '이때요' in p['go'], advance=False); time.sleep(.9)
        # 해시계를 돌려 본다(시각이 바뀌어야 한다)
        h0 = pg.evaluate('__app.answers.hour * 60 + __app.answers.minute')
        r = pg.evaluate("__app.intake.handPoint('dial')")  # 손에 든 해시계가 화면에 그려진 자리
        pg.mouse.move(r[0] + 40, r[1] - 10); pg.mouse.down()
        for i in range(1, 9):
            pg.mouse.move(r[0] + 40 - i * 4, r[1] - 10 + i * 9); time.sleep(.03)
        pg.mouse.up(); time.sleep(.6)
        assert pg.evaluate('__app.answers.hour * 60 + __app.answers.minute') != h0, '해시계를 돌려도 시각이 바뀌지 않았다'
        self.shot('time_sundial')
        self.click_text('시각을 몰라요'); time.sleep(.4); self.click_text('시각을 몰라요')
        self.keypad({'#kp-h': BIRTH['hour'], '#kp-mi': BIRTH['minute']})
        self.click_text('이때요')
        self.until(lambda p: '여자' in p['chips'], advance=False); time.sleep(.6)
        self.shot('gender_reason')
        self.click_text('여자', '.bar .chip')
        self.until(lambda p: any('모르는 대로' in g or '여기요' in g for g in p['go']), advance=False); time.sleep(.9)
        r = pg.evaluate("__app.intake.handPoint('map')")  # 손에 든 지도가 화면에 그려진 자리
        pg.mouse.click(r[0] + 8, r[1] + 30); time.sleep(.5)
        assert pg.evaluate('!!__app.answers.place'), '지도를 짚어도 곳이 정해지지 않았다'
        self.shot('place_map')
        self.keypad(select=('#kp-p', BIRTH['city']))
        self.click_text('여기요')
        self.until(lambda p: '보따리를 싸 주세요' in p['go'], advance=False); time.sleep(.5)
        # 답한 뒤 고치기: 날 쪽지를 눌러 돌아갔다가 다시 온다
        self.click_text('날', '.bar .tag')
        self.until(lambda p: '이날이에요' in p['go'], advance=False); time.sleep(.6)
        self.click_text('이날이에요')
        self.until(lambda p: '보따리를 싸 주세요' in p['go'], advance=False); time.sleep(.4)
        self.shot('confirm_edit')
        self.click_text('보따리를 싸 주세요')
        time.sleep(3.4); self.shot('eight_lanterns')
        got = {'mid': False}
        def cond(p):
            if not got['mid'] and p['cap'] and '—' in p['cap']:
                got['mid'] = True; time.sleep(.9); self.shot('item_into_bundle')
            return any('메고 떠나기' in g for g in p['go'])
        self.until(cond, timeout=120)
        time.sleep(.6); self.shot('bundle_handed')
        a = pg.evaluate('__app.answers')
        assert str(a['year']) == BIRTH['year'] and a['place']['name'] == BIRTH['city'], a
        self.click_text('메고 떠나기')

    def fast_answers(self):
        """할아버지가 말하는 도중에 바로바로 답해도 말이 섞이지 않아야 한다."""
        pg = self.pg; pg.goto(self.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
        asks = pg.evaluate("import('./game/story.js').then(m => m.STORY.ask)")
        def wait_btn(sel, text):
            t0 = time.time()
            while time.time() - t0 < 30:
                loc = pg.locator(sel, has_text=text)
                if loc.count() and loc.first.is_visible(): return loc.first
                p = self.probe()
                if p['wait']: pg.evaluate("document.querySelector('.bubble').click()")
                time.sleep(.05)
            raise AssertionError('단추를 기다리다 멈춤: ' + text)
        wait_btn('.bar .go', '이날이에요').click(); wait_btn('.bar .go', '이때요').click(); wait_btn('.bar .chip', '여자').click()
        seen = set()
        for _ in range(40):
            seen.add(pg.evaluate("document.querySelector('.bubble .tx').textContent")); time.sleep(.1)
        final = pg.evaluate("document.querySelector('.bubble .tx').textContent")
        assert final == asks['place'], f'말이 섞였다: {final!r}'
        for t in seen:  # 찍히는 동안에도 늘 한 문장의 앞부분이어야 한다
            assert any(a.startswith(t) for a in asks.values()), f'찍히는 도중 말이 섞였다: {t!r}'

    def scroll_checks(self):
        """날짜 두루마리: 한 줄 높이만큼 밀면 1, 세 줄이면 3이 바뀌고, 위아래 숫자를 누르면 1이 바뀐다(해·달·날 모두)."""
        pg = self.pg; pg.goto(self.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
        self.until(lambda p: any('이날이에요' in g for g in p['go']), timeout=40); time.sleep(1.5)
        pr = pg.evaluate("__app.intake.scrollProbe()"); px = pr['px']; assert 12 < px < 200, px
        val = lambda: pg.evaluate("[__app.answers.year, __app.answers.month, __app.answers.day]")
        def drag(pt, rows, parts):
            pg.mouse.move(pt[0], pt[1]); pg.mouse.down()
            for i in range(1, parts + 1): pg.mouse.move(pt[0], pt[1] + rows * px * i / parts); time.sleep(.03)
            time.sleep(.25); pg.mouse.up(); time.sleep(.7)
        for c, nm in enumerate(['해', '달', '날']):
            col = pr['cols'][c]
            v0 = val(); drag(col['mid'], 1, 6); v1 = val(); assert v1[c] == v0[c] - 1, f'{nm}: 한 줄 밀었는데 {v0[c]} → {v1[c]}'
            drag(col['mid'], 3, 11); v2 = val(); assert v2[c] == v1[c] - 3, f'{nm}: 세 줄 밀었는데 {v1[c]} → {v2[c]}'
            drag(col['mid'], -2, 7); v3 = val(); assert v3[c] == v2[c] + 2, f'{nm}: 위로 두 줄 밀었는데 {v2[c]} → {v3[c]}'
            pg.mouse.click(*col['above']); time.sleep(.6); v4 = val(); assert v4[c] == v3[c] - 1, f'{nm}: 위 숫자를 눌렀는데 {v3[c]} → {v4[c]}'
            pg.mouse.click(*col['below']); time.sleep(.6); v5 = val(); assert v5[c] == v4[c] + 1, f'{nm}: 아래 숫자를 눌렀는데 {v4[c]} → {v5[c]}'
            others = [i for i in range(3) if i != c]; assert all(v5[i] == v0[i] for i in others), f'{nm}을 움직였는데 다른 칸이 바뀌었다 {v0} → {v5}'

    def intake_flat(self):
        pg = self.pg
        self.until(lambda p: p['sheet'])
        pg.fill('#fy', BIRTH['year']); pg.fill('#fm', BIRTH['month']); pg.fill('#fd', BIRTH['day']); pg.fill('#fh', BIRTH['hour']); pg.fill('#fmi', BIRTH['minute'])
        pg.select_option('#fp', BIRTH['city']); self.shot('flat_form')
        self.click_text('보따리를 싸 주세요', '.sheet .btn')
        pg.wait_for_selector('.sheet', state='detached')

    # ---------- 여정 → 고개 → 결과 ----------
    def go_home(self):  # 이름이 켜진 문을 열고 방에 앉은 뒤 결과로 간다
        self.click_text('문 열기', '.bar .go'); self.until(lambda p: any('이야기 펼쳐 보기' in g for g in p['go']), timeout=60); room = self.pg.evaluate('__app.room'); assert room and room['seated'], f'방에 앉지 않았다 {room}'; self.click_text('이야기 펼쳐 보기', '.bar .go')
    def journey(self, flat=False, stop_at_rest=False, limit=420, quick=False, stop_at_name=False):
        nap = (lambda t: time.sleep(max(.15, t * .22))) if quick else time.sleep; self.mute = quick; regions_seen = set()
        pg = self.pg; seen_recall = 0; undone = False; k = 0; rests = 0
        t0 = time.time()
        while time.time() - t0 < limit:
            p = self.probe()
            if p['res']:
                break
            if any('이어서 걷기' in g for g in p['go']) and not p['sheet']:  # 고장 사이 쉬어 가기
                nap(.8); rests += 1
                if rests == 1: self.must_see(['.cap p'] if not flat else ['.bar .go']); self.shot('rest_between')
                if stop_at_rest and rests >= int(stop_at_rest): return 'rest'
                self.click_text('이어서 걷기', '.bar .go'); nap(.8); continue
            if p['sheet']:  # (flat) 나이 묻는 종이
                self.click_text('우물에 놓기', '.sheet .btn'); nap(.4); continue
            if p['letter']:
                nap(.5); self.shot('envelope_opened'); self.click_text('접어 넣기', '.letter .btn'); nap(.5); continue
            if any('문 열기' in g for g in p['go']):  # 끝까지 걸은 판: 이름이 다 켜진 문을 열고 내 방으로 들어간다
                if stop_at_name: return 'name'
                nap(1.5); self.shot('name_at_dawn'); self.click_text('문 열기', '.bar .go'); self.opened = True; nap(.6); continue
            if any('이야기 펼쳐 보기' in g for g in p['go']):
                if stop_at_name: return 'name'
                nap(1.5); self.shot('my_room' if getattr(self, 'opened', False) else 'name_at_dawn'); self.click_text('이야기 펼쳐 보기'); nap(1); continue
            if p['tgt'] and not p['fade']:
                nap(1.2); k += 1; self.scenes.append(p['where'])
                boxes = pg.evaluate("[...document.querySelectorAll('.tgt')].map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, e.getAttribute('aria-label')]; })")
                for i, a in enumerate(boxes):  # 누르는 자리끼리 44px 넘게 떨어져 있어야 한다
                    for b in boxes[i + 1:]:
                        d = ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5
                        assert d >= 60, f'[{self.name}] 선택 대상이 너무 가깝다 {d:.0f}px: {a[2]} / {b[2]}'
                    assert all(v and len(v) > 3 for v in [a[2]]), '선택 대상에 읽을 이름이 없다'
                self.must_see(['.cap p', '.where', '.tgt .hint'], need=['.cap p'])  # 상황 자막과 대상 이름이 실제로 보여야 한다
                self.shot(f'scene{k}_idle')
                if quick and p['where'] not in regions_seen: regions_seen.add(p['where']); self.mute = False; self.shot(f'walk_{len(regions_seen)}'); self.mute = True
                if k == 2 and not undone and not quick:  # 되돌리기: 앞 장면으로 돌아간다
                    undone = True; pg.get_by_role('button', name='한 걸음 되돌리기').click(); nap(1.5); k -= 1; self.scenes.pop(); continue
                pick = boxes[(k + len(self.name)) % len(boxes)]
                if self.name == 'phone' and k == 3:  # 빠르게 두 번 누르면 걷지 않고 바로 도착한다
                    DIST = "(lab) => { const t = [...__app.lastBuild.targets.values()].find(t => (t.choice.label || t.choice.hint) === lab), p = __app.stage.player.root.position; return Math.hypot(p.x - t.pos.x, p.z - t.pos.z); }"
                    d0 = pg.evaluate(DIST, pick[2]); pg.touchscreen.tap(pick[0], pick[1]); nap(.12); pg.touchscreen.tap(pick[0], pick[1]); nap(.9)
                    d1 = pg.evaluate(DIST, pick[2]); assert d1 <= max(1.6, d0 * .45), f'두 번 눌렀는데 바로 도착하지 않았다 {d0:.1f} → {d1:.1f}'
                    self.shot(f'scene{k}_preview'); self.quick = (round(d0, 1), round(d1, 1))
                elif self.name == 'phone':  # 한 번 누르면 살펴보고, 한 번 더 누르면 간다
                    pg.touchscreen.tap(pick[0], pick[1]); nap(.7); assert self.probe()['tgt'], '한 번 눌렀는데 바로 떠났다'
                    self.shot(f'scene{k}_preview'); pg.touchscreen.tap(pick[0], pick[1])
                else:  # 키보드로 고른다
                    pg.evaluate(f"document.querySelectorAll('.tgt')[{boxes.index(pick)}].focus()"); nap(.6); self.shot(f'scene{k}_preview'); pg.keyboard.press('Enter')
                nap(3.4); self.shot(f'scene{k}_acting')
                self.until(lambda q: q['capMore'] or q['fade'], timeout=40, advance=False)
                if self.probe()['capMore']:  # 결과 자막(잠깐 뒤 저절로 넘어가므로, 본 뒤에도 그대로 떠 있을 때만 판정한다)
                    nap(.5); bad = self.pg.evaluate(VISIBLE, ['.cap p']); has = self.pg.evaluate("(document.querySelector('.cap p') || {textContent: ''}).textContent.trim().length > 3")
                    if self.probe()['capMore']: assert has and not bad, f'[{self.name}] 결과 자막이 보이지 않는다: {bad[:3]}'
                self.shot(f'scene{k}_result')
                continue
            if flat and p['chips'] and not p['wait']:
                labels = p['chips']
                if any('별일 없었어요' in c for c in labels):
                    if seen_recall == 0:
                        seen_recall = 1; self.shot('flat_memory'); self.click_text('소중한 만남', '.bar .chip'); nap(.5); continue
                    self.click_text('다 놓았어요', '.bar .go') if any('다 놓았어요' in g for g in p['go']) else self.click_text('별일 없었어요', '.bar .chip')
                else:
                    if not self.scenes: self.shot('flat_choice')
                    self.scenes.append(p['where']); pg.locator('.bar .chip').first.click()
                nap(.5); continue
            if p['slipsOn'] and p['slips']:
                seen_recall += 1; nap(.5)
                if seen_recall == 1: self.must_see(['.rt', '.slip', '.rsmall button'], need=['.rt']); self.shot('recall_question')
                if seen_recall == 2:  # 한 단계 되돌리기
                    pg.get_by_role('button', name='한 걸음 되돌리기').click(); nap(1.2); seen_recall += 1; continue
                if seen_recall == 4:
                    self.click_text('기억나지 않아요', '.rsmall button')
                else:
                    pg.evaluate(f"(() => {{ const q = document.querySelectorAll('.slip'); q[{seen_recall % 3} % q.length].click(); }})()")  # 둘 중 하나를 고르는 짧은 물음은 답이 둘뿐이다
                nap(1.6); continue
            if p['stones']:
                nap(.8); self.shot('memory_stones')
                pg.locator('.stone-b').nth(0).click(); nap(.5)
                pg.evaluate("(() => { const i = document.querySelector('#mem-age'); i.value = 9; i.dispatchEvent(new Event('input')); })()"); nap(.3)
                self.shot('memory_age'); self.click_text('우물에 놓기'); nap(1.6)
                pg.locator('.stone-b').nth(2).click(); nap(.4); self.click_text('우물에 놓기'); nap(1.6)
                self.click_text('다 놓았어요'); self.until(lambda q: not q['stones'], advance=False); continue
            if p['wait'] and not p['sheet']:
                pg.evaluate("document.querySelector('.bubble').click()")
            elif p['capMore']:
                pg.mouse.click(pg.viewport_size['width'] / 2, pg.viewport_size['height'] * .45)
            elif p['title'] and not getattr(self, '_title', False):
                self._title = True; nap(1.1); self.shot('region_title')
            elif p['title']:  # 첫 문패만 끝까지 보고, 그 뒤의 문패는 눌러 넘긴다(맨 위 가장자리)
                pg.mouse.click(pg.viewport_size['width'] / 2, 3)
            nap(.3)
        assert self.probe()['res'], f'[{self.name}] 결과까지 가지 못했다: {json.dumps(self.probe(), ensure_ascii=False)[:400]}'

    def result(self):
        pg = self.pg; time.sleep(.9); self.result_seen()
        tabs = pg.locator('.tabs [role=tab]'); assert tabs.count() == 3
        body = pg.inner_text('.res')
        for must in ['별호', '정식 성격검사 결과가 아닙니다', '맛보기', '저장하지 않았습니다']:
            assert must in body, f'결과에 「{must}」가 없다'
        self.must_see(['.panel:not([hidden]) .pg.hero h1', '.panel:not([hidden]) .pg.hero .one', '.tabs button'], need=['.pg.hero h1'])
        self.shot('result_me')
        pg.evaluate("document.querySelector('.panel:not([hidden])').scrollTo(0, document.querySelector('.panel:not([hidden]) .pg:nth-of-type(2)').offsetTop)"); time.sleep(.4); self.shot('result_me_letters')
        assert pg.locator('#panel-me .sc').count() == 4, '네 갈래의 눈금 줄이 넷이 아니다'
        for i, lab in enumerate(['saju', 'temper'], start=1):
            tabs.nth(i).click(); time.sleep(.5); self.shot(f'result_{lab}')
            if lab == 'temper':  # 눈금 줄: 기질 넷과 성품 셋, 누르면 왜 그런지 열린다. 화면 밖으로 넘치지 않는다
                n = pg.locator('#panel-temper .sc').count(); assert n == 7, f'기질·성품 눈금 줄이 {n}개다'
                pg.locator('#panel-temper .sc summary').first.click(); time.sleep(.3); self.must_see(['#panel-temper .sc[open] .sc-why p'])
                wide = pg.evaluate("[...document.querySelectorAll('#panel-temper .sc')].filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + .5; }).length"); assert wide == 0, '눈금 줄이 화면 옆으로 넘친다'
                small = pg.evaluate("[...document.querySelectorAll('#panel-temper .sc summary')].filter(e => e.getBoundingClientRect().height < 44).length"); assert small == 0, '눈금 줄이 44px보다 낮다'
                self.shot('result_temper_open')
            if lab == 'saju':
                txt = pg.inner_text('#panel-saju')
                pg.locator('#panel-saju [data-dt]').first.scroll_into_view_if_needed(); pg.locator('#panel-saju [data-dt]').first.click(); pg.wait_for_selector('.dtl'); pg.locator('.dtl summary').first.click(); time.sleep(.3); self.shot('result_saju_detail')
                assert pg.locator('.dtl details').count() >= 5; pg.keyboard.press('Escape'); pg.wait_for_selector('.dtl', state='detached')
                for must in ['자세히 보기', '어떤 기준으로 계산했나', '겹친 곳', '빗나간 곳', '짚지 못한 일', '맞다거나 틀리다고 판단할 수는 없습니다']:
                    assert must in txt, f'사주 탭에 「{must}」가 없다'
                pg.evaluate("(() => { const p = document.querySelector('#panel-saju'), t = [...p.querySelectorAll('h2')].find(h => h.textContent.includes('미리 짚은')); p.scrollTo(0, t.closest('.pg').offsetTop); })()"); time.sleep(.4); self.shot('result_saju_compare')
        # 공유 이미지: 컴퓨터는 바로 내려받는다. 휴대폰은 공유 창으로 넘기고, 공유 창이 없으면 그림을 화면에 띄운다(여기서는 공유 창이 없는 기기로 본다. 나머지 갈래는 share_e2e.py의 savepic)
        pg.locator('.res-top [data-a=share]').click(); pg.wait_for_selector('.sheet.on'); time.sleep(.3); self.shot('share_sheet')  # 단추는 이름이 아니라 표식으로 찾는다
        if pg.evaluate("matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)"):
            pg.evaluate("Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })"); self.click_text('그림 저장', '.sheet .btn'); pg.wait_for_selector('.sheet .shot-img'); time.sleep(.4)
            sz = pg.evaluate("(() => { const i = document.querySelector('.sheet .shot-img'); return [i.naturalWidth, i.naturalHeight, i.getBoundingClientRect().bottom <= innerHeight]; })()"); assert sz == [1080, 1350, True], f'화면에 띄운 그림: {sz}'; self.shot('share_shown')
            try:
                with pg.expect_download(timeout=10000 if PHONE['engine'] == 'chromium' else 4000) as dl: self.click_text('내려받기', '.sheet .btn')
            except Exception:
                if PHONE['engine'] == 'chromium': raise
                dl = None; print('내려받기: 이 엔진의 시험 도구로는 받아 보지 못했다(단추까지만 확인)')
            self.click_text('닫기', '.sheet .btn'); pg.wait_for_selector('.sheet', state='detached')
        else:
            with pg.expect_download(timeout=10000) as dl: self.click_text('그림 저장', '.sheet .btn')
        assert dl is None or dl.value.suggested_filename.endswith('.png')
        if dl and self.shots and self.name == 'phone':
            from PIL import Image
            tmp = Path(self.shots) / '_share.png'; dl.value.save_as(str(tmp)); Image.open(tmp).convert('RGB').resize((540, 675)).save(Path(self.shots) / 'share_image.jpg', quality=80); tmp.unlink()

    def hand_over(self, state):
        """쉬는 자리에서 지금 상태를 시험 파일로 건넨다(제품은 기기에 아무것도 남기지 않는다. 시험 조각을 잇는 길일 뿐이다)."""
        pg = self.pg; st = json.loads(pg.evaluate("JSON.stringify({ answers: __app.answers, session: __app.session, plan: __app.planName, look: __app.look, name: __app.name })"))
        json.dump(st, open(state, 'w'), ensure_ascii=False); return st

    def part(self, n, state):
        """휴대폰 전체 시험을 네 조각으로: 생일 입력부터 보통 속도로 지름길을 끝까지. 조각 사이는 게임의 「쉬었다 가기」로 잇는다."""
        pg = self.pg; rep = self.part_report = {'part': n}
        if n == 1:
            self.intake(); t0 = time.time()
            while not pg.locator('.tgt.road').count():
                assert time.time() - t0 < 40, '길 고르기가 나오지 않았다'
                if self.probe()['wait']: pg.evaluate("document.querySelector('.bubble').click()")
                time.sleep(.3)
            time.sleep(1.0); self.shot('road_choice'); bx = pg.locator('.tgt.road[data-road=short]').bounding_box(); (pg.mouse.click if self.name == 'desktop' else pg.touchscreen.tap)(bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2)  # 손가락으로 누른다(마우스를 올려 두면 그 자리의 단추가 미리 살펴진다)
        else:
            pg.goto(self.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)  # 앞 조각이 건넨 상태에서 잇는다(시험용 손잡이 __bottariTest.resume)
        if n < 4:
            assert self.journey(stop_at_rest=1 if n == 1 else 2, limit=170) == 'rest', '쉬는 자리가 나오지 않았다'
            sv = self.hand_over(state); rep.update({'scenes': self.scenes, 'answers_so_far': len(sv['session']['history']), 'storage': pg.evaluate(STORES)})
            assert not any(rep['storage'].values()), f"기기에 남은 것이 있다: {rep['storage']}"
        else:
            self.journey(limit=170); assert self.probe()['res'], '결과까지 가지 못했다'
            look = self.result_seen(); self.shot('result'); arc = pg.evaluate("__app.persona.arc.length")
            rep.update({'scenes': self.scenes, 'result_name': look['text'], 'arc': arc, 'storage_left': sum(pg.evaluate(STORES).values())})
            assert arc == 14, f'지름길은 열네 걸음이어야 하는데 {arc}'
            assert rep['storage_left'] == 0, '결과까지 왔는데 기기에 남은 것이 있다'
        if getattr(self, 'quick', None): rep['double_tap'] = self.quick

    def sweep(self):
        """장면 50개가 모두 조립되고 고를 자리가 다 놓이는지 훑는다. 캡처는 고장마다 한 장."""
        pg = self.pg; pg.goto(self.url); pg.wait_for_selector('#loading', state='detached', timeout=30000); time.sleep(1.5)
        ids = pg.evaluate("__app.sweepList()"); total = pg.evaluate("import('./engine/scenes.js').then(m => m.SCENES.filter(s => s.kind !== 'recall' && !s.recall).length)")
        caps = pg.evaluate("import('./engine/scenes.js').then(m => Object.fromEntries(m.SCENES.map(s => [s.id, [s.caption, ...(s.echoes || []).map(e => e.caption)].filter(Boolean).sort((a, b) => b.length - a.length)[0]])))")
        rep = []; shot = set(); bad = []
        for it in ids:
            r = pg.evaluate("([id, cap]) => __app.sweepBuild(id, cap)", [it['id'], caps.get(it['id'])]); rep.append(r)
            for q in pg.evaluate(CONTRAST, ['.cap p', '.cap .more', '.where', '.tgt .hint', '.hud .dots.num b', '.hud .dots.num small', '.tag']):  # 글씨와 바탕의 밝기 차이
                if q['ratio'] < 4.5: bad.append(f"{r['id']}: 글씨가 바탕에 묻힘 {q}")
            c = r.get('cap')  # 가장 긴 자막(뒤에 바뀌어 나오는 글 포함)이 화면 안에 있고, 누르는 자리·이름표·머리 줄을 덮지 않는다
            if c:
                if c[0] < 0 or c[2] > r['w'] or c[1] < 0 or c[3] > r['h']: bad.append(f"{r['id']}: 자막이 화면 밖 {c}")
                if c[1] < r['hudBox'][3]: bad.append(f"{r['id']}: 자막이 머리 줄을 덮음 {c}")
                for a in r['rects']:
                    for nm, q in (('누르는 자리', a['tgt']), ('이름표', a['label'])):
                        ov = min(c[2], q[2]) - max(c[0], q[0]), min(c[3], q[3]) - max(c[1], q[1])
                        if ov[0] > 0 and ov[1] > 0: bad.append(f"{r['id']}: 자막이 {nm}를 덮음 {a['name']} 세로 {ov[1]:.0f}px")
            if r['targets'] != r['choices']: bad.append(f"{r['id']}: 고를 것 {r['choices']}개 가운데 자리 {r['targets']}개")
            for i, a in enumerate(r['pts']):
                if not (0 < a[0] < r['w'] and 60 < a[1] < r['h'] - 60): bad.append(f"{r['id']}: 고를 자리가 화면 밖 {a}")
                for b in r['pts'][i + 1:]:
                    d = ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5
                    if d < 60: bad.append(f"{r['id']}: 고를 자리가 너무 가깝다 {d:.0f}px")
            gap = lambda p, q: max(q[0] - p[2], p[0] - q[2], q[1] - p[3], p[1] - q[3])  # 두 네모 사이의 틈(겹치면 음수)
            for i, a in enumerate(r['rects']):  # 누르는 자리 44px 이상, 서로 8px 이상, 이름표는 서로도 남의 자리와도 겹치지 않고 화면 안에
                t, lb = a['tgt'], a['label']
                if t[2] - t[0] < 44 or t[3] - t[1] < 44: bad.append(f"{r['id']}: 누르는 자리가 작다 {a['name']} {t}")
                if lb[0] < 0 or lb[2] > r['w'] or lb[1] < 0: bad.append(f"{r['id']}: 이름표가 화면 밖 {a['name']} {lb}")
                for b in r['rects'][i + 1:]:
                    if gap(t, b['tgt']) < 8: bad.append(f"{r['id']}: 누르는 자리 틈 {gap(t, b['tgt']):.0f}px — {a['name']} / {b['name']}")
                    if gap(lb, b['label']) < 0: bad.append(f"{r['id']}: 이름표 겹침 {-gap(lb, b['label']):.0f}px — {a['name']} / {b['name']}")
                    if gap(lb, b['tgt']) < 0 or gap(t, b['label']) < 0: bad.append(f"{r['id']}: 이름표가 남의 누르는 자리를 덮음 — {a['name']} / {b['name']}")
            if r['hidden']: bad.append(f"{r['id']}: 걷는 이에게 가림 {r['hidden']} 설 자리 {r.get('spots')}")
            hb = r['hero']  # 주인공이 화면 안에 온전히 있다: 걸어 들어온 자리, 고를 것 앞에 가서 서는 자리
            if hb['l'] < 0 or hb['r'] > r['w'] or hb['t'] < 0 or hb['b'] > r['h']: bad.append(f"{r['id']}: 주인공이 화면에서 잘린다 {hb}")
            for e in r['heroEnds']:
                if e['l'] < 0 or e['r'] > r['w'] or e['t'] < 0: bad.append(f"{r['id']}: {e['name']} 앞에 선 주인공이 잘린다 {e}")
            for m in r['mates']:
                if m['l'] < hb['l'] < m['r'] and m['l'] < hb['r'] < m['r']: bad.append(f"{r['id']}: 동행이 주인공을 가린다 {m} / {hb}")
            if r['id'] in ('star_umbrella', 'star_question') and not any(k.endswith('friend:old') for k in r['castKinds']): bad.append(f"{r['id']}: 백발로 다시 나온 이가 수달이 아니다 {r['castKinds']}")
            if r['region'] not in shot: shot.add(r['region']); time.sleep(.5); self.shot(f"sweep_{r['region']}")
        self.sweep_report = {'seen': len(ids), 'total': total, 'max_calls': max(r['calls'] for r in rep), 'max_calls_scene': max(rep, key=lambda r: r['calls'])['id'], 'fixed_by_rule': [r['id'] for r in rep if r['hiddenBefore'] and not r['hidden']], 'offscreen': {r['id']: r['offscreen'] for r in rep if r['offscreen']}, 'cap_tallest': max(((r['cap'][3] - r['cap'][1], r['id'], r['capLen']) for r in rep if r.get('cap')), default=None), 'bad': bad}
        assert len(ids) == total, f"장면 {total}개 가운데 {len(ids)}개만 나왔다"
        assert not bad, f'[{self.name}] 훑기에서 걸린 것: {bad[:8]}'

    def leap_case(self):
        """시험에서 들어온 입력 그대로: 숫자로 「음력 윤달」 1987. 6. 3., 오전 5:30, 여자, 태어난 곳 모름. 확인한 답이 결과까지 그대로여야 한다."""
        pg = self.pg; pg.goto(self.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
        vw, vh = pg.viewport_size['width'], pg.viewport_size['height']; log = []; self.leap = {'answers': log}
        ans = lambda tag: log.append([tag, pg.evaluate("JSON.stringify(__app.answers)")]) or json.loads(log[-1][1])
        self.until(lambda p: '이날이에요' in p['go']); time.sleep(.8); ans('처음')
        self.keypad({'#kp-y': '1987', '#kp-m': '6', '#kp-d': '3'}, seg='음력 윤달'); time.sleep(.4); ans('날을 넣은 뒤')
        self.click_text('이날이에요'); self.until(lambda p: '이때요' in p['go'], advance=False); time.sleep(.8)
        self.keypad({'#kp-h': '5', '#kp-mi': '30'}); ans('시각을 넣은 뒤')
        self.click_text('이때요'); self.until(lambda p: '여자' in p['chips'], advance=False); time.sleep(.5)
        self.click_text('여자', '.bar .chip'); self.until(lambda p: any('모르는 대로' in g or '여기요' in g for g in p['go']), advance=False); time.sleep(.8)
        self.click_text('모르겠어요', '.bar .chip'); time.sleep(.4); pg.locator('.bar .go').first.click()
        self.until(lambda p: '보따리를 싸 주세요' in p['go'], advance=False); time.sleep(.5)
        # 쪽지를 잇달아 눌러 물건 바꾸기가 겹쳐도, 보이지 않는 두루마리가 손에 남아서는 안 된다
        if pg.locator('.bar .tag').count() >= 3:
            pg.evaluate("(() => { const t = document.querySelectorAll('.bar .tag'); t[0].click(); setTimeout(() => t[2].click(), 120); })()"); time.sleep(1.6)
            self.leap['active_after_quick_tags'] = pg.evaluate("__app.intake ? __app.intake.active : null")
            self.click_text('여자', '.bar .chip'); self.until(lambda p: '보따리를 싸 주세요' in p['go'], advance=False); time.sleep(.5)
        chip = pg.inner_text('.bar').replace('\n', ' '); self.leap['confirm'] = chip
        want = ans('확인 쪽지')
        self.click_text('보따리를 싸 주세요'); time.sleep(2.5)
        self.leap['frozen'] = pg.evaluate("Object.isFrozen(__app.answers)")
        cx, cy = (vw * .3, vh * .56) if vw < 600 else (vw * .66, vh * .5)  # 두루마리가 있던 자리를 누르고 민다
        for dy in (0, -60, 90):
            pg.mouse.move(cx, cy); pg.mouse.down(); pg.mouse.move(cx, cy + dy, steps=4); pg.mouse.up(); time.sleep(.25)
        ans('보따리를 싸는 동안 누른 뒤')
        self.until(lambda p: any('메고 떠나기' in g for g in p['go']), timeout=90); ans('보따리를 다 싼 뒤')
        pg.locator('.bar .go', has_text='메고 떠나기').first.click(); self.journey(limit=300, quick=True); self.mute = False
        assert self.probe()['res'], '결과까지 가지 못했다'
        time.sleep(.9); self.result_seen(); got = ans('결과')
        pg.locator('.tabs [role=tab]').nth(1).click(); time.sleep(.5)
        fine = pg.inner_text('#panel-saju .pg.eight .fine'); year = pg.evaluate("__app.saju.pillars.year.stem + __app.saju.pillars.year.branch"); self.shot('leap_result_saju')
        self.leap.update({'footer': fine, 'year_pillar': year})
        assert '음력 1987. 6. 3. 윤달' in chip, f'확인 쪽지: {chip!r}'
        assert (want['year'], want['month'], want['day'], want['calendar'], want['leap'], want['hour'], want['minute'], want['gender'], want['place']) == (1987, 6, 3, 'lunar', True, 5, 30, 'F', None), want
        assert self.leap.get('active_after_quick_tags') is None, '성별을 묻는 자리인데 두루마리가 손에 남았다'
        assert self.leap['frozen'], '확인한 답이 얼지 않았다'
        assert got == want, f'확인한 답이 결과에서 달라졌다: {want} → {got}'
        assert '음력 1987. 6. 3. 윤달' in fine and '5시 30분' in fine, f'결과에 적힌 태어난 날: {fine!r}'
        assert year in ('丁卯', '정묘'), year

    def unknown_case(self):
        """시각 모름·곳 모름으로 끝까지: 확정처럼 보이지 않는지, 건너뛰면 2초 안에 다음 화면이 뜨는지, 구간마다 얼마나 걸리는지."""
        pg = self.pg; pg.goto(self.url); pg.wait_for_selector('#loading', state='detached', timeout=30000); said = []; rep = self.unknown = {}
        self.until(lambda p: '이날이에요' in p['go']); time.sleep(.8)
        self.keypad({'#kp-y': '1987', '#kp-m': '7', '#kp-d': '28'}, seg='양력'); time.sleep(.3)
        self.click_text('이날이에요'); self.until(lambda p: '이때요' in p['go'], advance=False); time.sleep(.8)
        self.keypad(press='모름'); time.sleep(.3); assert pg.evaluate('__app.answers.timeUnknown') is True
        ro = pg.evaluate("document.getElementById('ui').textContent"); assert '시각 모름' in ro and '시각 모름시각' not in ro, f'글이 붙었다: {ro[:200]!r}'
        pg.locator('.bar .go').first.click(); self.until(lambda p: '남자' in p['chips'], advance=False); time.sleep(.5)
        self.click_text('남자', '.bar .chip'); self.until(lambda p: any('모르는 대로' in g or '여기요' in g for g in p['go']), advance=False); time.sleep(.8)
        # 나라 밖: 큰 도시를 고르면 그 고장의 시간대와 경도, 목록에 없으면 시계 그대로
        self.click_text('외국', '.bar .chip'); pg.wait_for_selector('.sheet.on'); pg.select_option('#kp-a', '뉴욕'); self.click_text('넣기', '.sheet .btn'); pg.wait_for_selector('.sheet', state='detached'); time.sleep(.3)
        pl = pg.evaluate('__app.answers.place'); assert pl['abroad'] and pl['tz'] == 'America/New_York' and abs(pl['lon'] + 74.01) < .01, pl
        self.click_text('외국', '.bar .chip'); pg.wait_for_selector('.sheet.on'); pg.select_option('#kp-a', ''); self.click_text('넣기', '.sheet .btn'); pg.wait_for_selector('.sheet', state='detached'); time.sleep(.3)
        pl = pg.evaluate('__app.answers.place'); assert pl['abroad'] and pl['tz'] is None and pl['lon'] is None, pl
        self.shot('place_abroad'); self.click_text('모르겠어요', '.bar .chip'); time.sleep(.4); assert pg.evaluate('__app.answers.place') is None
        pg.locator('.bar .go').first.click(); self.until(lambda p: '보따리를 싸 주세요' in p['go'], advance=False); time.sleep(.5)
        self.click_text('보따리를 싸 주세요'); t0 = time.time()
        while time.time() - t0 < 60:  # 할아버지 말을 모으며 넘긴다
            p = self.probe()
            if p['wait'] and p['bubbleText'] and p['bubbleText'] not in said: said.append(p['bubbleText'])  # 다 찍힌 말만 모은다
            if any('메고 떠나기' in g for g in p['go']): break
            if (any('낮에 태어난 것으로' in x for x in said) or len(said) >= 6) and 'skip' not in rep:  # 건너뛰기를 누르면 2초 안에 다음 화면(길을 떠나는 단추)이 떠야 한다
                t1 = time.time(); pg.get_by_role('button', name='이 대목 건너뛰기').click()
                while not any('메고 떠나기' in g for g in self.probe()['go']):
                    assert time.time() - t1 < 6, '건너뛰었는데 다음 화면이 뜨지 않는다'
                    time.sleep(.05)
                rep['skip'] = round(time.time() - t1, 2); break
            if p['wait']: pg.evaluate("document.querySelector('.bubble').click()")
            time.sleep(.12)
        rep['said'] = said
        pg.locator('.bar .go', has_text='메고 떠나기').first.click(); self.journey(limit=300, quick=True); self.mute = False
        assert self.probe()['res'], '결과까지 가지 못했다'
        time.sleep(.9); self.result_seen(); self.shot('unknown_result_me'); pg.locator('.tabs [role=tab]').nth(1).click(); time.sleep(.6)
        self.pg.evaluate("(document.querySelector('#panel-saju .pg.eight') || document.querySelector('#panel-saju .sure')).scrollIntoView()"); time.sleep(.4)  # 사주 갈래의 맨 위가 「맞았나」로 바뀌어 여덟 글자는 아래에 있다. 그 자리로 내려 보고 잰다
        self.must_see(['#panel-saju .pil.blank span', '#panel-saju .sure .lead', '#panel-saju .sure .alt summary'], need=['#panel-saju .sure .lead'])
        rep['hour_cell'] = pg.inner_text('#panel-saju .pil.blank span'); rep['lead'] = pg.inner_text('#panel-saju .sure .lead'); rep['alts'] = [e.inner_text() for e in pg.locator('#panel-saju .sure .alt summary').all()]
        rep['luck'] = [e.inner_text() for e in pg.locator('#panel-saju .sure > .fine').all()]; rep['marked_sections'] = pg.locator('#panel-saju .fine.maybe').count(); rep['footer'] = pg.inner_text('#panel-saju .pg .fine >> nth=0') if False else pg.evaluate("[...document.querySelectorAll('#panel-saju .pg.eight .fine')].pop().textContent")
        self.shot('unknown_result_saju'); pg.locator('#panel-saju .sure .alt summary').first.click(); time.sleep(.3)
        rep['reason'] = pg.inner_text('#panel-saju .sure .alt p >> nth=0'); self.shot('unknown_result_saju_reason')
        rep['year_tab_note'] = pg.locator('#panel-saju .fine.maybe').count(); self.shot('unknown_result_year')
        m = pg.evaluate('__app.marks'); t = dict((k, v) for k, v in m); seg = {}
        seg['여는 데(주소를 연 뒤 첫 화면까지)'] = t.get('loaded'); seg['사주 셈'] = t.get('calc-end', 0) - t.get('calc-start', 0); seg['보따리 싸는 연출'] = t.get('pack-end', 0) - t.get('pack-start', 0)
        builds = [(k[6:], t['built:' + k[6:]] - v, t.get('ready:' + k[6:], 0) - t['built:' + k[6:]]) for k, v in m if k.startswith('build:') and ('built:' + k[6:]) in t]
        seg['장면 조립(가장 긴 것)'] = max(b[1] for b in builds); seg['장면에 들어서는 연출(가장 긴 것)'] = max(b[2] for b in builds); seg['결과 화면 짓기'] = t.get('result-shown', 0) - t.get('result-start', 0)
        rep['ms'] = seg; rep['scene_builds'] = builds
        assert rep['hour_cell'] == '모름', rep['hour_cell']
        assert '시각을 몰라' in rep['lead'], rep['lead']
        assert rep['alts'] and rep['marked_sections'] >= 1 and len(rep['reason']) > 10, rep
        assert any('정오' in x for x in rep['luck']), f"대운이 어림이라는 말이 없다: {rep['luck']}"
        assert '서머타임' not in rep['footer'], rep['footer']
        assert any('낮에 태어난 것으로' in x for x in said) and not any('문턱' in x for x in said), f'할아버지 말: {said}'
        assert rep.get('skip') is not None and rep['skip'] <= 2.0, f"건너뛰기 뒤 다음 화면까지 {rep.get('skip')}초"

    def walk_road(self, road, steps, regions=7):
        """고른 길로 첫 장면부터 고개 너머 결과까지 간다(쉬는 자리는 이어 걷는다). 들머리는 예시 생일로 건너뛴다."""
        pg = self.pg; pg.goto(self.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
        self.journey(limit=600, quick=True); self.mute = False; assert self.probe()['res'], '결과까지 가지 못했다'
        assert len(set(self.scenes)) == regions, f'{road}: 지난 고장 {sorted(set(self.scenes))}'
        arc = self.arc = pg.evaluate("__app.persona.arc.length"); plan_n = pg.evaluate("__app.plan.reduce((n, p) => n + p.count, 0)"); assert arc == plan_n == steps, f'{road}: 행동 수가 계획({plan_n})·기대({steps})와 다르다: {arc}'; assert arc == steps, f'{road}: 고른 걸음이 {steps}이어야 하는데 {arc} (화면에서 센 것 {len(self.scenes)})'
        assert pg.evaluate("localStorage.length") == 0, '남기지 않았는데 기기에 무엇이 남았다'
        look = self.result_seen(); self.shot('walk_result'); self.walk = {'result_name': look['text'], 'opacity': look['opacity'], 'fade': look['fade']}

    def more_walk(self):
        """결과에 모르는 자리가 있으면 「조금 더 걷기」로 우물에 다녀와 결과로 돌아온다."""
        pg = self.pg; pg.locator('.tabs [role=tab]').first.click(); time.sleep(.3)
        assert pg.locator('[data-a=more]').count() == 1, '조금 더 걷기 단추가 없다'
        before = pg.evaluate("__app.persona.recallArc.length")
        pg.evaluate("document.querySelector('[data-a=more]').scrollIntoView({block:'center'})"); time.sleep(.3); self.shot('more_offer'); pg.locator('[data-a=more]').click()
        t0 = time.time(); shot = False
        while time.time() - t0 < 120:
            st = pg.evaluate("""(() => { if (document.querySelector('.res')) return 'res';
              const s = document.querySelector('.slips.on .slip:not(:disabled)'); if (s) return 'slip';
              const b = [...document.querySelectorAll('.bar button')].find(x => x.offsetParent && !x.disabled); if (b) return 'bar';
              const q = document.querySelector('.recall') || document.querySelector('.bubble'); if (q) q.click(); return 'wait'; })()""")
            if st == 'res': break
            if st in ('slip', 'bar'):
                if not shot: shot = True; time.sleep(.6); self.shot('more_question')
                pg.evaluate("(document.querySelector('.slips.on .slip:not(:disabled)') || [...document.querySelectorAll('.bar button')].find(x => x.offsetParent && !x.disabled)).click()")
            time.sleep(.45)
        else: raise AssertionError('더 걷기에서 결과로 돌아오지 못했다')
        time.sleep(1.2); assert pg.locator('.chg').count() == 1, '달라진 자리 알림이 없다'
        assert pg.evaluate("__app.persona.recallArc.length") > before, '더 떠올린 답이 결과에 들어가지 않았다'
        self.must_see(['.chg', '.panel:not([hidden]) .pg.hero h1']); self.shot('result_after_more')

    def checks(self, privacy=False):
        bad = [e for e in self.errors]
        assert not bad, f'[{self.name}] 콘솔 오류: {bad[:5]}'
        assert not self.external, f'[{self.name}] 외부 요청: {self.external[:5]}'
        if privacy:
            dump = self.pg.evaluate("""async () => { const o = { ls: JSON.stringify(localStorage), ss: JSON.stringify(sessionStorage), url: location.href, cookie: document.cookie, idb: [], caches: [] };
              if (indexedDB.databases) o.idb = (await indexedDB.databases()).map(d => d.name);
              if (window.caches) for (const k of await caches.keys()) { const c = await caches.open(k); for (const r of await c.keys()) o.caches.push(r.url); }
              return o; }""")
            assert dump['ls'] == '{}' and dump['ss'] == '{}' and not dump['cookie'] and not dump['idb'], f'저장 흔적: {dump}'
            blob = json.dumps(dump, ensure_ascii=False) + ' '.join(self.logs) + ' '.join(u for u in self.requests if not u.startswith(('blob:', 'data:')))
            blob += ' ' + urllib.parse.unquote(blob)  # 주소에서는 한글과 쌍점이 %로 바뀌므로 푼 것에서도 찾는다
            for s in SECRETS:
                assert s not in blob.replace('three-0.170.0', ''), f'출생 정보 「{s}」가 남았다'
            assert all('?' not in u for u in dump['caches']), '캐시에 주소 꼬리표가 붙은 요청이 있다'
            return dump
        return None

    def close(self):
        self.pg.close()


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--state', default='/tmp/bottari_state.json'); ap.add_argument('--shots'); ap.add_argument('--only'); ap.add_argument('--engine', default='chromium', choices=['chromium', 'webkit']); a = ap.parse_args()
    if a.engine == 'webkit': PHONE.update(engine='webkit', dpr=3, ua=IPHONE_UA)
    if a.shots: os.makedirs(a.shots, exist_ok=True)
    srv, base = serve(); out = {}
    want = lambda k: not a.only or a.only == k
    with sync_playwright() as p:
        br = p.webkit.launch(headless=True) if a.engine == 'webkit' else p.chromium.launch(headless=True, args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'])
        try:
            if want('phone'):
                r = Run(br, base, 'phone', (390, 844), 'q=high&nosw=1&plan=first', a.shots); r.intake(); r.journey(); r.result(); r.more_walk(); r.checks(privacy=True); out['phone'] = {'scenes': r.scenes, 'gpu': r.pg.evaluate('__app.stage.gpu')}; r.close(); r.ctx.close()
            if a.only and a.only[:4] in ('part', 'desk') and a.only[4:].isdigit():  # desk1~4: 같은 조각을 컴퓨터 화면(1440x900)에서. 휴대폰 전체 시험의 조각(1~4). 앞 조각이 남긴 것을 --state 파일로 이어받는다
                n = int(a.only[4:]); ctx = None; nm, size = ('phone', (390, 844)) if a.only.startswith('part') else ('desktop', (1440, 900))
                if n > 1:
                    st = json.load(open(a.state))
                    ctx = phone_ctx(br, size)
                    ctx.add_init_script('window.__bottariTest = { resume: ' + json.dumps(st, ensure_ascii=False) + ' };')
                r = Run(br, base, nm, size, 'q=high&nosw=1', a.shots, offline_ctx=ctx)
                if a.shots: r.n = (n - 1) * 40
                try: r.part(n, a.state)
                finally: out[a.only] = getattr(r, 'part_report', None); print(json.dumps(out[a.only], ensure_ascii=False))
                r.checks(); r.close(); r.ctx.close()
            if want('desktop'):
                r = Run(br, base, 'desktop', (1440, 900), 'q=high&nosw=1&plan=first', a.shots); r.intake(); r.journey(); r.result(); r.checks(privacy=True); out['desktop'] = {'scenes': r.scenes}; r.close(); r.ctx.close()
            LN = "import('./game/meet-text.js').then(t => import('./engine/scenes.js').then(e => { for (const s of e.SCENES) if (s.kind === 'choice' && !t.MEET_LINES[s.id]) t.MEET_LINES[s.id] = Object.fromEntries(s.choices.map(c => [c.id, ['여기 앉아 있다.', '왔구나.']])); }))"
            if a.only == 'worlds':  # 세계의 짜임: 하늘 빛을 못 바꿔도 답하는 단계가 이어지고, 만남이 세계마다 서고 건너뛰기·되돌리기·글자 화면에서 숲과 같이 돈다(글이 없는 세계에는 임시 글을 넣는다)
                rep = out['worlds'] = {}
                r = Run(br, base, 'worlds', (390, 844), 'q=high&nosw=1&plan=first', a.shots); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
                r.until(lambda p: '이날이에요' in p['go']); pg.evaluate("(() => { const s = __app.stage, f = s.mixFail = { n: 0 }; s.moodTo = () => { f.n++; throw new Error('시험: 하늘이 안 바뀐다'); }; })()")
                r.click_text('이날이에요'); r.until(lambda p: '이때요' in p['go'], timeout=20, advance=False); time.sleep(.5); r.click_text('이때요'); r.until(lambda p: '여자' in p['chips'], timeout=20, advance=False); r.click_text('여자', '.bar .chip'); r.until(lambda p: any('여기요' in g or '모르는 대로' in g for g in p['go']), timeout=20, advance=False)
                rep['mood_fail'] = pg.evaluate("__app.stage.mixFail.n"); assert rep['mood_fail'] >= 2, '하늘 빛 실패를 만들지 못했다'; r.ctx.close()
                r = Run(br, base, 'worlds', (390, 844), 'q=high&nosw=1&rm=1&at=sweep&round=0', a.shots); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000); pg.evaluate("__app.sweepList(60)"); pg.evaluate(LN)
                GO = "async ([r, skip]) => { const S = (await import('./engine/scenes.js')).SCENES.filter(s => s.region === r && s.kind === 'choice'), A = __app; if (A._sw) A._sw.remove(); A.ui.clear(); const J = A._mj = new A.Journey(A); A.session = { ...A.session, history: S.map(s => ({ sceneId: s.id, choiceId: s.choices[0].id })) }; A.meet = null; A._md = 0; J.meet(r).then(() => { A._md = 1; }); }"
                for w in ('market', 'bridge', 'inn', 'stairs', 'ferry', 'flood', 'starpass'):
                    pg.evaluate(GO, [w, 0]); wait_js(pg, "!!__app.meet && __app.stage.actors.length > 1", 8); beats = set(); t0 = time.time()
                    while time.time() - t0 < 20 and not pg.evaluate("__app._md"):
                        b1 = pg.evaluate("__app.meet.beat")
                        if b1 not in beats: beats.add(b1); time.sleep(.7); r.shot(f'meet_{w}') if b1 == 2 else None; pg.mouse.click(195, 380)
                        time.sleep(.1)
                    assert pg.evaluate("__app._md") and 2 in beats, f'{w}: 만남이 끝까지 가지 않았다 {beats}'
                    again = pg.evaluate("async (w) => { const n = __app.meet; await __app._mj.meet(w); return __app.meet === n; }", w); assert again, f'{w}: 같은 만남이 또 나왔다'
                    pg.evaluate(GO, [w, 1]); pg.wait_for_selector('.hud button[aria-label="이 대목 건너뛰기"]', timeout=8000); time.sleep(.3); pg.locator('.hud button[aria-label="이 대목 건너뛰기"]').click(); wait_js(pg, "__app._md === 1", 4); rep[w] = sorted(beats)
                # 만남을 넘긴 뒤 덜 끝난 눈의 움직임이 다음 자리(쉬는 자리)의 눈을 끌고 가지 않는다
                drift = pg.evaluate("(async () => { const s = __app.stage, r = { pos: s.cam.pos.clone(), look: s.cam.look.clone(), fov: s.cam.fov }, far = { ...r, pos: r.pos.clone().addScalar(3) }; s.tweens.speed = 1; s.camTo(far, 1.2); await new Promise(f => setTimeout(f, 150)); s.setCam(r); await new Promise(f => setTimeout(f, 1500)); return s.cam.pos.distanceTo(r.pos); })()"); assert drift < .01, f'앞 장면의 눈이 따라왔다 {drift}'
                r.checks(); r.close(); r.ctx.close(); print(json.dumps(rep, ensure_ascii=False))
            if a.only == 'worldsroad':  # 맛보기 길을 글자 화면과 3D로 끝까지: 만난 나들이 걸은 세계의 수만큼 메모리에 있고 기기에는 없다
                rep = out['worldsroad'] = {}
                for q in ('nogl=1&rm=1', 'rm=1&at=journey'):
                    flat = 'nogl' in q; r = Run(br, base, 'worlds', (390, 844), q + '&q=high&nosw=1&plan=first', None); pg = r.pg
                    pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000); pg.evaluate(LN)
                    if flat: time.sleep(1); r.intake_flat()
                    r.journey(flat=flat, quick=True); r.mute = False; assert r.probe()['res'], '결과까지 가지 못했다'
                    sv = rep['flat' if flat else '3d'] = pg.evaluate("import('./game/meet.js').then(m => m.selvesOf(__app.session.history, __app.round, __app.met).map(x => [x.region, x.age]))"); assert [x[0] for x in sv] == ['market', 'bridge', 'inn'], sv
                    assert not any(pg.evaluate(STORES).values()); r.close(); r.ctx.close()
                print(json.dumps(rep, ensure_ascii=False))
            if a.only == 'flatlong':  # 글자 화면으로 지름길 끝까지: 첫 결과에 13세 이후 기억 대조가 들어 있다
                r = Run(br, base, 'flatlong', (390, 844), 'nogl=1&rm=1&nosw=1&plan=short', None); r.intake(flat=True); r.journey(flat=True); time.sleep(.9); r.result_seen()
                fc = out['flatlong'] = r.pg.evaluate("({ to: __app.compare.asked && __app.compare.asked.to, asked: Math.max(12, ...__app.memories.map(m => m.ageTo || 0)), after12: __app.compare.items.filter(i => i.ageFrom > 12).length, later: __app.compare.later.length, age: __app.untilAge })"); print(json.dumps(fc)); assert fc['to'] == fc['asked'] and fc['to'] > 12 and fc['after12'] > 0, fc
                r.checks(privacy=True); r.close(); r.ctx.close()
            if want('flat'):  # WebGL 없이 + 움직임 줄이기
                r = Run(br, base, 'flat', (390, 844), 'nogl=1&rm=1&nosw=1&plan=first', a.shots); r.intake(flat=True); r.journey(flat=True); r.result(); fc = r.pg.evaluate("({ to: __app.compare.asked && __app.compare.asked.to, asked: Math.max(12, ...__app.memories.map(m => m.ageTo || 0)) })"); assert fc['to'] == fc['asked'], f'글자 화면의 기억 대조 범위가 다르다: {fc}'; out['flat_compare'] = fc; r.more_walk(); r.checks(privacy=True); out['flat'] = 'ok'; r.close(); r.ctx.close()
            if want('sweep'):
                for nm, size in (('phone', (390, 844)), ('small', (360, 640)), ('desktop', (1440, 900))):
                    r = Run(br, base, nm, size, 'q=high&nosw=1&at=sweep', a.shots if nm == 'phone' else None)
                    try: r.sweep()
                    finally: out['sweep_' + nm] = getattr(r, 'sweep_report', None); print(json.dumps(out['sweep_' + nm], ensure_ascii=False, indent=1))
                    r.checks(); r.close(); r.ctx.close()
            for road, steps in (('long', 21), ('short', 14)):  # 긴 길·지름길 완주(움직임 줄이기로 빠르게 돌린다)
                if a.only == road:
                    r = Run(br, base, road, (390, 844), 'q=high&nosw=1&rm=1&at=journey&plan=' + ('full' if road == 'long' else 'short'), a.shots); r.walk_road(road, steps); r.checks(); out[road] = {'steps': r.arc, 'screens_counted': len(r.scenes), 'regions': sorted(set(r.scenes)), 'result': getattr(r, 'walk', None)}; r.close(); r.ctx.close()
            if want('memory'):  # 기기에 아무것도 남기지 않는다: 옛 저장은 지우고, 완주 뒤에도 저장소가 모두 비고, 발자취는 고른 것과 같고 되돌리기 뒤에도 맞다
                rep = out['memory'] = {}; r = Run(br, base, 'memory', (390, 844), 'q=high&nosw=1&rm=1&plan=first', a.shots); pg = r.pg
                pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000); pg.evaluate("localStorage.setItem('bottari.v4.rest', JSON.stringify({ v: 1, session: { x: 1 }, answers: { year: 1987 } }))")
                pg.reload(); pg.wait_for_selector('#loading', state='detached', timeout=30000); time.sleep(.5)
                rep['old_removed'] = pg.evaluate("localStorage.getItem('bottari.v4.rest') === null"); assert rep['old_removed'], '옛 저장이 지워지지 않았다'
                r.until(lambda p: p['bubble'], timeout=30, advance=False); assert '다시 왔구먼' not in r.probe()['bubbleText'] and not any('이어서' in g for g in r.probe()['go']), '옛 저장을 읽었다'
                rep['walking_first'] = pg.evaluate("__app.walking"); assert rep['walking_first'] is False
                r.close(); r.ctx.close()
                r = Run(br, base, 'memory', (390, 844), 'q=high&nosw=1&rm=1&plan=first&at=journey', a.shots); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
                TR = "import('./game/trail.js').then(m => m.trailData(__app).map(g => ({ title: g.title, picks: g.picks.map(p => p.text), labels: g.picks.map(p => p.moment), recalls: g.recalls.length, memories: g.memories.length })))"
                HI = "__app.session.history.filter(h => h.choiceId).map(h => h.sceneId + ':' + h.choiceId)"
                r.until(lambda p: p['tgt'] > 0 and not p['fade'], timeout=60); rep['walking_road'] = pg.evaluate("__app.walking"); assert rep['walking_road'] is True
                assert r.journey(stop_at_rest=1, limit=120, quick=True) == 'rest', '쉬는 자리가 나오지 않았다'; r.mute = False
                assert any('발자취' in t for t in r.probe()['chips'] + r.probe()['go']) and not pg.locator('.bar button', has_text='쉬었다').count(), f"쉼터 단추: {r.probe()}"
                h1 = pg.evaluate(HI); t1 = pg.evaluate(TR); rep['history_1'] = h1; rep['trail_1'] = t1; assert sum(len(g['picks']) for g in t1) == len(h1) == 1, (h1, t1)
                want_text = pg.evaluate("import('./engine/scenes.js').then(m => { const h = __app.session.history.find(x => x.choiceId), sc = m.SCENES.find(s => s.id === h.sceneId), ch = sc.choices.find(c => c.id === h.choiceId); return { label: ch.label, all: JSON.stringify(ch) }; })")
                rep['picked_choice'] = want_text['label']; assert t1[0]['labels'][0] == want_text['label'], (t1[0]['labels'], want_text['label']); assert t1[0]['picks'][0] and t1[0]['picks'][0] in want_text['all'], f"발자취 글이 고른 것의 자료에 없다: {t1[0]['picks'][0]} / {want_text['all'][:200]}"
                r.click_text('발자취', '.bar button'); pg.wait_for_selector('.sheet.on'); time.sleep(.4); r.must_see(['.sheet h3', '.sheet .tr h4', '.sheet .tr li']); r.shot('trail_rest'); r.click_text('닫기', '.sheet .btn'); time.sleep(.5)
                r.click_text('이어서 걷기', '.bar .go'); r.until(lambda p: p['tgt'] > 0 and not p['fade'], timeout=60)
                r.journey(limit=1, quick=True) if False else None
                n_before = len(pg.evaluate(HI)); pg.locator('.hud button[aria-label="한 걸음 되돌리기"]').click(); time.sleep(1.5); r.until(lambda p: (p['tgt'] > 0 or p['slips'] > 0 or p['stones'] > 0 or p['bubble']) and not p['fade'], timeout=40, advance=False)
                rep['after_undo'] = {'history': len(pg.evaluate("__app.session.history")), 'trail_picks': sum(len(g['picks']) for g in pg.evaluate(TR)), 'choices': len(pg.evaluate(HI))}; assert rep['after_undo']['trail_picks'] == rep['after_undo']['choices'], rep['after_undo']
                r.journey(limit=200, quick=True); r.mute = False; assert r.probe()['res'], '결과까지 가지 못했다'; r.result_seen()
                rep['walking_result'] = pg.evaluate("__app.walking"); assert rep['walking_result'] is False
                h2 = pg.evaluate(HI); t2 = pg.evaluate(TR); rep['trail_end'] = t2; assert sum(len(g['picks']) for g in t2) == len(h2) == pg.evaluate("__app.plan.reduce((n, p) => n + p.count, 0)"), (h2, t2)
                pg.locator('.res [data-a=trail]').click(); pg.wait_for_selector('.sheet.on'); time.sleep(.4); r.shot('trail_result'); r.click_text('닫기', '.sheet .btn'); time.sleep(.4)
                rep['stores_end'] = pg.evaluate(STORES); assert not any(rep['stores_end'].values()), f"완주 뒤 기기에 남은 것: {rep['stores_end']}"
                print(json.dumps(rep, ensure_ascii=False, indent=1)); r.checks(privacy=True); r.close(); r.ctx.close()
            if want('again'):  # 「처음부터」 다시: 앞 판의 결과는 「지난 여정」에(메모리에만), 두 번째 판에는 첫 판의 답이 섞이지 않는다
                rep = out['again'] = {}; r = Run(br, base, 'again', (390, 844), 'q=high&nosw=1&rm=1&plan=first', a.shots); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
                r.intake(); pg.evaluate("__app.name = '보름'"); r.journey(limit=300, quick=True); r.mute = False; assert r.probe()['res'], '첫 판이 결과까지 가지 못했다'; r.result_seen(); one = rep['first'] = pg.evaluate("({ title: __app.fusion.title, nick: (document.querySelector('.res h1') || {}).textContent || '', type: __app.persona.type, hist: __app.session.history.length, year: __app.answers.year, name: __app.name })"); assert one['nick'], '첫 판 결과에 머리 이름이 없다'
                pg.locator('.res [data-a=again]').click(); r.until(lambda p: p['bubble'] and not p['res'], timeout=40, advance=False)
                st0 = rep['between'] = pg.evaluate("({ session: __app.session, saju: __app.saju, persona: __app.persona, name: __app.name, look: __app.look, past: __app.past.length, walking: __app.walking })"); assert st0 == {'session': None, 'saju': None, 'persona': None, 'name': '', 'look': None, 'past': 1, 'walking': False}, st0
                assert pg.locator('.hud button', has_text='지난 여정').count() == 1, '첫 화면에 지난 여정 단추가 없다'
                r.intake(load=False); r.journey(limit=300, quick=True); r.mute = False; assert r.probe()['res'], '두 번째 판이 결과까지 가지 못했다'; r.result_seen()
                two = rep['second'] = pg.evaluate("({ title: __app.fusion.title, hist: __app.session.history.length, year: __app.answers.year, name: __app.name, past: __app.past.length, pastTitle: __app.past[0].title, pastYear: __app.past[0].data.answers.year, same: __app.past[0].data.session === __app.session })")
                assert two['name'] == '' and two['hist'] == one['hist'] and not two['same'] and two['pastTitle'] == one['title'] and two['pastYear'] == one['year'], two
                first_ids = pg.evaluate("JSON.stringify(__app.past[0].data.session.history) === JSON.stringify(__app.session.history)"); rep['history_identical'] = first_ids
                pg.locator('.res-top .ib, .res [data-a=again]').last.click() if False else None
                pg.evaluate("import('./game/trail.js').then(m => { m.pastSheet(__app); })"); pg.wait_for_selector('.sheet.on'); time.sleep(.4); r.must_see(['.sheet .past b']); r.shot('past_list')
                pg.locator('.sheet [data-open]').first.click(); time.sleep(1.2); rep['past_cards_first'] = pg.locator('.cards').count(); pg.evaluate("(() => { const b = document.querySelector('.cards [data-a=detail]'); if (b) b.click(); })()"); time.sleep(1.0); seen = pg.evaluate("[...document.querySelectorAll('.res')].map(e => e.querySelector('h1') ? e.querySelector('h1').textContent : '')"); rep['past_opened'] = seen
                assert any(one['nick'].replace(' ', '') in t.replace(' ', '') for t in seen), (one['nick'], seen); assert pg.evaluate("__app.fusion.title") == one['title'], '지난 여정을 열었는데 그 여정의 이름이 아니다'; assert pg.evaluate("__app.viewPast") is True and pg.evaluate("[...document.querySelectorAll('.res')].pop().querySelectorAll('[data-a=more],[data-well],[data-focus]').length") == 0
                pg.evaluate("[...document.querySelectorAll('.res')].pop().querySelector('[data-a=again]').click()"); time.sleep(.6); back = pg.evaluate("({ title: __app.fusion.title, viewPast: !!__app.viewPast, year: __app.answers.year })"); assert back['title'] == two['title'] and not back['viewPast'] and back['year'] == two['year'], back
                pg.wait_for_selector('.sheet.on'); pg.locator('.sheet [data-x=w]').click(); time.sleep(.6); assert pg.evaluate("__app.past.length") == 0; r.click_text('닫기', '.sheet .btn')
                rep['stores_end'] = pg.evaluate(STORES); assert not any(rep['stores_end'].values()), rep['stores_end']
                print(json.dumps(rep, ensure_ascii=False, indent=1)); r.checks(privacy=True); r.close(); r.ctx.close()
            if want('round'):  # 회차(할 때마다 다른 길): 0이 아닌 회차로 끝까지 걷는다. 같은 회차는 같은 길, 판마다 새로 뽑고, 회차·길 씨앗·소금이 기기와 주소에 남지 않고, 카드의 글은 소금으로 고른다
                rep = out['round'] = {}
                RS = "import('./game/round.js').then(m => ({ round: __app.round, salt: __app.cardSalt, seed: __app.seed, mix: m.mix32(__app.round >>> 0), fixed: m.side(__app.round >>> 0, 'card'), birth: m.birthSeed(__app.answers), session: __app.session ? __app.session.seed : null, result: __app.persona ? __app.persona.seed : null }))"
                SPY = "(() => { const P = __app.engines.persona, real = P.resultCards; window.__cardSeeds = []; P.resultCards = (res, o) => { window.__cardSeeds.push(res ? res.seed : null); return real(res, o); }; })()"  # 카드를 지을 때 씨앗 자리에 무엇이 넘어가는지 적어 둔다
                FIRST = "__app.engines.persona.nextScene(__app.session).id"
                NOW = "({ view: !!__app.viewPast, round: __app.round, salt: __app.cardSalt, seed: __app.seed })"
                def ready(x): x.pg.goto(x.url); x.pg.wait_for_selector('#loading', state='detached', timeout=30000)
                def no_trace(x, vals, where):  # 저장소·주소·요청·콘솔 어디에도 값이 없어야 한다(주소의 포트 번호와 우연히 겹치지 않게 서버 주소는 빼고 본다)
                    st = x.pg.evaluate(STORES); assert not any(st.values()), f'{where}: 기기나 주소에 무엇이 남았다 {st}'
                    d = x.pg.evaluate("async () => ({ ls: JSON.stringify(localStorage), ss: JSON.stringify(sessionStorage), cookie: document.cookie, url: location.href, idb: indexedDB.databases ? (await indexedDB.databases()).map(d => d.name) : [], title: document.title, name: window.name, ref: document.referrer })")
                    blob = (json.dumps(d, ensure_ascii=False) + ' ' + ' '.join(x.logs) + ' ' + ' '.join(u for u in x.requests if not u.startswith(('blob:', 'data:')))).replace(base, '/')
                    for v in vals: assert v is not None and len(str(v)) >= 4 and str(v) not in blob, f'{where}: 값 {v}가 기기·주소·요청·콘솔에 남았다(또는 값이 너무 짧다)'
                # ① 3D, 주소로 고정한 회차 7: 지름길을 결과까지 걷는다
                r = Run(br, base, 'round', (390, 844), 'q=high&nosw=1&rm=1&at=journey&plan=short&round=7', a.shots); pg = r.pg; ready(r); pg.evaluate(SPY)
                r.until(lambda p: p['tgt'] > 0 and not p['fade'], timeout=60); first7 = pg.evaluate(FIRST)
                r.journey(limit=150, quick=True); r.mute = False; assert r.probe()['res'], '회차 7로 결과까지 가지 못했다'; look = r.result_seen(); r.shot('round7_result')
                s7 = pg.evaluate(RS); seeds = pg.evaluate('window.__cardSeeds'); rep['fixed7'] = {'steps': pg.evaluate('__app.persona.arc.length'), 'regions': sorted(set(r.scenes)), 'result_name': look['text'], 'cards_built': len(seeds)}
                assert s7['round'] == 7 and s7['seed'] == s7['mix'] and s7['seed'] != s7['birth'] and s7['session'] == s7['result'] == str(s7['seed']) and s7['salt'] == s7['fixed'], s7
                assert seeds and set(seeds) == {str(s7['salt'])} and s7['salt'] != s7['seed'], f'카드를 지을 때 넘긴 값이 소금이 아니다: {seeds[:4]} / {s7}'
                assert pg.evaluate("__app.session.history[0].sceneId") == first7 and rep['fixed7']['steps'] == 14 and len(rep['fixed7']['regions']) == 7, rep['fixed7']
                note = pg.evaluate("[...document.querySelectorAll('.res [data-note=road]')].map(e => e.textContent.trim())"); want_note = pg.evaluate("import('./game/story.js').then(m => m.STORY.lettersNote)")
                assert note == [want_note] and '다시 걸으면 바뀔 수 있습니다' not in pg.evaluate("document.querySelector('.res').textContent"), f'네 글자 아래의 한 줄: {note}'
                assert pg.evaluate("(() => { const n = document.querySelector('.res [data-note=road]'), l = n.parentElement.querySelector('.ltrs'); return !!l && l.nextElementSibling === n; })()"), '한 줄이 네 글자 바로 아래에 있지 않다'
                no_trace(r, [s7['seed'], s7['salt']], '회차 7'); r.checks(); r.close(); r.ctx.close()
                # ② 같은 회차로 다시 열면 첫 고장의 장면이 같고, 다른 회차(8: round.test.mjs에서 다르다는 것을 미리 본 값)는 다르다
                def first_of(n):
                    x = Run(br, base, 'round', (390, 844), f'q=high&nosw=1&rm=1&at=journey&plan=short&round={n}', None); ready(x); x.until(lambda p: p['tgt'] > 0 and not p['fade'], timeout=60)
                    v = x.pg.evaluate(FIRST); assert x.pg.evaluate('__app.round') == n; x.checks(); x.close(); x.ctx.close(); return v
                fs = rep['first_scene'] = {'7': first7, '7_again': first_of(7), '8': first_of(8)}
                assert fs['7_again'] == fs['7'] and fs['8'] != fs['7'], fs
                # ③ 3D, 주소에 회차 없이: 첫 화면에서 이미 뽑혀 있고(0이 아님, 소금과 따로), 창을 다시 열면 새로 뽑는다
                x = Run(br, base, 'round', (390, 844), 'q=high&nosw=1&rm=1', None, draw=True); ready(x); x.until(lambda p: p['bubble'], timeout=30, advance=False); d1 = x.pg.evaluate(RS)
                x.pg.reload(); x.pg.wait_for_selector('#loading', state='detached', timeout=30000); x.until(lambda p: p['bubble'], timeout=30, advance=False); d2 = x.pg.evaluate(RS)
                for d in (d1, d2): assert d['round'] and d['salt'] and d['round'] != d['salt'] and d['seed'] == d['mix'] and d['salt'] != d['fixed'], '첫 화면에서 회차와 소금이 뽑히지 않았다'
                assert d1['round'] != d2['round'] and d1['salt'] != d2['salt'], '창을 다시 열어도 회차가 그대로다'
                no_trace(x, [d1['round'], d1['salt'], d1['seed'], d2['round'], d2['salt'], d2['seed']], '첫 화면'); x.checks(); x.close(); x.ctx.close(); rep['drawn_at_first_screen'] = True
                # ④ 글자 화면, 주소에 회차 없이: 태어난 때를 넣고 결과까지. 길 씨앗은 태어난 날이 아니라 뽑은 회차에서 나오고, 카드는 소금으로 짓는다. 「처음부터」는 새로 뽑는다
                f = Run(br, base, 'round_flat', (390, 844), 'nogl=1&rm=1&nosw=1&plan=first', None, draw=True); f.intake(flat=True); d0 = f.pg.evaluate(RS); f.pg.evaluate(SPY)
                f.journey(flat=True); time.sleep(.9); f.result_seen(); df = f.pg.evaluate(RS); seeds = f.pg.evaluate('window.__cardSeeds')
                assert df['round'] and df['round'] == d0['round'] and df['salt'] == d0['salt'] and df['round'] != df['salt'] and df['seed'] == df['mix'] and df['seed'] != df['birth'] and df['session'] == df['result'] == str(df['seed']), '글자 화면의 길 씨앗이 뽑은 회차에서 나오지 않았다'
                assert seeds and set(seeds) == {str(df['salt'])}, '글자 화면에서 카드를 지을 때 넘긴 값이 소금이 아니다'
                no_trace(f, [df['round'], df['salt'], df['seed']], '글자 화면'); f.checks(privacy=True)
                f.pg.evaluate("(() => { window.__same = 1; document.querySelector('.res [data-a=again]').click(); })()")  # 창을 새로 열지 않고 다시 시작한다(고른 그림이 그 창 안에서 이어진다)
                f.until(lambda p: p['sheet'], timeout=40); assert f.pg.evaluate('window.__same === 1'), '글자 화면의 「처음부터」가 창을 새로 열었다(고른 그림이 사라진다)'; dn = f.pg.evaluate(RS)
                assert dn['round'] and dn['round'] != df['round'] and dn['salt'] != df['salt'], '글자 화면에서 처음부터 다시 해도 회차가 그대로다'
                f.checks(); f.close(); f.ctx.close(); rep['flat_drawn_to_result'] = True
                # ⑤ 3D 시험 길(at=)은 회차 0. 거기서 「처음부터」 하면 새로 뽑고, 지난 여정은 제 회차로 다시 보인다(메모리에만)
                y = Run(br, base, 'round', (390, 844), 'q=high&nosw=1&rm=1&plan=short&at=result', None, draw=True); pg = y.pg; ready(y); y.until(lambda p: p['res'], timeout=60); z0 = pg.evaluate(RS)
                assert z0['round'] == 0 and z0['salt'] is None and z0['seed'] == z0['birth'], z0
                pg.locator('.res [data-a=again]').click(); y.until(lambda p: p['bubble'] and not p['res'], timeout=40, advance=False); z1 = pg.evaluate(RS)
                assert z1['round'] and z1['salt'] and z1['round'] != z1['salt'] and z1['seed'] == z1['mix'], '시험 길에서 처음부터 다시 했는데 회차를 뽑지 않았다'
                kept = pg.evaluate("({ n: __app.past.length, round: __app.past[0].data.round, salt: __app.past[0].data.cardSalt, seed: __app.past[0].data.seed })"); assert kept == {'n': 1, 'round': 0, 'salt': None, 'seed': z0['seed']}, kept
                pg.evaluate("import('./game/trail.js').then(m => { m.pastSheet(__app); })"); pg.wait_for_selector('.sheet.on'); time.sleep(.4); pg.locator('.sheet [data-open]').first.click(); time.sleep(1.2)
                v = pg.evaluate(NOW); assert v == {'view': True, 'round': 0, 'salt': None, 'seed': z0['seed']}, '지난 여정을 그 여정의 회차로 보지 않는다'
                pg.evaluate("(() => { const b = document.querySelector('.cards [data-a=detail]'); if (b) b.click(); })()"); time.sleep(1.0); pg.evaluate("[...document.querySelectorAll('.res')].pop().querySelector('[data-a=again]').click()"); time.sleep(.6)
                b = pg.evaluate(NOW); assert b == {'view': False, 'round': z1['round'], 'salt': z1['salt'], 'seed': z1['seed']}, '지난 여정을 닫은 뒤 하던 판의 회차로 돌아오지 않았다'
                pg.wait_for_selector('.sheet.on'); y.click_text('닫기', '.sheet .btn'); time.sleep(.3)
                no_trace(y, [z1['round'], z1['salt'], z1['seed']], '다시 걷기'); y.checks(); y.close(); y.ctx.close(); rep['restart_draws_new'] = True
                # ⑥ 무작위 값을 못 뽑는 기기: 화면이 그대로 열리고 회차 0으로 간다. 길 씨앗은 태어난 때를 넣은 뒤에 옛 식(태어난 날)으로 만든다
                NORANDOM = "Object.defineProperty(crypto, 'getRandomValues', { value: () => { throw new Error('no random'); }, configurable: true });"
                c = phone_ctx(br, (390, 844)); c.add_init_script(NORANDOM); n = Run(br, base, 'round', (390, 844), 'q=high&nosw=1&rm=1', None, offline_ctx=c, draw=True); ready(n); n.until(lambda p: p['bubble'], timeout=30, advance=False)
                e0 = n.pg.evaluate("({ round: __app.round, salt: __app.cardSalt, seed: __app.seed })"); assert e0 == {'round': 0, 'salt': None, 'seed': 1}, f'무작위 값을 못 뽑는 3D 첫 화면: {e0}'
                n.checks(); n.close(); c.close()
                c = phone_ctx(br, (390, 844)); c.add_init_script(NORANDOM); n = Run(br, base, 'round_flat', (390, 844), 'nogl=1&rm=1&nosw=1&plan=first', None, offline_ctx=c, draw=True); n.intake(flat=True)
                wait_js(n.pg, "__app.seed !== 1 && !!__app.saju"); e1 = n.pg.evaluate(RS)
                assert e1['round'] == 0 and e1['salt'] is None and e1['seed'] == e1['birth'] and e1['seed'] > 1, f'무작위 값을 못 뽑는 글자 화면: {e1["round"]}, {e1["salt"]}'
                n.checks(); n.close(); c.close(); rep['no_random_falls_back'] = True
                print(json.dumps(rep, ensure_ascii=False, indent=1))
            if want('leap'):  # 시험에서 들어온 윤달 입력: 확인한 답이 결과까지 그대로인지
                r = Run(br, base, 'leap', (390, 844), 'q=high&nosw=1&rm=1&plan=first', a.shots)
                try: r.leap_case()
                finally: out['leap'] = getattr(r, 'leap', None); print(json.dumps(out['leap'], ensure_ascii=False))
                r.checks(); r.close(); r.ctx.close()
            if want('unknown'):  # 시각 모름으로 끝까지(확정처럼 보이지 않기, 건너뛰기 2초, 구간별 시간)
                r = Run(br, base, 'unknown', (390, 844), 'q=high&nosw=1&plan=first', a.shots)
                try: r.unknown_case()
                finally: out['unknown'] = getattr(r, 'unknown', None); print(json.dumps(out['unknown'], ensure_ascii=False, indent=1))
                r.checks(); r.close(); r.ctx.close()
            if a.only == 'dawn':  # 동트는 고개에서도 말풍선 밖을 누르면 말이 넘어간다
                r = Run(br, base, 'dawn', (390, 844), 'q=high&nosw=1&plan=first&at=dawn', a.shots); r.pg.goto(r.url); t0 = time.time(); moved = []
                while len(moved) < 2:
                    assert time.time() - t0 < 90, f'고개에서 말이 뜨지 않았다: {r.probe()}'
                    p0 = r.probe()
                    if p0['letter'] or p0['name'] or p0['res'] or any('이야기 펼쳐 보기' in g for g in p0['go']): break
                    if p0['wait']:
                        time.sleep(.6); p0 = r.probe()
                        if not p0['wait']: continue
                        r.pg.touchscreen.tap(195, 430); t1 = time.time(); p1 = r.probe()  # 화면 한가운데(말풍선 밖). 다음 말이 뜨거나 봉투가 열리면 넘어간 것이다
                        while p1['bubbleText'] == p0['bubbleText'] and p1['wait'] and not p1['letter'] and not p1['name']:
                            assert time.time() - t1 < 4, f'말풍선 밖을 눌러도 넘어가지 않는다: {p0["bubbleText"]!r}'
                            time.sleep(.15); p1 = r.probe()
                        moved.append(p0['bubbleText'])
                        if p1['letter']: break
                    time.sleep(.2)
                out['dawn'] = {'advanced_by_outside_tap': moved}; print(json.dumps(out['dawn'], ensure_ascii=False)); assert moved, '고개에서 눌러 넘길 말이 없었다'
                r.checks(); r.close(); r.ctx.close()
            if want('animal'):  # 들머리의 동물 고르기: 해와 달의 동물, 다른 동물과 빛깔, 고른 모습으로 길에 선다
                rep = out['animal'] = {}
                for nm, size in (('phone', (390, 844)), ('small', (360, 640))):
                    r = Run(br, base, 'animal_' + nm, size, 'q=high&nosw=1&plan=first&at=pack', a.shots); r.keep_pick = True; pg = r.pg; pg.goto(r.url)
                    r.until(lambda p: any('메고 떠나기' in g for g in p['go']), timeout=90); pg.locator('.bar .go', has_text='메고 떠나기').first.click()
                    r.until(lambda p: p['pick'], timeout=20, advance=False); time.sleep(1.2); born = pg.locator('.pk-b'); d = rep[nm] = {'born': [b.inner_text().replace('\n', ' ') for b in born.all()]}
                    assert born.count() >= 1 and pg.evaluate("document.querySelector('.pk-b.on') !== null"); r.must_see(['.pk-b', '.pick [data-a=go]', '.pick [data-a=more]', '.bubble .tx']); time.sleep(3.2); rc = pg.evaluate("__app.intake.pickRect()"); rep.setdefault('hero_rect', {})[nm + ('_other' if pg.locator('.kinds:not([hidden])').count() else '_born')] = {k: round(v) for k, v in rc.items()}; assert rc['l'] >= 0 and rc['r'] <= rc['w'] and rc['t'] >= rc['top'] - 2 and rc['b'] <= rc['bottom'] + 2 and (rc['b'] - rc['t']) >= .7 * (rc['bottom'] - max(rc['top'], 60)) and abs((rc['l'] + rc['r']) / 2 - rc['w'] / 2) < rc['w'] * .12, f'내 동물이 가운데에 온전히 있지 않다 {rc}'; r.shot('pick_born')
                    look0 = pg.evaluate("__app.look"); assert look0 and look0['animal'], look0  # 고르기 전에도 모습이 있다(태어난 해의 동물)
                    if born.count() > 1: born.nth(1).click(); time.sleep(.6); d['month_pressed'] = pg.evaluate("document.querySelectorAll('.pk-b')[1].classList.contains('on')"); assert d['month_pressed']
                    pg.locator('.pick [data-a=more]').click(); time.sleep(1.0); assert pg.locator('.kind').count() == 12 and pg.locator('.sw').count() == 5
                    d['faces'] = pg.evaluate("[...document.querySelectorAll('.kind img')].filter(i => i.src && i.naturalWidth > 0).length"); assert d['faces'] == 12, d
                    pg.locator('.kind[data-k=tiger]').click(); pg.locator('.sw[data-c=black]').click(); time.sleep(.8); r.must_see(['.kind[data-k=tiger]', '.sw[data-c=black]', '.pick [data-a=go]']); time.sleep(2.2); rc = pg.evaluate("__app.intake.pickRect()"); rep.setdefault('hero_rect', {})[nm + ('_other' if pg.locator('.kinds:not([hidden])').count() else '_born')] = {k: round(v) for k, v in rc.items()}; assert rc['l'] >= 0 and rc['r'] <= rc['w'] and rc['t'] >= rc['top'] - 2 and rc['b'] <= rc['bottom'] + 2 and (rc['b'] - rc['t']) >= .7 * (rc['bottom'] - max(rc['top'], 60)) and abs((rc['l'] + rc['r']) / 2 - rc['w'] / 2) < rc['w'] * .12, f'내 동물이 가운데에 온전히 있지 않다 {rc}'; r.shot('pick_other')
                    box = lambda sel: pg.evaluate("(s) => [...document.querySelectorAll(s)].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })", sel)
                    for q in box('.kind') + box('.sw') + box('.pick .cbtn'):
                        assert q[2] - q[0] >= 44 and q[3] - q[1] >= 44 and q[0] >= 0 and q[2] <= size[0] and q[3] <= size[1], f'고르기 단추가 작거나 화면 밖: {q}'
                    bub = box('.bubble')[0]; top = min(q[1] for q in box('.kind')); assert bub[3] <= top, f'말풍선이 동물 단추를 덮는다 {bub} / {top}'
                    pg.locator('.pick [data-a=go]').click(); time.sleep(.5); d['look'] = pg.evaluate("__app.look"); assert d['look'] == {'animal': 'tiger', 'color': 'black'}, d
                    assert pg.evaluate("!('animal' in __app.answers) && !('look' in __app.answers)"), '고른 동물이 얼린 답에 섞였다'
                    r.keep_pick = False; r.until(lambda p: p['tgt'] > 0 and not p['fade'], timeout=60); time.sleep(.8)
                    d['hero'] = pg.evaluate("({ kind: __app.stage.player.kind, color: __app.stage.player.color, hero: !!__app.stage.player.hero, cast: __app.stage.actors.filter(a => a.spec).map(a => a.spec.role + ':' + a.kind) })"); assert d['hero']['kind'] == 'tiger' and d['hero']['color'] == 'black', d
                    cq = pg.evaluate(CONTRAST, ['.cap p', '.cap .more', '.where', '.bubble .tx', '.bubble .who', '.go', '.chip']); low = [q for q in cq if q['ratio'] < 4.5]; assert not low, f'글씨가 바탕에 묻힌다 {low}'; rep[nm + '_coach'] = [q for q in cq if q['sel'] == '.cap p']
                    r.shot('pick_walk'); r.checks(); r.close(); r.ctx.close()
                print(json.dumps(rep, ensure_ascii=False, indent=1))
            if want('flatdeep'):  # 글자 화면의 깊은 길: 첫 쉬는 자리에서 「여기까지로 결과 보기」로 멈추면 결과가 나온다
                r = Run(br, base, 'flatdeep', (390, 844), 'nogl=1&rm=1&nosw=1&plan=deepLetters', a.shots); r.intake(flat=True); assert r.journey(flat=True, stop_at_rest=1, limit=150) == 'rest', '글자 화면에서 쉬는 자리에 닿지 못했다'
                bn = r.pg.locator('.bar button', has_text='여기까지로 결과 보기'); assert bn.count() == 1, '글자 화면의 쉬는 자리에 멈추는 단추가 없다'; r.shot('rest_stop'); bn.click(); r.journey(flat=True, limit=60); time.sleep(.9); r.result_seen()
                out['flatdeep'] = r.pg.evaluate("({ asked: __app.persona.grains.asked, rows: document.querySelectorAll('#panel-me .pg.grains .sc').length })"); assert out['flatdeep']['rows'] == 20 and out['flatdeep']['asked'] >= 4, out['flatdeep']; r.checks(privacy=True); r.close(); r.ctx.close()
            if want('deeppick'):  # 첫 화면 쪽에서 등불 셋을 눈으로 보고 깊은 길 → 성향 스무 결을 골라 첫 쉬는 자리까지
                r = Run(br, base, 'deeppick', (390, 844), 'q=high&nosw=1&rm=1&at=pack', a.shots); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000); pg.evaluate('__app.planFixed = false')  # 주소로 들어오면 길이 정해져 있으므로 고르는 자리를 연다
                t0 = time.time()
                while not pg.locator('.tgt.road').count():
                    assert time.time() - t0 < 80, f'길 고르기가 나오지 않았다: {r.probe()}'
                    p = r.probe(); go = pg.locator('.bar .go')
                    if go.count() and go.first.is_visible() and not p['sheet']: go.first.click()
                    elif p['wait']: pg.evaluate("document.querySelector('.bubble').click()")
                    time.sleep(.3)
                time.sleep(1); r.shot('road_choice'); bs = pg.evaluate("[...document.querySelectorAll('.tgt.road .hint')].map(e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; })"); assert len(bs) == 3, bs
                assert all(b[0] >= 0 and b[2] <= 390 for b in bs), f'이름표가 화면 밖이다: {bs}'; assert not any(x[0] < y[2] and y[0] < x[2] and x[1] < y[3] and y[1] < x[3] for i, x in enumerate(bs) for y in bs[i + 1:]), f'이름표가 겹친다: {bs}'
                bx = pg.locator('.tgt.road[data-road=deep]').bounding_box(); pg.touchscreen.tap(bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2); pg.wait_for_selector('.bar .go', timeout=20000); time.sleep(.6); r.shot('part_choice'); pg.locator('.bar .go').first.click()
                assert r.journey(stop_at_rest=1, limit=90, quick=True) == 'rest', '첫 쉬는 자리에 닿지 못했다'; assert pg.evaluate('__app.planName') == 'deepLetters'; out['deeppick'] = {'boxes': bs}; r.checks(); r.close(); r.ctx.close()
            if want('deepmore'):  # 첫 도막을 마친 결과에서 「나머지 이어 걷기」를 끝까지 하면 결과로 돌아오고 물은 수가 는다. 눈금의 가운데 답은 놓인 자리로 말한다
                r = Run(br, base, 'deepmore', (390, 844), 'q=high&nosw=1&rm=1&plan=deepLetters&at=result', a.shots); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000); r.until(lambda p: p['res'], timeout=40, advance=False); r.result_seen()
                n0 = pg.evaluate("__app.persona.grains.asked"); bn = pg.locator('[data-quick]', has_text='나머지 이어 걷기'); assert bn.count(), '나머지 이어 걷기가 없다'
                pg.evaluate("[...document.querySelectorAll('[data-quick]')].find(b => b.textContent.includes('나머지 이어 걷기')).click()"); t0 = time.time(); scales = 0; NOTCH = ['위쪽에 더 가깝다', '그때그때 다르다', '아래쪽에 더 가깝다']; k = 0
                while time.time() - t0 < 150:
                    st = pg.evaluate("(() => { if (document.querySelector('.res')) return 'res'; const s = [...document.querySelectorAll('.slips.on .slip:not(:disabled)')].map(b => b.textContent); if (s.length) return s; const g = [...document.querySelectorAll('.bar .go')].find(b => b.offsetParent && b.textContent.includes('이어서 걷기')); if (g) { g.click(); return 'go'; } const q = document.querySelector('.recall') || document.querySelector('.bubble'); if (q) q.click(); return 'wait'; })()")
                    if st == 'res': break
                    if isinstance(st, list):
                        if len(st) == 5:
                            assert st[1:4] == NOTCH, st; scales += 1
                            if scales == 1: time.sleep(.5); r.shot('scale_question')
                        k += 1; pg.evaluate("(i) => { const b = document.querySelectorAll('.slips.on .slip:not(:disabled)'); if (b.length) b[i % b.length].click(); }", k)
                    time.sleep(.25)
                else: raise AssertionError(f'나머지를 걷고 결과로 돌아오지 못했다(누른 답 {k})')
                time.sleep(1); g = pg.evaluate("(() => { const x = __app.persona.grains; return { asked: x.asked, told: x.told }; })()"); out['deepmore'] = {'asked0': n0, **g, 'scales': scales}; assert g['asked'] >= n0 + 50 and scales, out['deepmore']; assert pg.locator('[data-walk]').count() == 0, '다 걸었는데 이어 걷기가 남아 있다'; r.result_seen(); r.shot('both_parts'); r.checks(); r.close(); r.ctx.close()
            if want('deepwalk'):  # 깊은 길 한 도막을 처음부터 결과까지 화면으로 걷는다
                r = Run(br, base, 'deepwalk', (390, 844), 'q=high&nosw=1&rm=1&plan=deepLetters&at=journey', a.shots); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000); r.journey(limit=175, quick=True); r.mute = False
                assert r.probe()['res'], f'결과까지 가지 못했다: {len(r.scenes)}장면'; out['deepwalk'] = pg.evaluate("({ acts: __app.persona.arc.length, asked: __app.persona.grains.asked, told: __app.persona.grains.told })"); r.result_seen(); r.checks(); r.close(); r.ctx.close()
            if want('keeps'):  # 문의 표시와 길에서 생긴 것: 문패의 문 번호와 등불 점, 쉬는 자리의 쪽지, 발자취의 두 줄, 고개의 두 줄, 결과 머리 한 줄, 지난 여정, 저장소와 주소에 이름이 없음
                rep = out['keeps'] = {}
                SEEN = """window.__seen = { caps: [], says: [], pop: 0, plates: [] };
                  new MutationObserver(() => { const S = window.__seen, c = document.querySelector('.cap p'), b = document.querySelector('.bubble .tx'), p = document.querySelector('.title-card');
                    if (c) { const t = c.textContent.trim(); if (t && S.caps[S.caps.length - 1] !== t) S.caps.push(t); }
                    if (b) { const t = b.textContent.trim(), last = S.says[S.says.length - 1] || ''; if (t && t.startsWith(last) && last) S.says[S.says.length - 1] = t; else if (t && !last.startsWith(t)) S.says.push(t); }
                    if (document.querySelector('.keep-pop')) S.pop++;
                    if (p) { const t = [...p.querySelectorAll('small,h2,p')].map(e => e.textContent.trim()).join(' | '); if (S.plates[S.plates.length - 1] !== t) S.plates.push(t); } }).observe(document, { childList: true, subtree: true, characterData: true });"""
                BOX = "(sels) => sels.map(s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }))"
                KEEPS = "import('./game/keeps.js').then(m => m.keepsOf(__app.session.history))"
                PLATE = "(() => { const c = document.querySelector('.title-card'), t = (s) => (c.querySelector(s) || { textContent: '' }).textContent.trim(); return { layer: t('small'), lamps: c.querySelectorAll('.lamps i').length, on: c.querySelectorAll('.lamps i.on').length, name: t('h2'), line: t('.ln') }; })()"
                apart = lambda x, y: x[2] <= y[0] or y[2] <= x[0] or x[3] <= y[1] or y[3] <= x[1]
                def laid(pg, size, sels, free=()):  # 고른 것들이 화면 안에 있고 서로 겹치지 않는다
                    w, h = size; bs = pg.evaluate(BOX, list(sels)); flat_ = [(sels[i], b) for i, g in enumerate(bs) for b in g]
                    for sel, b in flat_: assert b[0] >= 0 and b[1] >= 0 and b[2] <= w and b[3] <= h, f'{sel}가 화면 밖이다 {b} ({w}×{h})'
                    for i, (sa, x) in enumerate(flat_):
                        for sb, y in flat_[i + 1:]:
                            if sa == sb or (sa, sb) in free or (sb, sa) in free: continue
                            assert apart(x, y), f'{sa}와 {sb}가 겹친다 {x} {y}'
                    return {s_: g for s_, g in zip(sels, bs)}
                # ① 390px: 맛보기 길을 첫 문패부터 결과와 지난 여정까지
                ctx = phone_ctx(br, (390, 844)); ctx.add_init_script(SEEN); r = Run(br, base, 'keeps', (390, 844), 'q=high&nosw=1&rm=1&plan=first&at=journey', a.shots, offline_ctx=ctx); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
                pg.wait_for_selector('.title-card.on', timeout=40000); time.sleep(.5); pl = rep['plate'] = pg.evaluate(PLATE)
                assert pl == {'layer': '첫째 문', 'lamps': 7, 'on': 1, 'name': '나보다 큰 숲', 'line': '풀이 나무만 하다. 내가 작아진 건지 풀이 큰 건지는 모르겠다.'}, pl
                laid(pg, (390, 844), ['.title-card small', '.title-card .lamps', '.title-card h2', '.title-card p']); bad = pg.evaluate(VISIBLE, ['.title-card small', '.title-card h2', '.title-card .ln']); assert not bad, bad; r.shot('plate')
                assert pg.evaluate("!!document.querySelector('.title-card.on')"), '문패가 글을 읽기 전에 걷혔다(움직임을 줄인 화면에서도 머물러야 한다)'
                t0 = time.time(); pg.mouse.click(195, 420); wait_js(pg, "!document.querySelector('.title-card.on')", 3); rep['plate_tap_s'] = round(time.time() - t0, 2); assert rep['plate_tap_s'] < .8, f"문패를 눌러도 넘어가지 않는다: {rep['plate_tap_s']}초"
                r.until(lambda p: p['tgt'] > 0 and not p['fade'], timeout=60); time.sleep(.6)
                assert pg.evaluate("__app.keepHold") == 'market', '걷는 고장의 것을 미리 보이지 않게 잡아 두지 않았다'
                hud = pg.evaluate("({ n: document.querySelectorAll('.hud .lamps i').length, on: document.querySelectorAll('.hud .lamps i.on').length, label: document.querySelector('.hud .lamps').getAttribute('aria-label') })"); assert hud == {'n': 7, 'on': 1, 'label': '일곱 문 가운데 첫째 문'}, hud
                laid(pg, (390, 844), ['.hud .ib', '.hud .where', '.hud .lamps', '.hud .dots', '.cap p'], free=[('.hud .where', '.hud .lamps')]); r.shot('hud')
                assert r.journey(stop_at_rest=1, limit=120, quick=True) == 'rest', '첫 쉬는 자리에 닿지 못했다'; r.mute = False; time.sleep(.5)
                keeps = pg.evaluate(KEEPS); assert [k['region'] for k in keeps] == ['market'] and keeps[0]['name'], keeps
                NOTE = "(() => { const n = document.querySelector('.bar .keep-note'); return n ? { tag: n.tagName, small: n.querySelector('small').textContent, name: n.querySelector('b').textContent, icon: n.querySelectorAll('.kp svg').length, label: n.getAttribute('aria-label') } : null; })()"
                note = rep['note'] = pg.evaluate(NOTE); assert note and note['tag'] == 'BUTTON' and note['small'] == keeps[0]['from'] + ' · 소리 한 병' and note['name'] == keeps[0]['name'] and note['icon'] == 1, note
                bx = laid(pg, (390, 844), ['.bar .keep-note', '.bar .go', '.bar .chip', '.hud .ib', '.hud .where', '.hud .lamps'], free=[('.hud .where', '.hud .lamps')]); assert bx['.bar .keep-note'][0][3] <= bx['.bar .go'][0][1], '쪽지가 단추 위에 있지 않다'
                seen = pg.evaluate('__seen'); assert '등 뒤에서 숲이 조금 작아졌다. 아니면 내가 컸다. 모닥불 위 하늘에 별 하나가 켜질까 말까 한다.' in seen['caps'], seen['caps']; assert '보따리 겉주머니에 뭐가 들어 있다. 작은 병이다.' in seen['caps'], seen['caps']
                assert pg.evaluate("document.querySelectorAll('.hud .lamps i.on').length") == 1 and pg.evaluate("__app.keepHold") is None; r.must_see(['.bar .keep-note small', '.bar .keep-note b']); r.shot('rest')
                ROWS = "(() => { const s = document.querySelector('.sheet.on'), k = s.querySelector('.kr'); return { rows: s.querySelectorAll('.kr-row').length, labels: [...s.querySelectorAll('.kr-k')].map(e => e.textContent), kt: s.querySelectorAll('.kt').length, kp: s.querySelectorAll('.kr-v .kp').length, names: [...s.querySelectorAll('.kr-n li')].map(e => e.textContent), first: !!(k.compareDocumentPosition(s.querySelector('.tr, p.d + p.d') || s.querySelector('.acts')) & 4), wide: s.scrollWidth <= s.clientWidth + 1 }; })()"
                pg.locator('.bar .keep-note').click(); pg.wait_for_selector('.sheet.on'); time.sleep(.5); tr = rep['trail'] = pg.evaluate(ROWS)
                assert tr == {'rows': 2, 'labels': ['올 때부터 들고 있던 것', '길에서 생긴 것'], 'kt': 8, 'kp': 1, 'names': [keeps[0]['text']], 'first': True, 'wide': True}, tr
                r.must_see(['.sheet .kr-k', '.sheet .kr-n li']); r.shot('trail'); r.click_text('닫기', '.sheet .btn'); pg.wait_for_selector('.sheet', state='detached')
                hid = pg.evaluate("import('./game/trail.js').then(m => { __app.keepHold = 'market'; const h = m.keepRows(__app); __app.keepHold = null; return h; })"); assert 'data-keeps="0"' in hid and 'data-keep=' not in hid, '걷는 고장의 것이 발자취에 미리 보인다'
                assert r.journey(stop_at_rest=2, limit=120, quick=True) == 'rest', '둘째 쉬는 자리에 닿지 못했다'; r.mute = False; time.sleep(.5)
                keeps = pg.evaluate(KEEPS); note2 = pg.evaluate(NOTE); seen = pg.evaluate('__seen'); assert [k['region'] for k in keeps] == ['market', 'bridge'] and note2['small'] == keeps[1]['from'] + ' · 발판 한 조각' and note2['name'] == keeps[1]['name'], (keeps, note2)
                assert '돌아보니 내가 디딘 데만 다리가 되어 있다. 모닥불 위 하늘에 별 하나가 켜질까 말까 한다.' in seen['caps'] and any(c.startswith('겉주머니에 또 뭐가 들어 있다.') for c in seen['caps']), seen['caps']; assert pg.evaluate("document.querySelectorAll('.hud .lamps i.on').length") == 2; r.shot('rest2')
                assert r.journey(stop_at_name=True, limit=150, quick=True) == 'name', '이름 카드에 닿지 못했다'; r.mute = False; r.until(lambda p: p['name'], timeout=20, advance=False); time.sleep(1.2)
                keeps = pg.evaluate(KEEPS); assert [k['region'] for k in keeps] == ['market', 'bridge', 'inn'] and all(k['name'] for k in keeps), keeps
                nc = rep['name_card'] = pg.evaluate("(() => { const c = document.querySelector('.name-card'); return { rows: c.querySelectorAll('.kr-row').length, labels: [...c.querySelectorAll('.kr-k')].map(e => e.textContent), kt: c.querySelectorAll('.kt').length, kp: [...c.querySelectorAll('.kp')].map(e => e.dataset.keep), fresh: [...c.querySelectorAll('.kp.new')].map(e => e.dataset.keep), above: !!(c.querySelector('.kr').compareDocumentPosition(c.querySelector('h2')) & 4), names: c.querySelectorAll('.kr-n').length }; })()")
                assert nc == {'rows': 2, 'labels': ['올 때부터 들고 있던 것', '길에서 생긴 것'], 'kt': 8, 'kp': ['market', 'bridge', 'inn'], 'fresh': ['inn'], 'above': True, 'names': 0}, nc
                laid(pg, (390, 844), ['.name-card .kr', '.name-card h2', '.bar .go', '.hud .ib', '.hud .where', '.hud .lamps'], free=[('.hud .where', '.hud .lamps')]); r.must_see(['.name-card h2', '.name-card .kr-k']); r.shot('dawn')
                seen = rep['seen'] = pg.evaluate('__seen'); assert any('그 물건들, 어디에 쓰는지 알아냈니?' in t for t in seen['says']), seen['says']; assert '아직 모른다. 대신 주머니가 불룩하다.' in seen['caps'], seen['caps']
                heads = [t.split(' | ')[0] for t in seen['plates']]; assert heads == ['첫째 문', '둘째 문', '셋째 문', '이름이 적힌 문'], seen['plates']; assert pg.evaluate("document.querySelectorAll('.hud .lamps i.on').length") == 3
                r.go_home(); r.until(lambda p: p['res'], timeout=40, advance=False); r.result_seen()
                kept = rep['result_head'] = pg.evaluate("[...document.querySelectorAll('.res.on [data-note=kept]')].map(e => e.textContent)"); assert kept == ['궁금해서 나섰다가 셋을 주워 왔습니다.'], kept; r.must_see(['.res.on [data-note=kept]']); r.shot('result')
                assert pg.evaluate("document.querySelectorAll('.cards [data-note=kept], .pcard [data-keep], .pcard .kp').length") == 0, '결과 카드에 길에서 생긴 것이 실렸다'
                dump = r.checks(privacy=True); blob = json.dumps(dump, ensure_ascii=False) + ' '.join(r.logs) + ' '.join(u for u in r.requests if not u.startswith(('blob:', 'data:'))); blob += ' ' + urllib.parse.unquote(blob)
                for word in [k['name'] for k in keeps] + [k['from'] for k in keeps] + ['소리 한 병', '발판 한 조각', '접은 그림자', '겉주머니', '길에서 생긴 것', '주워 왔습니다']: assert word not in blob, f'길에서 생긴 것 「{word}」가 저장소나 주소에 남았다'
                assert '#' not in dump['url'] and 'keep' not in dump['url']; rep['stores'] = pg.evaluate(STORES); assert not any(rep['stores'].values()), rep['stores']
                pg.locator('.res [data-a=again]').click(); r.until(lambda p: p['bubble'] and not p['res'], timeout=40, advance=False)
                past = rep['past'] = pg.evaluate("({ n: __app.past.length, keys: Object.keys(__app.past[0].data).filter(k => /keep/i.test(k)), hold: __app.keepHold === null, session: __app.session })"); assert past == {'n': 1, 'keys': [], 'hold': True, 'session': None}, past
                pg.evaluate("import('./game/trail.js').then(m => { m.pastSheet(__app); })"); pg.wait_for_selector('.sheet.on'); time.sleep(.5)
                pv = pg.evaluate("(() => { const li = document.querySelector('.sheet .past li'), v = li.querySelector('.kr-v.sm'); return { kp: [...v.querySelectorAll('.kp')].map(e => e.dataset.keep), label: v.getAttribute('aria-label') }; })()")
                assert pv['kp'] == ['market', 'bridge', 'inn'] and pv['label'] == '길에서 생긴 것: ' + ', '.join(k['name'] for k in keeps), pv; laid(pg, (390, 844), ['.sheet .past .kr-v.sm', '.sheet .past .btn']); r.shot('past')
                pg.locator('.sheet [data-open]').first.click(); time.sleep(1.2); pg.evaluate("(() => { const b = document.querySelector('.cards [data-a=detail]'); if (b) b.click(); })()"); time.sleep(1.0)
                assert pg.evaluate("[...document.querySelectorAll('.res')].pop().querySelector('[data-note=kept]').textContent") == '궁금해서 나섰다가 셋을 주워 왔습니다.', '지난 여정의 결과에 그 길의 수가 없다'
                assert not r.errors, r.errors[:5]; r.close(); ctx.close()
                # ② 320px, 움직임 그대로: 쉬는 자리의 나오는 순간과 쪽지, 발자취, 다음 고장의 문패와 머리 줄
                ctx = phone_ctx(br, (320, 568)); ctx.add_init_script(SEEN); r = Run(br, base, 'keeps320', (320, 568), 'q=high&nosw=1&plan=first&at=rest&n=2', a.shots, offline_ctx=ctx); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000); t0 = time.time()
                r.until(lambda p: any('이어서 걷기' in g for g in p['go']), timeout=60); rep['rest_s'] = round(time.time() - t0, 1); time.sleep(.6)
                seen = pg.evaluate('__seen'); assert seen['pop'] > 0, '나오는 순간이 보이지 않았다'; assert pg.evaluate("document.querySelectorAll('.keep-pop').length") == 0, '나오는 순간이 치워지지 않았다'
                note = pg.evaluate(NOTE); assert note and note['icon'] == 1 and note['name'], note
                bx = laid(pg, (320, 568), ['.bar .keep-note', '.bar .go', '.bar .chip', '.hud .ib', '.hud .where', '.hud .lamps'], free=[('.hud .where', '.hud .lamps')]); assert bx['.bar .keep-note'][0][3] <= bx['.bar .go'][0][1]; r.must_see(['.bar .keep-note small', '.bar .keep-note b']); r.shot('rest')
                pg.locator('.bar .keep-note').click(); pg.wait_for_selector('.sheet.on'); time.sleep(.5); tr = pg.evaluate(ROWS); assert tr['rows'] == 2 and tr['kt'] == 8 and tr['kp'] == len(tr['names']) >= 1 and tr['wide'], tr
                laid(pg, (320, 568), ['.sheet .kr-k']); r.shot('trail'); r.click_text('닫기', '.sheet .btn'); pg.wait_for_selector('.sheet', state='detached')
                r.click_text('이어서 걷기', '.bar .go'); pg.wait_for_selector('.title-card.on', timeout=30000); t1 = time.time(); time.sleep(.8); pl = pg.evaluate(PLATE); assert pl['lamps'] == 7 and pl['on'] >= 2 and pl['layer'] and pl['line'], pl
                laid(pg, (320, 568), ['.title-card small', '.title-card .lamps', '.title-card h2', '.title-card p']); bad = pg.evaluate(VISIBLE, ['.title-card small', '.title-card h2', '.title-card .ln']); assert not bad, bad; r.shot('plate')
                wait_js(pg, "!document.querySelector('.title-card.on')", 8); rep['plate_hold_s'] = round(time.time() - t1, 2); rep['plate_320'] = pl; assert 2.0 <= rep['plate_hold_s'] <= 3.6, f"문패가 머문 시간: {rep['plate_hold_s']}초"
                r.until(lambda p: (p['tgt'] > 0 or p['slipsOn'] or p['stones'] > 0) and not p['fade'], timeout=60); time.sleep(.8)
                laid(pg, (320, 568), ['.hud .ib', '.hud .where', '.hud .lamps', '.hud .dots'], free=[('.hud .where', '.hud .lamps')]); r.shot('hud'); assert not r.errors, r.errors[:5]; r.close(); ctx.close()
                # ③ 320px: 동트는 고개의 두 줄과 결과 머리 한 줄, 결과에서 여는 발자취
                r = Run(br, base, 'keeps320d', (320, 568), 'q=high&nosw=1&rm=1&plan=first&at=dawn', a.shots); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
                assert r.journey(stop_at_name=True, limit=90, quick=True) == 'name'; r.mute = False; r.until(lambda p: p['name'], timeout=20, advance=False); time.sleep(1.2)
                assert pg.evaluate("document.querySelectorAll('.name-card .kr-row').length") == 2 and pg.evaluate("document.querySelectorAll('.name-card .kp').length") == 3 and pg.evaluate("document.querySelectorAll('.name-card .kp.new').length") == 0
                laid(pg, (320, 568), ['.name-card .kr', '.name-card h2', '.bar .go', '.hud .ib', '.hud .where', '.hud .lamps'], free=[('.hud .where', '.hud .lamps')]); r.must_see(['.name-card h2', '.name-card .kr-k']); r.shot('dawn')
                r.go_home(); r.until(lambda p: p['res'], timeout=40, advance=False); r.result_seen(); time.sleep(.3)
                assert pg.evaluate("document.querySelector('.res.on [data-note=kept]').textContent") == '궁금해서 나섰다가 셋을 주워 왔습니다.'; laid(pg, (320, 568), ['.res.on .panel:not([hidden]) .pg.hero h1', '.res.on [data-note=kept]']); r.shot('result')
                pg.locator('.res.on [data-a=trail]').click(); pg.wait_for_selector('.sheet.on'); time.sleep(.5); tr = pg.evaluate(ROWS); assert tr['rows'] == 2 and tr['kt'] == 8 and tr['kp'] == 3 and len(tr['names']) == 3 and tr['wide'], tr; r.shot('trail')
                r.checks(privacy=True); r.close(); r.ctx.close()
                print(json.dumps(rep, ensure_ascii=False, indent=1))
            if want('cinema'):  # 물음마다 컷이 바뀐다: 눈·보는 곳·때 가운데 둘 넘게 달라지고, 담은 것이 가려지지 않고, 0.6초 안에 바뀐다
                CINE_GO = """async ([plan, kind]) => { const app = __app, P = app.engines.persona; let s = window.__recDone ? app.session : P.createSession({ seed: 7, plan: app.engines.plans[plan], untilAge: 80 }), sc, n = 0; window.__recDone = false;
                  while ((sc = P.nextScene(s))) { if (sc.kind === 'recall') { let it = P.nextItem(s, sc.id); if (it && !it.memory && (kind === 'quick') === !!it.quick) break; while ((it = P.nextItem(s, sc.id))) s = P.answerItem(s, sc.id, it.id, it.memory ? 'skip' : it.answers[n++ % it.answers.length].id); } else s = P.applyChoice(s, sc.id, sc.choices[n++ % sc.choices.length].id); }
                  if (!sc) return null; app.session = s; app.ui.clear(); const J = new app.Journey(app); J.recallSeen = true; const R = { name: sc.region, stage: '', age: ({ market: 7, bridge: 15, inn: 22, stairs: 34, ferry: 46, flood: 58, starpass: 72 })[sc.region] || 30 }; J.recall(sc, R).then(() => { window.__recDone = true; }).catch(e => { window.__recErr = String(e && e.stack || e); }); return sc.region; }"""
                CINE_NEXT = """async (pick) => { const app = __app, c0 = app.cine, bs = [...document.querySelectorAll('.slips.on .slip:not(:disabled)')]; if (!bs.length) return null; const t0 = performance.now(); bs[pick % bs.length].click();
                  for (;;) { await new Promise(r => requestAnimationFrame(r)); const dt = performance.now() - t0, v = document.querySelector('.cinecut'), shown = !v || getComputedStyle(v).opacity < .05; if (window.__recDone || window.__recErr || app.cineErr) return { end: true, err: (window.__recErr || '') + (app.cineErr || '') }; if (app.cine !== c0 && shown && document.querySelector('.slips .slip:not(:disabled)')) return { ms: Math.round(dt), cut: app.cine }; if (dt > 4000) return { ms: Math.round(dt), stuck: true }; } }"""
                out['cinema'] = {}; first = None
                for tag, size, q, n in (('phone', (390, 844), '', 30), ('small', (360, 640), '', 12), ('desktop', (1440, 900), '', 12), ('again', (390, 844), '', 12), ('still', (390, 844), '&rm=1', 6)):  # 휴대폰 크기는 일곱 고장을 모두 지난다
                    r = Run(br, base, 'cinema_' + tag, size, 'q=high&nosw=1&at=sweep' + q, a.shots); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
                    for _ in range(80):
                        if pg.evaluate('!!(window.__app && __app.sweepList && __app.Journey)'): break
                        time.sleep(.25)
                    cuts = []; slow = []; calls = 0; low = 1; mates = 0
                    for kind, plan, m in (('quick', 'deepLetters', n), ('memory', 'full', 4)):
                        pg.evaluate('window.__recDone = false; __app.cineLog = []; __app.cine = null'); assert pg.evaluate(CINE_GO, [plan, kind]), f'{kind} 물음을 찾지 못했다'; prev = None; got = 0
                        while got < m:
                            pg.wait_for_selector('.slips.on .slip:not(:disabled)', timeout=8000); time.sleep(.25); c = pg.evaluate('__app.cine'); assert c, '컷이 놓이지 않았다 ' + str(pg.evaluate('__app.cineErr || window.__recErr || ""'))
                            assert c['inFree'] and c['clear'], f'{tag} {kind} {c["id"]}: 담은 것이 가려졌다 {c}'; calls = max(calls, c['calls']); assert c['calls'] <= 150, f'그리기 호출 {c["calls"]}'
                            if prev:
                                far = lambda u, v: sum((x - y) ** 2 for x, y in zip(u, v)) ** .5
                                diff = (far(c['pos'], prev['pos']) > .5) + (far(c['look'], prev['look']) > .3) + (c['phase'] != prev['phase']); assert diff >= 2, f'{tag} {kind} {c["id"]}: 앞 컷과 거의 같다 {prev} → {c}'
                            hit = pg.evaluate("(() => { const c = __app.cine, e = document.elementFromPoint(c.subject[0], c.subject[1]); return e && e.closest('.rq, .slip, .rsmall, .hud') ? e.className : ''; })()"); assert not hit, f'{tag} {kind} {c["id"]}: 담은 것 위에 {hit}'
                            assert not c.get('mate') or (c['mateSeen'] and c['mateIn']) or c['shot'] in ('face', 'low', 'top', 'side') and c['mateSeen'], f'{tag} {kind} {c["id"]} {c["shot"]}: 상대의 머리가 주인공에 가려지거나 화면 밖이다 {c}'; mates += bool(c.get('mate'))
                            seen = pg.evaluate('__app.cineProbe()'); assert seen['share'] >= .04 and seen['spread'] >= 40, f'{tag} {kind} {c["id"]} {c["shot"]}@{c["spot"]}: 남는 자리에 주인공이나 주된 것이 보이지 않는다 {seen}'; low = min(low, seen['share'])
                            cuts.append([kind, c['id'], c['shot'], c['spot'], c['phase'], c['pos'], c['look']]); got += 1
                            if got == 1 or (kind == 'quick' and got in (2, 3, 5)): r.shot(f'{kind}_{got}')
                            if got >= m: break
                            x = pg.evaluate(CINE_NEXT, got); assert x and not x.get('stuck') and not x.get('err'), f'{tag} {kind}: 넘어가지 못했다 {x}'
                            if x.get('end'):
                                assert pg.evaluate(CINE_GO, [plan, kind]), f'{kind} 물음이 모자란다'; prev = None; continue
                            if tag != 'still': slow.append(x['ms']); assert x['ms'] <= 600, f'{tag} {kind}: 컷이 {x["ms"]}ms 걸렸다'
                            else: assert pg.locator('.cinecut').count() == 0, '움직임 줄이기인데 덮는 막이 나왔다'
                            prev = c
                    assert pg.evaluate("localStorage.length + sessionStorage.length") == 0
                    if tag == 'phone': first = cuts
                    if tag == 'again': q1 = [c[:5] for c in cuts if c[0] == 'quick']; assert q1 == [c[:5] for c in first if c[0] == 'quick'][:len(q1)], f'같은 답인데 컷이 달라졌다 {q1[:3]}'  # 눈 자리는 숨쉬기만큼 흔들리므로 컷의 이름으로 견준다
                    out['cinema'][tag] = {'cuts': len(cuts), 'kinds': sorted({c[2] for c in cuts}), 'slowest': max(slow or [0]), 'calls': calls, 'least_seen': round(low, 3), 'with_mate': mates}; r.checks(); r.close(); r.ctx.close()
                print(json.dumps(out['cinema'], ensure_ascii=False))
            if want('deep'):  # 깊은 길: 짧은 물음이 섞여 나오고, 첫 쉬는 자리에서 「여기까지로 결과 보기」로 멈추면 결 눈금이 보이고, 거기서 더 물을 수 있다
                r = Run(br, base, 'deep', (390, 844), 'q=high&nosw=1&rm=1&plan=deepLetters&at=journey', a.shots); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
                assert r.journey(stop_at_rest=1, limit=150, quick=True) == 'rest', '첫 쉬는 자리에 닿지 못했다'
                asked0 = pg.evaluate("__app.engines.persona.result(__app.session).grains.asked"); assert asked0 >= 4, f'짧은 물음이 나오지 않았다 {asked0}'
                assert pg.locator('.bar button', has_text='여기까지로 결과 보기').count() == 1, '쉬는 자리에 멈추는 단추가 없다'; r.shot('rest_stop'); pg.locator('.bar button', has_text='여기까지로 결과 보기').click()
                # 덜 걸은 판: 이름의 뒤쪽이 흐린 채 문 앞에서 끝난다. 방은 나오지 않는다
                assert r.journey(limit=120, quick=True, stop_at_name=True) == 'name'; shut = pg.evaluate("(() => { const c = document.querySelector('.name-card'), o = (q) => [...c.querySelectorAll(q)].map(e => +getComputedStyle(e).opacity); return { front: Math.min(...o('.nf')), back: Math.max(...o('.nb')), plate: __app.stage.hooks.plate.map(m => m.visible), room: __app.room || null, go: [...document.querySelectorAll('.bar .go')].map(e => e.textContent) }; })()")
                assert shut['front'] == 1 and shut['back'] < .5 and shut['plate'] == [True, False] and shut['room'] is None and shut['go'] == ['이야기 펼쳐 보기'], shut; r.mute = False; r.must_see(['.name-card h2']); r.shot('door_shut'); r.mute = True
                r.journey(limit=120, quick=True); r.mute = False; r.result_seen(); n = pg.locator('#panel-me .pg.grains .sc').count(); assert n == 20, f'성향 스무 결 눈금이 {n}줄'
                pg.evaluate("document.querySelector('#panel-me .pg.grains').scrollIntoView()"); time.sleep(.4); r.shot('grains'); assert '다른 사람과 견준 값이 아닙니다' in pg.inner_text('#panel-me .pg.grains')
                assert pg.evaluate("localStorage.length + sessionStorage.length") == 0
                pg.locator('#panel-me .pg.grains [data-quick]').click(); t0 = time.time(); shot = False
                while time.time() - t0 < 90:
                    st = pg.evaluate("(() => { if (document.querySelector('.res')) return 'res'; const s = document.querySelector('.slips.on .slip:not(:disabled)'); if (s) return 'slip'; const q = document.querySelector('.recall') || document.querySelector('.bubble'); if (q) q.click(); return 'wait'; })()")
                    if st == 'res': break
                    if st == 'slip':
                        if not shot: shot = True; time.sleep(.5); r.shot('quick_question')
                        pg.evaluate("document.querySelector('.slips.on .slip:not(:disabled)').click()")
                    time.sleep(.35)
                else: raise AssertionError('더 묻고 결과로 돌아오지 못했다')
                time.sleep(1.0); asked1 = pg.evaluate("__app.persona.grains.asked"); assert asked1 > asked0, f'더 물은 것이 세어지지 않았다 {asked0} → {asked1}'
                out['deep'] = {'asked': [asked0, asked1], 'told': pg.evaluate("__app.persona.grains.told")}; r.checks(); r.close(); r.ctx.close(); print(json.dumps(out['deep'], ensure_ascii=False))
            if want('cards'):  # 결과 카드가 첫 화면이다: 두 휴대폰 크기에서 한 장씩 넘겨 보고, 「자세한 풀이」의 세 갈래와 눈금 줄까지 본다
                rep = out['cards'] = {}
                for nm, size in [('phone', (390, 844)), ('small', (360, 640))]:
                    r = Run(br, base, 'cards_' + nm, size, 'q=high&nosw=1&rm=1&plan=short&at=result&name=' + urllib.parse.quote('보름'), a.shots); r.keep_cards = True; pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
                    wait_js(pg, "!!document.querySelector('.cards .pcard')", 60); time.sleep(1.0)
                    assert pg.locator('.res').count() == 0, '카드보다 풀이가 먼저 나왔다'; assert pg.title().startswith('나를 찾아가는 여행'), pg.title()
                    rep[nm + '_brand'] = pg.inner_text('.cards .pcard .gname'); assert '보름' in rep[nm + '_brand'] and '나를 찾아가는 여행' in rep[nm + '_brand']; assert pg.locator('.cards .brand').count() == 0
                    assert pg.evaluate("(() => { const i = document.querySelector('.cards .peek'); return !!i && i.complete && i.naturalWidth > 0; })()"), '첫 카드에 내 동물 그림이 없다'; rep[nm + '_faces'] = 0
                    seen = []
                    for i in range(12):
                        t = pg.evaluate("(() => { const c = document.querySelector('.cards .pcard'), r = c.getBoundingClientRect(), bad = [...document.querySelectorAll('.cards button')].filter(b => { const q = b.getBoundingClientRect(); return q.width && (q.height < 43.5 || q.left < 0 || q.right > innerWidth + .5); }).map(b => b.textContent.trim().slice(0, 12)); return { title: (c.querySelector('h2,.rib') || c).textContent.trim().slice(0, 20), left: r.left, right: r.right, w: innerWidth, sw: document.querySelector('.cards').scrollWidth, bad }; })()")
                        assert t['left'] >= 0 and t['right'] <= t['w'] + .5 and t['sw'] <= t['w'] + 1, f"카드가 옆으로 넘친다 {t}"; assert not t['bad'], f"작거나 넘친 단추 {t['bad']}"
                        lap = pg.evaluate("(() => { const c = document.querySelector('.cards .pcard'), tx = [...c.querySelectorAll('p, h2, summary, li')].filter(e => e.getBoundingClientRect().height && !e.querySelector('button') && !e.closest('button')), out = []; for (const b of c.querySelectorAll('button')) { const q = b.getBoundingClientRect(); if (!q.height) continue; for (const e of tx) { if (e.contains(b)) continue; const r = e.getBoundingClientRect(); if (Math.min(q.right, r.right) - Math.max(q.left, r.left) > 2 && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 2) out.push(b.textContent.trim().slice(0, 10) + ' × ' + e.textContent.trim().slice(0, 14)); } } const pk = getComputedStyle(c.querySelector('button') || c).position; return out; })()"); assert not lap, f"단추가 글을 덮는다 {lap}"
                        if pg.locator('.cards .peek').count(): rep[nm + '_faces'] += 1
                        if t['title'] in seen: break
                        seen.append(t['title']); r.shot(f'card_{i + 1}')
                        if pg.locator('.cards .pcard details').count(): pg.locator('.cards .pcard details summary').first.click(); time.sleep(.3); r.shot(f'card_{i + 1}_open')
                        pg.locator('.cards [data-a=next]').click(); time.sleep(.6)
                        if pg.locator('.cards').count() == 0: break
                    rep[nm + '_cards'] = seen; assert len(seen) >= 6, seen
                    if pg.locator('.cards').count(): pg.locator('.cards [data-a=detail]').click()
                    wait_js(pg, "!!document.querySelector('.res.on .tabs [role=tab]')", 20); time.sleep(.8)
                    tabs = [e.inner_text().strip() for e in pg.locator('.tabs [role=tab]').all()]; rep[nm + '_tabs'] = tabs; assert tabs == ['성향 자세히', '사주가 맞았나', '기질과 성품'], tabs
                    over = pg.evaluate("[...document.querySelectorAll('.tabs [role=tab], .res-top button')].filter(b => { const q = b.getBoundingClientRect(); return q.height < 43.5 || q.left < 0 || q.right > innerWidth + .5; }).length"); assert over == 0, '결과 머리 줄·갈래 단추가 넘치거나 작다'
                    r.shot('detail_me'); pg.evaluate("document.querySelector('#panel-me .scs').scrollIntoView()"); time.sleep(.3); r.shot('detail_me_scale')
                    pg.locator('.tabs [role=tab]').nth(1).click(); time.sleep(.5); wait_js(pg, "!!document.querySelector('#panel-saju h2')", 10); pg.evaluate("document.querySelector('.res').scrollTop = 0"); txt = pg.inner_text('#panel-saju'); r.shot('detail_match')  # 제목은 여럿이고 아래쪽 것은 화면 밖이라 글로 확인한다
                    for must in ['사주가 나와 맞았나', '겹친 곳', '빗나간 곳', '닮은 것', '다른 것', '아직 모름']: assert must in txt, f'「{must}」가 없다'
                    sizes = pg.evaluate("[...document.querySelectorAll('#panel-saju .tri b')].map(b => getComputedStyle(b).fontSize)"); assert len(set(sizes)) == 1, f'맞음과 빗나감의 글자 크기가 다르다 {sizes}'
                    pg.locator('.tabs [role=tab]').nth(2).click(); time.sleep(.5); n = pg.locator('#panel-temper .sc').count(); assert n == 7, n; pg.locator('#panel-temper .sc summary').first.click(); time.sleep(.3); r.must_see(['#panel-temper .sc[open] .sc-why p']); r.shot('detail_temper')
                    wide = pg.evaluate("[...document.querySelectorAll('#panel-temper .sc')].filter(e => { const q = e.getBoundingClientRect(); return q.left < 0 || q.right > innerWidth + .5; }).length"); assert wide == 0
                    pg.locator('.res-top [data-a=cards]').click(); wait_js(pg, "!!document.querySelector('.cards .pcard')", 10); r.checks(); r.close(); r.ctx.close()
                print(json.dumps(rep, ensure_ascii=False, indent=1))
            if want('resting'):  # 결과가 화면을 덮는 동안 뒤의 3D는 쉰다. 더 걷기·처음부터로 나가면 다시 그리고, 그림이 비지 않고, 누르면 먹는다
                from PIL import Image, ImageStat
                import io
                DRAWN = "async () => { const st = __app.stage, a = st.renderer.info.render.frame; await new Promise((r) => setTimeout(r, 1500)); return { paused: st.paused, n: st.renderer.info.render.frame - a }; }"
                def full(pg):  # 글과 단추를 걷고 그림판만 본다. 한 빛깔이면 빈 그림이다
                    pg.evaluate("document.getElementById('ui').style.visibility = 'hidden'"); time.sleep(.4); im = Image.open(io.BytesIO(pg.screenshot())).convert('L'); pg.evaluate("document.getElementById('ui').style.visibility = ''"); return round(ImageStat.Stat(im).stddev[0], 1)
                rep = {}
                r = Run(br, base, 'resting', (390, 844), 'q=high&nosw=1&rm=1&plan=short&at=result', a.shots); r.keep_cards = True; pg = r.pg; pg.goto(r.url); pg.wait_for_selector('.cards .pcard', state='attached', timeout=60000); time.sleep(1.5)
                rep['cards'] = pg.evaluate(DRAWN); pg.locator('.cards [data-a=detail]').click(); wait_js(pg, "!!document.querySelector('.res.on')", 20); time.sleep(.8); rep['detail'] = pg.evaluate(DRAWN)
                pg.locator('.res [data-a=cards]').click(); wait_js(pg, "!!document.querySelector('.cards.on')", 20); time.sleep(.6); rep['cards_again'] = pg.evaluate(DRAWN); pg.locator('.cards [data-a=detail]').click(); wait_js(pg, "!!document.querySelector('.res.on')", 20)
                for k in ('cards', 'detail', 'cards_again'): assert rep[k] == {'paused': True, 'n': 0}, (k, rep[k])
                pg.evaluate("document.querySelector('[data-a=more]').scrollIntoView({block:'center'})"); time.sleep(.3); pg.locator('[data-a=more]').click(); wait_js(pg, "!document.querySelector('.res') && !document.getElementById('fade').classList.contains('on')", 40); time.sleep(1.5)
                rep['more'] = pg.evaluate(DRAWN); rep['more_picture'] = full(pg); r.shot('more'); assert not rep['more']['paused'] and rep['more']['n'] > 10 and rep['more_picture'] > 8, rep
                r.close()
                r = Run(br, base, 'resting2', (390, 844), 'q=high&nosw=1&rm=1&plan=short&at=result', a.shots); pg = r.pg; pg.goto(r.url); r.until(lambda p: p['res'], timeout=60, advance=False); time.sleep(.8)
                r.more_walk(); rep['back'] = pg.evaluate(DRAWN); assert rep['back'] == {'paused': True, 'n': 0}, rep['back']  # 우물에서 눌러 답하고 결과로 돌아오면 다시 쉰다
                pg.locator('.res [data-a=again]').click(); r.until(lambda p: p['bubble'] and not p['res'], timeout=40, advance=False); time.sleep(2)
                rep['again'] = pg.evaluate(DRAWN); rep['again_picture'] = full(pg); r.shot('again'); assert not rep['again']['paused'] and rep['again']['n'] > 10 and rep['again_picture'] > 8, rep; r.close(); out['resting'] = rep
            if want('types'):  # 열여섯 유형 모두: 화면의 네 글자, 두 그림의 눈금, 견주기, 공유 그림, 엽서의 눈금이 엔진이 센 쪽과 같다
                import subprocess
                WORD = {'I': '안으로', 'E': '밖으로', 'N': '떠오르는 것', 'S': '보이는 것', 'F': '마음 쓰기', 'T': '따져 보기', 'P': '열어 두기', 'J': '정해 두기'}
                pool = json.loads(subprocess.run(['node', str(Path(__file__).parent / 'types16.mjs')], capture_output=True, text=True, check=True, timeout=60).stdout); assert len({x['type'] for x in pool}) == 16, sorted(x['type'] for x in pool)
                ctx = phone_ctx(br, (390, 844)); ctx.add_init_script("window.__drawn = []; for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D]) if (C) { const f = C.prototype.fillText; C.prototype.fillText = function (t, ...a) { window.__drawn.push(String(t)); return f.call(this, t, ...a); }; }")
                r = Run(br, base, 'types', (390, 844), 'q=high&nosw=1&rm=1&plan=full&at=result', a.shots, offline_ctx=ctx); r.keep_cards = True; pg = r.pg; pg.goto(r.url); pg.wait_for_selector('.cards .pcard', state='attached', timeout=60000); time.sleep(1); pg.locator('.cards [data-a=detail]').click(); wait_js(pg, "!!document.querySelector('.res.on')", 20)
                shown = checks = 0; words = set()
                for x in pool:
                    # 그 판의 답을 넣어 엔진이 다시 세게 하고, 카드를 거쳐 풀이를 새로 짓게 한다
                    pg.evaluate("(s) => { const E = __app.engines; __app.session = E.persona.restoreSession(s); __app.persona = E.persona.result(__app.session); __app.fusion = E.fusion.fuse(__app.saju, __app.persona, {}); document.querySelector('.res [data-a=cards]').click(); }", x['session'])
                    wait_js(pg, "!!document.querySelector('.cards.on')", 20); time.sleep(.2); pg.evaluate("document.querySelector('.cards [data-a=detail]').click()"); wait_js(pg, "!!document.querySelector('.res.on')", 20); time.sleep(.2)
                    got = pg.evaluate("""async (rows) => { const sec = (t) => [...document.querySelectorAll('.res section.pg')].find((s) => s.querySelector('h2') && s.querySelector('h2').textContent.trim() === t), X = __app.persona.axes, S = __app.persona.sources;
                      const scale = [...sec('네 갈래의 눈금').querySelectorAll('.sc')].map((e) => ({ on: (e.querySelector('.sc-ends .on') || {}).textContent, right: !!e.querySelector('.sc-ends em:last-child.on'), dot: parseFloat(e.querySelector('.sc-dot').style.left) }));
                      const four = sec('길에서 드러난 네 글자'), range = [...four.querySelectorAll('.rng')].map((e) => { const d = e.querySelector('.dot'), s = e.querySelectorAll('.ends span'); return d && { dot: parseFloat(d.style.left), left: s[0].textContent, right: s[1].textContent }; });
                      const cmp = [...sec('말로 떠올린 나, 길에서 고른 나').querySelectorAll('.cmp li span')].map((e) => [e.querySelector('strong').textContent, e.textContent]);
                      const W = { EI: ['안으로', '밖으로'], SN: ['떠오르는 것', '보이는 것'], TF: ['마음 쓰기', '따져 보기'], JP: ['열어 두기', '정해 두기'] }, want = ['EI', 'SN', 'TF', 'JP'].map((k) => { const say = (v) => (v.lean > 0 ? W[k][1] : v.lean < 0 ? W[k][0] : '가운데'), a = S.recall && S.recall.axes && S.recall.axes[k], b = S.action && S.action.axes && S.action.axes[k]; return [X[k].name, a && say(a), b && say(b)]; });
                      const { scaleRow } = await import('./game/card-front.js'), post = rows.map((o) => { const d = document.createElement('div'); d.innerHTML = scaleRow(o); return (d.querySelector('.pc-sides .on') || {}).textContent; });
                      return { ltrs: four.querySelector('.ltrs').getAttribute('aria-label'), scale, range, cmp, want, post, persona: ['EI', 'SN', 'TF', 'JP'].map((k) => (X[k].lean > 0 ? X[k].plus : X[k].minus)).join('') }; }""", x['note']['rows'])
                    assert got['persona'] == x['type'], (x['type'], got['persona']); assert x['note']['letters'] == x['type'], ('엽서의 네 글자', x['type'], x['note']['letters']); left = re.sub(r'^네 글자:', '', got['ltrs'])
                    assert ''.join(re.findall(r'[A-Z]', left)) == x['type'], (x['type'], got['ltrs'])
                    for i, L in enumerate(x['type']):
                        sc, rg, k = got['scale'][i], got['range'][i], ('EI', 'SN', 'TF', 'JP')[i]
                        assert sc['on'] == WORD[L] and sc['right'] == (sc['dot'] > 50), (x['type'], k, sc); words.add(sc['on'])
                        assert (rg['left'] if rg['dot'] < 50 else rg['right']).startswith(L + ' '), (x['type'], k, rg)
                        row = x['note']['rows'][i]; up = x['axes'][k]['lean'] > 0; assert got['post'][i] == row['plus' if up else 'minus'], (x['type'], k, got['post'][i])
                        checks += 3
                    for name, said, chose in got['want']:
                        line = [t for n, t in got['cmp'] if n == name]
                        assert line or not (said and chose), (x['type'], name, '견준 줄이 없다')
                        if line: assert f'떠올린 말은 {said}, 고른 길은 {chose}' in line[0], (x['type'], line, said, chose); checks += 1
                    pg.evaluate("(window.__drawn = [], document.querySelector('.res [data-a=share]').click())"); wait_js(pg, "window.__drawn.some((t) => t.includes('길에서 드러난 글자'))", 20)
                    pic = pg.evaluate("window.__drawn.find((t) => t.includes('길에서 드러난 글자'))"); assert ''.join(re.findall(r'[A-Z]', pic)) == x['type'], (x['type'], pic); checks += 1
                    pg.evaluate("document.querySelector('.sheet [data-x=c]').click()"); time.sleep(.45); shown += 1
                assert words == set(WORD.values()), sorted(words); r.close(); out['types'] = {'types': shown, 'checks': checks, 'words': len(words)}
            if want('draws'):  # 그림 고르기: 첫 장면의 카드 셋, 멈춤 창에서 바꾸기, 키보드, 건너뛰기, 결과까지 이어지기, 남는 것 없음, 답·씨앗·글은 그림과 상관없음
                rep = out['draws'] = {}
                r = Run(br, base, 'draws', (390, 844), 'q=high&nosw=1&round=7&plan=first', a.shots); r.keep_draw = True; pg = r.pg; pg.goto(r.url); r.until(lambda p: p['draw'], timeout=60); time.sleep(.8); r.shot('draw_ask')
                look = lambda: pg.evaluate("({ on: [...document.querySelectorAll('.draw-ask .draw-b')].map(b => b.getAttribute('aria-checked')), cls: ['line', 'wash', 'night'].filter(k => document.documentElement.classList.contains('ink-' + k)), focus: document.activeElement.dataset.draw || '' })")
                s0 = look(); assert s0 == {'on': ['false', 'true', 'false'], 'cls': ['wash'], 'focus': 'wash'}, f'처음에는 기본이 골라져 있어야 한다 {s0}'
                assert '기본' in pg.inner_text('.draw-b[data-draw=wash]'); r.must_see(['#draw-h', '.draw-b b', '.draw-ask .go'])
                geo = lambda: pg.evaluate("__app.stage.renderer.info.memory.geometries"); g0 = geo(); shots = {}
                pic = lambda: pg.screenshot(clip={'x': 20, 'y': 70, 'width': 260, 'height': 200})
                shots['wash'] = pic(); pg.keyboard.press('ArrowRight'); time.sleep(1.6); assert look()['cls'] == ['night'] and look()['focus'] == 'night'
                pg.click('.draw-b[data-draw=line]'); time.sleep(1.6); shots['line'] = pic(); assert look()['cls'] == ['line']; r.shot('draw_line'); assert shots['line'] != shots['wash'], '골라도 뒤의 화면이 바뀌지 않았다'
                assert geo() == g0, f'그림을 바꾸는데 도형을 새로 쌓았다 {g0} → {geo()}'
                for k in ('wash', 'night', 'line'):
                    pg.click(f'.draw-b[data-draw={k}]'); time.sleep(.2); low = [x for x in pg.evaluate(CONTRAST, ['.draw-ask h2', '.draw-b b', '.draw-b small', '.draw-ask .go', '.hud .ib']) if x['ratio'] < 4.5]; assert not low, f'{k}: 글자가 흐리다 {low}'
                pg.click('.draw-ask .go'); r.keep_draw = False; r.until(lambda p: '이날이에요' in p['go']); a0 = pg.evaluate('JSON.stringify(__app.answers)')
                # 멈춤 창에서 바꾼다: 하던 자리와 답은 그대로
                pg.click('.hud button[aria-label="멈춤"]'); pg.wait_for_selector('.sheet.on .draw-b'); time.sleep(.5); r.shot('draw_pause'); pg.click('.sheet .draw-b[data-draw=night]'); time.sleep(.5)
                assert pg.evaluate("document.documentElement.classList.contains('ink-night')") and pg.evaluate("document.querySelector('.sheet .draw-b[data-draw=night]').getAttribute('aria-checked')") == 'true'
                pg.click('.sheet [data-a=go]'); pg.wait_for_selector('.sheet', state='detached'); assert '이날이에요' in r.probe()['go'] and pg.evaluate('JSON.stringify(__app.answers)') == a0, '그림을 바꾸었더니 하던 답이 바뀌었다'
                st = pg.evaluate(STORES); assert not any(st.values()), f'고른 그림이 어딘가에 남았다 {st}'; r.checks(); rep['ask'] = 'ok'; r.close()
                # 같은 답이면 어떤 그림이든 길·결과·글이 같다
                same = {}
                for k in ('line', 'wash', 'night'):
                    q = Run(br, base, 'draws_' + k, (390, 844), 'q=high&nosw=1&rm=1&round=7&at=result&look=' + k, a.shots); q.pg.goto(q.url); q.until(lambda p: p['cards'], timeout=60, advance=False) if False else q.pg.wait_for_selector('.cards.on', timeout=60000); time.sleep(1.0); q.shot('draw_card')
                    same[k] = q.pg.evaluate("JSON.stringify({ s: __app.seed, p: __app.persona, f: __app.fusion, h: __app.session.history, c: [...document.querySelectorAll('.pcard')].map(e => e.textContent) })")
                    low = [x for x in q.pg.evaluate(CONTRAST, ['.pcard .nm', '.pcard .ribbon', '.pcard p', '.cards button']) if x['ratio'] < 4.5]; assert not low, f'{k}: 카드 글자가 흐리다 {low}'; q.checks(); q.close()
                assert same['line'] == same['wash'] == same['night'], '고른 그림에 따라 결과가 달라졌다'; rep['same'] = 'ok'
                # 건너뛰면 기본, 글자 화면에서도 고른다
                q = Run(br, base, 'draws_skip', (390, 844), 'q=high&nosw=1&rm=1&round=7&plan=first'); q.keep_draw = True; q.pg.goto(q.url); q.until(lambda p: p['draw'], timeout=60); q.pg.click('.hud button[aria-label="이 대목 건너뛰기"]'); q.pg.wait_for_selector('.draw-ask', state='detached', timeout=3000); assert q.pg.evaluate("document.documentElement.classList.contains('ink-wash')"); q.close()
                q = Run(br, base, 'draws_flat', (390, 844), 'nogl=1&nosw=1&rm=1&round=7&plan=first', a.shots); q.keep_draw = True; q.pg.goto(q.url); q.until(lambda p: p['draw'], timeout=60); time.sleep(.4); q.pg.click('.draw-b[data-draw=night]'); time.sleep(.3); q.shot('draw_flat'); assert q.pg.evaluate("document.documentElement.classList.contains('ink-night')"); q.pg.click('.draw-ask .go'); q.until(lambda p: p['sheet']); q.checks(); q.close(); rep['skip_flat'] = 'ok'
            if want('name'):  # 이름 짓기: 꺾쇠·따옴표·그림 글자를 넣어도 화면이 깨지지 않고, 여덟 글자까지, 받침에 맞는 토씨, 얼린 답과 따로
                rep = out['name'] = {}
                r = Run(br, base, 'name', (390, 844), 'q=high&nosw=1&plan=first&at=pack', a.shots); r.keep_name = True; pg = r.pg; pg.goto(r.url)
                r.until(lambda p: any('메고 떠나기' in g for g in p['go']), timeout=90); pg.locator('.bar .go', has_text='메고 떠나기').first.click()
                r.until(lambda p: p['naming'], timeout=30, advance=False); time.sleep(.8); r.must_see(['#pk-name', '.pick.naming [data-a=skip]', '.pick.naming [data-a=roll]', '.pk-note', '.bubble .tx'])
                assert pg.evaluate("document.querySelector('.pick.naming [data-a=ok]').disabled"), '빈 이름인데 단추가 켜져 있다'
                pg.locator('.pick.naming [data-a=roll]').click(); rep['rolled'] = pg.input_value('#pk-name'); assert rep['rolled']; pg.locator('.pick.naming [data-a=roll]').click(); assert pg.input_value('#pk-name') != rep['rolled']
                r.shot('name_ask'); raw = '<b>굵게</b>"\'😀 끝까지 긴 이름'; pg.fill('#pk-name', raw); r.must_see(['.pick.naming [data-a=ok]']); pg.locator('.pick.naming [data-a=ok]').click(); time.sleep(.3)
                nm = rep['name'] = pg.evaluate("__app.name"); assert nm == '<b>굵게</b', nm  # 여덟 글자에서 끊긴다(손으로 센 값)
                r.until(lambda p: p['bubble'] and nm in p['bubbleText'] and '좋구나' in p['bubbleText'], timeout=10, advance=False); rep['line'] = r.probe()['bubbleText']
                assert pg.evaluate("document.querySelectorAll('.bubble b, .bubble .tx *').length") == 0, '이름이 꾸밈말로 읽혔다'; assert nm + '라.' in rep['line'], rep['line']; r.until(lambda p: p['wait'], timeout=10, advance=False); time.sleep(.3); r.shot('name_said')  # 글이 다 나온 뒤에 찍는다
                assert pg.evaluate("!('name' in __app.answers)"), '이름이 태어난 때와 섞였다'
                r.keep_name = False; r.until(lambda p: p['tgt'] > 0 and not p['fade'], timeout=90); rep['depart_ok'] = True
                st = pg.evaluate("({ ls: localStorage.length, ss: sessionStorage.length, ck: document.cookie, url: location.href })"); rep['kept'] = st; assert nm not in st['url'] and '굵게' not in json.dumps(st, ensure_ascii=False), st
                r.checks(); r.close(); r.ctx.close()
                for word, expect in (('보름', '보름아'), ('나루', '나루야'), ('달7', '달7아'), ('😀', '😀야')):  # 받침에 맞는 토씨(손으로 적은 기대값)
                    r = Run(br, base, 'name_j', (390, 844), 'q=low&nosw=1&rm=1&plan=first&at=dawn&name=' + urllib.parse.quote(word), None); r.pg.goto(r.url)
                    r.until(lambda p: p['bubble'] and '오는 길은' in p['bubbleText'], timeout=40, advance=False); t = r.probe()['bubbleText']; rep.setdefault('josa', []).append(t); assert t.startswith(expect + ','), t; r.close(); r.ctx.close()
                print(json.dumps(rep, ensure_ascii=False, indent=1))
            if want('room'):  # 끝 장면의 방: 만난 나들이 다 와 있고, 빈 의자에 앉은 뒤 결과로 간다. 방에서 건너뛰어도 앉은 모습으로 끝난다. 그리는 횟수와 세모 수
                rep = out['room'] = {}; INFO = "({ calls: __app.stage.renderer.info.render.calls, tris: __app.stage.renderer.info.render.triangles, room: __app.room, y: __app.stage.player.root.position.y, age: __app.stage.player.style.ageBand, hud: !!document.querySelector('.hud button[aria-label=\"끝 장면 건너뛰기\"]') })"
                for look, size, skip in (('wash', (390, 844), False), ('line', (390, 844), True), ('night', (1280, 720), True)):
                    r = Run(br, base, 'room_' + look, size, f'q=high&nosw=1&plan=full&at=dawn&look={look}' + ('&rm=1' if skip and look == 'night' else ''), a.shots); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
                    r.until(lambda p: p['letter'] or any('문 열기' in g for g in p['go']), timeout=60)
                    if r.probe()['letter']: r.click_text('접어 넣기', '.letter .btn')
                    r.until(lambda p: any('문 열기' in g for g in p['go']), timeout=60); time.sleep(1.2)
                    lit = pg.evaluate("[...document.querySelectorAll('.name-card h2 span')].map(e => +getComputedStyle(e).opacity)"); assert lit and min(lit) == 1, f'이름이 다 켜지지 않았다 {lit}'; r.must_see(['.name-card h2']); r.shot('door')
                    r.click_text('문 열기', '.bar .go'); r.until(lambda p: pg.evaluate("!!__app.room"), timeout=30); assert len(pg.evaluate("__app.room.selves")) == 7
                    if skip: time.sleep(1.5); t1 = time.time(); pg.locator('.hud button[aria-label="끝 장면 건너뛰기"]').click()
                    r.until(lambda p: any('이야기 펼쳐 보기' in g for g in p['go']), timeout=90, advance=not skip)
                    if skip: assert time.time() - t1 < 2.5, f'{look}: 방에서 건너뛰기 뒤 {time.time() - t1:.1f}초'
                    time.sleep(.6); i = rep[look] = pg.evaluate(INFO); assert i['room']['seated'] and i['y'] > .4, i; assert i['calls'] <= 110 and i['tris'] <= 95000, i; r.shot('seated')
                    r.click_text('이야기 펼쳐 보기', '.bar .go'); r.until(lambda p: p['res'], timeout=40, advance=False); r.result_seen(); r.checks(); r.close(); r.ctx.close()
                print(json.dumps(rep, ensure_ascii=False))
            if want('dawnskip'):  # 동트는 고개의 「건너뛰기」: 걷기 전·걷는 중·말하는 중 어디서 눌러도 2초 안에 「이야기 펼쳐 보기」, 끝난 뒤에는 보통 걸음
                rep = out['dawnskip'] = {}
                RUSH = "({ rush: !!__app.stage.player.rush, mates: __app.stage.companions.filter(c => c.rush).length, fast: !!__app.ui.fast, speed: __app.stage.tweens.speed })"
                for when in ('before_walk', 'walking', 'talking'):
                    r = Run(br, base, 'dawnskip_' + when, (390, 844), 'q=high&nosw=1&plan=first&at=dawn', a.shots if when == 'walking' else None); pg = r.pg; pg.goto(r.url)
                    sk = pg.locator('.hud button[aria-label="끝 장면 건너뛰기"]'); sk.wait_for(state='visible', timeout=40000); t0 = time.time()
                    if when == 'walking':
                        wait_js(pg, "!!document.querySelector('.cap.on') && !document.getElementById('fade').classList.contains('on')", 20); time.sleep(1.2)
                        z0 = pg.evaluate("__app.stage.player.root.position.z"); time.sleep(.3); z1 = pg.evaluate("__app.stage.player.root.position.z"); assert abs(z1 - z0) > .01, '걷는 중이 아니다'
                    if when == 'talking': pg.wait_for_selector('.bubble.on', timeout=40000); time.sleep(.4)
                    waited = time.time() - t0; sk.click(); t1 = time.time()
                    wait_js(pg, "[...document.querySelectorAll('.bar .go')].some(e => e.textContent.includes('이야기 펼쳐 보기') && e.getClientRects().length > 0)", 15); dt = time.time() - t1
                    st = pg.evaluate(RUSH); rep[when] = {'pressed_after_s': round(waited, 2), 'to_button_s': round(dt, 2), 'after': st}
                    assert dt < 2, f'{when}: 건너뛰기 뒤 {dt:.1f}초'; assert not st['rush'] and not st['mates'] and not st['fast'] and st['speed'] == 1, f'{when}: 빠르게 가기가 남았다 {st}'
                    if when == 'walking':  # 결과에서 「처음부터」 다시 하면 보통 걸음
                        if a.shots: r.shot('dawnskip_button')
                        pg.locator('.bar .go').first.click(); r.until(lambda p: p['res'], timeout=30, advance=False); r.result_seen(); pg.locator('[data-a=again]').click()
                        r.until(lambda p: p['bubble'] and not p['res'], timeout=40, advance=False); st2 = pg.evaluate(RUSH); rep['after_restart'] = st2; assert not st2['rush'] and not st2['mates'] and not st2['fast'] and st2['speed'] == 1, st2
                    r.checks(); r.close(); r.ctx.close()
                print(json.dumps(rep, ensure_ascii=False, indent=1))
            if want('well'):  # 깊은 우물 하나를 열어 열두 가지를 답하고, 모르는 칸을 눌러 더 묻는다
                r = Run(br, base, 'well', (390, 844), 'q=high&nosw=1&rm=1&plan=short&at=result', a.shots); pg = r.pg; pg.goto(r.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
                r.until(lambda p: p['res'], timeout=60, advance=False); r.result_seen(); rep = out['well'] = {}
                CMP = "(() => { const c = __app.compare; return { to: c.asked ? c.asked.to : null, items: c.items.length, after12: c.items.filter(i => i.ageFrom > 12).length, remembered: c.items.filter(i => i.ageFrom > 12 && i.memories && i.memories.length).length, hits: c.hits, misses: c.misses, unforeseen: c.unforeseen, later: c.later.length }; })()"
                c0 = rep['compare_first'] = pg.evaluate(CMP); assert c0['to'] and c0['to'] > 12 and c0['after12'] > 0 and c0['remembered'] > 0, f'13세 이후 대조가 첫 결과에 없다: {c0}'
                assert pg.evaluate("document.querySelector('.res').textContent.includes('칸이 바뀔 만큼은')") is False
                wells = pg.locator('[data-well]'); rep['topics'] = wells.count(); assert rep['topics'] == pg.evaluate('__app.engines.persona.WELLS.length') == 8, rep
                r.must_see(['.well b']) if False else None
                wells.first.scroll_into_view_if_needed(); time.sleep(.3); r.shot('well_list'); rep['picked'] = wells.first.inner_text().split('\n')[0]; wells.first.click()
                r.journey(limit=150, quick=True); r.mute = False; assert r.probe()['res'], '우물에서 결과로 돌아오지 못했다'
                r.result_seen(); w = pg.evaluate("__app.persona.wells.map(x => ({ id: x.id, title: x.title, complete: x.complete, sides: x.sides.map(s => s.name + ':' + s.tier) }))"); rep['opened'] = w
                assert len(w) == 1 and w[0]['title'] == rep['picked'], w
                c1 = rep['compare_after_well'] = pg.evaluate(CMP); assert c1 == c0, f'우물 뒤에 기억 대조가 달라졌다: {c0} → {c1}'
                rep['well_note'] = pg.evaluate("(() => { const e = document.querySelector('.res .chg'); return e ? e.textContent : ''; })()"); assert '네 글자를 바꾸지 않습니다' in rep['well_note'] and '칸이 바뀔' not in rep['well_note'], rep['well_note']
                assert pg.locator('[data-well]').count() == 7, '연 우물이 목록에 남았다'
                pg.locator('.wells').scroll_into_view_if_needed(); time.sleep(.3); r.shot('well_result')
                ask = pg.locator('[data-focus]'); rep['blank_letters'] = ask.count()
                if ask.count():
                    n0 = pg.evaluate("__app.session.history.length"); dim = ask.first.get_attribute('data-focus'); ask.first.scroll_into_view_if_needed(); ask.first.click()
                    r.journey(limit=150, quick=True); r.mute = False; assert r.probe()['res'], '더 묻고 결과로 돌아오지 못했다'
                    r.result_seen(); rep['asked_more'] = {'dim': dim, 'answers_added': pg.evaluate("__app.session.history.length") - n0}; assert rep['asked_more']['answers_added'] > 0
                    c2 = rep['compare_after_more'] = pg.evaluate(CMP); assert c2 == c0, f'더 걷기 뒤에 기억 대조가 달라졌다: {c0} → {c2}'
                print(json.dumps(rep, ensure_ascii=False)); r.checks(); r.close(); r.ctx.close()
            if want('idle'):  # 고를 것을 띄운 채 60초: 저절로 넘어가지 않아야 한다. 뜬 직후의 누름과 떼지 못한 길게 누르기도 고르지 않아야 한다
                qs = ['plan=first&at=scene0', 'plan=first&at=scene2', 'plan=first&at=scene3', 'plan=full&at=scene5', 'plan=full&at=scene13', 'plan=full&at=scene18']  # 숲·다리·달과 긴 길의 세 곳(회상 차례는 뺀다)
                rs = [Run(br, base, f'idle{i}', (390, 844), 'q=low&nosw=1&rm=1&' + q, None) for i, q in enumerate(qs)]
                EARLY = "new Promise(res => { const t0 = performance.now(), f = () => { const e = document.querySelector('.tgt'); if (e) { for (const k of ['pointerdown', 'pointerup']) e.dispatchEvent(new PointerEvent(k, { bubbles: true, pointerType: 'mouse', pointerId: 1 })); return res(true); } if (performance.now() - t0 > 50000) return res(false); const b = document.querySelector('.bubble.wait'); if (b) b.click(); setTimeout(f, 8); }; f(); })"
                STATE = "({ step: __app.session ? __app.session.state.step : -1, where: (document.querySelector('.hud .where') || {}).textContent, tgt: document.querySelectorAll('.tgt').length })"
                rs[0].pg.goto(rs[0].url); assert rs[0].pg.evaluate(EARLY), '고를 것이 뜨지 않았다'  # 뜨자마자 누른 것은 받지 않는다
                for r in rs[1:]: r.pg.goto(r.url)
                t0 = time.time()
                for r in rs:
                    while not (r.probe()['tgt'] and not r.probe()['fade']):
                        assert time.time() - t0 < 80, f'고를 것이 뜨지 않았다: {r.url} {r.probe()} {r.errors[:3]}'
                        if r.probe()['wait']: r.pg.evaluate("document.querySelector('.bubble').click()")
                        time.sleep(.3)
                time.sleep(1.0)
                # 길게 누르다 손을 다른 데서 뗀 경우(단추에는 떼는 신호가 오지 않는다)
                rs[1].pg.evaluate("(() => { const e = document.querySelector('.tgt'); e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', pointerId: 2 })); window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch', pointerId: 2 })); })()")
                b0 = rs[2].pg.evaluate("(() => { const r = document.querySelector('.tgt').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()"); rs[2].pg.mouse.move(b0[0], b0[1])  # 올려만 둔다
                before = [r.pg.evaluate(STATE) for r in rs]; time.sleep(60); after = [r.pg.evaluate(STATE) for r in rs]
                out['idle'] = {'seconds': 60, 'scenes': [b['where'] for b in before], 'before': before, 'after': after}; print(json.dumps(out['idle'], ensure_ascii=False))
                assert before == after and all(b['tgt'] for b in before), f'고르지 않았는데 넘어갔다: {before} → {after}'
                for r in rs: r.close(); r.ctx.close()
            if a.only == 'dbl':  # 빠르게 두 번 누르면 걷지 않고 바로 도착한다(휴대폰 전체 시험에도 들어 있다. 이것만 따로 볼 때)
                r = Run(br, base, 'dbl', (390, 844), 'q=high&nosw=1&plan=first&at=scene0', a.shots); r.pg.goto(r.url); t0 = time.time()
                while not (r.probe()['tgt'] and not r.probe()['fade']):
                    assert time.time() - t0 < 60, '고를 것이 뜨지 않았다'
                    time.sleep(.3)
                time.sleep(1.2)
                DIST = "() => { const p = __app.stage.player.root.position; return [...__app.lastBuild.targets.values()].map(t => [(t.choice.label || t.choice.hint), Math.hypot(p.x - t.pos.x, p.z - t.pos.z)]).sort((x, y) => y[1] - x[1])[0]; }"
                far = r.pg.evaluate(DIST); box = r.pg.locator(f'.tgt[aria-label="{far[0]}"]').bounding_box(); x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
                r.pg.touchscreen.tap(x, y); time.sleep(.12); r.pg.touchscreen.tap(x, y); time.sleep(.9)
                d1 = r.pg.evaluate("(lab) => { const t = [...__app.lastBuild.targets.values()].find(t => (t.choice.label || t.choice.hint) === lab), p = __app.stage.player.root.position; return Math.hypot(p.x - t.pos.x, p.z - t.pos.z); }", far[0])
                out['dbl'] = {'target': far[0], 'before': round(far[1], 2), 'after_0.9s': round(d1, 2)}; print(json.dumps(out['dbl'], ensure_ascii=False)); r.shot('double_tap')
                assert d1 <= max(1.6, far[1] * .45), f'두 번 눌렀는데 바로 도착하지 않았다 {far[1]:.1f} → {d1:.1f}'
                r.checks(); r.close(); r.ctx.close()
            if want('fast'):
                r = Run(br, base, 'fast', (390, 844), 'q=high&nosw=1', None); r.fast_answers(); r.scroll_checks(); r.checks(); out['fast'] = 'ok'; r.close(); r.ctx.close()
            if want('offline'):  # 파일을 다 갖춘 뒤 인터넷을 끊고 다시 열어 완주
                r = Run(br, base, 'offline', (390, 844), 'rm=1&plan=first', None); r.pg.goto(r.url); t0 = time.time()
                while r.pg.evaluate("document.documentElement.dataset.offline") != 'ready':
                    assert time.time() - t0 < 40, '화면 파일을 다 모으지 못했다'; time.sleep(.3)
                r.ctx.set_offline(True); srv.shutdown(); srv.server_close()
                r.errors.clear(); r.intake(); r.journey(); r.result(); d = r.checks(privacy=True); out['offline'] = {'cached_files': len(d['caches'])}; r.close(); r.ctx.close()
                srv, base = serve()
            if a.only in ('sheets', 'pulse', 'home', 'taps', 'twice', 'narrow', 'first30'):  # 다른 기기에서 사람이 해 본 시험에서 나온 지적의 되풀이 시험(bugs_e2e.py). 하나씩 골라 돌린다
                import bugs_e2e; out[a.only] = getattr(bugs_e2e, a.only)(sys.modules[__name__], br, base, a)
            if want('fps'):  # 화질 고정 없이 장면별 프레임
                fps = {}
                for nm, size in (('phone', (390, 844)), ('desktop', (1440, 900))):
                    r = Run(br, base, nm, size, 'nosw=1&at=journey', None); r.pg.goto(r.url); r.pg.wait_for_selector('.tgt', timeout=40000); time.sleep(6)
                    fps[nm] = r.pg.evaluate("({ gpu: __app.stage.gpu, tier: __app.stage.tier, fps: __app.stage.fpsLog, calls: __app.stage.renderer.info.render.calls, tris: __app.stage.renderer.info.render.triangles, dpr: __app.stage.renderer.getPixelRatio() })"); r.close(); r.ctx.close()
                out['fps'] = fps
        finally:
            br.close(); srv.shutdown()
    print(json.dumps(out, ensure_ascii=False, indent=1))
    print('PASS')


if __name__ == '__main__':
    main()
