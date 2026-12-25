// sw.js의 VERSION을 저장 목록에 든 파일 내용으로 다시 찍는다. 파일이 바뀌면 판 이름도 바뀌어 옛 파일이 기기에 남지 않는다.
// 판 이름의 앞머리 bottari-v4b- 는 「받을 때마다 서버에 다시 묻는 세대」다. sw.js의 OLD_GEN(bottari-v4-)으로 시작하는 이름은 그 앞 세대로 보므로 앞머리를 그쪽으로 되돌리지 않는다.
// 쓰는 법: node v4/tests/sw_stamp.mjs          (지금 찍혀야 할 값만 보여 준다)
//          node v4/tests/sw_stamp.mjs --write  (sw.js에 적는다. push 전에 한 번. index.html의 미리 받기 목록도 함께 다시 적는다)
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export function stamp() {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  const files = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((f) => f !== './').sort();
  const h = createHash('sha256'); for (const f of files) { h.update(f); h.update('\0'); h.update(readFileSync(join(root, f))); }
  return { want: `bottari-v4b-${h.digest('hex').slice(0, 12)}`, have: (sw.match(/const VERSION = '([^']+)'/) || [])[1], sw };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes('--write')) { const { stampPreload } = await import('./preload_stamp.mjs'); const p = stampPreload(true); if (!p.same) console.log(`index.html의 미리 받기 목록을 다시 적음: ${p.count}개`); } // index.html이 바뀌므로 판 이름보다 먼저 찍는다
  const { want, have, sw } = stamp();
  if (process.argv.includes('--write') && want !== have) writeFileSync(join(root, 'sw.js'), sw.replace(/const VERSION = '[^']+'/, `const VERSION = '${want}'`));
  console.log(want === have ? `그대로: ${have}` : process.argv.includes('--write') ? `바꿈: ${have} → ${want}` : `달라짐: sw.js에는 ${have}, 지금 파일로는 ${want}`);
}
