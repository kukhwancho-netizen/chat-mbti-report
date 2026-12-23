// 인터넷 없이 열 때 필요한 파일이 서비스 워커 저장 목록(sw.js)에서 빠지지 않았는지 본다.
// 실행: node --test v4/tests/sw_files.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(root, f), 'utf8');
const listed = new Set([...read('sw.js').match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== './'));

// index.html에서 시작해 실제로 불러오는 파일을 따라간다
function reach() {
  const seen = new Set(), todo = ['index.html'];
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f)) continue; seen.add(f);
    const src = read(f), dir = dirname(f), add = (p) => { if (/^(https?:|data:|blob:)/.test(p)) return; todo.push(normalize(join(dir, p)).replace(/\\/g, '/')); };
    if (f.endsWith('.html')) for (const m of src.matchAll(/(?:src|href)="([^"#?]+\.(?:js|css))"/g)) add(m[1]);
    if (f.endsWith('.js')) for (const m of src.matchAll(/(?:from\s*|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g)) add(m[1]);
    if (f.endsWith('.css')) for (const m of src.matchAll(/url\(["']?([^"')]+)["']?\)/g)) add(m[1]);
  }
  return seen;
}

test('화면이 불러오는 파일은 모두 저장 목록에 있다', () => {
  const missing = [...reach()].filter(f => !listed.has(f));
  assert.deepEqual(missing, [], `sw.js 저장 목록에 빠진 파일: ${missing.join(', ')}`);
});
test('저장 목록의 파일은 모두 실제로 있다', () => {
  const gone = [...listed].filter(f => !existsSync(join(root, f)));
  assert.deepEqual(gone, [], `없는 파일: ${gone.join(', ')}`);
});

// 글에서 따라가지 못하는 불러오기(이름을 이어 붙여 부르는 경우 등)에 대비해, 실행에 쓰는 폴더의 파일을 통째로 견준다
test('game·engine·vendor·assets 폴더의 실행 파일은 모두 저장 목록에 있다', () => {
  const walk = (d) => readdirSync(join(root, d)).flatMap(n => statSync(join(root, d, n)).isDirectory() ? walk(`${d}/${n}`) : [`${d}/${n}`]);
  const need = ['game', 'engine', 'vendor', 'assets'].flatMap(walk).filter(f => /\.(js|css|woff2|png|jpg|svg|json|mp3|ogg)$/.test(f));
  const missing = need.filter(f => !listed.has(f));
  assert.deepEqual(missing, [], `sw.js 저장 목록에 빠진 파일: ${missing.join(', ')}`);
});

// 파일이 바뀌었는데 판 이름이 그대로면 옛 파일이 기기에 남는다. 판 이름은 파일 내용에서 찍는다(node v4/tests/sw_stamp.mjs --write).
test('저장 목록의 파일이 바뀌면 VERSION도 바뀐다', async () => {
  const { stamp } = await import('./sw_stamp.mjs'); const { want, have } = stamp();
  assert.equal(have, want, 'sw.js의 VERSION이 지금 파일과 맞지 않는다. node v4/tests/sw_stamp.mjs --write 를 돌린다');
});
