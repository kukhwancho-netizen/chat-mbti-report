#!/usr/bin/env python3
"""v4 게임 완주 자동 시험.

쓰는 법:  python3 v4/tests/game_e2e.py [--shots v4/docs/shots] [--only phone|desktop|flat|long|short|save|sweep|leap|idle|dbl|fast|offline|fps]
- 127.0.0.1에 임시 서버를 띄워 v4/를 열고, 처음부터 결과까지 진행한다(휴대폰 390x844, 데스크톱 1440x900).
- 콘솔 오류 0, 외부 요청 0, 저장 흔적 0(저장 안 함 기본값), 인터넷을 끊고 다시 열어 완주, WebGL 없는 화면 완주를 확인한다.
- 설치된 Playwright(파이썬)와 chromium이 필요하다. 한 번에 하나만 돌린다.
"""
import re
import argparse, http.server, json, os, socketserver, sys, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BIRTH = {'year': '1990', 'month': '5', 'day': '15', 'hour': '15', 'minute': '20', 'city': '부산'}
SECRETS = ['1990', '부산', '129.08', '15:20']  # 저장소·주소·콘솔에 남으면 안 되는 값

PROBE = """() => {
  const vis = (s) => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0; };
  const txt = (s) => { const e = document.querySelector(s); return e ? e.textContent.trim() : ''; };
  return { loading: !!document.getElementById('loading'), bubble: vis('.bubble.on'), wait: vis('.bubble.wait'), bubbleText: txt('.bubble .tx'),
    go: [...document.querySelectorAll('.bar .go, .rbar .go')].filter(e => e.getClientRects().length).map(e => e.textContent.trim()),
    chips: [...document.querySelectorAll('.bar .chip')].filter(e => e.getClientRects().length).map(e => e.textContent.trim()),
    tgt: document.querySelectorAll('.tgt').length, slips: document.querySelectorAll('.slip:not(.sent)').length, slipsOn: vis('.slips.on'), stones: document.querySelectorAll('.stone-b').length,
    letter: vis('.letter.on'), name: vis('.name-card.on'), res: vis('.res.on'), capMore: vis('.cap.on .more'), cap: txt('.cap p'), sheet: vis('.sheet.on'), title: vis('.title-card.on'),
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


class Run:
    def __init__(self, browser, base, name, size, query, shots=None, offline_ctx=None):
        w, h = size
        self.name, self.base, self.shots, self.n = name, base, shots, 0
        self.ctx = offline_ctx or browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if w < 600 else 1, has_touch=w < 600, is_mobile=w < 600)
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
        if self.name == 'phone':
            im = im.resize((585, int(im.height * 585 / im.width)), Image.LANCZOS)
        im.save(Path(self.shots) / f'{self.name}_{self.n:02d}_{label}.jpg', quality=78, optimize=True)
        tmp.unlink()

    def must_see(self, sels, need=None):
        time.sleep(.75)  # 나타나는 움직임이 끝난 뒤에 본다
        bad = self.pg.evaluate(VISIBLE, sels)
        assert not bad, f'[{self.name}] 글이 보이지 않는다: {bad[:4]}'
        for sel in (need or []):
            assert self.pg.evaluate("(s) => { const e = document.querySelector(s); return !!e && e.textContent.trim().length > 3; }", sel), f'[{self.name}] {sel} 글이 없다'

    def probe(self):
        return self.pg.evaluate(PROBE)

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
    def intake(self, flat=False):
        pg = self.pg
        pg.goto(self.url)
        pg.wait_for_selector('#loading', state='detached', timeout=30000)
        time.sleep(2.2)
        self.shot('first5s')
        if flat:
            return self.intake_flat()
        vw, vh = pg.viewport_size['width'], pg.viewport_size['height']
        self.until(lambda p: '이날이오' in p['go'])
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
        self.click_text('이날이오')
        self.until(lambda p: '이때요' in p['go'], advance=False); time.sleep(.9)
        # 해시계를 돌려 본다(시각이 바뀌어야 한다)
        h0 = pg.evaluate('__app.answers.hour * 60 + __app.answers.minute')
        r = pg.evaluate("(() => { const o = __app.stage, v = new (o.tmp.constructor)(); const g = o.camera.children[0].children[1]; g.getWorldPosition(v); const p = o.project(v, {}); return [p.x, p.y]; })()")
        pg.mouse.move(r[0] + 40, r[1] - 10); pg.mouse.down()
        for i in range(1, 9):
            pg.mouse.move(r[0] + 40 - i * 4, r[1] - 10 + i * 9); time.sleep(.03)
        pg.mouse.up(); time.sleep(.6)
        assert pg.evaluate('__app.answers.hour * 60 + __app.answers.minute') != h0, '해시계를 돌려도 시각이 바뀌지 않았다'
        self.shot('time_sundial')
        self.click_text('시각을 모른다'); time.sleep(.4); self.click_text('시각을 모른다')
        self.keypad({'#kp-h': BIRTH['hour'], '#kp-mi': BIRTH['minute']})
        self.click_text('이때요')
        self.until(lambda p: '여자' in p['chips'], advance=False); time.sleep(.6)
        self.shot('gender_reason')
        self.click_text('여자', '.bar .chip')
        self.until(lambda p: any('모르는 대로' in g or '여기요' in g for g in p['go']), advance=False); time.sleep(.9)
        r = pg.evaluate("(() => { const o = __app.stage, v = new (o.tmp.constructor)(); const g = o.camera.children[0].children[2]; g.getWorldPosition(v); const p = o.project(v, {}); return [p.x, p.y]; })()")
        pg.mouse.click(r[0] + 8, r[1] + 30); time.sleep(.5)
        assert pg.evaluate('!!__app.answers.place'), '지도를 짚어도 곳이 정해지지 않았다'
        self.shot('place_map')
        self.keypad(select=('#kp-p', BIRTH['city']))
        self.click_text('여기요')
        self.until(lambda p: '보따리를 싸 주시오' in p['go'], advance=False); time.sleep(.5)
        # 답한 뒤 고치기: 날 쪽지를 눌러 돌아갔다가 다시 온다
        self.click_text('날', '.bar .tag')
        self.until(lambda p: '이날이오' in p['go'], advance=False); time.sleep(.6)
        self.click_text('이날이오')
        self.until(lambda p: '보따리를 싸 주시오' in p['go'], advance=False); time.sleep(.4)
        self.shot('confirm_edit')
        self.click_text('보따리를 싸 주시오')
        time.sleep(3.4); self.shot('eight_lanterns')
        got = {'mid': False}
        def cond(p):
            if not got['mid'] and p['cap'] and '—' in p['cap']:
                got['mid'] = True; time.sleep(.9); self.shot('item_into_bundle')
            return any('길을 떠난다' in g for g in p['go'])
        self.until(cond, timeout=120)
        time.sleep(.6); self.shot('bundle_handed')
        a = pg.evaluate('__app.answers')
        assert str(a['year']) == BIRTH['year'] and a['place']['name'] == BIRTH['city'], a
        self.click_text('길을 떠난다')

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
        wait_btn('.bar .go', '이날이오').click(); wait_btn('.bar .go', '이때요').click(); wait_btn('.bar .chip', '여자').click()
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
        self.until(lambda p: any('이날이오' in g for g in p['go']), timeout=40); time.sleep(1.5)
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
        self.click_text('보따리를 싸 주시오', '.sheet .btn')
        pg.wait_for_selector('.sheet', state='detached')

    # ---------- 여정 → 고개 → 결과 ----------
    def journey(self, flat=False, stop_at_rest=False, limit=420, quick=False):
        nap = (lambda t: time.sleep(max(.15, t * .22))) if quick else time.sleep; self.mute = quick; regions_seen = set()
        pg = self.pg; seen_recall = 0; undone = False; k = 0; rests = 0
        t0 = time.time()
        while time.time() - t0 < limit:
            p = self.probe()
            if p['res']:
                break
            if any('이어 걷는다' in g for g in p['go']) and not p['sheet']:  # 고장 사이 쉬어 가기
                nap(.8); rests += 1
                if rests == 1: self.must_see(['.cap p'] if not flat else ['.bar .go']); self.shot('rest_between')
                if stop_at_rest: return 'rest'
                self.click_text('이어 걷는다', '.bar .go'); nap(.8); continue
            if p['sheet']:  # (flat) 나이 묻는 종이
                self.click_text('우물에 놓기', '.sheet .btn'); nap(.4); continue
            if p['letter']:
                nap(.5); self.shot('envelope_opened'); self.click_text('접어 넣는다', '.letter .btn'); nap(.5); continue
            if p['name'] or any('이야기 펼쳐 보기' in g for g in p['go']):
                nap(1.5); self.shot('name_at_dawn'); self.click_text('이야기 펼쳐 보기'); nap(1); continue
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
                if any('별일 없었다' in c for c in labels):
                    if seen_recall == 0:
                        seen_recall = 1; self.shot('flat_memory'); self.click_text('소중한 만남', '.bar .chip'); nap(.5); continue
                    self.click_text('다 놓았다', '.bar .go') if any('다 놓았다' in g for g in p['go']) else self.click_text('별일 없었다', '.bar .chip')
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
                    self.click_text('기억나지 않는다', '.rsmall button')
                else:
                    pg.evaluate(f"document.querySelectorAll('.slip')[{seen_recall % 3}].click()")
                nap(1.6); continue
            if p['stones']:
                nap(.8); self.shot('memory_stones')
                pg.locator('.stone-b').nth(0).click(); nap(.5)
                pg.evaluate("(() => { const i = document.querySelector('#mem-age'); i.value = 9; i.dispatchEvent(new Event('input')); })()"); nap(.3)
                self.shot('memory_age'); self.click_text('우물에 놓기'); nap(1.6)
                pg.locator('.stone-b').nth(2).click(); nap(.4); self.click_text('우물에 놓기'); nap(1.6)
                self.click_text('다 놓았다'); self.until(lambda q: not q['stones'], advance=False); continue
            if p['wait'] and not p['sheet']:
                pg.evaluate("document.querySelector('.bubble').click()")
            elif p['capMore']:
                pg.mouse.click(pg.viewport_size['width'] / 2, pg.viewport_size['height'] * .45)
            elif p['title'] and not getattr(self, '_title', False):
                self._title = True; nap(1.1); self.shot('region_title')
            nap(.3)
        assert self.probe()['res'], f'[{self.name}] 결과까지 가지 못했다: {json.dumps(self.probe(), ensure_ascii=False)[:400]}'

    def result(self):
        pg = self.pg; time.sleep(.9)
        tabs = pg.locator('.tabs [role=tab]'); assert tabs.count() == 4
        body = pg.inner_text('.res')
        for must in ['고개에서 받은 이름', '정식 성격검사 결과가 아닙니다', '맛보기', '저장하지 않았습니다']:
            assert must in body, f'결과에 「{must}」가 없다'
        self.must_see(['.panel:not([hidden]) .pg.hero h1', '.panel:not([hidden]) .pg.hero .one', '.tabs button'], need=['.pg.hero h1'])
        self.shot('result_me')
        pg.evaluate("document.querySelector('.panel:not([hidden])').scrollTo(0, document.querySelector('.panel:not([hidden]) .pg:nth-of-type(2)').offsetTop)"); time.sleep(.4); self.shot('result_me_letters')
        for i, lab in enumerate(['saju', 'path', 'year'], start=1):
            tabs.nth(i).click(); time.sleep(.5); self.shot(f'result_{lab}')
            if lab == 'saju':
                txt = pg.inner_text('#panel-saju')
                pg.locator('#panel-saju [data-dt]').first.scroll_into_view_if_needed(); pg.locator('#panel-saju [data-dt]').first.click(); pg.wait_for_selector('.dtl'); pg.locator('.dtl summary').first.click(); time.sleep(.3); self.shot('result_saju_detail')
                assert pg.locator('.dtl details').count() >= 5; pg.keyboard.press('Escape'); pg.wait_for_selector('.dtl', state='detached')
                for must in ['자세히 보기', '어떤 기준으로 계산했나', '겹친 곳', '빗나간 곳', '짚지 못한 일', '맞다거나 틀리다고 가릴 수는 없습니다']:
                    assert must in txt, f'사주 탭에 「{must}」가 없다'
                pg.evaluate("(() => { const p = document.querySelector('#panel-saju'), t = [...p.querySelectorAll('h2')].find(h => h.textContent.includes('미리 짚은')); p.scrollTo(0, t.closest('.pg').offsetTop); })()"); time.sleep(.4); self.shot('result_saju_compare')
        # 공유 이미지
        with pg.expect_download(timeout=10000) as dl:
            self.click_text('이미지로 저장', '.res-top .tb'); pg.wait_for_selector('.sheet.on'); time.sleep(.3); self.shot('share_sheet'); self.click_text('저장', '.sheet .btn')
        assert dl.value.suggested_filename.endswith('.png')
        if self.shots and self.name == 'phone':
            from PIL import Image
            tmp = Path(self.shots) / '_share.png'; dl.value.save_as(str(tmp)); Image.open(tmp).convert('RGB').resize((540, 675)).save(Path(self.shots) / 'share_image.jpg', quality=80); tmp.unlink()

    def save_and_resume(self):
        """길을 장면 속에서 고르고, 첫 고장 뒤에 쉬었다 가기로 남긴 뒤 다시 열어 이어 간다. 지우기도 본다."""
        pg = self.pg; KEY = "localStorage.getItem('bottari.v4.rest')"
        self.intake(); t0 = time.time()
        while not pg.locator('.tgt.road').count():
            assert time.time() - t0 < 40, '길 고르기가 나오지 않았다'
            p = self.probe()
            if p['wait']: pg.evaluate("document.querySelector('.bubble').click()")
            time.sleep(.3)
        time.sleep(1.2); assert pg.locator('.tgt.road').count() == 2; self.must_see(['.tgt.road .hint']); self.shot('road_choice')
        txt = pg.inner_text('.tgt.road[data-road=short]'); assert '분' in txt, '걸리는 시간 어림이 없다'
        pg.locator('.tgt.road[data-road=short]').click()
        assert self.journey(stop_at_rest=True) == 'rest', '첫 고장 뒤에 쉬는 자리가 나오지 않았다'
        assert pg.evaluate("__app.planName") == 'short', pg.evaluate("__app.planName")
        assert pg.evaluate("__app.plan.reduce((n, p) => n + p.count, 0)") == 14, '지름길은 열네 걸음이어야 한다'
        assert pg.evaluate(KEY) is None, '고르기 전에 이미 남겼다'
        self.click_text('여기서 쉬었다 가기', '.bar button'); pg.wait_for_selector('.sheet.on'); time.sleep(.3)
        note = pg.inner_text('.sheet'); assert '이 기기에만' in note and '태어난 때' in note and '지울' in note; self.shot('rest_save_sheet')
        assert pg.evaluate(KEY) is None; self.click_text('남기고 쉰다', '.sheet .btn')
        t0 = time.time()
        while pg.evaluate(KEY) is None: assert time.time() - t0 < 10, '남기지 못했다'; time.sleep(.2)
        saved = json.loads(pg.evaluate(KEY)); assert saved['next'] == 'bridge' and saved['plan'] == 'short'
        # 다시 열면 할아버지가 알아본다
        pg.goto(self.url); self.until(lambda p: any('이어서 걷는다' in g for g in p['go']), timeout=40, advance=False)
        assert '안개 낀 다리' in pg.inner_text('.bubble'); self.shot('resume_hello'); self.click_text('이어서 걷는다', '.bar .go')
        self.until(lambda p: p['tgt'] and not p['fade'], timeout=60); assert self.probe()['where'] == '안개 낀 다리', self.probe()['where']
        assert pg.evaluate("__app.session.history.length") == len(saved['session']['history'])
        time.sleep(1); self.shot('resume_bridge')
        # 지우기
        pg.goto(self.url); self.until(lambda p: any('이어서 걷는다' in g for g in p['go']), timeout=40, advance=False)
        self.click_text('남긴 것을 지우고 처음부터', '.bar button'); time.sleep(.5); assert pg.evaluate(KEY) is None, '지워지지 않았다'
        assert pg.evaluate("localStorage.length") == 0

    def sweep(self):
        """장면 50개가 모두 조립되고 고를 자리가 다 놓이는지 훑는다. 캡처는 고장마다 한 장."""
        pg = self.pg; pg.goto(self.url); pg.wait_for_selector('#loading', state='detached', timeout=30000); time.sleep(1.5)
        ids = pg.evaluate("__app.sweepList()"); total = pg.evaluate("import('./engine/scenes.js').then(m => m.SCENES.filter(s => s.kind !== 'recall' && !s.recall).length)")
        rep = []; shot = set(); bad = []
        for it in ids:
            r = pg.evaluate("(id) => __app.sweepBuild(id)", it['id']); rep.append(r)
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
            if r['hidden']: bad.append(f"{r['id']}: 나그네에게 가림 {r['hidden']}")
            if r['region'] not in shot: shot.add(r['region']); time.sleep(.5); self.shot(f"sweep_{r['region']}")
        self.sweep_report = {'seen': len(ids), 'total': total, 'max_calls': max(r['calls'] for r in rep), 'max_calls_scene': max(rep, key=lambda r: r['calls'])['id'], 'fixed_by_rule': [r['id'] for r in rep if r['hiddenBefore'] and not r['hidden']], 'offscreen': {r['id']: r['offscreen'] for r in rep if r['offscreen']}, 'bad': bad}
        assert len(ids) == total, f"장면 {total}개 가운데 {len(ids)}개만 나왔다"
        assert not bad, f'[{self.name}] 훑기에서 걸린 것: {bad[:8]}'

    def leap_case(self):
        """시험에서 들어온 입력 그대로: 숫자로 「음력 윤달」 1987. 6. 3., 오전 5:30, 여자, 태어난 곳 모름. 확인한 답이 결과까지 그대로여야 한다."""
        pg = self.pg; pg.goto(self.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
        vw, vh = pg.viewport_size['width'], pg.viewport_size['height']; log = []; self.leap = {'answers': log}
        ans = lambda tag: log.append([tag, pg.evaluate("JSON.stringify(__app.answers)")]) or json.loads(log[-1][1])
        self.until(lambda p: '이날이오' in p['go']); time.sleep(.8); ans('처음')
        self.keypad({'#kp-y': '1987', '#kp-m': '6', '#kp-d': '3'}, seg='음력 윤달'); time.sleep(.4); ans('날을 넣은 뒤')
        self.click_text('이날이오'); self.until(lambda p: '이때요' in p['go'], advance=False); time.sleep(.8)
        self.keypad({'#kp-h': '5', '#kp-mi': '30'}); ans('시각을 넣은 뒤')
        self.click_text('이때요'); self.until(lambda p: '여자' in p['chips'], advance=False); time.sleep(.5)
        self.click_text('여자', '.bar .chip'); self.until(lambda p: any('모르는 대로' in g or '여기요' in g for g in p['go']), advance=False); time.sleep(.8)
        self.click_text('모른다', '.bar .chip'); time.sleep(.4); pg.locator('.bar .go').first.click()
        self.until(lambda p: '보따리를 싸 주시오' in p['go'], advance=False); time.sleep(.5)
        # 쪽지를 잇달아 눌러 물건 바꾸기가 겹쳐도, 보이지 않는 두루마리가 손에 남아서는 안 된다
        if pg.locator('.bar .tag').count() >= 3:
            pg.evaluate("(() => { const t = document.querySelectorAll('.bar .tag'); t[0].click(); setTimeout(() => t[2].click(), 120); })()"); time.sleep(1.6)
            self.leap['active_after_quick_tags'] = pg.evaluate("__app.intake ? __app.intake.active : null")
            self.click_text('여자', '.bar .chip'); self.until(lambda p: '보따리를 싸 주시오' in p['go'], advance=False); time.sleep(.5)
        chip = pg.inner_text('.bar').replace('\n', ' '); self.leap['confirm'] = chip
        want = ans('확인 쪽지')
        self.click_text('보따리를 싸 주시오'); time.sleep(2.5)
        self.leap['frozen'] = pg.evaluate("Object.isFrozen(__app.answers)")
        cx, cy = (vw * .3, vh * .56) if vw < 600 else (vw * .66, vh * .5)  # 두루마리가 있던 자리를 누르고 민다
        for dy in (0, -60, 90):
            pg.mouse.move(cx, cy); pg.mouse.down(); pg.mouse.move(cx, cy + dy, steps=4); pg.mouse.up(); time.sleep(.25)
        ans('보따리를 싸는 동안 누른 뒤')
        self.until(lambda p: any('길을 떠난다' in g for g in p['go']), timeout=90); ans('보따리를 다 싼 뒤')
        pg.locator('.bar .go', has_text='길을 떠난다').first.click(); self.journey(limit=300, quick=True); self.mute = False
        assert self.probe()['res'], '결과까지 가지 못했다'
        time.sleep(.9); got = ans('결과')
        pg.locator('.tabs [role=tab]').nth(1).click(); time.sleep(.5)
        fine = pg.inner_text('#panel-saju .fine'); year = pg.evaluate("__app.saju.pillars.year.stem + __app.saju.pillars.year.branch"); self.shot('leap_result_saju')
        self.leap.update({'footer': fine, 'year_pillar': year})
        assert '음력 1987. 6. 3. 윤달' in chip, f'확인 쪽지: {chip!r}'
        assert (want['year'], want['month'], want['day'], want['calendar'], want['leap'], want['hour'], want['minute'], want['gender'], want['place']) == (1987, 6, 3, 'lunar', True, 5, 30, 'F', None), want
        assert self.leap.get('active_after_quick_tags') is None, '성별을 묻는 자리인데 두루마리가 손에 남았다'
        assert self.leap['frozen'], '확인한 답이 얼지 않았다'
        assert got == want, f'확인한 답이 결과에서 달라졌다: {want} → {got}'
        assert '음력 1987. 6. 3. 윤달' in fine and '5시 30분' in fine, f'결과에 적힌 태어난 날: {fine!r}'
        assert year in ('丁卯', '정묘'), year

    def walk_road(self, road, steps, regions=7):
        """고른 길로 첫 장면부터 고개 너머 결과까지 간다(쉬는 자리는 이어 걷는다). 들머리는 예시 생일로 건너뛴다."""
        pg = self.pg; pg.goto(self.url); pg.wait_for_selector('#loading', state='detached', timeout=30000)
        self.journey(limit=600, quick=True); self.mute = False; assert self.probe()['res'], '결과까지 가지 못했다'
        assert len(set(self.scenes)) == regions, f'{road}: 지난 고장 {sorted(set(self.scenes))}'
        arc = pg.evaluate("__app.persona.arc.length"); assert arc == steps, f'{road}: 고른 걸음이 {steps}이어야 하는데 {arc} (화면에서 센 것 {len(self.scenes)})'
        assert pg.evaluate("localStorage.length") == 0, '남기지 않았는데 기기에 무엇이 남았다'
        self.shot('walk_result')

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
            for s in SECRETS:
                assert s not in blob.replace('three-0.170.0', ''), f'출생 정보 「{s}」가 남았다'
            assert all('?' not in u for u in dump['caches']), '캐시에 주소 꼬리표가 붙은 요청이 있다'
            return dump
        return None

    def close(self):
        self.pg.close()


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--shots'); ap.add_argument('--only'); a = ap.parse_args()
    if a.shots: os.makedirs(a.shots, exist_ok=True)
    srv, base = serve(); out = {}
    want = lambda k: not a.only or a.only == k
    with sync_playwright() as p:
        br = p.chromium.launch(headless=True, args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'])
        try:
            if want('phone'):
                r = Run(br, base, 'phone', (390, 844), 'q=high&nosw=1&plan=first', a.shots); r.intake(); r.journey(); r.result(); r.more_walk(); r.checks(privacy=True); out['phone'] = {'scenes': r.scenes, 'gpu': r.pg.evaluate('__app.stage.gpu')}; r.close(); r.ctx.close()
            if want('desktop'):
                r = Run(br, base, 'desktop', (1440, 900), 'q=high&nosw=1&plan=first', a.shots); r.intake(); r.journey(); r.result(); r.checks(privacy=True); out['desktop'] = {'scenes': r.scenes}; r.close(); r.ctx.close()
            if want('flat'):  # WebGL 없이 + 움직임 줄이기
                r = Run(br, base, 'flat', (390, 844), 'nogl=1&rm=1&nosw=1&plan=first', a.shots); r.intake(flat=True); r.journey(flat=True); r.result(); r.more_walk(); r.checks(privacy=True); out['flat'] = 'ok'; r.close(); r.ctx.close()
            if want('sweep'):
                for nm, size in (('phone', (390, 844)), ('small', (360, 640)), ('desktop', (1440, 900))):
                    r = Run(br, base, nm, size, 'q=high&nosw=1&at=sweep', a.shots if nm == 'phone' else None)
                    try: r.sweep()
                    finally: out['sweep_' + nm] = getattr(r, 'sweep_report', None); print(json.dumps(out['sweep_' + nm], ensure_ascii=False, indent=1))
                    r.checks(); r.close(); r.ctx.close()
            for road, steps in (('long', 21), ('short', 14)):  # 긴 길·지름길 완주(움직임 줄이기로 빠르게 돌린다)
                if a.only == road:
                    r = Run(br, base, road, (390, 844), 'q=high&nosw=1&rm=1&at=journey&plan=' + ('full' if road == 'long' else 'short'), a.shots); r.walk_road(road, steps); r.checks(); out[road] = {'steps': len(r.scenes), 'regions': sorted(set(r.scenes))}; r.close(); r.ctx.close()
            if want('save'):
                r = Run(br, base, 'save', (390, 844), 'q=high&nosw=1', a.shots); r.save_and_resume(); r.checks(); out['save'] = 'ok'; r.close(); r.ctx.close()
            if want('leap'):  # 시험에서 들어온 윤달 입력: 확인한 답이 결과까지 그대로인지
                r = Run(br, base, 'leap', (390, 844), 'q=high&nosw=1&rm=1&plan=first', a.shots)
                try: r.leap_case()
                finally: out['leap'] = getattr(r, 'leap', None); print(json.dumps(out['leap'], ensure_ascii=False))
                r.checks(); r.close(); r.ctx.close()
            if want('idle'):  # 고를 것을 띄운 채 60초: 저절로 넘어가지 않아야 한다. 뜬 직후의 누름과 떼지 못한 길게 누르기도 고르지 않아야 한다
                qs = ['plan=first&at=scene0', 'plan=first&at=scene2', 'plan=first&at=scene3', 'plan=full&at=scene5', 'plan=full&at=scene13', 'plan=full&at=scene18']  # 장터·다리·주막과 긴 길의 세 곳(회상 차례는 뺀다)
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
