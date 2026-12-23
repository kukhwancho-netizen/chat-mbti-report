// 링크 미리보기·아이콘·매니페스트가 빠짐없이 있고, 크기와 주소가 맞는지 본다.
// 실행: node --test v4/tests/share_meta.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE, OG_IMAGE, stampMeta } from './share_meta.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const head = html.slice(0, html.indexOf('</head>'));
const meta = (k) => { const m = head.match(new RegExp(`<meta (?:name|property)="${k}" content="([^"]*)"`)); return m ? m[1] : null; };
const link = (rel, extra = '') => { const m = head.match(new RegExp(`<link rel="${rel}"${extra}[^>]* href="([^"]*)"`)); return m ? m[1] : null; };
const listed = new Set([...readFileSync(join(root, 'sw.js'), 'utf8').match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]));

// 그림 크기: PNG는 머리 덩이에서, JPEG는 틀 표식(SOF)에서 읽는다
function sizeOf(file) {
  const b = readFileSync(join(root, file));
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  assert.equal(b.readUInt16BE(0), 0xffd8, `${file}: PNG도 JPEG도 아니다`);
  for (let i = 2; i < b.length;) { const mark = b[i + 1], len = b.readUInt16BE(i + 2); if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + len; }
  throw new Error(`${file}: 크기를 읽지 못했다`);
}

test('미리보기 표: 이름·설명·그림·주소·카드 꼴이 모두 있다', () => {
  for (const k of ['description', 'og:type', 'og:title', 'og:description', 'og:url', 'og:image', 'og:image:width', 'og:image:height', 'og:image:alt', 'twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) assert.ok(meta(k), `${k}가 없다`);
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.equal(meta('og:title'), '나를 찾아가는 여행');
});

test('절대 주소는 share_meta.mjs의 BASE에서 찍힌 그대로다', () => {
  const { same, missing } = stampMeta(html);
  assert.deepEqual(missing, []); assert.ok(same, 'index.html의 미리보기 주소가 BASE와 다르다. node v4/tests/share_meta.mjs --write 를 돌린다');
  assert.match(BASE, /^https:\/\/[^?#]+\/$/, 'BASE는 https로 시작하고 빗금으로 끝나며 물음표·#이 없다');
  assert.equal(meta('og:url'), BASE); assert.equal(link('canonical'), BASE);
  assert.equal(meta('og:image'), BASE + OG_IMAGE); assert.equal(meta('twitter:image'), BASE + OG_IMAGE);
});

test('미리보기 그림은 1200x630이고 너무 무겁지 않다', () => {
  assert.ok(existsSync(join(root, OG_IMAGE)), `${OG_IMAGE}가 없다`);
  assert.deepEqual(sizeOf(OG_IMAGE), [1200, 630]); assert.equal(meta('og:image:width'), '1200'); assert.equal(meta('og:image:height'), '630');
  const kb = statSync(join(root, OG_IMAGE)).size / 1024; assert.ok(kb > 20 && kb < 400, `og 그림이 ${kb.toFixed(0)}KB다`);
});

test('아이콘: 파비콘, 홈 화면 아이콘(180), 매니페스트의 192·512', () => {
  const fav = link('icon', ' type="image/png" sizes="48x48"'), touch = link('apple-touch-icon');
  assert.ok(fav && touch && link('manifest'), '아이콘이나 매니페스트 줄이 없다');
  assert.deepEqual(sizeOf(fav), [48, 48]); assert.deepEqual(sizeOf(touch), [180, 180]);
  const m = JSON.parse(readFileSync(join(root, link('manifest')), 'utf8'));
  assert.equal(m.name, '나를 찾아가는 여행'); assert.ok(m.short_name && m.short_name.length <= 12);
  assert.equal(m.start_url, './'); assert.equal(m.scope, './'); assert.equal(m.theme_color, meta('theme-color'));
  assert.equal(m.display, 'browser', '홈 화면에 넣어도 브라우저로 연다(시험하지 않은 전체 화면 방식과 설치 안내는 켜지 않는다)');
  for (const want of ['192x192', '512x512']) { const ic = m.icons.find((i) => i.sizes === want); assert.ok(ic, `${want} 아이콘이 없다`); assert.deepEqual(sizeOf(ic.src), want.split('x').map(Number)); assert.equal(ic.type, 'image/png'); }
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'), '가장자리가 잘려도 되는 아이콘 표시가 없다');
  for (const i of m.icons) assert.ok(!/^(https?:)?\/\//.test(i.src) && !i.src.startsWith('/'), `아이콘 주소가 상대 주소가 아니다: ${i.src}`);
});

test('머리말의 파일 주소는 모두 상대 주소다(하위 경로에서도 열린다)', () => {
  const hrefs = [...head.matchAll(/<(?:link|script)[^>]* (?:href|src)="([^"]+)"/g)].map((m) => m[1]).filter((u) => u !== BASE);
  assert.ok(hrefs.length >= 6); for (const u of hrefs) assert.ok(!/^(https?:)?\/\//.test(u) && !u.startsWith('/'), `상대 주소가 아니다: ${u}`);
  for (const u of hrefs) assert.ok(existsSync(join(root, u)), `없는 파일: ${u}`);
});

test('새 파일은 서비스 워커 저장 목록에 있다', () => {
  for (const f of ['manifest.webmanifest', 'game/phone.css', 'game/phone.js', 'game/share.js', 'game/hash.js', 'game/note.js', 'game/card-front.js', 'engine/persona-cards-note.js', OG_IMAGE, 'assets/share/icon-48.png', 'assets/share/icon-192.png', 'assets/share/icon-512.png', 'assets/share/apple-touch-icon.png']) assert.ok(listed.has(f), `sw.js 저장 목록에 없다: ${f}`);
});

test('미리보기 글: 검사 이름이 없고, 맞힌다거나 진단한다고 하지 않는다', () => {
  const text = [meta('description'), meta('og:description'), meta('twitter:description'), meta('og:title'), meta('og:image:alt')].join(' ');
  assert.ok(!/MBTI|TCI|엠비티아이|성격\s*검사|심리\s*검사|진단|예언|운세|적중|맞힙|궁합/i.test(text), text);
  assert.ok(meta('og:description').length <= 90, 'og 설명이 길다');
});

test('미리 받기 목록은 지금 불러오는 모듈과 같다', async () => {
  const { stampPreload, modules } = await import('./preload_stamp.mjs');
  assert.ok(stampPreload(false).same, 'index.html의 미리 받기 목록이 다르다. node v4/tests/sw_stamp.mjs --write 를 돌린다');
  const { common, gl } = modules();
  assert.equal(common[0], 'vendor/three-0.170.0.module.min.js'); assert.ok(common.includes('game/main.js') && common.includes('game/cards.js') && common.includes('engine/saju.js'));
  assert.ok(!common.includes('game/flat.js') && !common.includes('game/boot.js') && !common.includes('game/stage.js'), '글자 화면, boot.js, 3D 장면 모듈은 곧바로 받는 목록에 없다');
  assert.ok(gl.includes('game/stage.js') && gl.includes('game/intake.js') && gl.includes('game/journey.js') && gl.includes('game/places.js'), '3D 장면 모듈 목록이 비었다');
  assert.equal(head.match(/<meta name="preload-3d" content="([^"]*)"/)[1], gl.join(' '));
  // link로 곧바로 받는 것은 3D 묶음 하나뿐이고, 나머지는 boot.js가 받기 시작한다(기다리는 화면의 꾸밈이 먼저 오게)
  // (boot.js가 글머리에서 부르는 작은 hash.js 하나는 따로 적혀 있다: 주소의 # 뒤를 지우는 일이 한 번 더 기다리지 않게)
  assert.deepEqual([...head.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map((m) => m[1]), ['game/hash.js', common[0]]);
  assert.deepEqual([...readFileSync(join(root, 'game/boot.js'), 'utf8').matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]), ['./hash.js']);
  assert.equal(head.match(/<meta name="preload-main" content="([^"]*)"/)[1], common.slice(1).join(' '));
  const boot = readFileSync(join(root, 'game/boot.js'), 'utf8'); assert.ok(boot.includes("pre('preload-main')") && boot.includes("pre('preload-3d')"), 'boot.js가 미리 받기 목록을 쓰지 않는다');
  for (const f of [...common, ...gl]) assert.ok(listed.has(f), `미리 받는 파일이 서비스 워커 저장 목록에 없다: ${f}`);
});

test('서비스 워커는 받을 때마다 서버에 새 판을 묻는다', () => {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  assert.match(sw, /fetch\(req, \{ cache: 'no-cache' \}\)/, '다시 온 사람이 10분 동안 옛 판을 본다');
  assert.ok(!/cache: 'reload'/.test(sw), '처음 온 사람이 파일을 두 번 받는다');
});

test('보내는 주소를 만드는 곳은 share.js의 shareUrl 하나다', () => {
  const src = readFileSync(join(root, 'game/share.js'), 'utf8'), code = src.replace(/^\s*(\/\/|\*|\/\*\*).*$/gm, '');
  assert.match(src, /export function shareUrl\(app, code = ''\) \{ void app; return code \? `\$\{gameUrl\(\)\}#\$\{code\}` : gameUrl\(\); \}/);
  // 주소를 읽는 곳은 gameUrl 하나(물음표 뒤와 # 뒤를 뗀 첫 화면 주소)이고, # 을 붙이는 곳은 shareUrl 하나다. 주소창은 고쳐 쓰지 않는다
  assert.deepEqual(code.match(/location\.\w+/g), ['location.origin', 'location.pathname']);
  assert.equal(code.match(/#\$\{/g).length, 1); assert.ok(!/history\./.test(code));
  // 보내는 길 둘(게임 주소만, 엽서)이 모두 shareUrl이 돌려준 주소를 sendUrl에 넘긴다. 공유 창에는 제목과 주소만 넘긴다(글을 함께 넘기지 않는다)
  assert.match(code, /export function shareLink\(app\) \{ return sendUrl\(app, shareUrl\(app\), false\); \}/);
  assert.match(code, /sendUrl\(app, shareUrl\(app, code\), true\)/); assert.equal(code.match(/sendUrl\(app, /g).length, 3); // 함수 자신과 부르는 곳 둘
  assert.equal(code.match(/navigator\.share\(\{ title: STORY\.title, url \}\)/g).length, 1); assert.ok(!/navigator\.share\(\{[^}]*text/.test(code));
  // 단추 이름과 「무엇이 담기는지」 안내는 story.js의 STORY.note에 한 번만 적혀 있고, 카드와 풀이는 share.js의 linkText를 가져다 쓴다
  const story = readFileSync(join(root, 'game/story.js'), 'utf8');
  for (const k of ['send', 'sendNote', 'plainLabel', 'plainNote']) {
    const text = story.match(new RegExp(`\\b${k}: '([^']+)'`))[1]; assert.equal(story.split(`'${text}'`).length - 1, 1, `${k} 글이 story.js에 두 번 적혔다`);
    for (const f of ['game/cards.js', 'game/result.js', 'game/share.js', 'game/note.js']) assert.ok(!readFileSync(join(root, f), 'utf8').includes(text), `${f}가 링크 글을 따로 적었다: ${text}`);
  }
  for (const f of ['game/cards.js', 'game/result.js']) assert.ok(/linkText\(app\)/.test(readFileSync(join(root, f), 'utf8')), `${f}가 linkText를 쓰지 않는다`);
  // 엽서를 만들 수 없는 판은 게임 주소만 보낸다: 소금이 없는 판, 「지난 여정」을 보는 화면, 아는 갈래가 없는 판
  assert.match(code, /if \(!P \|\| app\.viewPast \|\| app\.cardSalt == null\) return false;/);
  assert.match(code, /if \(!canNote\(app\) \|\| typeof build !== 'function'\) return shareLink\(app\);/);
});
