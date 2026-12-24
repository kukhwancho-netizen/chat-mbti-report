// woff2 글꼴 파일 안의 이름 표(name)를 읽고 고쳐 쓴다. 바깥 도구 없이 node만으로 돈다(브로틀리는 node에 들어 있다).
// 왜: 나눔명조의 라이선스(SIL OFL 1.1)에는 「예약된 글꼴 이름」이 있다. 글자를 덜어 낸 파일은 고친 판이므로 그 이름을 글꼴 이름으로 쓸 수 없다.
// 하는 일: 이름 표의 「글꼴 이름」 칸(1·2·3·4·6, 있으면 16·17·18·21·22)만 새 이름으로 바꾸고, 원본의 저작권 줄(0)과 라이선스 안내(13·14)를 적는다.
//          글자 모양·치수 등 다른 표는 한 바이트도 바꾸지 않는다(다시 풀어 견준 뒤에만 적는다).
// 쓰는 법: node v4/tests/font_names.mjs <파일.woff2>            (이름 표를 보여 준다)
//          node v4/tests/font_names.mjs --check                  (assets/fonts의 글꼴에 예약된 이름이 남았는지 본다)
//          node v4/tests/font_names.mjs <파일.woff2> --out <새 파일> --family "새 이름" --style Regular|Bold --copyright "…"
import { readFileSync, writeFileSync } from 'node:fs';
import zlib from 'node:zlib';

const KNOWN = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill'];
const pad4 = (n) => (n + 3) & ~3;

function readBase128(buf, at) { let v = 0; for (let i = 0; i < 5; i++) { if (at + i >= buf.length) throw new Error('UIntBase128: 파일이 중간에 끊겼다'); const b = buf[at + i]; if (i === 0 && b === 0x80) throw new Error('UIntBase128: 앞에 0이 있다'); v = v * 128 + (b & 0x7f); if (!(b & 0x80)) return [v, at + i + 1]; } throw new Error('UIntBase128: 너무 길다'); }
function writeBase128(v) { const out = [v & 0x7f]; v = Math.floor(v / 128); while (v > 0) { out.unshift((v & 0x7f) | 0x80); v = Math.floor(v / 128); } return Buffer.from(out); }

/** woff2를 풀어 { head, tables:[{ tag, flags, transformed, origLength, length, offset }], data(풀린 바이트), rest(뒤에 붙은 메타·사적 자료) }로 돌려준다. */
export function openWoff2(buf) {
  if (buf.readUInt32BE(0) !== 0x774f4632) throw new Error('woff2가 아니다');
  const head = { flavor: buf.readUInt32BE(4), length: buf.readUInt32BE(8), numTables: buf.readUInt16BE(12), totalSfntSize: buf.readUInt32BE(16), totalCompressedSize: buf.readUInt32BE(20), major: buf.readUInt16BE(24), minor: buf.readUInt16BE(26), metaOffset: buf.readUInt32BE(28), metaLength: buf.readUInt32BE(32), metaOrigLength: buf.readUInt32BE(36), privOffset: buf.readUInt32BE(40), privLength: buf.readUInt32BE(44) };
  if (head.flavor === 0x74746366) throw new Error('묶음 글꼴(ttc)은 다루지 않는다');
  let at = 48, off = 0; const tables = [];
  for (let i = 0; i < head.numTables; i++) {
    const flags = buf[at++], idx = flags & 0x3f, ver = flags >> 6; let tag;
    if (idx === 63) { tag = buf.toString('latin1', at, at + 4); at += 4; } else tag = KNOWN[idx];
    let origLength, tl; [origLength, at] = readBase128(buf, at);
    const transformed = (tag === 'glyf' || tag === 'loca') ? ver === 0 : ver !== 0;
    if (transformed) [tl, at] = readBase128(buf, at);
    const length = transformed ? tl : origLength;
    tables.push({ tag, flags, transformed, origLength, length, offset: off }); off += length;
  }
  const data = zlib.brotliDecompressSync(buf.subarray(at, at + head.totalCompressedSize));
  if (data.length !== off) throw new Error(`풀린 길이가 표와 다르다: ${data.length} != ${off}`);
  const tail = at + head.totalCompressedSize;
  if (head.metaOffset || head.privOffset) throw new Error('메타·사적 자료가 붙은 파일은 다루지 않는다');
  if (pad4(tail) < buf.length && buf.length - tail > 3) throw new Error('끝에 모르는 자료가 있다');
  if (buf.length !== head.length || buf.length !== pad4(tail)) throw new Error(`파일 길이가 맞지 않다(머리말 ${head.length}, 실제 ${buf.length}, 자료 끝 ${tail}): 브라우저가 풀지 못한다`);
  return { head, tables, data };
}

/** 이름 표를 풀어 [{ platform, encoding, language, id, text }] */
export function readNames(tb) {
  if (tb.readUInt16BE(0) !== 0) throw new Error('이름 표의 꼴(format 1: 언어 이름표가 붙은 것)은 다루지 않는다');
  const count = tb.readUInt16BE(2), so = tb.readUInt16BE(4), out = [];
  for (let i = 0; i < count; i++) {
    const r = 6 + i * 12, platform = tb.readUInt16BE(r), encoding = tb.readUInt16BE(r + 2), language = tb.readUInt16BE(r + 4), id = tb.readUInt16BE(r + 6), len = tb.readUInt16BE(r + 8), o = tb.readUInt16BE(r + 10), raw = tb.subarray(so + o, so + o + len);
    out.push({ platform, encoding, language, id, text: decode(platform, encoding, raw) });
  }
  return out;
}
const utf16be = (s) => { const b = Buffer.from(s, 'utf16le'); b.swap16(); return b; };
function decode(platform, encoding, raw) {
  if (platform === 3 || platform === 0) { const b = Buffer.from(raw); b.swap16(); return b.toString('utf16le'); }
  if (platform === 1 && encoding === 0) return raw.toString('latin1'); // 맥 로마자: 영문만 믿는다
  return '\u0000hex:' + raw.toString('hex'); // 모르는 부호: 손대지 않고 그대로 옮긴다
}
function encode(platform, encoding, text) {
  if (text.startsWith('\u0000hex:')) return Buffer.from(text.slice(5), 'hex');
  if (platform === 3 || platform === 0) return utf16be(text);
  return Buffer.from(text, 'latin1');
}
export function writeNames(records) {
  const recs = [...records].sort((a, b) => a.platform - b.platform || a.encoding - b.encoding || a.language - b.language || a.id - b.id);
  const pool = [], seen = new Map(); let size = 0;
  const head = Buffer.alloc(6 + recs.length * 12); head.writeUInt16BE(0, 0); head.writeUInt16BE(recs.length, 2); head.writeUInt16BE(head.length, 4);
  recs.forEach((r, i) => {
    const raw = encode(r.platform, r.encoding, r.text), key = raw.toString('hex'); let o = seen.get(key);
    if (o === undefined) { o = size; seen.set(key, o); pool.push(raw); size += raw.length; }
    const at = 6 + i * 12; head.writeUInt16BE(r.platform, at); head.writeUInt16BE(r.encoding, at + 2); head.writeUInt16BE(r.language, at + 4); head.writeUInt16BE(r.id, at + 6); head.writeUInt16BE(raw.length, at + 8); head.writeUInt16BE(o, at + 10);
  });
  return Buffer.concat([head, ...pool]);
}

/** 이름 표만 바꿔 다시 묶는다. 다른 표의 바이트는 그대로다. */
export function rebuild({ head, tables, data }, newName) {
  const t = tables.find((x) => x.tag === 'name'); if (!t || t.transformed) throw new Error('이름 표가 없다');
  const body = Buffer.concat([data.subarray(0, t.offset), newName, data.subarray(t.offset + t.length)]);
  const dir = Buffer.concat(tables.map((x) => {
    const idx = KNOWN.indexOf(x.tag), parts = [Buffer.from([x.flags])];
    if ((x.flags & 0x3f) === 63) parts.push(Buffer.from(x.tag, 'latin1')); else if (idx !== (x.flags & 0x3f)) throw new Error('표 이름이 어긋난다');
    const orig = x === t ? newName.length : x.origLength; parts.push(writeBase128(orig)); if (x.transformed) parts.push(writeBase128(x.length));
    return Buffer.concat(parts);
  }));
  const packed = zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_LGWIN]: 24, [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_FONT, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: body.length } });
  // 파일 길이는 4의 배수로 맞춘다(끝에 0을 채운다). 맞추지 않으면 브라우저가 글꼴을 풀지 못하고 버린다
  const h = Buffer.alloc(48), raw = 48 + dir.length + packed.length, total = pad4(raw), fill = Buffer.alloc(total - raw);
  h.writeUInt32BE(0x774f4632, 0); h.writeUInt32BE(head.flavor, 4); h.writeUInt32BE(total, 8); h.writeUInt16BE(head.numTables, 12); h.writeUInt16BE(0, 14);
  h.writeUInt32BE(head.totalSfntSize - pad4(t.origLength) + pad4(newName.length), 16); h.writeUInt32BE(packed.length, 20); h.writeUInt16BE(head.major, 24); h.writeUInt16BE(head.minor, 26);
  return Buffer.concat([h, dir, packed, fill]);
}

/** 글꼴 이름을 적는 칸. 이 칸에 예약된 이름이 들면 안 된다. 0(저작권)·7(상표)·13·14(라이선스)는 알림 글이라 원본 이름이 나올 수 있다. */
export const NAME_IDS = [1, 3, 4, 6, 16, 17, 18, 20, 21, 22, 25];
/** 글꼴 이름 칸만 새로 적는다. 저작권(0)과 라이선스(13·14)는 주어진 글로 적고, 나머지 알림 칸은 그대로 둔다. */
export function rename(records, { family, style, ps, copyright, license, licenseUrl }) {
  if (!family || !/^[\x20-\x7e]{1,60}$/.test(family) || !/^[A-Za-z]{1,20}$/.test(style || '')) throw new Error('--family 는 영문 이름, --style 은 Regular·Bold 같은 한 낱말이어야 한다');
  const full = style === 'Regular' ? family : `${family} ${style}`, post = ps || `${family.replace(/[^A-Za-z0-9]/g, '')}-${style}`;
  if (!/^[\x21-\x7e]{1,63}$/.test(post) || /[\[\](){}<>\/%]/.test(post)) throw new Error(`포스트스크립트 이름으로 쓸 수 없다(빈칸·괄호 없이 영문 63자까지): ${post}`);
  const set = { 1: family, 2: style, 3: `${post};subset`, 4: full, 6: post, ...(copyright ? { 0: copyright } : {}), ...(license ? { 13: license } : {}), ...(licenseUrl ? { 14: licenseUrl } : {}) };
  const keep = records.filter((r) => !(r.id in set) && ![16, 17, 18, 20, 21, 22, 25].includes(r.id)); // 옛 이름이 든 칸과 다른 언어로 적힌 옛 이름은 뺀다
  return [...keep, ...Object.entries(set).map(([id, text]) => ({ platform: 3, encoding: 1, language: 0x409, id: +id, text }))];
}
/** 파일 하나의 글꼴 이름 칸을 읽는다 → [{ id, text }] */
export function fontNames(buf) { const f = openWoff2(buf), t = f.tables.find((x) => x.tag === 'name'); return readNames(f.data.subarray(t.offset, t.offset + t.length)); }
/** 라이선스 글의 머리에서 예약된 글꼴 이름을 읽는다(「with Reserved Font Name A, B, …」). 없으면 빈 목록. */
export function reservedNames(licenseText) {
  const head = licenseText.split(/This Font Software is licensed/)[0].replace(/\s+/g, ' '), m = head.match(/Reserved Font Names? (.+)$/i);
  return m ? m[1].split(',').map((x) => x.replace(/^['"‘’“”\s]+|['"‘’“”.\s]+$/g, '')).filter(Boolean) : [];
}

if (process.argv[1] && process.argv[1].endsWith('font_names.mjs')) {
  const arg = (k) => { const i = process.argv.indexOf('--' + k); if (i < 0) return null; const v = process.argv[i + 1]; if (v === undefined || v.startsWith('--')) throw new Error(`--${k} 뒤에 값이 없다`); return v; };
  if (process.argv.includes('--check')) {
    const { checkFonts } = await import('./fonts.test.mjs').catch(() => ({})); if (!checkFonts) { console.error('fonts.test.mjs가 없다'); process.exit(1); }
    const bad = checkFonts(); console.log(bad.length ? bad.join('\n') : '예약된 글꼴 이름이 남은 곳 없음'); process.exit(bad.length ? 1 : 0);
  }
  const file = process.argv[2], f = openWoff2(readFileSync(file)), nt = f.tables.find((x) => x.tag === 'name'), names = readNames(f.data.subarray(nt.offset, nt.offset + nt.length));
  if (!arg('out')) {
    console.log(file, `표 ${f.tables.length}개:`, f.tables.map((x) => x.tag.trim()).join(' '));
    for (const n of names) console.log(`  [${n.platform}/${n.encoding}/${n.language.toString(16)}] ${n.id}: ${n.text.startsWith('\u0000') ? n.text.slice(1, 60) : n.text.slice(0, 160).replace(/\n/g, ' ')}`);
  } else {
    const next = rename(names, { family: arg('family'), style: arg('style') || 'Regular', ps: arg('ps'), copyright: arg('copyright'), license: arg('license'), licenseUrl: arg('license-url') });
    const out = rebuild(f, writeNames(next));
    const g = openWoff2(out), gn = g.tables.find((x) => x.tag === 'name');
    // 이름 표 말고는 모두 같은지 다시 풀어 견준 뒤에만 적는다
    for (const x of f.tables) { if (x.tag === 'name') continue; const y = g.tables.find((z) => z.tag === x.tag); if (!y || !f.data.subarray(x.offset, x.offset + x.length).equals(g.data.subarray(y.offset, y.offset + y.length))) throw new Error(`${x.tag} 표가 달라졌다`); }
    writeFileSync(arg('out'), out);
    console.log(`적음: ${arg('out')} (${out.length}바이트, 이름 표 ${nt.length} → ${gn.length}바이트, 다른 표 ${f.tables.length - 1}개는 그대로)`);
  }
}
