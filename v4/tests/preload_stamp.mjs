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
// 적는 꼴은 셋이다.
// - 가장 큰 3D 묶음(three) 하나만 link로 적어 곧바로 받는다.
// - 처음부터 꼭 쓰는 나머지 모듈(main.js가 글머리에서 불러오는 것 모두)은 meta preload-main에 이름만 적고, boot.js가 돌자마자 받기 시작한다.
//   모두 link로 적으면 느린 통신에서 화면 꾸밈(app.css)이 쉰 개 가까운 모듈과 줄을 나눠 써서 기다리는 화면이 2초 넘게 늦게 뜬다(잰 값: 3.8초. boot.js는 꾸밈이 온 뒤에 돈다).
// - 3D 장면에만 쓰는 모듈은 meta preload-3d에 적고, boot.js가 3D가 되는 기기에서만 받는다. 글자 화면만 쓰는 기기가 헛받지 않게 한다.
const GL = ['game/stage.js', 'game/intake.js', 'game/journey.js'];

/** 글머리의 불러오기(import ... from, export ... from, import '...')만 따라가며 모은다. 뒤늦게 부르는 import()는 따라가지 않는다. */
function closure(starts) {
  const seen = [], todo = [...starts];
  while (todo.length) {
    const f = todo.shift(); if (seen.includes(f)) continue; seen.push(f);
    if (f.startsWith('vendor/')) continue;
    const src = readFileSync(join(root, f), 'utf8');
    for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s+)['"](\.{1,2}\/[^'"]+)['"]/g)) todo.push(normalize(join(dirname(f), m[1])).replace(/\\/g, '/'));
  }
  return seen;
}
/** { common: 곧바로 받을 것(3D 묶음과 본체가 앞), gl: 3D가 되는 기기에서만 받을 것 } */
export function modules() {
  // 3D 묶음(three)은 main.js가 글머리에서 불러오는 kit.js가 쓰므로(카드의 동물 얼굴도 이것으로 그린다) 글자 화면만 쓰는 기기도 받아야 본체가 돈다. 가장 크니 맨 앞에 적는다.
  const THREE = 'vendor/three-0.170.0.module.min.js', all = closure(['game/main.js']), common = all.includes(THREE) ? [THREE, ...all.filter((f) => f !== THREE)] : all;
  return { common, gl: closure(GL).filter((f) => !common.includes(f)) };
}
export function stampPreload(write = false) {
  const file = join(root, 'index.html'), html = readFileSync(file, 'utf8'), a = html.indexOf(START), b = html.indexOf(END);
  if (a < 0 || b < a) throw new Error('index.html에 preload:start / preload:end 자리가 없다');
  const { common, gl } = modules();
  const first = common.filter((f) => f.startsWith('vendor/')), rest = common.filter((f) => !f.startsWith('vendor/'));
  const want = html.slice(0, a) + START + '\n' + first.map((f) => `<link rel="modulepreload" href="${f}">\n`).join('') + `<meta name="preload-main" content="${rest.join(' ')}">\n<meta name="preload-3d" content="${gl.join(' ')}">\n` + html.slice(b);
  if (write && want !== html) writeFileSync(file, want);
  return { same: want === html, count: common.length + gl.length };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const w = process.argv.includes('--write'), { same, count } = stampPreload(w);
  console.log(same ? `미리 받기 목록 그대로: ${count}개` : w ? `미리 받기 목록을 다시 적음: ${count}개` : `미리 받기 목록이 지금 모듈과 다르다(${count}개여야 한다). node v4/tests/sw_stamp.mjs --write 를 돌린다`);
  if (!same && !w) process.exit(1);
}
