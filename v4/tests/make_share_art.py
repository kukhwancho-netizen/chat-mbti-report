#!/usr/bin/env python3
"""링크 미리보기 그림과 아이콘을 게임의 동물과 밝은 장터로 그려 v4/assets/share/ 에 넣는다.

- 바깥 그림·글꼴·캐릭터를 쓰지 않는다. 게임을 열어 그 장면과 동물을 그대로 그리고, 글씨는 게임에 든 둥근 글꼴로 쓴다.
- 만드는 것: og.jpg(1200x630), icon-512.png, icon-192.png, apple-touch-icon.png(180), icon-48.png
쓰는 법:  lockf -k ~/.kingdom/mbti.lock lockf -k ~/.kingdom/heavy.lock python3 v4/tests/make_share_art.py [--out 폴더] [--face rabbit:white]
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

# 동물 여럿을 나란히 세워 투명한 바탕에 그린다(앞을 보고 선 모습)
ANIMALS = """async ({ W, H, who, fov, look, back }) => {
  const { THREE } = await import('./game/kit.js'), { makeHero } = await import('./game/animals.js');
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(W, H, false); r.outputColorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, W / H, .1, 40), sun = new THREE.DirectionalLight(0xfff4e0, 1.5); sun.position.set(1.5, 3, 4); sc.add(new THREE.HemisphereLight(0xffffff, 0xf0d8c0, 1.25), sun);
  const made = [];
  try {
    for (const [kind, color, x, z, turn, s] of who) { const h = makeHero(kind, color, { style: { pack: false } }); h.root.position.set(x, 0, z); h.root.rotation.y = turn || 0; if (s) h.root.scale.multiplyScalar(s); sc.add(h.root); h.update(0, 0, true); made.push(h); }
    sc.updateMatrixWorld(true); cam.position.set(look[0] + .4, look[1] + .35, look[2] + back); cam.lookAt(look[0], look[1], look[2]); cam.updateMatrixWorld(true); r.render(sc, cam);
    // 발밑 그림자를 그릴 자리(화면 좌표)
    const at = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam); return [(v.x * .5 + .5) * W, (-v.y * .5 + .5) * H]; };
    const feet = who.map(([, , x, z, , s]) => { const a = at(x, 0, z), b = at(x + .5 * (s || 1), 0, z); return [a[0], a[1], b[0] - a[0]]; });
    return { url: cv.toDataURL('image/png'), feet };
  } finally { made.forEach((h) => h.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); })); r.dispose(); r.forceContextLoss(); }
}"""

# 얼굴 하나를 크게(아이콘)
FACE = """async ({ px, kind, color }) => {
  const { THREE } = await import('./game/kit.js'), { makeHero } = await import('./game/animals.js');
  const cv = document.createElement('canvas'); cv.width = cv.height = px;
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(px, px, false); r.outputColorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(17, 1, .1, 20), sun = new THREE.DirectionalLight(0xfff4e0, 1.5); sun.position.set(1.5, 3, 4); sc.add(new THREE.HemisphereLight(0xffffff, 0xf0d8c0, 1.25), sun);
  const h = makeHero(kind, color, { style: { pack: false } });
  // 귀 끝까지 머리 전체가 들어오게 머리를 감싼 상자에 맞춰 물러선다
  try { sc.add(h.root); h.update(0, 0, true); h.root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(h.head), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), d = Math.max(s.x, s.y) / 2 * 1.1 / Math.tan(Math.PI * 17 / 360) + s.z / 2; cam.position.set(c.x + d * .07, c.y + d * .04, c.z + d); cam.lookAt(c); r.render(sc, cam); return cv.toDataURL('image/png'); }
  finally { h.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); r.dispose(); r.forceContextLoss(); }
}"""

# 미리보기 그림: 장터 바탕 위에 동물과 게임 이름. 가운데 정사각형만 잘려 보여도 이름과 동물이 남게 가운데에 모은다
COMPOSE = """async ({ W, H, bg, animals, feet, title, tag }) => {
  const load = (u) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
  await document.fonts.load('80px "Look Round"', title);
  const [b, a] = await Promise.all([load(bg), load(animals)]), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), INK = '#3a2a26', F = '"Look Round","Apple SD Gothic Neo",sans-serif';
  g.drawImage(b, 0, 0, W, H);
  const sky = g.createLinearGradient(0, 0, 0, H * .42); sky.addColorStop(0, 'rgba(255,250,236,.4)'); sky.addColorStop(1, 'rgba(255,250,236,0)'); g.fillStyle = sky; g.fillRect(0, 0, W, H * .42);
  g.fillStyle = 'rgba(70,44,20,.2)'; for (const [x, y, w] of feet) { g.beginPath(); g.ellipse(x, y + 4, w * 1.05, w * .3, 0, 0, 7); g.fill(); }
  g.drawImage(a, 0, 0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.font = `76px ${F}`; g.lineWidth = 20; g.strokeStyle = INK; g.strokeText(title, W / 2, 96); g.fillStyle = '#fff'; g.fillText(title, W / 2, 96);
  g.font = `34px ${F}`; const tw = g.measureText(tag).width + 56, x = W / 2 - tw / 2, y = 150, h = 56, rr = 28;
  g.beginPath(); g.moveTo(x + rr, y); g.arcTo(x + tw, y, x + tw, y + h, rr); g.arcTo(x + tw, y + h, x, y + h, rr); g.arcTo(x, y + h, x, y, rr); g.arcTo(x, y, x + tw, y, rr); g.closePath(); g.fillStyle = '#fff6e2'; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke();
  g.fillStyle = INK; g.fillText(tag, W / 2, y + h / 2 + 2);
  return cv.toDataURL('image/png');
}"""

# 아이콘: 따뜻한 바탕 위에 얼굴 하나. 가장자리가 둥글게 잘려도 얼굴이 남게 가운데 80% 안에 둔다
ICON = """async ({ px, face }) => {
  const i = await new Promise((res, rej) => { const m = new Image(); m.onload = () => res(m); m.onerror = rej; m.src = face; });
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const g = cv.getContext('2d'), bg = g.createLinearGradient(0, 0, 0, px); bg.addColorStop(0, '#ffdfa8'); bg.addColorStop(1, '#f7b98a'); g.fillStyle = bg; g.fillRect(0, 0, px, px);
  g.fillStyle = 'rgba(255,246,226,.55)'; g.beginPath(); g.arc(px / 2, px * .52, px * .37, 0, 7); g.fill();
  // 얼굴은 둥근 바탕 안에만 그린다(아래에서 잘린 몸이 둥글게 마무리된다)
  g.save(); g.beginPath(); g.arc(px / 2, px * .52, px * .37, 0, 7); g.clip(); const s = px * .78; g.drawImage(i, (px - s) / 2, (px - s) / 2 + px * .01, s, s); g.restore(); return cv.toDataURL('image/png');
}"""


def png(data_url):
    from PIL import Image
    return Image.open(io.BytesIO(base64.b64decode(data_url.split(',', 1)[1])))


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--out', default=str(G.ROOT / 'assets' / 'share')); ap.add_argument('--face', default='dog:blue'); ap.add_argument('--keep'); a = ap.parse_args()
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True); srv, base = G.serve(); W, H = 1200, 630
    from PIL import Image
    with sync_playwright() as p:
        br = p.chromium.launch(headless=True, args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'])
        try:
            ctx = br.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1); pg = ctx.new_page()
            pg.goto(base + 'index.html?q=high&nosw=1&rm=1&plan=short&at=journey'); pg.wait_for_selector('#loading', state='detached', timeout=40000); pg.wait_for_selector('.tgt', timeout=60000); time.sleep(2.0)
            # 장터만 남긴다: 화면 글과 단추, 주인공과 길동무, 고를 자리의 빛을 감춘다
            pg.evaluate("(() => { for (const id of ['ui', 'grain', 'fade']) document.getElementById(id).style.display = 'none'; const s = __app.stage; s.player.root.visible = false; s.companions.forEach((c) => { c.root.visible = false; }); s.markers.forEach((m) => { m.g.visible = false; m.k = -1; m.state = 'faded'; }); })()"); time.sleep(.8)
            bg = 'data:image/png;base64,' + base64.b64encode(pg.screenshot()).decode()
            # 동물 넷은 아래쪽 가운데에 서고(발이 그림 아래 가장자리 가까이), 이름은 위쪽 하늘에 둔다. 가운데 정사각형만 남아도 이름과 가운데 둘은 온전하다
            who = [['tiger', 'yellow', -1.3, -.2, .3, .95], ['rabbit', 'white', -.43, .2, .1, 1], ['horse', 'red', .45, .15, -.12, 1], ['dog', 'blue', 1.3, -.25, -.32, .95]]
            shot = pg.evaluate(ANIMALS, {'W': W, 'H': H, 'who': who, 'fov': 24, 'look': [0, 1.44, 0], 'back': 7.6}); animals = shot['url']
            og = png(pg.evaluate(COMPOSE, {'W': W, 'H': H, 'bg': bg, 'animals': animals, 'feet': shot['feet'], 'title': TITLE, 'tag': TAG})).convert('RGB')
            og.save(out / 'og.jpg', quality=86, optimize=True, progressive=True)
            if a.keep: png(bg).save(Path(a.keep) / 'bg.png'); png(animals).save(Path(a.keep) / 'animals.png')
            kind, color = a.face.split(':'); face = pg.evaluate(FACE, {'px': 640, 'kind': kind, 'color': color})
            big = png(pg.evaluate(ICON, {'px': 512, 'face': face})).convert('RGB')
            for name, px in [('icon-512.png', 512), ('icon-192.png', 192), ('apple-touch-icon.png', 180), ('icon-48.png', 48)]:
                im = big if px == 512 else big.resize((px, px), Image.LANCZOS)
                im.quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(out / name, optimize=True)
            ctx.close()
        finally:
            br.close(); srv.shutdown()
    for f in sorted(out.iterdir()): print(f.name, Image.open(f).size, f'{f.stat().st_size / 1024:.1f}KB')


if __name__ == '__main__':
    main()
