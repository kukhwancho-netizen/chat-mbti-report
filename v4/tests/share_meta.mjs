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
// [찾을 꼴, 들어갈 주소]. 공개 묶음을 뽑을 때는 make_release.mjs가 다른 주소를 넘겨 같은 자리에 찍는다.
export const slotsFor = (base) => [
  [/(<link rel="canonical" href=")[^"]*(")/, base],
  [/(<meta property="og:url" content=")[^"]*(")/, base],
  [/(<meta property="og:image" content=")[^"]*(")/, base + OG_IMAGE],
  [/(<meta name="twitter:image" content=")[^"]*(")/, base + OG_IMAGE],
];
export const SLOTS = slotsFor(BASE);
/** 올릴 주소로 쓸 수 있는 꼴인가: https(이 기기에서 띄운 주소만 http도), 끝은 빗금, 물음표·#·계정 정보 없음. 아니면 까닭을 글로 돌려준다. */
export function baseProblem(base) {
  let u; try { u = new URL(base); } catch (_) { return '주소 꼴이 아니다'; }
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) return 'https로 시작해야 한다';
  if (!base.endsWith('/') || u.search || u.hash || u.username || u.password) return '끝은 빗금이고 물음표·#·계정 정보가 없어야 한다';
  if (!/^https?:\/\/[A-Za-z0-9.-]+(:\d+)?(\/[A-Za-z0-9._~-]+)*\/$/.test(base)) return '주소에는 영문·숫자와 . _ ~ - 만 쓰고, 빗금을 겹쳐 쓰지 않는다';
  if (!local && !/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(u.hostname)) return '도메인 꼴이 아니다';
  return u.href === base ? '' : `다듬은 꼴과 다르다(${u.href})`;
}
export function stampMeta(html = readFileSync(join(root, 'index.html'), 'utf8'), base = BASE) {
  let out = html; const missing = [];
  for (const [re, url] of slotsFor(base)) { if (!re.test(out)) { missing.push(String(re)); continue; } out = out.replace(re, (_, a, b) => a + url + b); } // 함수로 바꿔 넣는다: 주소에 $ 가 들어 있어도 다른 뜻으로 읽히지 않게
  return { have: html, want: out, same: html === out, missing };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { want, same, missing } = stampMeta();
  if (missing.length) { console.error(`index.html에 자리가 없다: ${missing.join(', ')}`); process.exit(1); }
  if (process.argv.includes('--write') && !same) writeFileSync(join(root, 'index.html'), want);
  console.log(same ? `그대로: ${BASE}` : process.argv.includes('--write') ? `바꿈: ${BASE}` : `달라짐: index.html의 미리보기 주소가 ${BASE} 와 다르다. --write 로 찍는다`);
  if (!same && !process.argv.includes('--write')) process.exit(1);
}
