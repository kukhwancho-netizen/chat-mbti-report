// 공개 묶음 뽑기: v4에서 게임이 도는 데 필요한 파일만 골라 한 폴더로 뽑는다. 올리는 일은 하지 않는다.
// 넣는 것: index.html, sw.js, manifest.webmanifest, game/ engine/ vendor/ assets/ 가운데 sw.js의 저장 목록(FILES)에 든 것, 라이선스 글.
// 빼는 것: 안쪽 문서(SPEC.md, ASSETS.md, docs/), 시험(tests/), 캡처, 본보기 화면(look.html, game/dev.html과 거기서만 쓰는 파일), 표를 만드는 도구(*.mjs).
// 주소가 박힌 곳은 --base 하나로 찍는다: index.html의 canonical·og:url·og:image·twitter:image. 매니페스트의 start_url·scope는 상대 주소(./)라 어느 경로에서도 맞는다(--manifest-abs를 주면 --base의 경로로 박는다).
// 뽑은 폴더는 아무 정적 서버의 어느 경로에 두어도 돈다(파일 주소가 모두 상대 주소다). 다만 링크 미리보기에 뜨는 주소와 그림은 --base로 찍힌 곳을 가리킨다.
//
// 쓰는 법:
//   node v4/tests/make_release.mjs --out <빈 폴더> --base https://내.도메인/경로/ --search allow|deny [--robots-txt allow|deny] [--manifest-abs] [--no-owner]
//     --search allow  검색에 나와도 된다(아무 표시도 넣지 않는다)
//     --search deny   검색에 나오지 않게 한다(index.html에 robots noindex 표시를 넣는다). 링크 미리보기(카톡 등)는 그대로 뜬다
//     --robots-txt    robots.txt도 함께 적는다. 이 파일은 도메인의 맨 위(/robots.txt)에 있을 때만 읽히므로, 하위 경로에 올릴 때는 쓸모가 없다
//     --no-owner      game/owner.js의 이름이 비어 있어도 뽑는다(권리 표시가 화면에 하나도 찍히지 않는다). 주지 않으면 이름이 빌 때 멈춘다
//   node v4/tests/make_release.mjs --check <뽑은 폴더> [--base …]   이미 뽑은 폴더를 다시 검사한다
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, copyFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import { BASE, stampMeta, slotsFor, baseProblem, OG_IMAGE } from './share_meta.mjs';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..');
const TEXT = /\.(html|js|css|json|webmanifest|txt|svg)$/i;
const KINDS = /\.(html|js|css|webmanifest|txt|woff2|png|jpg|jpeg|svg|ico|webp)$/; // 묶음에 들 수 있는 파일 종류(소문자)
const LICENSE = /(^|\/)(three-LICENSE\.txt|OFL-[A-Za-z]+\.txt)$/; // 받은 그대로 싣는 라이선스 글
const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*(\/[A-Za-z0-9][A-Za-z0-9._-]*)*$/; // 목록에 적을 수 있는 파일 이름: 위로 올라가거나(..) 맨 위에서 시작하는 것은 안 된다
const DEMO_ROOTS = ['look.html', 'game/dev.html']; // 본보기 화면: 게임이 아니다
const ROBOTS_META = '<meta name="robots" content="noindex,nofollow,noarchive">';
const sha = (s) => createHash('sha256').update(s).digest('hex');
const walk = (root, d = '') => readdirSync(join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(root, d ? `${d}/${e.name}` : e.name) : [d ? `${d}/${e.name}` : e.name]));
const filesOf = (sw) => [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

/**
 * 한 파일에서 시작해 실제로 불러오는 파일을 따라간다(html의 src·href·매니페스트·미리보기 그림, js의 import, css의 url).
 * 이름을 글자로 적어 부르는 것(그림·소리·글꼴을 코드에서 부르는 일)도 놓치지 않게, 코드와 꾸밈 글에 적힌 따옴표 안의 글자가 known의 파일을 가리키면 그것도 따라간다(그 파일의 자리와 맨 위 자리 두 곳에서 찾는다).
 */
function reach(root, starts, known = []) {
  const seen = new Set(), todo = [...starts], has = new Set(known);
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f) || !existsSync(join(root, f))) continue; seen.add(f);
    if (!TEXT.test(f) || f.endsWith('.txt')) continue;
    const src = readFileSync(join(root, f), 'utf8'), dir = dirname(f), at = (p, from = dir) => normalize(join(from, p.split(/[?#]/)[0])).replace(/\\/g, '/'), add = (p) => { if (/^([a-z]+:|\/\/|#)/i.test(p)) return; todo.push(at(p)); };
    if (f.endsWith('.html')) { for (const m of src.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/g)) add(m[1]); for (const m of src.matchAll(/content="[^"]*\/(assets\/[^"]+)"/g)) add(m[1]); for (const m of src.matchAll(/content="([^"]*)"/g)) for (const w of m[1].split(/\s+/)) if (has.has(w)) todo.push(w); }
    if (f.endsWith('.js')) for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) add(m[1]);
    if (f.endsWith('.css') || f.endsWith('.html')) for (const m of src.matchAll(/url\(\s*["']?([^"')\s]+)["']?\s*\)/g)) add(m[1]);
    if (f.endsWith('.webmanifest')) { try { for (const i of JSON.parse(src).icons || []) add(i.src); } catch (_) { /* 깨진 매니페스트는 검사에서 걸린다 */ } }
    if (f.endsWith('.js') || f.endsWith('.css')) for (const m of src.matchAll(/['"`]((?:\.{1,2}\/)?[A-Za-z0-9_][A-Za-z0-9_.\/-]*\.[A-Za-z0-9]{2,11})['"`]/g)) for (const to of [at(m[1]), at(m[1], '.')]) if (has.has(to)) todo.push(to);
  }
  return seen;
}

/** sw.js의 판 이름을 묶음 안의 파일 내용으로 찍는다(tests/sw_stamp.mjs와 같은 셈). */
function stampOf(root, files) { const h = createHash('sha256'); for (const f of files.filter((x) => x !== './').sort()) { h.update(f); h.update('\0'); h.update(readFileSync(join(root, f))); } return `bottari-v4b-${h.digest('hex').slice(0, 12)}`; }

/**
 * 묶음을 뽑는다 → { out, files, dropped, loose, version, base, search, owner }.
 * out은 없거나 빈 폴더여야 한다(있는 것을 지우지 않는다).
 */
export async function buildRelease({ out, base, search, robotsTxt = null, manifestAbs = false, allowNoOwner = false, src = SRC } = {}) {
  if (!out) throw new Error('--out 이 없다');
  const why = baseProblem(String(base || '')); if (why) throw new Error(`--base 가 맞지 않다: ${why}. 예: https://example.com/v4/`);
  if (!['allow', 'deny'].includes(search)) throw new Error('--search allow 또는 --search deny 를 정해야 한다(검색에 나오게 할지는 소유자가 정한다)');
  if (robotsTxt && !['allow', 'deny'].includes(robotsTxt)) throw new Error('--robots-txt 는 allow 또는 deny');
  if (existsSync(out) && readdirSync(out).length) throw new Error(`${out} 이 비어 있지 않다. 빈 폴더나 없는 폴더를 준다`);
  const inside = (a, b) => resolve(a) === resolve(b) || resolve(a).startsWith(resolve(b) + sep);
  if (inside(out, src) || inside(src, out)) throw new Error('--out 은 v4 폴더의 안이나 위가 아닌 다른 곳이어야 한다(저장소 안에 묶음이 섞이지 않게)');
  const { ownerLine } = await import(join(src, 'game/owner.js')), owner = ownerLine();
  if (!owner && !allowNoOwner) throw new Error('game/owner.js의 이름이 비어 있다. 이름을 적거나, 권리 표시 없이 뽑으려면 --no-owner 를 준다');

  const sw = readFileSync(join(src, 'sw.js'), 'utf8'), listed = filesOf(sw).filter((f) => f !== './');
  for (const f of listed) if (!SAFE_NAME.test(f) || f.split('/').includes('..') || !KINDS.test(f)) throw new Error(`sw.js 목록에 묶음에 넣을 수 없는 이름이 있다: ${f}`);
  if (!listed.includes('index.html') || listed.includes('sw.js')) throw new Error('sw.js 목록에는 index.html이 있어야 하고 sw.js 자신은 없어야 한다(판 이름을 내용으로 찍는다)');
  const used = reach(src, ['index.html'], listed), demo = reach(src, DEMO_ROOTS, listed);
  const missing = [...used].filter((f) => f !== 'index.html' && !listed.includes(f));
  if (missing.length) throw new Error(`화면이 부르는데 sw.js 목록에 없는 파일: ${missing.join(', ')}`);
  const dropped = listed.filter((f) => !used.has(f) && demo.has(f));                       // 본보기 화면에서만 쓰는 것(게임의 코드·꾸밈 글 어디에도 그 이름이 적혀 있지 않다)
  const loose = listed.filter((f) => !used.has(f) && !demo.has(f) && !/LICENSE|OFL-/.test(f)); // 어디서도 부르지 않지만 목록에 있어 넣는 것(이름을 이어 붙여 부를 수 있다)
  const keep = listed.filter((f) => !dropped.includes(f));
  for (const f of keep) if (!existsSync(join(src, f))) throw new Error(`sw.js 목록의 파일이 없다: ${f}`);

  mkdirSync(out, { recursive: true });
  for (const f of keep) { const to = resolve(out, f); if (!inside(to, out)) throw new Error(`묶음 밖으로 나가는 이름: ${f}`); mkdirSync(dirname(to), { recursive: true }); copyFileSync(join(src, f), to); }
  // index.html: 주소 넷과 검색 표시
  let html = readFileSync(join(src, 'index.html'), 'utf8'); const st = stampMeta(html, base); if (st.missing.length) throw new Error(`index.html에 주소 자리가 없다: ${st.missing.join(', ')}`);
  html = st.want.replace(/\n<meta name="robots"[^>]*>/g, '');
  if (search === 'deny') { if (!/<meta name="description"[^>]*>\n/.test(html)) throw new Error('index.html에 description 표가 없어 검색 표시를 넣을 자리를 찾지 못했다'); html = html.replace(/(<meta name="description"[^>]*>\n)/, `$1${ROBOTS_META}\n`); }
  html = html.replace(/<!-- 링크 미리보기\.[^>]*-->\n/, ''); // 저장소 안의 도구를 가리키는 풀이 글은 뺀다
  writeFileSync(join(out, 'index.html'), html);
  // 매니페스트: 상대 주소 그대로(어느 경로에서도 맞는다). --manifest-abs면 올릴 경로로 박는다
  const mf = JSON.parse(readFileSync(join(src, 'manifest.webmanifest'), 'utf8'));
  if (manifestAbs) { const p = new URL(base).pathname; mf.start_url = p; mf.scope = p; mf.id = p; writeFileSync(join(out, 'manifest.webmanifest'), JSON.stringify(mf, null, 2) + '\n'); }
  else if (mf.start_url !== './' || mf.scope !== './') throw new Error('manifest의 start_url·scope가 상대 주소(./)가 아니다');
  if (robotsTxt) writeFileSync(join(out, 'robots.txt'), robotsTxt === 'allow' ? 'User-agent: *\nAllow: /\n' : 'User-agent: *\nDisallow: /\n');
  // sw.js: 묶음에 든 파일만 목록에 남기고, 판 이름을 묶음의 내용으로 다시 찍는다
  const list = ['./', ...keep], lines = []; for (let i = 0; i < list.length; i += 6) lines.push('  ' + list.slice(i, i + 6).map((f) => `'${f}'`).join(', '));
  let swOut = sw.replace(/const FILES = \[[\s\S]*?\];/, `const FILES = [\n${lines.join(',\n')}];`);
  writeFileSync(join(out, 'sw.js'), swOut); const version = stampOf(out, list);
  if (!/const VERSION = '[^']+'/.test(swOut)) throw new Error('sw.js에서 판 이름 자리를 찾지 못했다');
  swOut = swOut.replace(/const VERSION = '[^']+'/, () => `const VERSION = '${version}'`); writeFileSync(join(out, 'sw.js'), swOut);
  return { out, files: walk(out).sort(), dropped, loose, version, base, search, owner };
}

// ---------- 검사 ----------
// 안쪽에서만 쓰는 말. 게임 글에 나올 법한 낱말(반장 등)은 넣지 않는다
const INNER = ['형님', '총괄', '작업반장', '신사업부', '기조실', '킹덤', 'Kingdom', '워크오더', 'seats/', '인계서', 'Co-Authored-By', 'claude.ai/code', 'Claude-Session'];
const PATHS = [/\/Users\/[A-Za-z0-9._-]{2,}/, /\/home\/[A-Za-z0-9._-]{2,}/, /\b[A-Za-z]:(?:\\{1,2}|\/)(?:Users|Documents and Settings)(?:\\{1,2}|\/)/i, /\/private\/(?:tmp|var)\//, /\/var\/folders\//];
const PATHS_TEXT = [/(^|[\s'"`(=:])~\/[A-Za-z.]/, /(^|[\s'"`(=:])\/tmp\/[A-Za-z0-9._-]/, /\/root\/[A-Za-z0-9._-]/]; // 글 파일에서만 본다(그림·글꼴의 속에서는 우연히 맞는다)
const MAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;
const SECRETS = [/-----BEGIN [A-Z ]*PRIVATE KEY/, /\b(?:sk|pk|rk)[-_](?:live|test|proj|ant)?[-_]?[A-Za-z0-9_-]{20,}/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bgithub_pat_[A-Za-z0-9_]{20,}/, /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/, /\bAIza[0-9A-Za-z_-]{30,}/, /\bxox[abprs]-[A-Za-z0-9-]{10,}/,
  /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/, /(?:api[_-]?key|secret|token|passwd|password|credential)[A-Za-z0-9_]*["'`]?\s*[:=]\s*["'`][A-Za-z0-9+\/_=.-]{16,}["'`]/i];
// 소유자를 가리키는 글자열은 이 파일에 적어 두지 않는다. 이 기기와 저장소에서 알아낸 것(ownerMarks)에, 더 넣을 말은 환경값 RELEASE_FORBID="말1,말2" 로 준다
const ALLOW_HOSTS = ['www.w3.org', 'veside.us', 'www.googletagmanager.com', 'www.google-analytics.com', 'region1.google-analytics.com'];

/**
 * 이 기기와 저장소에서 알아낼 수 있는 「소유자를 가리키는 글자열」(계정 이름, git에 적은 이름·메일, 저장소 주인 등). 묶음에 그대로 있으면 안 된다.
 * 영문·숫자로만 된 것은 4자부터(더 짧으면 아무 낱말에나 걸린다), 한글 등이 든 것은 2자부터 본다. RELEASE_FORBID로 준 말은 2자부터 그대로 본다.
 */
export function ownerMarks() {
  const out = new Set(); const add = (v, min = 0) => { v = String(v || '').trim(); if (v.length >= (min || (/^[\x00-\x7f]*$/.test(v) ? 4 : 2))) out.add(v); };
  const git = (...a) => { try { return execFileSync('git', ['-C', SRC, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (_) { return ''; } };
  try { add(os.userInfo().username); } catch (_) { /* 알 수 없으면 건너뛴다 */ }
  const name = git('config', 'user.name'), mail = git('config', 'user.email'); add(name); add(mail); add(mail.split('@')[0]); for (const t of name.split(/\s+/)) add(t);
  const ids = [git('remote', 'get-url', 'origin').match(/[:/]([^/:]+)\/[^/]+?(?:\.git)?$/)]; try { const h = new URL(BASE).hostname; if (/\.github\.io$/.test(h)) ids.push([0, h.split('.')[0]]); } catch (_) { /* BASE가 깨졌으면 다른 시험이 잡는다 */ }
  for (const m of ids) if (m && m[1]) { add(m[1]); for (const t of m[1].split(/[^A-Za-z0-9]+/)) if (t.length >= 8) add(t); }
  for (const v of String(process.env.RELEASE_FORBID || '').split(',')) add(v, 2);
  return [...out];
}

/**
 * 뽑은 폴더를 검사한다 → 문제의 목록(없으면 빈 목록). base를 주면 주소 넷이 그 주소인지도 본다.
 * 보는 것: 들어가면 안 되는 파일, 소유자를 가리키는 글자열(글·그림·글꼴 파일의 속까지), 안쪽 말, 집 폴더 경로, 메일, 비밀값, 지도 파일, 절대 경로·바깥 주소, sw.js 목록과 판 이름, 보안 규칙(CSP), 검색 표시.
 */
export function checkRelease(dir, { base = null, search = null, marks = ownerMarks(), src = SRC } = {}) {
  const bad = [], files = walk(dir);
  const okTop = (f) => ['index.html', 'sw.js', 'manifest.webmanifest', 'robots.txt'].includes(f) || /^(game|engine|vendor|assets)\//.test(f);
  for (const f of files) {
    if (!okTop(f)) bad.push(`들어가면 안 되는 자리: ${f}`);
    if (/(^|\/)\./.test(f)) bad.push(`숨은 파일: ${f}`);
    if (/\.(md|map|py|mjs|cjs|ts|sh|log|psd|bak|orig|zip|env|pem|key)$/i.test(f) || /\.test\./.test(f) || /(^|\/)(docs|tests|shots|node_modules)\//.test(f)) bad.push(`안쪽 문서·시험·지도 파일: ${f}`);
    else if (!KINDS.test(f)) bad.push(`묶음에 들 수 없는 종류의 파일: ${f}`);
    if (/(^|\/)(look\.html|dev\.html|look-demo\.js)$/.test(f)) bad.push(`본보기 화면: ${f}`);
  }
  const strip = base ? (t) => t.split(base).join('') : (t) => t;
  // 권리 표시에 적은 이름: owner.js 한 곳에서만 그대로 나올 수 있다
  const declared = (() => { try { return (readFileSync(join(dir, 'game/owner.js'), 'utf8').match(/name:\s*(?:'([^']*)'|"([^"]*)")/) || []).slice(1).find((x) => x != null) || ''; } catch (_) { return ''; } })().trim().toLowerCase();
  for (const f of files) {
    const buf = readFileSync(join(dir, f)), text = TEXT.test(f);
    // 글이 아닌 파일(그림·글꼴)도 속을 본다: 그림에 딸린 만든 이·경로 같은 것이 남아 있을 수 있다
    const raw = text ? buf.toString('utf8') : buf.toString('latin1'), wide = text ? '' : buf.toString('utf16le') + buf.subarray(1).toString('utf16le'), t = strip(raw), low = (t + '\n' + wide).toLowerCase(), license = LICENSE.test(f);
    const at = (i) => text ? `${f}:${t.slice(0, Math.max(0, i)).split('\n').length}` : f;
    for (const w of marks) { if (f === 'game/owner.js' && w.toLowerCase() === declared) continue; const k = text ? w.toLowerCase() : Buffer.from(w.toLowerCase(), 'utf8').toString('latin1'); let i = low.indexOf(k); if (i < 0 && !text) i = low.indexOf(w.toLowerCase()); if (i >= 0) bad.push(`소유자를 가리키는 글자열(${w.length}자, 지문 ${sha(w).slice(0, 8)}): ${at(i)}`); }
    for (const re of text ? [...PATHS, ...PATHS_TEXT] : PATHS) { const m = re.exec(t) || (wide && re.exec(wide)); if (m) bad.push(`집 폴더 경로 「${m[0].trim().slice(0, 40)}」: ${at(m.index)}`); }
    if (!text) continue;
    for (const w of INNER) { const i = t.indexOf(w); if (i >= 0) bad.push(`안쪽 말 「${w}」: ${at(i)}`); }
    for (const re of SECRETS) { const m = re.exec(t); if (m) bad.push(`비밀값처럼 보이는 것 「${m[0].slice(0, 16)}…」: ${at(m.index)}`); }
    if (/sourceMappingURL|\/\/[#@]\s*sourceURL/.test(t)) bad.push(`지도 파일 표시(sourceMappingURL·sourceURL): ${f}`);
    if (!license) {
      const m = MAIL.exec(t); if (m) bad.push(`메일 주소 「${m[0]}」: ${at(m.index)}`);
      for (const u of t.matchAll(/https?:\/\/(\*\.)?([A-Za-z0-9.-]+)/g)) if ((u[0].startsWith('http:') && u[2].toLowerCase() !== 'www.w3.org') || (u[1] ? u[2].toLowerCase() !== 'google-analytics.com' : !ALLOW_HOSTS.includes(u[2].toLowerCase()) && !/^[a-z0-9-]+\.google-analytics\.com$/i.test(u[2]))) bad.push(`바깥 주소 「${u[0]}」: ${at(u.index)}`); // 올릴 주소(base)는 위에서 지웠으므로 남은 것은 모두 다른 곳이다
    }
    // 파일 주소는 모두 상대 주소여야 어느 경로에서도 돈다
    if (/\.html$/i.test(f)) for (const m of t.matchAll(/(?:src|href)\s*=\s*["']([^"']*)["']/g)) if (/^(\/|[a-z][a-z0-9+.-]*:)/i.test(m[1])) bad.push(`절대 주소로 부르는 파일 「${m[1]}」: ${at(m.index)}`);
    if (/\.(css|html)$/i.test(f)) for (const m of t.matchAll(/url\(\s*["']?([^"')\s]+)["']?\s*\)/g)) if (/^(\/|[a-z][a-z0-9+.-]*:)/i.test(m[1]) && !/^data:/i.test(m[1])) bad.push(`절대 주소로 부르는 파일 「${m[1].slice(0, 40)}」: ${at(m.index)}`);
    if (/\.css$/i.test(f) && /@import/.test(t)) bad.push(`꾸밈 글이 다른 글을 불러온다(@import): ${f}`);
    if (/\.js$/i.test(f) && !f.startsWith('vendor/')) {
      for (const m of [...t.matchAll(/^\s*(?:import|export)\b[^;'"`]*?\bfrom\s*['"]([^'"\n]+)['"]/gm), ...t.matchAll(/^\s*import\s*['"]([^'"\n]+)['"]/gm), ...t.matchAll(/\bimport\(\s*['"]([^'"\n]+)['"]\s*\)/g)]) if (!/^\.{1,2}\//.test(m[1])) bad.push(`상대 주소가 아닌 불러오기 「${m[1]}」: ${at(m.index)}`);
      if (/\bimport\(\s*[^'"\s)]/.test(t)) bad.push(`이름을 이어 붙여 불러오는 곳이 있다(묶음에서 빠질 수 있다): ${f}`);
    }
  }
  // 파일 이름에도 소유자 글자열이 없어야 한다
  for (const f of files) for (const w of marks) if (f.toLowerCase().includes(w.toLowerCase())) bad.push(`파일 이름에 소유자를 가리키는 글자열: ${f}`);
  if (!files.includes('index.html') || !files.includes('sw.js') || !files.includes('manifest.webmanifest')) { bad.push('index.html·sw.js·manifest.webmanifest 가운데 빠진 것이 있다'); return bad; }
  // sw.js: 목록의 파일이 모두 있고, 묶음의 파일이 모두 목록에 있고, 판 이름이 내용과 맞다
  const sw = readFileSync(join(dir, 'sw.js'), 'utf8'), list = filesOf(sw), inList = new Set(list); let whole = true;
  for (const f of list) { if (f === './') continue; if (!SAFE_NAME.test(f)) { bad.push(`sw.js 목록의 이름이 묶음 안의 파일 이름 꼴이 아니다: ${f}`); whole = false; } else if (!files.includes(f)) { bad.push(`sw.js 목록에 있는데 묶음에 없다: ${f}`); whole = false; } }
  for (const f of files) if (!inList.has(f) && !['sw.js', 'robots.txt'].includes(f)) bad.push(`묶음에 있는데 sw.js 목록에 없다(인터넷 없이 못 연다): ${f}`);
  if (!inList.has('index.html') || inList.has('sw.js')) bad.push('sw.js 목록에는 index.html이 있어야 하고 sw.js 자신은 없어야 한다');
  const have = (sw.match(/const VERSION = '([^']+)'/) || [])[1]; if (whole && have !== stampOf(dir, list)) bad.push(`sw.js의 판 이름(${have})이 묶음의 내용과 맞지 않다`);
  // index.html: 보안 규칙은 저장소의 것 그대로, 주소 넷은 base, 검색 표시는 고른 대로
  const html = readFileSync(join(dir, 'index.html'), 'utf8'), csp = (h) => (h.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/) || [])[1];
  if (!csp(html) || csp(html) !== csp(readFileSync(join(src, 'index.html'), 'utf8')) || (html.match(/Content-Security-Policy/g) || []).length !== 1) bad.push('index.html의 보안 규칙(CSP)이 저장소의 것과 다르다');
  if (base) { for (const [re, url] of slotsFor(base)) { const m = html.match(re); if (!m || !m[0].includes(`"${url}"`)) bad.push(`index.html의 주소가 ${url} 이 아니다: ${String(re).slice(0, 40)}`); } if (!existsSync(join(dir, OG_IMAGE))) bad.push(`미리보기 그림이 없다: ${OG_IMAGE}`); }
  const robots = /<meta name="robots"/.test(html); if (search === 'deny' && !html.includes(ROBOTS_META)) bad.push('검색에 나오지 않게 하기로 했는데 robots 표시가 없다'); if (search === 'allow' && robots) bad.push('검색에 나와도 된다고 했는데 robots 표시가 있다');
  const mf = JSON.parse(readFileSync(join(dir, 'manifest.webmanifest'), 'utf8')); for (const i of mf.icons || []) if (/^(\/|[a-z]+:)/i.test(i.src) || !files.includes(i.src)) bad.push(`매니페스트 아이콘: ${i.src}`);
  return bad;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arg = (k) => { const i = process.argv.indexOf('--' + k); if (i < 0) return null; const v = process.argv[i + 1]; if (v === undefined || v.startsWith('--')) throw new Error(`--${k} 뒤에 값이 없다`); return v; }, has = (k) => process.argv.includes('--' + k);
  try {
    if (arg('check')) { const bad = checkRelease(arg('check'), { base: arg('base'), search: arg('search') }); console.log(bad.length ? bad.join('\n') : '문제 없음'); process.exit(bad.length ? 1 : 0); }
    const r = await buildRelease({ out: arg('out'), base: arg('base'), search: arg('search'), robotsTxt: arg('robots-txt'), manifestAbs: has('manifest-abs'), allowNoOwner: has('no-owner') });
    const bytes = r.files.reduce((n, f) => n + statSync(join(r.out, f)).size, 0);
    console.log(`뽑음: ${r.out}\n  파일 ${r.files.length}개, ${(bytes / 1048576).toFixed(2)}MB, 판 이름 ${r.version}\n  주소: ${r.base}\n  검색: ${r.search === 'deny' ? '나오지 않게(robots noindex)' : '나와도 됨'}\n  권리 표시: ${r.owner || '없음(이름이 비어 있다)'}`);
    if (r.dropped.length) console.log(`  뺀 본보기 파일: ${r.dropped.join(', ')}`);
    if (r.loose.length) console.log(`  어디서도 부르지 않지만 목록에 있어 넣은 파일: ${r.loose.join(', ')}`);
    if (has('robots-txt') && new URL(r.base).pathname !== '/') console.log('  알림: robots.txt는 도메인 맨 위(/robots.txt)에 있을 때만 읽힌다. 지금 주소는 하위 경로라 이 파일은 쓸모가 없다');
    const bad = checkRelease(r.out, { base: r.base, search: r.search }); console.log(bad.length ? `검사에서 걸린 것 ${bad.length}개:\n  ${bad.join('\n  ')}` : '검사: 문제 없음'); process.exit(bad.length ? 1 : 0);
  } catch (e) { console.error(String(e && e.message || e)); process.exit(2); }
}
