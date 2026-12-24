// 글꼴 파일이 라이선스(SIL OFL 1.1)의 「예약된 글꼴 이름」을 쓰지 않는지, 라이선스 글이 그대로인지, ASSETS.md의 해시가 실제 파일과 맞는지 본다.
// 실행: node --test v4/tests/fonts.test.mjs      이름 표 보기: node v4/tests/font_names.mjs <파일.woff2>
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fontNames, reservedNames, NAME_IDS, openWoff2 } from './font_names.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), dir = join(root, 'assets/fonts');
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
const flat = (s) => String(s).toLowerCase().replace(/[^a-z0-9가-힣]/g, '');
/** 예약된 이름이 남은 곳을 글로 돌려준다(없으면 빈 목록). */
export function checkFonts() {
  const bad = [], files = readdirSync(dir), reserved = [...new Set(files.filter((f) => /^OFL-.*\.txt$/.test(f)).flatMap((f) => reservedNames(readFileSync(join(dir, f), 'utf8'))))];
  const hit = (text) => reserved.find((r) => flat(text).includes(flat(r)));
  for (const f of files.filter((x) => x.endsWith('.woff2'))) {
    const h = hit(f.replace(/\.woff2$/, '')); if (h) bad.push(`${f}: 파일 이름에 예약된 이름 「${h}」`);
    for (const n of fontNames(readFileSync(join(dir, f)))) { if (!NAME_IDS.includes(n.id)) continue; const k = hit(n.text); if (k) bad.push(`${f}: 이름 표 ${n.id}번 「${n.text}」에 예약된 이름 「${k}」`); }
  }
  // 화면 꾸밈에서 이 파일들에 붙인 이름(@font-face의 font-family)
  for (const css of ['game/app.css', 'game/look.css', 'game/dev.html']) {
    if (!existsSync(join(root, css))) continue;
    for (const m of readFileSync(join(root, css), 'utf8').matchAll(/@font-face\s*\{[^}]*font-family:\s*["']?([^;"']+)["']?/g)) { const k = hit(m[1]); if (k) bad.push(`${css}: @font-face 이름 「${m[1]}」에 예약된 이름 「${k}」`); }
  }
  return bad;
}

test('라이선스 글에 예약된 글꼴 이름이 적힌 것을 읽어 낸다', () => {
  assert.ok(reservedNames(readFileSync(join(dir, 'OFL-NanumMyeongjo.txt'), 'utf8')).includes('NanumMyeongjo'));
  assert.deepEqual(reservedNames(readFileSync(join(dir, 'OFL-NotoSerifKR.txt'), 'utf8')), ['Source']);
  assert.deepEqual(reservedNames(readFileSync(join(dir, 'OFL-Jua.txt'), 'utf8')), []);
});
test('글자를 덜어 낸 글꼴 파일은 파일 이름·글꼴 이름·화면 꾸밈의 이름에 예약된 이름을 쓰지 않는다', () => {
  assert.deepEqual(checkFonts(), []);
});
test('글꼴 파일마다 저작권 줄이나 라이선스 안내가 남아 있다', () => {
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.woff2'))) {
    const names = fontNames(readFileSync(join(dir, f))), has = (id) => names.some((n) => n.id === id && n.text.trim());
    assert.ok(has(13) || has(0), `${f}: 저작권(0)도 라이선스(13)도 없다`);
  }
});
test('라이선스 글 파일은 받은 그대로다', () => {
  const want = { 'assets/fonts/OFL-NanumMyeongjo.txt': '8eb1c1019fe7fe6d0b6e7d7bbbba1d9cbdd969d8c5f26455708f6cfb8a77284c', 'assets/fonts/OFL-Jua.txt': '44a7c6e4c5572392ae122d3b1d8c6ba6fd640a7797e675384585d947f2773e3c', 'assets/fonts/OFL-NotoSerifKR.txt': '8ff77f057d7e0b8ff7630eee29361d5af0fa16b6b7708d6ec266af93cb9bc59f', 'vendor/three-LICENSE.txt': '4c40a1ef62450b857c3b2aaf294936304cd552d965fbcd9d32d4c5bcf4ba4454' };
  for (const [f, h] of Object.entries(want)) assert.equal(sha(join(root, f)), h, `${f}가 바뀌었다`);
});
test('ASSETS.md에 적은 해시가 실제 파일과 같고, 실어 둔 글꼴은 모두 적혀 있다', () => {
  const md = readFileSync(join(root, 'ASSETS.md'), 'utf8'), rows = [...md.matchAll(/^\| `([^`]+)` \|.*\| `([0-9a-f]{64})` \|\s*$/gm)].map((m) => [m[1], m[2]]);
  assert.ok(rows.length >= 5, '표를 읽지 못했다');
  for (const [f, h] of rows) { assert.ok(existsSync(join(root, f)), `ASSETS.md에 적힌 파일이 없다: ${f}`); assert.equal(sha(join(root, f)), h, `${f}의 해시가 ASSETS.md와 다르다`); }
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.woff2'))) assert.ok(rows.some(([p]) => p === `assets/fonts/${f}`), `ASSETS.md에 없는 글꼴: ${f}`);
});
test('옛 글꼴 파일 이름과 옛 화면 이름을 부르는 곳이 남지 않았다', () => {
  const walk = (d) => readdirSync(join(root, d), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]);
  const left = ['index.html', 'look.html', 'sw.js', ...walk('game'), ...walk('engine')].filter((f) => /\.(js|css|html)$/.test(f)).filter((f) => /Nanum Myeongjo Sub|NanumMyeongjo-(Regular|Bold)\.sub/.test(readFileSync(join(root, f), 'utf8')));
  assert.deepEqual(left, []);
});

test('woff2 파일은 브라우저가 풀 수 있는 꼴이다: 머리말의 길이가 실제 길이와 같고 4의 배수다', () => {
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.woff2'))) {
    const b = readFileSync(join(dir, f)); assert.equal(b.readUInt32BE(8), b.length, `${f}: 머리말에 적힌 길이가 실제와 다르다`); assert.equal(b.length % 4, 0, `${f}: 길이가 4의 배수가 아니다(브라우저가 글꼴을 버린다)`);
    const o = openWoff2(b); assert.ok(o.tables.some((t) => t.tag === 'glyf' || t.tag === 'CFF ') && o.tables.some((t) => t.tag === 'cmap'), `${f}: 글자 표가 없다`);
  }
});
