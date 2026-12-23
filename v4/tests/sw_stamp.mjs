// sw.js의 VERSION을 저장 목록에 든 파일 내용으로 다시 찍는다. 파일이 바뀌면 판 이름도 바뀌어 옛 파일이 기기에 남지 않는다.
// 쓰는 법: node v4/tests/sw_stamp.mjs          (지금 찍혀야 할 값만 보여 준다)
//          node v4/tests/sw_stamp.mjs --write  (sw.js에 적는다. push 전에 한 번)
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export function stamp() {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  const files = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((f) => f !== './').sort();
  const h = createHash('sha256'); for (const f of files) { h.update(f); h.update('\0'); h.update(readFileSync(join(root, f))); }
  return { want: `bottari-v4-${h.digest('hex').slice(0, 12)}`, have: (sw.match(/const VERSION = '([^']+)'/) || [])[1], sw };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { want, have, sw } = stamp();
  if (process.argv.includes('--write') && want !== have) writeFileSync(join(root, 'sw.js'), sw.replace(/const VERSION = '[^']+'/, `const VERSION = '${want}'`));
  console.log(want === have ? `그대로: ${have}` : process.argv.includes('--write') ? `바꿈: ${have} → ${want}` : `달라짐: sw.js에는 ${have}, 지금 파일로는 ${want}`);
}
