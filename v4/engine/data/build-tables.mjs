// 절기·음력 표를 만드는 도구. 실행 중에는 쓰이지 않는다.
//   node v4/engine/data/build-tables.mjs <VSOP87D.ear> <kasi_months.json>
// VSOP87D.ear : https://ftp.imcce.fr/pub/ephem/planets/vsop87/VSOP87D.ear (Bretagnon & Francou 1988)
// kasi_months.json : 한국천문연구원 음양력변환계산(astro.kasi.re.kr/life/pageView/8)의
//   「특정 음력일 찾기」 응답을 [율리우스일, 음력 연, 월, 윤달?, 일수] 로 모은 것
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAD = Math.PI / 180, TAU = Math.PI * 2;
const here = dirname(fileURLToPath(import.meta.url));

export function parseVsop(text) {
  const out = { 1: [], 3: [] };
  let variable = 0, power = 0;
  for (const line of text.split('\n')) {
    const head = line.match(/VARIABLE (\d).*\*T\*\*(\d)/);
    if (head) { variable = +head[1]; power = +head[2]; if (out[variable]) out[variable][power] = []; continue; }
    if (!out[variable] || line.length < 130) continue;
    out[variable][power].push([+line.slice(79, 97), +line.slice(97, 111), +line.slice(111, 131)]);
  }
  return out;
}
const series = (groups, t) => {
  let sum = 0;
  for (let p = groups.length - 1; p >= 0; p--) {
    let s = 0;
    for (const [a, b, c] of groups[p]) s += a * Math.cos(b + c * t);
    sum = sum * t + s;
  }
  return sum;
};
// IAU 1980 장동 황경 주요 항 (0.0001초각): [D, M, M', F, Ω, 계수, T계수]
const NUT = [[0,0,0,0,1,-171996,-174.2],[-2,0,0,2,2,-13187,-1.6],[0,0,0,2,2,-2274,-0.2],[0,0,0,0,2,2062,0.2],[0,1,0,0,0,1426,-3.4],[0,0,1,0,0,712,0.1],[-2,1,0,2,2,-517,1.2],[0,0,0,2,1,-386,-0.4],[0,0,1,2,2,-301,0],[-2,-1,0,2,2,217,-0.5],[-2,0,1,0,0,-158,0],[-2,0,0,2,1,129,0.1],[0,0,-1,2,2,123,0],[2,0,0,0,0,63,0],[0,0,1,0,1,63,0.1],[2,0,-1,2,2,-59,0],[0,0,-1,0,1,-58,-0.1],[0,0,1,2,1,-51,0],[-2,0,2,0,0,48,0],[0,0,-2,2,1,46,0],[2,0,0,2,2,-38,0],[0,0,2,2,2,-31,0],[0,0,2,0,0,29,0],[-2,0,1,2,2,29,0],[0,0,0,2,0,26,0],[-2,0,0,2,0,-22,0],[0,0,-1,2,1,21,0],[0,2,0,0,0,17,-0.1],[2,0,-1,0,1,16,0],[-2,2,0,2,2,-16,0.1],[0,1,0,0,1,-15,0]];
export function nutationLongitude(T) {
  const D = 297.85036 + 445267.111480 * T - 0.0019142 * T * T;
  const M = 357.52772 + 35999.050340 * T - 0.0001603 * T * T;
  const P = 134.96298 + 477198.867398 * T + 0.0086972 * T * T;
  const F = 93.27191 + 483202.017538 * T - 0.0036825 * T * T;
  const O = 125.04452 - 1934.136261 * T + 0.0020708 * T * T;
  let sum = 0;
  for (const [d, m, p, f, o, c, ct] of NUT) sum += (c + ct * T) * Math.sin((d * D + m * M + p * P + f * F + o * O) * RAD);
  return sum / 10000 / 3600 * RAD;
}
// 태양 겉보기 지심 황경(라디안), jde = 역학시 율리우스일
export function solarLongitude(vsop, jde) {
  const t = (jde - 2451545) / 365250;
  const L = series(vsop[1], t), R = series(vsop[3], t);
  const x = L + Math.PI + nutationLongitude(t * 10) - (0.09033 + 20.4898 / R) / 3600 * RAD;
  return ((x % TAU) + TAU) % TAU;
}
// ΔT(초). 1973년 이후는 USNO 관측값(2월 1일자), 그 전은 Espenak & Meeus(2006) 다항식,
// 2026년 이후는 USNO 단기 예측(2033.75년 71.25초)을 거쳐 완만하게 늘린 추정이다.
const DT_OBS = [[1973,43.4724],[1974,44.4841],[1975,45.4761],[1980,50.5387],[1985,54.3427],[1990,56.8553],[1995,60.7853],[2000,63.8285],[2005,64.6876],[2010,66.0699],[2015,67.6439],[2020,69.3752],[2021,69.3510],[2022,69.2914],[2023,69.1986],[2024,69.1797],[2025,69.1366],[2026,69.1133]];
export function deltaT(year) {
  let t;
  if (year < 1920) { t = year - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t ** 2 + 0.0061966 * t ** 3 - 0.000197 * t ** 4; }
  if (year < 1941) { t = year - 1920; return 21.20 + 0.84493 * t - 0.076100 * t ** 2 + 0.0020936 * t ** 3; }
  if (year < 1961) { t = year - 1950; return 29.07 + 0.407 * t - t * t / 233 + t ** 3 / 2547; }
  if (year < 1973.085) { t = year - 1975; return 45.45 + 1.067 * t - t * t / 260 - t ** 3 / 718; }
  for (let i = 1; i < DT_OBS.length; i++) {
    const [y1, d1] = DT_OBS[i], [y0, d0] = DT_OBS[i - 1];
    if (year <= y1 + 0.085) return d0 + (d1 - d0) * (year - y0 - 0.085) / (y1 - y0);
  }
  t = year - 2026.085;
  return 69.1133 + 0.2 * t + 0.0087 * t * t;
}
const yearOfJd = jd => 2000 + (jd - 2451544.5) / 365.2425;
export const jdeToUnix = jde => (jde - 2440587.5) * 86400 - deltaT(yearOfJd(jde));
// i번째 절기: 0=소한(285도) … 1=대한, 2=입춘 … 23=동지. 해마다 24개.
export function termJde(vsop, year, i) {
  const target = ((285 + 15 * i) % 360) * RAD;
  let jde = 2451545 + (year - 2000) * 365.2422 + 5.5 + i * 15.2184;
  for (let k = 0; k < 12; k++) {
    let d = target - solarLongitude(vsop, jde);
    d = Math.atan2(Math.sin(d), Math.cos(d));
    jde += d / TAU * 365.2422;
    if (Math.abs(d) < 1e-11) break;
  }
  return jde;
}
// 합삭(신월) 시각, Meeus 「Astronomical Algorithms」 49장. 역학시 율리우스일.
export function newMoonJde(k) {
  const T = k / 1236.85, T2 = T * T, T3 = T2 * T, T4 = T3 * T, E = 1 - 0.002516 * T - 0.0000074 * T2;
  const M = (2.5534 + 29.10535670 * k - 0.0000014 * T2 - 0.00000011 * T3) * RAD;
  const P = (201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4) * RAD;
  const F = (160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4) * RAD;
  const O = (124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3) * RAD;
  const s = Math.sin;
  let c = -0.40720 * s(P) + 0.17241 * E * s(M) + 0.01608 * s(2 * P) + 0.01039 * s(2 * F) + 0.00739 * E * s(P - M)
    - 0.00514 * E * s(P + M) + 0.00208 * E * E * s(2 * M) - 0.00111 * s(P - 2 * F) - 0.00057 * s(P + 2 * F)
    + 0.00056 * E * s(2 * P + M) - 0.00042 * s(3 * P) + 0.00042 * E * s(M + 2 * F) + 0.00038 * E * s(M - 2 * F)
    - 0.00024 * E * s(2 * P - M) - 0.00017 * s(O) - 0.00007 * s(P + 2 * M) + 0.00004 * s(2 * P - 2 * F)
    + 0.00004 * s(3 * M) + 0.00003 * s(P + M - 2 * F) + 0.00003 * s(2 * P + 2 * F) - 0.00003 * s(P + M + 2 * F)
    + 0.00003 * s(P - M + 2 * F) - 0.00002 * s(P - M - 2 * F) - 0.00002 * s(3 * P + M) + 0.00002 * s(4 * P);
  const A = [[299.77 + 0.107408 * k - 0.009173 * T2, 325], [251.88 + 0.016321 * k, 165], [251.83 + 26.651886 * k, 164], [349.42 + 36.412478 * k, 126], [84.66 + 18.206239 * k, 110], [141.74 + 53.303771 * k, 62], [207.14 + 2.453732 * k, 60], [154.84 + 7.306860 * k, 56], [34.52 + 27.261239 * k, 47], [207.19 + 0.121824 * k, 42], [291.34 + 1.844379 * k, 40], [161.72 + 24.198154 * k, 37], [239.56 + 25.513099 * k, 35], [331.55 + 3.592518 * k, 23]];
  for (const [a, w] of A) c += w * 1e-6 * s(a * RAD);
  return 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.000000150 * T3 + 0.00000000073 * T4 + c;
}
// UTC 초 → 표준시 날짜의 율리우스일(정오 기준 정수)
export const localDay = (unix, offset) => Math.floor((unix + offset) / 86400) + 2440588;
// 한국 음력이 기준으로 삼은 자정. 천문연구원 자료와 맞춰 보면 1911년까지는 UTC+8, 1912년부터는 UTC+9에서 어긋남이 없다.
export const koreanMidnight = unix => unix < -1830384000 ? 28800 : 32400;

// 천문 계산만으로 음력 달을 만든다(무중치윤). offsetOf: 자정을 정하는 표준시
export function computeMonths(terms, fromYear, toYear, offsetOf = koreanMidnight) {
  const kstDay = unix => localDay(unix, offsetOf(unix));
  const day = (y, i) => kstDay(terms(y, i));
  const moons = [];
  const k0 = Math.floor((fromYear - 1 - 2000) * 12.3685) - 2, k1 = Math.ceil((toYear + 2 - 2000) * 12.3685) + 2;
  for (let k = k0; k <= k1; k++) { const u = jdeToUnix(newMoonJde(k)); moons.push([kstDay(u), u]); }
  const months = [];
  for (let y = fromYear; y <= toYear + 1; y++) {
    // 전해 동지가 든 달(11월)부터 올해 동지가 든 달 직전까지
    const w0 = day(y - 1, 23), w1 = day(y, 23);
    const a = moons.findLastIndex(m => m[0] <= w0), b = moons.findLastIndex(m => m[0] <= w1);
    const mids = [day(y - 1, 23)];
    for (let i = 1; i < 24; i += 2) mids.push(day(y, i));
    let no = 11, leapUsed = b - a !== 13;
    for (let j = a; j < b; j++) {
      const has = mids.some(d => d >= moons[j][0] && d < moons[j + 1][0]);
      let leap = false;
      if (j > a) { if (!has && !leapUsed) { leap = true; leapUsed = true; } else no = no % 12 + 1; }
      const lunarYear = (no >= 11 && j - a < 3) ? y - 1 : y;
      months.push([moons[j][0], lunarYear, no, leap, moons[j + 1][0] - moons[j][0], moons[j][1]]);
    }
  }
  return months.filter(m => m[1] >= fromYear && m[1] <= toYear);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const vsop = parseVsop(readFileSync(process.argv[2], 'latin1'));
  const FROM = 1898, TO = 2102;
  const cache = [];
  for (let y = FROM; y <= TO; y++) for (let i = 0; i < 24; i++) cache.push(Math.round(jdeToUnix(termJde(vsop, y, i))));
  const terms = (y, i) => cache[(y - FROM) * 24 + i];
  // 기준 직선과의 차이(초)를 36진수 네 자리로 적는다.
  const BASE = cache[0], STEP = 1314900;
  const offs = cache.map((v, n) => v - BASE - n * STEP), MIN = Math.min(...offs);
  const packed = offs.map(v => (v - MIN).toString(36).padStart(4, '0')).join('');
  if (packed.length !== offs.length * 4) throw new Error('절기 표 자릿수 초과');
  writeFileSync(join(here, 'solar-terms.js'), `// build-tables.mjs가 만든 파일. 손으로 고치지 않는다.\n// ${FROM}~${TO}년 24절기의 UTC 초. 해마다 소한부터 동지까지 24개.\nexport const TERM_FROM = ${FROM}, TERM_TO = ${TO}, TERM_BASE = ${BASE + MIN}, TERM_STEP = ${STEP};\nexport const TERM_PACKED = '${packed}';\n`);

  const kasi = JSON.parse(readFileSync(process.argv[3], 'utf8')).map(r => r.slice(0, 5));
  const calc = computeMonths(terms, 1899, 2101);
  const key = m => m.slice(0, 5).join();
  const calcSet = new Map(calc.map(m => [m.slice(1, 4).join(), m]));
  const diffs = kasi.filter(m => { const c = calcSet.get(m.slice(1, 4).join()); return !c || key(c) !== key(m); });
  console.log('천문연 달', kasi.length, '계산과 다른 달', diffs.length);
  for (const d of diffs) console.log(' ', d.join(), '계산', calcSet.get(d.slice(1, 4).join())?.slice(0, 5).join());
  const last = kasi.at(-1), end = last[0] + last[4];
  const rest = calc.filter(m => m[0] >= end);
  if (rest[0][0] !== end) throw new Error('이어붙이는 곳이 맞지 않는다');
  const all = [...kasi, ...rest];
  for (let i = 1; i < all.length; i++) if (all[i][0] - all[i - 1][0] !== all[i - 1][4]) throw new Error('달 이음새 ' + all[i]);
  const near = rest.filter(m => { const s = ((m[5] + 32400) % 86400 + 86400) % 86400; return Math.min(s, 86400 - s) < 600; });
  console.log('자정 10분 안 합삭(2051년 이후)', near.map(m => m.join()));
  const years = {};
  for (const m of all) (years[m[1]] ||= []).push(m);
  const rows = [];
  for (let y = 1899; y <= 2100; y++) {
    const ms = years[y], leap = ms.find(m => m[3])?.[2] ?? 0;
    if (ms.length !== (leap ? 13 : 12)) throw new Error('달 수 ' + y);
    rows.push([ms[0][0], leap, parseInt(ms.map(m => m[4] === 30 ? 1 : 0).join(''), 2)]);
  }
  writeFileSync(join(here, 'lunar-years.js'), `// build-tables.mjs가 만든 파일. 손으로 고치지 않는다.\n// 1899~2050년: 한국천문연구원 음양력변환계산 자료. 2051~2100년: 천문 계산(UTC+9).\n// [정월 초하루의 율리우스일, 윤달(0이면 없음), 달 크기(첫 달이 가장 높은 자리, 1=30일)]\nexport const LUNAR_FROM = 1899, LUNAR_TO = 2100, LUNAR_KASI_TO = 2050;\nexport const LUNAR_YEARS = ${JSON.stringify(rows)};\n`);
}
