// 인터넷 없이 열 때 필요한 파일이 서비스 워커 저장 목록(sw.js)에서 빠지지 않았는지 본다.
// 실행: node --test v4/tests/sw_files.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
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
