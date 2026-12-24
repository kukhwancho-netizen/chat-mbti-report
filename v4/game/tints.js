// 고장별 빛과 색을 한곳에 모은 표. 장소를 새로 지어도 여기 한 줄만 갈아 끼우면 하늘·빛·그늘·먼 산·글 판의 물감이 함께 바뀐다.
//   top·mid·hor  하늘 위·가운데·땅끝     fog  먼 데가 묻히는 빛      ridge  먼 산 셋
//   shade  그늘 물감(검정·잿빛 대신 따뜻한 색)   light  고장 전체에 도는 빛   lamp  등불의 힘(낮 .3, 밤 1)
//   layers 하늘에 올린 물감의 겹(안쪽 고장일수록 하나씩 는다)   seed  번짐 무늬의 자리   phase  걷는 때에 따라 물드는 정도(밤 고장은 작게)
//   ui  글 판 귀퉁이에 번지는 물감(css의 r,g,b)
const BASE = { fogNear: 34, fogFar: 140, sun: 0xfff0d6, sunI: 1.4, sunDir: [-6, 7.5, 4.5], hemiI: 1.0, disc: 0xfff2c4, discPos: [-.13, .15, -1], discSize: 0, stars: 0, ridgeH: .6, phase: .5, lamp: .3 };
export const TINTS = {
  yard: { layers: 3, seed: 9, discPos: [.105, .33, -1], discSize: .046, top: 0x2c3164, mid: 0x67599a, hor: 0xf0b48e, fog: 0xa88cac, fogNear: 14, fogFar: 80, sun: 0xffe6d0, sunI: .85, sunDir: [-4, 7, 6], hemiSky: 0xffe6d0, hemiGround: 0xc0b4a0, stars: 1, ridge: [0x5e5688, 0x7a6a9a, 0x9c84a8], shade: 0xbf9cb4, light: 0xdcc6d2, lamp: 1, phase: .1, ui: '240,172,110' }, // 밤, 작은 문 앞
  market: { layers: 1, seed: 1, top: 0xbfd092, mid: 0xdfe4a6, hor: 0xffe3a0, fog: 0xf6e2ae, fogNear: 15, fogFar: 58, sun: 0xfff0cc, sunDir: [-5, 8, 5], hemiSky: 0xfff0d4, hemiGround: 0xd6cc98, ridge: [0xb4c890, 0xccd49c, 0xe6dca8], shade: 0xdcb2a2, light: 0xfffaec, lamp: .55, phase: .4, ui: '176,190,104' }, // 나보다 큰 숲
  bridge: { layers: 2, seed: 2, top: 0xf290a8, mid: 0xffbfae, hor: 0xffedc6, fog: 0xffe4d2, fogNear: 26, fogFar: 96, hemiSky: 0xffe8dc, hemiGround: 0xcfe6b8, ridge: [0xf0a4ac, 0xf6bcae, 0xfbd4b8], shade: 0xdcb0c4, light: 0xfff6ea, ui: '246,140,160' },
  inn: { layers: 3, seed: 3, top: 0x322a68, mid: 0x6a4a86, hor: 0xe09a84, fog: 0x8a6a94, sunI: .8, sunDir: [-3, 7, 8], hemiSky: 0xffe2c4, hemiGround: 0xe0a888, stars: 1, ridge: [0x6a4c80, 0x84608c, 0xa87a90], shade: 0xc094ac, light: 0xd4aebc, lamp: 1, phase: .12, ui: '240,160,100' },
  stairs: { layers: 4, seed: 4, top: 0x58c0b0, mid: 0xb4e2bc, hor: 0xfff4bc, fog: 0xf6f2c8, hemiSky: 0xfff6dc, hemiGround: 0xd0e2a0, ridge: [0x8ccfa8, 0xaadcaa, 0xcce8b0], shade: 0xd8bcb4, light: 0xfffcec, ui: '130,196,120' },
  ferry: { layers: 5, seed: 5, top: 0x3a4cb4, mid: 0x8c98e4, hor: 0xffc8a8, fog: 0xd2bfe0, fogFar: 150, sunI: 1.25, sunDir: [6.5, 5.5, 3.5], hemiSky: 0xffe6d8, hemiGround: 0xd8b8d0, discPos: [.14, .14, -1], discSize: .036, stars: .9, ridge: [0x7a86d6, 0x969ae0, 0xb8a8e0], shade: 0xcaa6c8, light: 0xf0e2f2, lamp: .9, phase: .2, ui: '120,140,232' },
  flood: { layers: 6, seed: 6, top: 0x148098, mid: 0x74c8c0, hor: 0xffe09c, fog: 0xffe2b0, fogFar: 150, sun: 0xffe8bc, sunDir: [-6, 6, 4.5], hemiSky: 0xfff0d0, hemiGround: 0xa8e0cc, discPos: [-.12, .10, -1], discSize: .05, disc: 0xfff0b8, ridge: [0x58b0b0, 0x84c6b0, 0xb8d8a8], shade: 0xd4a8b4, light: 0xfff4de, lamp: .5, phase: .3, ui: '60,170,176' },
  starpass: { layers: 7, seed: 7, top: 0x44257e, mid: 0xa45cc0, hor: 0xffb48c, fog: 0xe0a8cc, fogFar: 150, sunI: 1.2, sunDir: [5.5, 7, 4], hemiSky: 0xffe0dc, hemiGround: 0xdcb0d0, discPos: [-.14, .15, -1], discSize: .038, stars: 1, ridge: [0x8450b0, 0xa668bc, 0xcc88c0], shade: 0xbc98cc, light: 0xfae2ec, lamp: 1, phase: .15, ui: '196,120,220' },
  well: { layers: 3, seed: 10, top: 0x5cb0dc, mid: 0xaadce4, hor: 0xfff0c8, fog: 0xeef2d4, hemiSky: 0xfff0dc, hemiGround: 0xb8dcb8, ridge: [0x98d0bc, 0xb4deba, 0xd2e9c0], shade: 0xd8b8c4, light: 0xfffaf0, ui: '100,180,210' },
  camp: { layers: 4, seed: 11, top: 0x6a68cc, mid: 0xc09cdc, hor: 0xffcc9c, fog: 0xf0ccc4, sunI: 1.25, hemiSky: 0xffe8dc, hemiGround: 0xd8c8a0, ridge: [0x9cb4b8, 0xbcc0b4, 0xe0ccb0], shade: 0xd0a8c4, light: 0xfaecee, lamp: .8, phase: .25, ui: '250,170,110' },
  dawn: { layers: 3, seed: 8, top: 0x86b4ec, mid: 0xffc8b4, hor: 0xffeeb8, fog: 0xffe2c8, fogFar: 130, sunI: 1.35, sunDir: [3, 5, -9], hemiSky: 0xffecdc, hemiGround: 0xf0c8a8, disc: 0xfff4c0, discPos: [.08, .16, -1], discSize: .09, ridge: [0xf2b4a0, 0xf6c8ae, 0xfcdcbc], shade: 0xe2b0bc, light: 0xfffaee, ui: '255,170,130' },
};
/** 고장의 하늘과 빛 한 벌. 부를 때마다 새 것을 준다(부르는 쪽이 고쳐 써도 표는 그대로다). */
export const tintOf = (name) => { const t = { ...BASE, ...(TINTS[name] || TINTS.market) }; return { ...t, sunDir: t.sunDir.slice(), discPos: t.discPos.slice(), ridge: t.ridge.slice() }; };
