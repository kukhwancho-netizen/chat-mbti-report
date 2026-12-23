// 링크 미리보기에 적는 절대 주소는 여기 한 곳(BASE)에서 정한다. 미리보기를 읽는 쪽은 스크립트를 돌리지 않으므로 index.html에 글자로 찍어 둔다.
// 올리는 주소가 바뀌면 BASE 한 줄을 고치고:  node v4/tests/share_meta.mjs --write  →  node v4/tests/sw_stamp.mjs --write
// 쓰는 법: node v4/tests/share_meta.mjs          (지금 찍혀 있는 값과 견주어 보여 준다)
//          node v4/tests/share_meta.mjs --write  (index.html에 적는다)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BASE = 'https://kukhwancho-netizen.github.io/chat-mbti-report/v4/'; // 끝은 빗금. 게임 첫 화면 주소다
export const OG_IMAGE = 'assets/share/og.jpg';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// [찾을 꼴, 들어갈 주소]
export const SLOTS = [
  [/(<link rel="canonical" href=")[^"]*(")/, BASE],
  [/(<meta property="og:url" content=")[^"]*(")/, BASE],
  [/(<meta property="og:image" content=")[^"]*(")/, BASE + OG_IMAGE],
  [/(<meta name="twitter:image" content=")[^"]*(")/, BASE + OG_IMAGE],
];
export function stampMeta(html = readFileSync(join(root, 'index.html'), 'utf8')) {
  let out = html; const missing = [];
  for (const [re, url] of SLOTS) { if (!re.test(out)) { missing.push(String(re)); continue; } out = out.replace(re, `$1${url}$2`); }
  return { have: html, want: out, same: html === out, missing };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { want, same, missing } = stampMeta();
  if (missing.length) { console.error(`index.html에 자리가 없다: ${missing.join(', ')}`); process.exit(1); }
  if (process.argv.includes('--write') && !same) writeFileSync(join(root, 'index.html'), want);
  console.log(same ? `그대로: ${BASE}` : process.argv.includes('--write') ? `바꿈: ${BASE}` : `달라짐: index.html의 미리보기 주소가 ${BASE} 와 다르다. --write 로 찍는다`);
  if (!same && !process.argv.includes('--write')) process.exit(1);
}
