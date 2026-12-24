#!/usr/bin/env python3
"""링크 미리보기 그림과 아이콘을 게임의 그림 그대로 그려 v4/assets/share/ 에 넣는다.

- 바깥 그림·글꼴·캐릭터를 쓰지 않는다. 게임을 열어 별이 돋는 들판의 문 앞에 동물 넷을 앉히고, 글씨는 게임에 든 명조로 쓴다.
- 만드는 것: og.jpg(1200x630), icon-512.png, icon-192.png, apple-touch-icon.png(180), icon-48.png
쓰는 법:  lockf -k ~/.kingdom/mbti.lock lockf -k ~/.kingdom/heavy2.lock python3 v4/tests/make_share_art.py [--out 폴더] [--face dog]
그린 뒤:  node v4/tests/sw_stamp.mjs --write
"""
import argparse, base64, io, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import game_e2e as G  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

TITLE = '나를 찾아가는 여행'
TAG = '귀여운 동물이 되어 걷는 이야기'

# 이름이 적힌 문이 선 들판에 동물 넷을 앉힌다. 가운데 정사각형만 잘려 보여도 이름과 문이 남게 가운데에 모은다
STAGE = """async () => {
  const { THREE } = await import('./game/kit.js'), { makeHero } = await import('./game/animals.js'), { moodFor } = await import('./game/stage.js'), { tintOf } = await import('./game/tints.js'), { tele } = await import('./game/pen.js'), A = __app, st = A.stage;
  A.ui.clear(); for (const id of ['ui', 'grain', 'fade']) document.getElementById(id).style.display = 'none';
  st.buildScene({ place: 'dawn_pass', time: 'night', weather: 'clear', cast: [], props: [], choices: [] }, { companions: [], items: [] }, { age: 30, seed: 9 }); st.player.root.visible = false;
  st.applyMood({ ...moodFor('night'), ...tintOf('starpass'), discPos: [-.36, .2, -1], discSize: .05 }); st.hooks.door.position.x = 0; st.hooks.door.userData.open(.012);
  for (const [kind, x, z, turn, s] of [['tiger', -2.75, -3.6, .35, 1.25], ['rabbit', -1.5, -3.1, .2, 1.25], ['dog', 1.45, -3.1, -.2, 1.35], ['pig', 2.75, -3.6, -.35, 1.25]]) { const h = makeHero(kind, 'natural', { style: { pack: false } }); h.root.position.set(x, 0, z); h.root.rotation.y = turn; h.root.scale.multiplyScalar(s); h.setPose('sit'); h.tailTo(x < 0 ? -1 : 1); st.addActor(h); }
  const eye = tele({ look: new THREE.Vector3(0, 2.75, -4.6), pos: new THREE.Vector3(0, 3.5, 5.2), fov: 38 }, 2); st.baseRig = eye; st.setCam(eye);
}"""

# 게임 이름: 화면의 이름표와 같은 종이 한 장에 펜으로 두른 테두리
COMPOSE = """async ({ W, H, bg, title, tag }) => {
  const b = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = bg; }), F = '"Nanum Myeongjo Sub","Nanum Myeongjo","AppleMyungjo",serif'; await document.fonts.load(`700 80px ${F}`, title);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), INK = '#2f2622'; g.drawImage(b, 0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 68px ${F}`; const w = g.measureText(title).width + 84, x = (W - w) / 2, y = 26, h = 154, j = (n) => Math.sin(n * 7.3) * 2.4;
  g.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60 * 4, s = Math.floor(t) % 4, k = t % 1, p = [[x + w * k, y], [x + w, y + h * k], [x + w - w * k, y + h], [x, y + h - h * k]][s]; g[i ? 'lineTo' : 'moveTo'](p[0] + j(i), p[1] + j(i + 9)); } g.closePath(); g.fillStyle = '#fffaf0'; g.fill(); g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke();
  g.fillStyle = INK; g.fillText(title, W / 2, y + 62); g.font = `700 29px ${F}`; g.fillStyle = '#6b5a4c'; g.fillText(tag, W / 2, y + 119);
  return cv.toDataURL('image/png');
}"""

# 아이콘: 흰 종이에 번진 물감 한 자리, 그 위에 얼굴 하나. 가장자리가 둥글게 잘려도 얼굴이 남게 가운데 80% 안에 둔다
ICON = """async ({ px, kind }) => {
  const { facePics } = await import('./game/animals.js'), face = facePics([kind], 'natural', 768)[kind];
  const i = await new Promise((res, rej) => { const m = new Image(); m.onload = () => res(m); m.onerror = rej; m.src = face; });
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const g = cv.getContext('2d'); g.fillStyle = '#fdf9ee'; g.fillRect(0, 0, px, px);
  const R = (a) => px * .43 * (1 + .025 * Math.sin(a * 5 + 1) + .018 * Math.sin(a * 9)); g.beginPath(); for (let k = 0; k <= 90; k++) { const a = k / 90 * Math.PI * 2; g.lineTo(px / 2 + Math.cos(a) * R(a), px / 2 + Math.sin(a) * R(a)); } g.closePath(); g.fillStyle = '#7f98bd'; g.fill();
  g.save(); g.clip(); const s = px * .92; g.drawImage(i, (px - s) / 2, (px - s) / 2 + px * .02, s, s); g.restore(); return cv.toDataURL('image/png');
}"""


def png(data_url):
    from PIL import Image
    return Image.open(io.BytesIO(base64.b64decode(data_url.split(',', 1)[1])))


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--out', default=str(G.ROOT / 'assets' / 'share')); ap.add_argument('--face', default='dog'); a = ap.parse_args()
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True); srv, base = G.serve(); W, H = 1200, 630
    from PIL import Image
    with sync_playwright() as p:
        br = p.chromium.launch(headless=True, args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'])
        try:
            ctx = br.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2); pg = ctx.new_page()
            pg.goto(base + 'index.html?q=high&nosw=1&rm=1&plan=full&at=sweep&look=wash'); pg.wait_for_selector('#loading', state='detached', timeout=40000); time.sleep(1.0)
            pg.evaluate(STAGE); time.sleep(1.5); bg = 'data:image/png;base64,' + base64.b64encode(pg.screenshot()).decode()
            og = png(pg.evaluate(COMPOSE, {'W': W, 'H': H, 'bg': bg, 'title': TITLE, 'tag': TAG})).convert('RGB'); og.save(out / 'og.jpg', quality=86, optimize=True, progressive=True)
            big = png(pg.evaluate(ICON, {'px': 512, 'kind': a.face})).convert('RGB')
            for name, px in [('icon-512.png', 512), ('icon-192.png', 192), ('apple-touch-icon.png', 180), ('icon-48.png', 48)]:
                im = big if px == 512 else big.resize((px, px), Image.LANCZOS)
                im.quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(out / name, optimize=True)
            ctx.close()
        finally:
            br.close(); srv.shutdown()
    for f in sorted(out.iterdir()): print(f.name, Image.open(f).size, f'{f.stat().st_size / 1024:.1f}KB')


if __name__ == '__main__':
    main()
