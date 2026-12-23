// index.html의 「미리 받기」 목록을 실제로 불러오는 모듈에서 다시 적는다.
// 목록이 있으면 브라우저가 모듈을 한꺼번에 받기 시작한다(없으면 한 파일을 읽어야 다음 파일을 알게 되어 느린 통신에서 줄줄이 기다린다).
// 걷는 도중 새 판이 올라와도 이미 받아 둔 모듈끼리 돌아가게 하는 구실도 한다.
// 쓰는 법: node v4/tests/preload_stamp.mjs          (지금 적혀야 할 목록과 견준다)
//          node v4/tests/preload_stamp.mjs --write  (index.html에 적는다. sw_stamp.mjs --write 가 먼저 불러 준다)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const START = '<!-- preload:start 고치지 말고 node v4/tests/sw_stamp.mjs --write 로 찍는다 -->', END = '<!-- preload:end -->';
const SKIP = new Set(['game/flat.js']); // 3D가 안 되는 기기에서만 쓰는 글자 화면은 그때 받는다

/** boot.js에서 시작해 불러오는 모듈을 차례대로 모은다(글로 적힌 뒤늦은 불러오기 포함). 3D 묶음과 본체를 앞에 둔다. */
export function modules() {
  const seen = [], todo = ['vendor/three-0.170.0.module.min.js', 'game/main.js', 'game/boot.js'];
  while (todo.length) {
    const f = todo.shift(); if (seen.includes(f) || SKIP.has(f)) continue; seen.push(f);
    if (f.startsWith('vendor/')) continue;
    const src = readFileSync(join(root, f), 'utf8');
    for (const m of src.matchAll(/(?:from\s*|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g)) todo.push(normalize(join(dirname(f), m[1])).replace(/\\/g, '/'));
  }
  return seen.filter((f) => f !== 'game/boot.js'); // boot.js는 script로 바로 부른다
}
export function stampPreload(write = false) {
  const file = join(root, 'index.html'), html = readFileSync(file, 'utf8'), a = html.indexOf(START), b = html.indexOf(END);
  if (a < 0 || b < a) throw new Error('index.html에 preload:start / preload:end 자리가 없다');
  const want = html.slice(0, a) + START + '\n' + modules().map((f) => `<link rel="modulepreload" href="${f}">`).join('\n') + '\n' + html.slice(b);
  if (write && want !== html) writeFileSync(file, want);
  return { same: want === html, count: modules().length };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const w = process.argv.includes('--write'), { same, count } = stampPreload(w);
  console.log(same ? `미리 받기 목록 그대로: ${count}개` : w ? `미리 받기 목록을 다시 적음: ${count}개` : `미리 받기 목록이 지금 모듈과 다르다(${count}개여야 한다). node v4/tests/sw_stamp.mjs --write 를 돌린다`);
  if (!same && !w) process.exit(1);
}
