// 공개 묶음(make_release.mjs)을 실제로 뽑아 보고, 들어가면 안 되는 것이 없는지와 묶음만으로 도는 꼴인지 본다.
// 실행: node --test v4/tests/release.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, readdirSync, cpSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRelease, checkRelease, ownerMarks } from './make_release.mjs';
import { BASE, OG_IMAGE, baseProblem } from './share_meta.mjs';

const V4 = join(dirname(fileURLToPath(import.meta.url)), '..');
const TMP = mkdtempSync(join(tmpdir(), 'v4rel_'));
test.after(() => rmSync(TMP, { recursive: true, force: true }));
const OUT_BASE = 'https://example.com/some/deep/path/';
const made = await buildRelease({ out: join(TMP, 'a'), base: OUT_BASE, search: 'deny', allowNoOwner: true });
const read = (f, dir = made.out) => readFileSync(join(dir, f), 'utf8');
const copy = (name) => { const d = join(TMP, name); cpSync(made.out, d, { recursive: true }); return d; };
const check = (dir, o = {}) => checkRelease(dir, { base: OUT_BASE, search: 'deny', ...o });

test('묶음에는 게임이 도는 데 필요한 파일만 들어 있다', () => {
  assert.deepEqual(readdirSync(made.out).sort(), ['assets', 'engine', 'game', 'index.html', 'manifest.webmanifest', 'sw.js', 'vendor']);
  for (const f of made.files) assert.ok(!/\.(md|map|py|mjs)$/.test(f) && !/(^|\/)(docs|tests)\//.test(f) && !/(^|\/)(look\.html|look\.css|look-demo\.js|dev\.html)$/.test(f), `들어가면 안 되는 파일: ${f}`);
  for (const f of ['vendor/three-LICENSE.txt', 'assets/fonts/OFL-GowunDodum.txt', 'assets/fonts/OFL-NotoSerifKR.txt']) assert.equal(read(f), readFileSync(join(V4, f), 'utf8'), `라이선스 글이 그대로 들어 있어야 한다: ${f}`);
  for (const f of ['game/owner.js', 'game/credits.js', 'game/renew.js', 'game/boot.js', 'game/main.js', 'engine/saju.js', 'vendor/three-0.170.0.module.min.js', OG_IMAGE]) assert.ok(made.files.includes(f), `빠진 파일: ${f}`);
  assert.ok(made.files.length > 60 && made.files.length < 200, `파일 수가 이상하다: ${made.files.length}`);
});

test('묶음 안에서 부르는 파일은 모두 묶음 안에 있고, 모두 상대 주소다', () => {
  const miss = [];
  for (const f of made.files.filter((x) => x.endsWith('.js') && !x.startsWith('vendor/'))) {
    const src = read(f);
    for (const m of [...src.matchAll(/^\s*(?:import|export)\b[^;'"`]*?\bfrom\s*['"]([^'"\n]+)['"]/gm), ...src.matchAll(/^\s*import\s*['"]([^'"\n]+)['"]/gm), ...src.matchAll(/\bimport\(\s*['"]([^'"\n]+)['"]\s*\)/g)]) {
      assert.match(m[1], /^\.{1,2}\//, `${f}: 상대 주소가 아닌 불러오기 ${m[1]}`);
      const to = normalize(join(dirname(f), m[1])).replace(/\\/g, '/'); if (!made.files.includes(to)) miss.push(`${f} → ${to}`);
    }
    assert.ok(!/\bimport\(\s*[^'"\s)]/.test(src), `${f}: 이름을 이어 붙여 불러오면 묶음에서 빠질 수 있다`);
  }
  const html = read('index.html');
  for (const m of html.matchAll(/(?:src|href)="([^"]*)"/g)) { if (/^https?:/.test(m[1])) { assert.ok(m[1].startsWith(OUT_BASE), `바깥 주소: ${m[1]}`); continue; } assert.ok(!m[1].startsWith('/'), `절대 경로: ${m[1]}`); if (!made.files.includes(m[1])) miss.push(`index.html → ${m[1]}`); }
  for (const k of ['preload-main', 'preload-3d']) for (const f of html.match(new RegExp(`<meta name="${k}" content="([^"]*)"`))[1].split(' ')) if (!made.files.includes(f)) miss.push(`${k} → ${f}`);
  for (const f of made.files.filter((x) => x.endsWith('.css'))) for (const m of read(f).matchAll(/url\(["']?([^"')]+)["']?\)/g)) { if (m[1].startsWith('data:')) continue; const to = normalize(join(dirname(f), m[1])).replace(/\\/g, '/'); if (!made.files.includes(to)) miss.push(`${f} → ${to}`); }
  assert.deepEqual(miss, []);
  // 서비스 워커와 매니페스트를 부르는 곳도 상대 주소다
  assert.match(read('game/main.js') + read('game/renew.js'), /register\('sw\.js'\)/);
  const mf = JSON.parse(read('manifest.webmanifest')); assert.equal(mf.start_url, './'); assert.equal(mf.scope, './');
});

test('주소가 박힌 곳은 --base 하나로 찍힌다', async () => {
  const html = read('index.html');
  assert.ok(html.includes(`<link rel="canonical" href="${OUT_BASE}">`) && html.includes(`<meta property="og:url" content="${OUT_BASE}">`));
  assert.ok(html.includes(`<meta property="og:image" content="${OUT_BASE}${OG_IMAGE}">`) && html.includes(`<meta name="twitter:image" content="${OUT_BASE}${OG_IMAGE}">`));
  assert.ok(!made.files.filter((f) => /\.(html|js|css|webmanifest)$/.test(f)).some((f) => read(f).includes(new URL(BASE).hostname)), '저장소에 적힌 주소가 묶음에 남았다');
  // 매니페스트의 시작 주소와 범위를 올릴 경로로 박을 수도 있다
  const abs = await buildRelease({ out: join(TMP, 'abs'), base: OUT_BASE, search: 'allow', manifestAbs: true, allowNoOwner: true });
  const mf = JSON.parse(read('manifest.webmanifest', abs.out)); assert.equal(mf.start_url, '/some/deep/path/'); assert.equal(mf.scope, '/some/deep/path/');
  assert.deepEqual(checkRelease(abs.out, { base: OUT_BASE, search: 'allow' }), []);
  // 지금 저장소의 주소로도 뽑힌다(그 주소 안의 계정 이름은 주소로만 남는다)
  const here = await buildRelease({ out: join(TMP, 'here'), base: BASE, search: 'deny', allowNoOwner: true });
  assert.deepEqual(checkRelease(here.out, { base: BASE, search: 'deny' }), []);
  assert.notDeepEqual(checkRelease(here.out, { base: OUT_BASE, search: 'deny' }), [], '다른 주소로 검사하면 걸려야 한다');
  for (const b of ['http://example.com/a/', 'https://example.com/a', 'https://example.com/a/?x=1', 'https://example.com/a/#x', 'https://me:pw@example.com/a/', 'example.com/a/', '', "https://example.com/v4/$'/", 'https://example.com/v4/$&/', 'https://https//example.com/v4/', 'https://example.com//v4/', 'https://example.com/a b/', 'https://example.com/"x/', 'https://nodots/v4/', 'https://example.com/../v4/']) assert.ok(baseProblem(b), `받으면 안 되는 주소: ${b}`);
  assert.equal(baseProblem('https://example.com/'), ''); assert.equal(baseProblem('http://127.0.0.1:8080/v4/'), '');
});

test('검색에 나오게 할지는 고르게 되어 있고, 고르지 않으면 뽑지 않는다', async () => {
  assert.ok(read('index.html').includes('<meta name="robots" content="noindex,nofollow,noarchive">'));
  assert.ok(!readFileSync(join(V4, 'index.html'), 'utf8').includes('name="robots"'), '저장소의 index.html에는 검색 표시를 미리 박아 두지 않는다');
  await assert.rejects(buildRelease({ out: join(TMP, 'none'), base: OUT_BASE, allowNoOwner: true }), /--search/);
  const open = await buildRelease({ out: join(TMP, 'open'), base: 'https://example.com/', search: 'allow', robotsTxt: 'allow', allowNoOwner: true });
  assert.ok(!read('index.html', open.out).includes('name="robots"')); assert.equal(read('robots.txt', open.out), 'User-agent: *\nAllow: /\n');
  assert.deepEqual(checkRelease(open.out, { base: 'https://example.com/', search: 'allow' }), []);
  assert.notDeepEqual(checkRelease(open.out, { base: 'https://example.com/', search: 'deny' }), []);
});

test('권리 표시에 찍을 이름이 비어 있으면 알리고 멈춘다(지어내지 않는다)', async () => {
  const { OWNER, ownerLine } = await import('../game/owner.js');
  if (!OWNER.name) { assert.equal(ownerLine(), ''); await assert.rejects(buildRelease({ out: join(TMP, 'noname'), base: OUT_BASE, search: 'deny' }), /owner\.js/); assert.ok(!existsSync(join(TMP, 'noname')), '멈췄는데 폴더를 만들었다'); }
  else assert.match(ownerLine(), /^© \d{4} \S/);
  await assert.rejects(buildRelease({ out: made.out, base: OUT_BASE, search: 'deny', allowNoOwner: true }), /비어 있지 않다/); // 있는 폴더를 덮어쓰지 않는다
});

test('뽑은 묶음에 소유자를 가리키는 글자열, 안쪽 말, 집 폴더 경로, 메일, 비밀값, 지도 파일이 없다', () => {
  assert.deepEqual(check(made.out), []);
  assert.ok(ownerMarks().length >= 1, '이 기기에서 소유자를 가리키는 글자열을 하나도 알아내지 못했다(검사가 빈 채로 통과한다)');
});

test('검사는 빈 통과가 아니다: 넣으면 안 되는 것을 넣으면 걸린다', () => {
  const mark = ownerMarks()[0], add = (dir, f, text) => writeFileSync(join(dir, f), readFileSync(join(dir, f), 'utf8') + text);
  const cases = [
    ['소유자 글자열', (d) => add(d, 'game/story.js', `\n// by ${mark}\n`), /소유자를 가리키는/],
    ['소유자 글자열(대소문자 바꿈)', (d) => add(d, 'game/app.css', `\n/* ${mark.toUpperCase()} */\n`), /소유자를 가리키는/],
    ['안쪽 말', (d) => add(d, 'engine/saju.js', '\n// 총괄 확인\n'), /안쪽 말/],
    ['집 폴더 경로', (d) => add(d, 'game/ui.js', "\n// see /Users/someone/work\n"), /집 폴더 경로/],
    ['메일', (d) => add(d, 'index.html', '\n<!-- someone@example.org -->\n'), /메일 주소/],
    ['비밀값', (d) => add(d, 'game/kit.js', "\nconst token = 'abcdefghijklmnop1234';\n"), /비밀값/],
    ['지도 파일', (d) => writeFileSync(join(d, 'game/main.js.map'), '{}'), /지도 파일|안쪽 문서/],
    ['지도 표시', (d) => add(d, 'game/main.js', '\n//# sourceMappingURL=main.js.map\n'), /sourceMappingURL/],
    ['안쪽 문서', (d) => writeFileSync(join(d, 'SPEC.md'), '# x'), /들어가면 안 되는 자리|안쪽 문서/],
    ['시험 폴더', (d) => { mkdirSync(join(d, 'tests')); writeFileSync(join(d, 'tests/a.py'), ''); }, /들어가면 안 되는 자리/],
    ['바깥 주소', (d) => add(d, 'game/app.css', '\n@import url(https://fonts.example.net/a.css);\n'), /바깥 주소|절대 주소/],
    ['닮은 외부 주소', (d) => add(d, 'game/main.js', '\n// https://veside.us.evil.test/\n'), /바깥 주소/],
    ['암호화 없는 외부 주소', (d) => add(d, 'game/main.js', '\n// http://veside.us/\n'), /바깥 주소/],
    ['절대 경로', (d) => add(d, 'index.html', '\n<script src="/game/x.js"></script>\n'), /절대 주소로 부르는/],
    ['목록 밖 파일', (d) => writeFileSync(join(d, 'game/extra.js'), 'export {};\n'), /sw\.js 목록에 없다/],
    ['내용이 바뀐 파일', (d) => add(d, 'game/story.js', '\n// 고침\n'), /판 이름/],
    ['윈도 경로', (d) => add(d, 'game/ui.js', '\n// C:\\\\Users\\\\me\\\\work  D:/Users/me\n'), /집 폴더 경로/],
    ['리눅스 집 폴더', (d) => add(d, 'game/ui.js', "\n// built in /home/worker\n"), /집 폴더 경로/],
    ['물결 경로', (d) => add(d, 'game/ui.js', "\nconst p = '~/.config/x';\n"), /집 폴더 경로/],
    ['그림 속의 경로', (d) => writeFileSync(join(d, 'assets/share/og.jpg'), Buffer.concat([readFileSync(join(d, 'assets/share/og.jpg')), Buffer.from('/Users/someone/Pictures/og.psd')])), /집 폴더 경로/],
    ['그림 속의 소유자 글자열', (d) => writeFileSync(join(d, 'assets/share/og.jpg'), Buffer.concat([readFileSync(join(d, 'assets/share/og.jpg')), Buffer.from('Author\0' + mark)])), /소유자를 가리키는/],
    ['그림 속의 소유자 글자열(두 바이트 글자)', (d) => writeFileSync(join(d, 'assets/share/og.jpg'), Buffer.concat([readFileSync(join(d, 'assets/share/og.jpg')), Buffer.from(mark, 'utf16le')])), /소유자를 가리키는/],
    ['짧은 한글 이름(환경값으로 준 것)', (d) => add(d, 'game/story.js', '\n// 가나다\n'), /소유자를 가리키는/, ['가나다']],
    ['이름이 든 열쇠 값', (d) => add(d, 'game/kit.js', '\nconst cfg = { "accessToken": "abcdEFGH1234ijklMNOP" };\n'), /비밀값/],
    ['서명 토큰', (d) => add(d, 'game/kit.js', "\nconst j = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcDEF123456ghi';\n"), /비밀값/],
    ['base와 닮은 바깥 주소', (d) => add(d, 'game/app.css', '\n/* https://example.com.evil.test/some/deep/path/ */\n'), /바깥 주소/],
    ['작은따옴표 절대 경로', (d) => add(d, 'index.html', "\n<img src='/x.png'>\n"), /절대 주소로 부르는/],
    ['소스 이름 표시', (d) => add(d, 'game/main.js', '\n//# sourceURL=main.js\n'), /sourceURL/],
    ['모르는 종류의 파일', (d) => writeFileSync(join(d, 'game/notes.docx'), 'x'), /들 수 없는 종류/],
    ['비밀값 파일', (d) => writeFileSync(join(d, 'game/prod.env'), 'A=1'), /안쪽 문서|들 수 없는/],
    ['목록에서 위로 올라가는 이름', (d) => writeFileSync(join(d, 'sw.js'), readFileSync(join(d, 'sw.js'), 'utf8').replace("'index.html',", "'index.html', '../x.js',")), /파일 이름 꼴이 아니다/],
    ['보안 규칙 늦춤', (d) => writeFileSync(join(d, 'index.html'), readFileSync(join(d, 'index.html'), 'utf8').replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")), /보안 규칙/],
  ];
  cases.forEach(([name, spoil, re, more], i) => { const d = copy('bad' + i); spoil(d); const bad = check(d, more ? { marks: [...ownerMarks(), ...more] } : {}); assert.ok(bad.some((b) => re.test(b)), `${name}: 걸리지 않았다 (${bad.slice(0, 3).join(' | ')})`); });
});

test('권리 줄의 이름은 owner.js 한 곳에서만 읽는다', () => {
  const uses = readdirSync(join(V4, 'game')).filter((f) => f.endsWith('.js') && /from '\.\/owner\.js'|import\('\.\/owner\.js'\)/.test(readFileSync(join(V4, 'game', f), 'utf8'))).sort();
  assert.deepEqual(uses, ['analytics.js', 'boot.js', 'cards.js', 'credits.js', 'note.js', 'result.js']);
  for (const f of readdirSync(join(V4, 'game')).filter((x) => /\.(js|css|html)$/.test(x) && x !== 'owner.js')) assert.ok(!/©|Copyright\s+(?:\(c\)\s*)?20\d\d/i.test(readFileSync(join(V4, 'game', f), 'utf8').replace(/© 20\d\d(?:-20\d\d)? (?:Adobe|The Gowun Dodum Project Authors|three\.js authors)/g, '')), `${f}: 권리 줄을 따로 적어 두었다`);
  assert.ok(!/©/.test(readFileSync(join(V4, 'index.html'), 'utf8')), 'index.html에 권리 줄을 박아 두지 않는다(owner.js에서 읽어 찍는다)');
});

test('「만든 것들」이 펼쳐 보이는 글은 게임과 함께 실은 라이선스 글 파일뿐이다', () => {
  const src = readFileSync(join(V4, 'game/credits.js'), 'utf8'), sw = readFileSync(join(V4, 'sw.js'), 'utf8');
  const files = [...src.matchAll(/'((?:vendor|assets)\/[^']+)'\],?$/gm)].map((m) => m[1]);
  assert.deepEqual(files, ['vendor/three-LICENSE.txt', 'assets/fonts/OFL-GowunDodum.txt', 'assets/fonts/OFL-NotoSerifKR.txt']);
  for (const f of files) { assert.match(f, /^(vendor|assets\/fonts)\/[A-Za-z0-9.-]+\.txt$/); assert.ok(existsSync(join(V4, f)) && sw.includes(`'${f}'`), `${f}: 파일이 없거나 서비스 워커 목록에 없다`); }
  // 끼워 넣는 창의 주소를 정하는 곳은 한 줄이고, 그 값은 위 목록에서 온 data-file뿐이다. 바깥 주소나 주소에서 온 글자가 들어갈 길이 없다
  assert.equal(src.match(/setAttribute\('src'/g).length, 1); assert.ok(src.includes("f.setAttribute('src', d.dataset.file)") && src.includes('data-file="${esc(file)}"'));
  assert.ok(!/\.src\s*=|srcdoc|location|https?:\/\/|fetch\(/.test(src.replace(/^\s*\/\/.*$/gm, '')), 'credits.js: 다른 주소를 부르거나 창의 주소를 건드린다');
  // 화면에 넣는 글(innerHTML)은 두 곳이고, 글 틀에 끼우는 값은 모두 esc()를 거친다
  assert.equal(src.match(/\.innerHTML\s*=/g).length, 2); for (const m of src.matchAll(/\$\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g)) assert.ok(/^\s*(esc\(|line \? `|cls \? |C\.items\.map\(|f$)/.test(m[1]), /* f: where()가 짓는 글의 파일 이름. 화면에 넣을 때 esc(C.where(file))로 감싼다 */ `credits.js: esc를 거치지 않고 끼우는 값: ${m[1].slice(0, 50)}`);
  assert.match(src, /export const CREDITS = Object\.freeze\(\{/); assert.match(src, /items: Object\.freeze\(\[/);
  // 서비스 워커는 끼워진 창에 첫 화면을 대신 주지 않는다(인터넷이 끊겨 글 파일을 못 받아도 그 안에서 게임이 열리지 않는다)
  assert.match(sw, /req\.mode === 'navigate' && req\.destination !== 'iframe'/);
});

test('뽑는 자리와 목록의 이름이 이상하면 뽑지 않는다', async () => {
  const opt = { base: OUT_BASE, search: 'deny', allowNoOwner: true };
  await assert.rejects(buildRelease({ ...opt, out: join(V4, 'dist') }), /다른 곳이어야/); assert.ok(!existsSync(join(V4, 'dist')));
  await assert.rejects(buildRelease({ ...opt, out: join(V4, '..') }), /다른 곳이어야|비어 있지 않다/);
  // 목록에 위로 올라가는 이름이 있으면 한 파일도 적기 전에 멈춘다
  const fake = join(TMP, 'fake'); cpSync(V4, fake, { recursive: true, filter: (p) => !/\/(docs|tests)(\/|$)/.test(p.slice(V4.length)) });
  writeFileSync(join(fake, 'sw.js'), readFileSync(join(fake, 'sw.js'), 'utf8').replace("'index.html',", "'index.html', '../escaped.js',"));
  await assert.rejects(buildRelease({ ...opt, out: join(TMP, 'esc'), src: fake }), /넣을 수 없는 이름/); assert.ok(!existsSync(join(TMP, 'esc')) && !existsSync(join(TMP, 'escaped.js')));
});
