// 결과 엽서(링크): 결과 카드 앞면 넉 장과 열한 갈래의 다섯 칸을 표의 번호로만 적고, 그 번호에서 앞면을 다시 짓는다.
// 화면 코드가 없는 순수 모듈이다(DOM·난수·시계·저장소·주소 없음). node에서 바로 시험한다: tests/note_code.test.mjs, tests/note_tables.test.mjs
// 싣는 것: 엽서에 그릴 동물(띠가 아니라 본인이 고른 그림), 다섯 칸 눈금 열하나, 별호·국밥·이럴 때·길동무 앞면의 줄 번호, 본인이 적은 이름.
// 칸이 없어 실수로도 실리지 않는 것: 태어난 날·시각·곳, 띠와 털빛, 나이, 사주에서 나온 값, 씨앗·회차·소금, 낱낱의 답,
// 「길에서 만난 이들이 본 나」, 「살며 기른 것」(나이대를 짐작하게 해 1판에서 뺐다), 「왜?」, 고운 눈금 값.
// 번호는 표 안의 자리다. 공개한 뒤에는 표의 끝에만 덧붙이고 글은 제자리에서 고친다(tests/note_tables.test.mjs가 자리와 성향 글자를 얼려 둔다).
import { AXES, TRAITS, TRAVELER } from './scenes.js';
import { NICKNAMES, BLANK_NICKNAMES, DAILY, MATES, BOWLS, HALF_BOWLS, SOMETIMES, BLANKS } from './persona-cards-text.js';

/** 표의 판 번호. 가운데 끼우기·빼기·차례 바꾸기·칸 넘침이 필요하면 올린다. r, 글자표, 끝의 검사 두 글자는 판이 바뀌어도 그대로 둔다. */
export const NOTE_EDITION = 1;
/** 차례 상수. 객체의 열쇠 차례에 기대지 않고 글자로 적어 둔다(엔진과 어긋나면 시험이 잡는다). */
export const NOTE_DIMS = Object.freeze(['EI', 'SN', 'TF', 'JP', 'newness', 'risk', 'warmth', 'endure', 'steer', 'together', 'beyond']);
export const NOTE_SCENES = Object.freeze(['trip', 'chat', 'food', 'late']);
export const NOTE_TEMPERS = Object.freeze(['newness', 'risk', 'warmth', 'endure']);
export const NOTE_ANIMALS = Object.freeze(['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'sheep', 'monkey', 'rooster', 'dog', 'pig']);
/** 동물 이름. persona-cards.js의 ANIMALS와 같은 표다(그쪽은 내보내지 않아 한 번 더 적는다. 어긋나면 왕복 시험이 잡는다). */
export const NOTE_ANIMAL_KO = Object.freeze({ rat: '쥐', ox: '소', tiger: '호랑이', rabbit: '토끼', dragon: '용', snake: '뱀', horse: '말', sheep: '양', monkey: '원숭이', rooster: '닭', dog: '강아지', pig: '돼지' });
export const NOTE_NAME_MAX = 8;
/** 주소에 쓰는 글자 64개(값은 자리 번호). JSON, 퍼센트 부호, 한글 날것, atob를 쓰지 않는다. */
export const A64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
/** 받는 쪽이 읽는 가장 긴 글자열. 이보다 길면 구겨진 엽서로 본다. */
export const NOTE_MAX = 200;
/** 이보다 짧으면 엽서로 보지 않는다(안내 없이 평소 첫 화면). */
export const NOTE_MIN = 12;

const IDX = new Map([...A64].map((c, i) => [c, i]));
const MIX = NOTE_TEMPERS.slice(0, 3); // 국밥 묶음에 쓰는 기질 셋
const BODY_BITS = 4 + 26 + 12 + 4 + 18 + 9 + 8 + 4; // 이름을 뺀 몸통 85비트
// 성향 글자: 한 글자가 갈래와 쪽 하나. persona-cards.js의 CODES와 같은 표다.
const CODES = Object.freeze({
  E: ['EI', 1], I: ['EI', -1], S: ['SN', 1], N: ['SN', -1], T: ['TF', 1], F: ['TF', -1], J: ['JP', 1], P: ['JP', -1],
  A: ['newness', 1], a: ['newness', -1], R: ['risk', 1], r: ['risk', -1], W: ['warmth', 1], w: ['warmth', -1], D: ['endure', 1], d: ['endure', -1],
  H: ['steer', 1], h: ['steer', -1], G: ['together', 1], g: ['together', -1], B: ['beyond', 1], b: ['beyond', -1],
});
const TITLES = Object.freeze({ nickname: '별호', gukbap: '나라는 국밥', daily: '이럴 때 나는', mates: '길동무' });
const NICK_NOTE = '별호 속 이야기와 숫자는 비유입니다. 실제로 세어 보지는 않았습니다.'; // 엔진의 안내에서 「왜?」 문장만 뺀 것(엽서에는 「왜?」가 없다)
const DAILY_NOTE = '이런 일이 있었다는 말이 아니라, 고른 답으로 그려 본 모습입니다.';
const MATE_TITLES = ['찰떡 길동무', '찰떡일지도 모르는 길동무'];

// ── 검사 두 글자: 오타와 잘림을 거른다. 누가 만든 엽서인지 보증하지는 않는다 ──
const fold = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; };
const check2 = (s) => { const h = fold(s); return A64[(h >>> 5) & 31] + A64[h & 31]; };

// ── 다섯 칸: 0 모름, 1 조금 −, 2 조금 +, 3 뚜렷 −, 4 뚜렷 + ──
const at = (st, d) => st[NOTE_DIMS.indexOf(d)] | 0;
const known = (st, d) => at(st, d) > 0;
const plus = (st, d) => at(st, d) % 2 === 0;
const clear = (st, d) => at(st, d) >= 3;
const fits = (st, line) => [...line.codes].every((c) => CODES[c] && known(st, CODES[c][0]) && plus(st, CODES[c][0]) === CODES[c][1] > 0);
const tierOf = (st, line) => ([...line.codes].every((c) => clear(st, CODES[c][0])) ? 'clear' : 'leaning');
const sideName = (d, up) => (AXES[d] ? AXES[d][up ? 'plusSide' : 'minusSide'] : TRAITS[d][up ? 'plus' : 'minus']);

// ── 이름: 한글 음절과 영문 글자만, 여덟 자까지 ──
/** 엽서에 적을 이름으로 거른다. 풀어 쓴 자모는 한 글자로 모으고, 숫자·빈칸·그림 글자·보이지 않는 글자·낱자는 뺀다. */
export function noteName(s) {
  let t = String(s == null ? '' : s); try { t = t.normalize('NFC'); } catch (_) { /* 모을 수 없는 글은 그대로 거른다 */ }
  return [...t].filter((ch) => /^[가-힣A-Za-z]$/.test(ch)).slice(0, NOTE_NAME_MAX).join('');
}
// 막을 낱말의 어근(욕설·위협·성적 낱말, 운영 쪽을 사칭하는 낱말). 영문은 소문자로 바꾼 뒤 견준다. 완전할 수 없다: 줄이는 장치이지 막는 장치가 아니다.
const BLOCK = Object.freeze([
  '운영자', '운영진', '운영팀', '관리자', '관리팀', '공식', '고객센터', '상담원', '담당자', '본사', '경찰', '검찰', '법원', '국세청', '금감원', '은행', '카드사', '수사', '당첨', '환불',
  'admin', 'official', 'support', 'police', 'manager', 'operator', 'staff', 'system', 'helpdesk', 'moderator', 'security', 'service',
  '씨발', '시발', '씨팔', '시팔', '씨바', '쌍년', '썅', '병신', '븅신', '개새', '새끼', '좆', '존나', '지랄', '미친놈', '미친년', '창녀', '걸레년', '느금', '니애미', '엠창', '닥쳐', '꺼져',
  '죽여', '죽인다', '죽일', '죽어라', '살인', '자살', '강간', '성폭', '칼빵', '찌른다',
  '섹스', '야동', '보지', '자지', '젖꼭지', '딸딸이', '성기',
  'fuck', 'shit', 'bitch', 'cunt', 'pussy', 'sex', 'porn', 'rape', 'nazi', 'nigg', 'asshole', 'bastard', 'whore', 'slut', 'murder', 'suicide',
]);
/** 엽서 이름에 쓸 수 없는 낱말이 들었는가. 보내는 쪽은 칸 아래에 알리고, 받는 쪽은 이름만 버려 「친구의 엽서」로 보인다. */
export const nameBlocked = (name) => { const t = noteName(name).toLowerCase(); return !!t && BLOCK.some((w) => t.includes(w)); };
const charCode = (ch) => { const c = ch.codePointAt(0); return c >= 0xac00 && c <= 0xd7a3 ? c - 0xac00 : c >= 65 && c <= 90 ? 11172 + c - 65 : c >= 97 && c <= 122 ? 11198 + c - 97 : -1; };
const charOf = (n) => (n <= 11171 ? String.fromCodePoint(0xac00 + n) : n <= 11197 ? String.fromCharCode(65 + n - 11172) : n <= 11223 ? String.fromCharCode(97 + n - 11198) : null);

// ── 비트 싸기와 풀기(큰 자리부터) ──
function writer() {
  const b = [];
  return { put(v, n) { v = Math.max(0, Math.floor(+v || 0)); for (let i = n - 1; i >= 0; i--) b.push(Math.floor(v / 2 ** i) % 2); },
    text() { const c = b.slice(); while (c.length % 6) c.push(0); let s = ''; for (let i = 0; i < c.length; i += 6) s += A64[c.slice(i, i + 6).reduce((a, x) => a * 2 + x, 0)]; return s; } };
}
function reader(body) {
  const b = []; for (const ch of body) { const v = IDX.get(ch); for (let i = 5; i >= 0; i--) b.push((v >> i) & 1); }
  let p = 0;
  return { take(n) { if (p + n > b.length) throw new Error('short'); let v = 0; for (let i = 0; i < n; i++) v = v * 2 + b[p++]; return v; }, left: () => b.length - p, rest: () => b.slice(p).reduce((a, x) => a + x, 0) };
}
const canon = (p) => JSON.stringify([p.animal | 0, p.st.map((x) => x | 0), [p.nick.blank ? 1 : 0, p.nick.i | 0, p.nick.some | 0], [p.bowl.a | 0, p.bowl.b | 0],
  [[p.daily[0].blank ? 1 : 0, p.daily[0].scene | 0, p.daily[0].i | 0], p.daily[1] ? [p.daily[1].scene | 0, p.daily[1].i | 0] : null], [p.mates.blank ? 1 : 0, p.mates.i | 0, p.mates.adj ? 1 : 0], String(p.name || '')]);

/**
 * 고른 것(picks)을 주소의 # 뒤에 실을 글자열로 싼다 → 'r' + 판 글자 + 몸통 + 검사 두 글자. 이름이 없으면 19자, 여덟 자면 37자다.
 * 싼 것을 그 자리에서 다시 풀어 같은 값이 나올 때만 돌려준다. 아니면 null(엽서를 만들지 않는다).
 * picks = { animal 0~12, st [다섯 칸 × 열하나], nick { blank, i, some }, bowl { a, b }, daily [{ blank, scene, i }, { scene, i } | null], mates { blank, i, adj }, name }
 */
export function packNote(picks) {
  try {
    const p = picks, w = writer(), name = [...String(p.name || '')];
    w.put(p.animal, 4);
    w.put(NOTE_DIMS.reduce((sum, _, k) => sum + (p.st[k] | 0) * 5 ** k, 0), 26);
    w.put(p.nick.blank ? 1 : 0, 1); w.put(p.nick.i, 8); w.put(p.nick.some, 3);
    w.put(p.bowl.a, 2); w.put(p.bowl.b, 2);
    const [d0, d1] = p.daily;
    w.put(d0.blank ? 1 : 0, 1); w.put(d0.scene, 2); w.put(d0.i, 6);
    w.put(d1 ? 1 : 0, 1); w.put(d1 ? d1.scene : 0, 2); w.put(d1 ? d1.i : 0, 6);
    w.put(p.mates.blank ? 1 : 0, 1); w.put(p.mates.i, 7); w.put(p.mates.adj ? 1 : 0, 1);
    w.put(0, 8); // 「살며 기른 것」 자리: 1판에서는 싣지 않고 0으로 채운다. 받는 쪽은 0이 아니면 거절한다
    w.put(name.length, 4); for (const ch of name) w.put(charCode(ch), 14);
    const head = `r${A64[NOTE_EDITION]}${w.text()}`, out = head + check2(head), back = readNote(out);
    return back.ok && canon(back.picks) === canon(p) ? out : null;
  } catch (_) { return null; }
}

const NONE = Object.freeze({ ok: false, why: 'none' }), BROKEN = Object.freeze({ ok: false, why: 'broken' }), OLDER = Object.freeze({ ok: false, why: 'older' }), NEWER = Object.freeze({ ok: false, why: 'newer' });
/**
 * 주소의 # 뒤 글자열을 푼다 → { ok: true, picks } 또는 { ok: false, why }. 던지지 않는다. JSON으로 풀거나 객체에 합치지 않는다.
 * why: 'none'(엽서가 아니다: r로 시작하지 않거나 12자가 안 된다. 안내 없이 평소 첫 화면) · 'broken'(구겨진 엽서) · 'older'(바랜 엽서) · 'newer'(새 우표 엽서)
 * 푸는 차례: 글자표 밖 글자에서 자름 → r과 글자표(200자까지) → 검사 두 글자 → 판 글자 → 그 판의 길이와 칸.
 * 칸의 뜻은 「실린 줄 자신의 성향 글자와 눈금이 맞는지」만 본다. 오타를 거르는 장치이지, 꾸민 엽서를 막는 장치가 아니다.
 */
export function readNote(text) {
  try {
    let s = String(text == null ? '' : text); if (s[0] === '#') s = s.slice(1);
    let n = 0; while (n < s.length && n <= NOTE_MAX && IDX.has(s[n])) n++; // 메신저가 뒤에 ?…, &… 를 붙여도 읽힌다
    s = s.slice(0, n);
    if (s[0] !== 'r' || s.length < NOTE_MIN) return NONE;
    if (s.length > NOTE_MAX) return BROKEN;
    if (check2(s.slice(0, -2)) !== s.slice(-2)) return BROKEN;
    const edition = IDX.get(s[1]);
    if (edition < NOTE_EDITION) return OLDER;
    if (edition > NOTE_EDITION) return NEWER;
    return read1(s.slice(2, -2));
  } catch (_) { return BROKEN; }
}
function read1(body) {
  const r = reader(body); let late = false; // late: 번호가 이 화면의 표보다 크다(뒤에 덧붙인 줄일 수 있다: 새 우표 엽서)
  const row = (table, i) => { const x = Array.isArray(table) ? table[i] : undefined; if (x === undefined) late = true; return x; };
  const animal = r.take(4); if (animal > NOTE_ANIMALS.length) return BROKEN;
  const scale = r.take(26); if (scale >= 5 ** NOTE_DIMS.length) return BROKEN;
  const st = NOTE_DIMS.map((_, k) => Math.floor(scale / 5 ** k) % 5);
  // 별호: 표(0 별호 표, 1 빈 별호 표) + 줄 번호 + 덧말(「조금」일 때만 1~)
  const nick = { blank: r.take(1), i: r.take(8), some: r.take(3) };
  if (nick.blank) { row(BLANK_NICKNAMES, nick.i); if (nick.some) return BROKEN; }
  else { const line = row(NICKNAMES, nick.i); if (line) { if (!fits(st, line)) return BROKEN; if ((tierOf(st, line) === 'leaning') !== nick.some > 0) return BROKEN; if (nick.some) row(SOMETIMES, nick.some - 1); } }
  // 국밥: 기질 셋을 다 알면 묶음(앞 칸 0), 하나라도 모르면 가장 또렷한 기질 하나, 넷 다 모르면 「없음」
  const bowl = { a: r.take(2), b: r.take(2) };
  if (MIX.every((d) => known(st, d))) { if (bowl.a) return BROKEN; row(BOWLS[MIX.map((d) => (plus(st, d) ? '+' : '-')).join('')], bowl.b); }
  else if (NOTE_TEMPERS.some((d) => known(st, d))) { const d = NOTE_TEMPERS[bowl.a]; if (!known(st, d)) return BROKEN; row((HALF_BOWLS[d] || {})[plus(st, d) ? '+' : '-'], bowl.b); }
  else { if (bowl.a) return BROKEN; row(HALF_BOWLS.none, bowl.b); }
  // 이럴 때 나는: 앞면의 한두 줄
  const d0 = { blank: r.take(1), scene: r.take(2), i: r.take(6) }, has = r.take(1), d1 = { scene: r.take(2), i: r.take(6) };
  if (d0.blank) { row(BLANKS.daily, d0.i); if (has) return BROKEN; } // 첫 줄이 빈 글이면 둘째 줄은 없다
  else { const line = row(DAILY[NOTE_SCENES[d0.scene]].lines, d0.i); if (line && !fits(st, line)) return BROKEN; }
  if (!has) { if (d1.scene || d1.i) return BROKEN; }
  else { const line = row(DAILY[NOTE_SCENES[d1.scene]].lines, d1.i); if (line && !fits(st, line)) return BROKEN; }
  // 길동무: 찰떡 한 줄. adj는 앞면 줄이 「조금」인데 카드 구석 표시는 「뚜렷」일 때만 1
  const mates = { blank: r.take(1), i: r.take(7), adj: r.take(1) };
  if (mates.blank) { row(BLANKS.mates, mates.i); if (mates.adj) return BROKEN; }
  else { const line = row(MATES, mates.i); if (line) { if (!fits(st, line)) return BROKEN; if (mates.adj && tierOf(st, line) !== 'leaning') return BROKEN; } }
  if (r.take(8) !== 0) return BROKEN; // 「살며 기른 것」 자리는 1판에서 늘 0이다
  const len = r.take(4); if (len > NOTE_NAME_MAX) return BROKEN;
  let name = ''; for (let k = 0; k < len; k++) { const ch = charOf(r.take(14)); if (ch == null) return BROKEN; name += ch; }
  if (r.left() >= 6 || r.rest() !== 0) return BROKEN; // 길이가 이름 글자 수와 딱 맞고 채움 비트는 0이다(같은 결과는 글자열 하나)
  if (late) return NEWER;
  return { ok: true, picks: { animal, st, nick, bowl, daily: [d0, has ? d1 : null], mates, name } };
}

/**
 * 카드 글에서 표의 번호를 되찾는다 → picks 또는 null(번호를 못 찾았거나, 아는 갈래가 하나도 없는 판: 엽서를 만들지 않는다).
 * cards는 resultCards의 결과. result에서 읽는 것은 axes·traits의 tier와 lean의 부호뿐이다: 씨앗, 답, 사주, 나이는 읽지 않는다.
 * animal은 본인이 엽서에 그리기로 고른 동물(rat … pig)이고 없으면 그리지 않는다. name은 거른 뒤, 막을 낱말이 들었으면 비운다.
 */
export function notePicks(cards, result, { animal = null, name = '' } = {}) {
  try {
    const read = { ...result.axes, ...result.traits };
    const st = NOTE_DIMS.map((d) => { const x = read[d]; return !x || (x.tier !== 'clear' && x.tier !== 'leaning') ? 0 : (x.tier === 'clear' ? 3 : 1) + (x.lean > 0 ? 1 : 0); });
    if (!st.some(Boolean)) return null;
    const by = (id) => cards.find((c) => c && c.id === id), lineOf = (lines, text) => lines.findIndex((l) => l.text[0] === text);
    // 별호
    const nc = by('nickname'); let nick;
    const ni = NICKNAMES.findIndex((l) => l.text[0] === nc.word);
    if (ni >= 0 && nc.tier !== 'open') {
      const body = NICKNAMES[ni].text[1]; let some = 0;
      if (nc.tier === 'leaning') { if (!nc.text.startsWith(`${body} `)) return null; some = SOMETIMES.indexOf(nc.text.slice(body.length + 1)) + 1; if (!some) return null; }
      nick = { blank: 0, i: ni, some };
    } else { const bi = BLANK_NICKNAMES.findIndex(([word]) => word === nc.word); if (bi < 0) return null; nick = { blank: 1, i: bi, some: 0 }; }
    // 국밥
    const gk = by('gukbap'), nameIn = (rows) => (Array.isArray(rows) ? rows.findIndex(([n]) => n === gk.name) : -1); let bowl = null;
    if (MIX.every((d) => known(st, d))) bowl = { a: 0, b: nameIn(BOWLS[MIX.map((d) => (plus(st, d) ? '+' : '-')).join('')]) };
    else if (NOTE_TEMPERS.some((d) => known(st, d))) { NOTE_TEMPERS.forEach((d, a) => { if (bowl || !known(st, d)) return; const b = nameIn(HALF_BOWLS[d][plus(st, d) ? '+' : '-']); if (b >= 0) bowl = { a, b }; }); }
    else bowl = { a: 0, b: nameIn(HALF_BOWLS.none) };
    if (!bowl || bowl.b < 0) return null;
    // 이럴 때 나는: 앞면에 보이는 한두 줄
    const items = by('daily').items;
    const one = (it) => { const scene = NOTE_SCENES.indexOf(it.id); if (scene < 0) return null; const blank = it.tier === 'open', i = blank ? BLANKS.daily.indexOf(it.text) : lineOf(DAILY[it.id].lines, it.text); return i < 0 ? null : { blank: blank ? 1 : 0, scene, i }; };
    const d0 = one(items[0]); if (!d0) return null; let d1 = null;
    if (!d0.blank && items[1] && items[1].tier !== 'open') { const x = one(items[1]); if (!x) return null; d1 = { scene: x.scene, i: x.i }; }
    // 길동무: 찰떡 한 줄
    const mc = by('mates'); let mates;
    if (mc.items && mc.items.length) { const i = lineOf(MATES, mc.items[0].text); if (i < 0) return null; mates = { blank: 0, i, adj: mc.tier === 'clear' && mc.items[0].tier === 'leaning' ? 1 : 0 }; }
    else { const i = BLANKS.mates.indexOf(mc.text); if (i < 0) return null; mates = { blank: 1, i, adj: 0 }; }
    const who = NOTE_ANIMALS.indexOf(animal) + 1, nm = noteName(name);
    return { animal: who, st, nick, bowl, daily: [d0, d1], mates, name: nameBlocked(nm) ? '' : nm };
  } catch (_) { return null; }
}

/**
 * 번호에서 엽서를 짓는다 → { name, animal, cards: [{ id, kind, title, tier, front, note }], letters: [{ dim, ch, tier }], rows: [{ dim, name, minus, plus, state }] } 또는 null.
 * 글은 모두 이 저장소의 표에서만 나온다. 문턱 셈을 다시 하지 않고 실린 다섯 칸에서 뚜렷·조금을 읽는다.
 * 막을 낱말이 든 이름은 버린다(엽서는 그대로 보인다).
 */
export function noteCards(picks) {
  try {
    const p = picks, st = p.st, tier3 = (d) => (!known(st, d) ? 'open' : clear(st, d) ? 'clear' : 'leaning');
    const animal = p.animal ? NOTE_ANIMALS[p.animal - 1] : null, who = animal ? NOTE_ANIMAL_KO[animal] : TRAVELER, cards = [];
    const card = (id, tier, front, note = '') => cards.push({ id, kind: id, title: TITLES[id], tier, front, note });
    // 별호: 큰 글 = 낱말 + 동물 이름(없으면 엔진의 기본 낱말), 작은 글 = 줄 글(「조금」이면 덧말이 붙는다)
    if (p.nick.blank) { const [word, text] = BLANK_NICKNAMES[p.nick.i]; card('nickname', 'open', [{ big: `${word} ${who}`, small: text, tier: 'open' }], NICK_NOTE); }
    else { const line = NICKNAMES[p.nick.i], tier = tierOf(st, line), [word, text] = line.text; card('nickname', tier, [{ big: `${word} ${who}`, small: tier === 'leaning' ? `${text} ${SOMETIMES[p.nick.some - 1]}` : text, tier }], NICK_NOTE); }
    // 나라는 국밥
    if (MIX.every((d) => known(st, d))) { const [name, text] = BOWLS[MIX.map((d) => (plus(st, d) ? '+' : '-')).join('')][p.bowl.b], tier = MIX.every((d) => clear(st, d)) ? 'clear' : 'leaning'; card('gukbap', tier, [{ big: name, small: text, tier }]); }
    else if (NOTE_TEMPERS.some((d) => known(st, d))) { const d = NOTE_TEMPERS[p.bowl.a], [name, text] = HALF_BOWLS[d][plus(st, d) ? '+' : '-'][p.bowl.b], tier = tier3(d); card('gukbap', tier, [{ big: name, small: text, tier }]); }
    else { const [name, text] = HALF_BOWLS.none[p.bowl.b]; card('gukbap', 'open', [{ big: name, small: text, tier: 'open' }]); }
    // 이럴 때 나는: 카드 표시는 첫 줄의 표시
    const daily = (x, blank) => { const { title, lines } = DAILY[NOTE_SCENES[x.scene]]; if (blank) return { big: BLANKS.daily[x.i], small: title, tier: 'open' }; const line = lines[x.i], tier = tierOf(st, line); return { big: line.text[0], small: tier === 'leaning' ? `${title}, 어떤 날은` : title, tier }; };
    const front = [daily(p.daily[0], !!p.daily[0].blank), ...(p.daily[1] ? [daily(p.daily[1], false)] : [])];
    card('daily', front[0].tier, front, DAILY_NOTE);
    // 길동무
    if (p.mates.blank) card('mates', 'open', [{ big: BLANKS.mates[p.mates.i], small: '', tier: 'open' }]);
    else { const line = MATES[p.mates.i], tier = tierOf(st, line); card('mates', p.mates.adj ? 'clear' : tier, [{ big: line.text[0], small: MATE_TITLES[tier === 'clear' ? 0 : 1], tier }]); }
    if (cards.some((c) => c.front.some((f) => typeof f.big !== 'string' || typeof f.small !== 'string'))) return null;
    const letters = NOTE_DIMS.slice(0, 4).map((d) => ({ dim: d, ch: known(st, d) ? AXES[d][plus(st, d) ? 'plus' : 'minus'] : '?', tier: tier3(d) }));
    const rows = NOTE_DIMS.map((d) => ({ dim: d, name: (AXES[d] || TRAITS[d]).name, minus: sideName(d, false), plus: sideName(d, true), state: at(st, d) }));
    const name = noteName(p.name);
    return { name: nameBlocked(name) ? '' : name, animal, cards, letters, rows };
  } catch (_) { return null; }
}
/** 엽서 앞면끼리 견줄 때 쓰는 꼴(보내기 전 맞춰 보기와 시험이 같이 쓴다): 카드의 id·kind·title·tier·front만 남긴다. */
export const frontsOf = (cards, ids = Object.keys(TITLES)) => JSON.stringify(ids.map((id) => { const c = (cards || []).find((x) => x && x.id === id); return c ? { id: c.id, kind: c.kind, title: c.title, tier: c.tier, front: (c.front || []).map((f) => ({ big: f.big, small: f.small, tier: f.tier })) } : null; }));
