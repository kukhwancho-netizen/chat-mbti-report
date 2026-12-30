import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync('index.html', 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(script, 'index.html의 스크립트를 읽어야 합니다.');
const element = () => ({ addEventListener() {}, appendChild() {}, removeChild() {}, style: {}, classList: { add() {}, remove() {} }, textContent: '', innerHTML: '', value: '' });
const sandbox = {
  console,
  alert() {},
  localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
  document: { getElementById: () => element(), createElement: () => element(), body: element() }
};
vm.createContext(sandbox);
vm.runInContext(script, sandbox);
const call = source => vm.runInContext(source, sandbox);

// 지장간 12지와 본기·중기·여기 가중치가 빠짐없이 존재하고, 가중 합계는 한 지지당 1이다.
assert.equal(call('Object.keys(JANGGAN_MAP).length'), 12);
assert.equal(call('Object.values(JANGGAN_MAP).every(items => Math.abs(items.reduce((sum, item) => sum + item.weight, 0) - 1) < 1e-9)'), true);
const weighted = call('weightedFiveElements({year:{gan:"甲",ji:"寅"},month:{gan:"甲",ji:"寅"},day:{gz:0,gan:"甲",ji:"寅"},hour:{gan:"甲",ji:"寅"}})');
assert.equal(weighted.total, 8);
assert.equal(weighted.strongest.join(','), '木');
assert.equal(Object.values(weighted.percentages).reduce((sum, n) => sum + n, 0), 100);

// 월지와 일지 본기, 그리고 지장간까지 합산한 득세가 계절 참고 결과에 반영된다.
const supported = call('seasonalStrength({year:{gan:"甲",ji:"寅"},month:{gan:"甲",ji:"寅"},day:{gz:0,gan:"甲",ji:"卯"},hour:{gan:"乙",ji:"亥"}})');
assert.equal(supported.deukryeong, true);
assert.equal(supported.deukji, true);
assert.equal(supported.deukse, true);
assert.equal(supported.label, '신강 참고');
const unsupported = call('seasonalStrength({year:{gan:"庚",ji:"申"},month:{gan:"庚",ji:"申"},day:{gz:0,gan:"甲",ji:"申"},hour:{gan:"辛",ji:"酉"}})');
assert.equal(unsupported.deukryeong, false);
assert.equal(unsupported.deukji, false);
assert.equal(unsupported.label, '신약 참고');

// 천간합·지지 육합·삼합과 지지 육충을 독립적인 합성 명식에서 모두 포착한다.
const harmonies = call('detectPillarInteractions({year:{gan:"甲",ji:"寅"},month:{gan:"己",ji:"亥"},day:{gz:0,gan:"甲",ji:"午"},hour:{gan:"戊",ji:"戌"}})');
assert.ok(harmonies.some(item => item.kind === '천간합' && item.pair === '甲·己'));
assert.ok(harmonies.some(item => item.kind === '지지 육합' && item.pair === '寅·亥'));
assert.ok(harmonies.some(item => item.kind === '지지 삼합' && item.pair === '寅·午·戌'));
const clash = call('detectPillarInteractions({year:{gan:"甲",ji:"子"},month:{gan:"乙",ji:"午"},day:{gz:0,gan:"甲",ji:"卯"},hour:null})');
assert.ok(clash.some(item => item.kind === '지지 육충' && item.pair === '子·午'));
const duplicateOnly = call('detectPillarInteractions({year:{gan:"甲",ji:"寅"},month:{gan:"乙",ji:"寅"},day:{gz:0,gan:"甲",ji:"子"},hour:null})');
assert.equal(duplicateOnly.some(item => item.kind === '지지 삼합' || item.kind === '지지 반합'), false);

// 2026 병오: 갑 일간에서 병은 식신, 오의 본기 정은 상관으로 매핑한다.
const annual = call('annualLuck({year:{gan:"甲",ji:"子"},month:{gan:"乙",ji:"丑"},day:{gz:0,gan:"甲",ji:"寅"},hour:null}, 2026)');
assert.equal(annual.gan, '丙');
assert.equal(annual.ji, '午');
assert.equal(annual.stem.god, '식신');
assert.equal(annual.branch.god, '상관');

console.log('PASS: Saju v3 지장간·가중 오행·계절 참고·합충·세운 십성 회귀');
