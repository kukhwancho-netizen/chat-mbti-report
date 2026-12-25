// 따뜻한 수채와 색연필. 재질마다 셰이더 한 토막을 더해 그린다(그리는 횟수도, 화면 전체 후처리도 늘지 않는다).
// 결은 모두 물체의 제자리에 붙는다: 걸어도 화면 위를 미끄러지지 않는다. 무늬 두 장은 기기에서 바로 만든다(내려받는 것 없음).
// WASH.on이 false면 모든 재질이 예전 셰이더 그대로다. 새 셰이더가 기기에서 안 되면 무대(stage.js)가 끈다.
import * as THREE from '../vendor/three-0.170.0.module.min.js';
import { PEN, PEN_PARS, penBody, PEN_SKY, INKU, Pen } from './pen.js';

const rnd = (seed) => { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
export const SHADE0 = 0xe4b9c0, LAMP0 = .3;
// 물감·종이·빛의 값. 재질과 하늘이 함께 본다.
export const WASH = { on: true, u: {
  uWashTex: { value: null }, uPenTex: { value: null }, uPaper: { value: new THREE.Color(0xfff6e6) }, uShade: { value: new THREE.Color(SHADE0) }, uLight: { value: new THREE.Color(0xffffff) }, uInk: { value: new THREE.Color(0x7a4b36) },
  uGlow: { value: new THREE.Vector3(1.16, 1.0, .74) }, uKey: { value: 1.3 }, uPx: { value: 2 }, uVH: { value: 1688 }, uLamp: { value: LAMP0 } } };

// ---------- 무늬 두 장 ----------
// 번짐: R 넓은 얼룩, G 고운 알갱이, B 또 다른 얼룩, A 끊긴 자리. 이음매 없이 되풀이된다.
export function washNoise(N = 256, seed = 11) {
  const r = rnd(seed), sm = (t) => t * t * (3 - 2 * t);
  const layer = (cx, cy) => { const a = new Float32Array(cx * cy); for (let i = 0; i < a.length; i++) a[i] = r(); return (x, y) => { const fx = x * cx, fy = y * cy, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy), i0 = ix % cx, i1 = (ix + 1) % cx, j0 = (iy % cy) * cx, j1 = ((iy + 1) % cy) * cx; return (a[j0 + i0] * (1 - tx) + a[j0 + i1] * tx) * (1 - ty) + (a[j1 + i0] * (1 - tx) + a[j1 + i1] * tx) * ty; }; };
  const ch = [[[3, 6, 13, 27], [1, .6, .34, .18]], [[40, 80, 128], [1, .8, .7]], [[5, 11, 23], [1, .55, .3]], [[9, 21, 44], [1, .7, .4]]].map(([cs, ws]) => { const ls = cs.map((c) => layer(c, c)); return (x, y) => { let v = 0; for (let k = 0; k < ls.length; k++) v += ls[k](x, y) * ws[k]; return v; }; });
  const out = new Uint8Array(N * N * 4), f = new Float32Array(N * N);
  ch.forEach((fn, c) => { let lo = 1e9, hi = -1e9; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = f[y * N + x] = fn((x + .5) / N, (y + .5) / N); if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < N * N; i++) out[i * 4 + c] = Math.round((f[i] - lo) / (hi - lo) * 255); });
  return out;
}
// 색연필 결: 짧은 획 몇 개가 한 묶음, 묶음마다 방향이 다르다(한 방향 빗금이 되지 않게). R 짙은 획, G 종이가 비치는 획, B 종이 알갱이.
function penCanvas(N = 512, seed = 23) {
  const r = rnd(seed), one = (n, len, wide, alpha) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.lineCap = 'round';
    for (let k = 0; k < n; k++) { const cx = r() * N, cy = r() * N, a = r() * Math.PI, m = 4 + Math.floor(r() * 5), gap = 4.6 + r() * 2.6, bend = (r() - .5) * 9;
      for (let i = 0; i < m; i++) { const L = len * (.55 + r() * .75), o = (i - m / 2) * gap + (r() - .5) * 2, s = (r() - .5) * 12, a2 = a + (r() - .5) * .16, dx = Math.cos(a2), dy = Math.sin(a2), x0 = cx - dy * o + dx * s, y0 = cy + dx * o + dy * s;
        g.lineWidth = wide * (.6 + r() * .8); g.strokeStyle = `rgba(255,255,255,${(alpha * (.45 + r() * .55)).toFixed(2)})`;
        for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { const X = x0 + ox, Y = y0 + oy; if (X < -60 || X > N + 60 || Y < -60 || Y > N + 60) continue; g.beginPath(); g.moveTo(X - dx * L / 2, Y - dy * L / 2); g.quadraticCurveTo(X - dy * bend * .3, Y + dx * bend * .3, X + dx * L / 2, Y + dy * L / 2); g.stroke(); } } }
    return g.getImageData(0, 0, N, N).data; };
  const A = one(330, 34, 2.5, .8), B = one(170, 26, 2.8, .75), out = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { const t = r(); out[i * 4] = Math.min(255, A[i * 4] * (.62 + t * .5)); out[i * 4 + 1] = Math.min(255, B[i * 4] * (.62 + t * .5)); out[i * 4 + 2] = 70 + t * 116; out[i * 4 + 3] = 255; }
  return out;
}
let READY = false;
const tile = (data, N) => { const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
export function washTex() { if (READY) return; READY = true; WASH.u.uWashTex.value = tile(washNoise(256), 256); WASH.u.uPenTex.value = tile(penCanvas(512), 512); }

// ---------- 물체 ----------
// 빛은 「어디가 그늘인가」와 「등불이 얼마나 닿는가」만 가른다. 빛깔은 물감 하나를 종이에 맑게 올린 것, 그 위에 장밋빛 그늘 한 겹, 그 위에 색연필.
// 선은 둘이다. 둥근 것은 겉이 눈에서 돌아서는 정도(wNdv)로 윤곽에서 몇 px 안쪽인지 셈하고, 상자와 통은 aEdge(모서리까지의 거리)로 그린다. 그래서 낮은 화질에서도 나온다.
const PARS = `uniform sampler2D uWashTex; uniform sampler2D uPenTex; uniform vec3 uPaper; uniform vec3 uShade; uniform vec3 uLight; uniform vec3 uInk; uniform vec3 uGlow; uniform float uKey; uniform float uPx; uniform float uLamp;
varying vec3 vWashP; varying vec3 vWashN; varying vec4 vWashE;
vec3 wLampD;`;
const GRAD = `#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) { return vec3( saturate( dot( normal, lightDirection ) ) ); }`;
const DIRS = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';
// kind: env(물건·땅) · soft(동물의 털) · cloud(구름과 안개)
const body = (lift, kind) => { const soft = kind === 'soft', cloud = kind === 'cloud', f = (x) => x.toFixed(3); return `
	{
		const vec3 LUMA = vec3( 0.2126, 0.7152, 0.0722 );
		vec3 wBase = diffuseColor.rgb;
		float wNdv = clamp( dot( normalize( vViewPosition ), normal ), 0.0, 1.0 );
		vec3 wq = vWashP * ${soft ? '1.45' : '0.52'};
		vec3 wan = abs( vWashN ) + 0.001; wan = wan * wan; wan = wan * wan; wan /= wan.x + wan.y + wan.z;
		vec3 wPen = texture2D( uPenTex, wq.zy ).rgb * wan.x + texture2D( uPenTex, wq.xz ).rgb * wan.y + texture2D( uPenTex, wq.xy ).rgb * wan.z;
		vec4 wA = texture2D( uWashTex, vWashP.xy * 0.23 + vWashP.zz * vec2( 0.19, 0.13 ) );
		vec4 wB = texture2D( uWashTex, vWashP.xz * ${soft ? '1.10' : '0.31'} + vWashP.yy * vec2( -0.27, 0.41 ) + vec2( 0.37, 0.61 ) );
		float wBlot = ( wA.r + wB.b ) * 0.5;
		float wFar = smoothstep( 13.0, 34.0, length( vViewPosition ) );
		wPen.rg *= 1.0 - wFar;
		wPen.rg += texture2D( uPenTex, vWashP.xy * 0.12 ).rg * wFar * 0.7;
		float wKeep = clamp( ( ${f(lift)} - 0.24 ) * 1.45, 0.0, 1.0 );
		vec3 wLp = wLampD * PI;
		float wLampL = dot( wLp, LUMA );
		float wKey = dot( reflectedLight.directDiffuse * PI, LUMA ) / max( uKey, 0.05 );
		float wTh = 0.30 + ( wBlot - 0.5 ) * ${soft ? '0.12' : '0.30'};
		float wLit = smoothstep( wTh - ${soft ? '0.24' : cloud ? '0.30' : '0.14'}, wTh + ${soft ? '0.24' : cloud ? '0.30' : '0.14'}, wKey );
		float wPool = ${soft || cloud ? '0.0' : '( 1.0 - wLit ) * smoothstep( wTh - 0.30, wTh - 0.08, wKey )'};
		float wTone = smoothstep( 0.015, 0.42, dot( wBase, LUMA ) ); // 짙은 색에는 종이가 덜 비친다(까만 눈동자와 밤빛이 희끗희끗 긁히지 않게)
		vec3 wCol = mix( wBase, uPaper, ${soft ? '0.03' : '0.07'} * wTone );
		wCol *= 1.0 + ( wBlot - 0.5 ) * ${soft ? '0.16' : cloud ? '0.10' : '0.42'};
		wCol = mix( wCol, wCol * vec3( 1.10, 0.98, 0.84 ), smoothstep( 0.48, 0.80, wB.r ) * ${soft ? '0.35' : '0.55'} );
		wCol = mix( wCol, uPaper, smoothstep( 0.66, 0.92, wA.b ) * ${soft || cloud ? '0.0' : '0.20'} * wTone );
		wCol *= mix( vec3( 1.0 ), vec3( 1.05, 0.91, 0.78 ), smoothstep( 0.86, 1.0, wKeep ) ); // 등불과 창은 레몬빛이 아니라 꿀빛
		vec3 wSh = wCol * mix( uShade, vec3( 1.0 ), ${soft ? '0.30' : cloud ? '0.45' : '0.10'} + ${soft ? '0.70' : cloud ? '0.55' : '0.90'} * wKeep ) * ( 1.0 - wPool * 0.10 * ( 1.0 - wKeep ) );
		vec3 wOut = mix( wSh, wCol * 1.05, wLit );
		float wPk = ( 1.0 - 0.75 * wKeep )${cloud ? ' * 0.45' : ''};
		wOut = mix( wOut, wOut * vec3( 0.66, 0.50, 0.46 ), wPen.r * mix( ${soft ? '0.50, 0.28' : '0.60, 0.36'}, wLit ) * wPk );
		wOut = mix( wOut, mix( wCol * 1.18, uPaper, 0.75 * wTone ), wPen.g * ( 0.35 + 0.65 * wTone ) * mix( 0.12, ${soft ? '0.30' : '0.36'}, wLit ) * wPk );
		wOut *= 1.0 + ( wPen.b - 0.5 ) * 0.10;
		float wLamp = smoothstep( 0.03, 1.15, wLampL );
		vec3 wLt = mix( uLight, vec3( 1.0 ), ${soft ? '0.42' : '0.0'} );
		wLt = mix( wLt, mix( vec3( 1.0 ), uGlow, 0.55 + 0.45 * uLamp ), wLamp * ( 0.35 + 0.65 * uLamp ) );
		wOut *= mix( wLt, vec3( 1.0 ), wKeep );
${cloud ? `
		diffuseColor.a *= smoothstep( 0.02, 0.62, wNdv + ( wBlot - 0.5 ) * 0.4 );` : `
		float wBrk = smoothstep( 0.30, 0.52, wA.a );
		float wFw = fwidth( wNdv );
		float wSn = sqrt( max( 1.0 - wNdv * wNdv, 0.0 ) );
		float wRc = wSn / max( wNdv * wFw, 0.00001 ) / max( uPx, 0.5 );
		float wD = wRc * ( 1.0 - wSn );
		float wNear = 1.0 - smoothstep( 16.0, 46.0, length( vViewPosition ) );`}
${soft ? `
		float wHair = texture2D( uWashTex, vWashP.xy * 2.7 + vWashP.zz * vec2( 1.9, 2.3 ) ).g;
		float wRag = 0.05 + 0.30 * wHair;
		wOut = mix( wOut, uPaper * wLt, pow( 1.0 - wNdv, 2.4 ) * 0.34 * wLit );
		float wT = min( 1.7, wRc * 0.05 ) * ( 0.45 + 1.1 * wB.a );
		float wLine = ( 1.0 - smoothstep( wT * 0.6, wT * 1.3 + 0.4, wD - wRc * wRag * wRag * 0.5 ) ) * step( 0.0006, wFw ) * ( 1.0 - smoothstep( 0.45, 0.66, wNdv ) );
		wOut = mix( wOut, wBase * vec3( 0.42, 0.27, 0.22 ) * mix( wLt, vec3( 1.0 ), 0.5 ), wLine * 0.60 * ( 0.35 + 0.65 * wBrk ) );
		diffuseColor.a *= smoothstep( -0.06, 0.06, wNdv - wRag );` : ''}
${kind === 'env' ? `
		float wT = min( 1.55, wRc * 0.12 ) * ( 0.55 + 0.9 * wB.a );
		float wLine = ( 1.0 - smoothstep( wT * 0.7, wT * 1.25 + 0.3, wD ) ) * step( 0.0006, wFw ) * ( 1.0 - smoothstep( 0.38, 0.58, wNdv ) );
		vec4 wE = 8.0 - vWashE;
		if ( vWashE.w > 50.0 ) { diffuseColor.a *= smoothstep( -0.04, 0.05, vWashE.w - 100.0 - 0.10 - 0.62 * wB.b ); wE = vec4( 20.0 ); }
		float wEd = min( min( wE.x, wE.y ), min( wE.z, wE.w ) );
		float wEp = wEd / max( fwidth( wEd ), 0.00001 ) / max( uPx, 0.5 );
		float wT2 = 0.55 + 1.0 * wB.a;
		wLine = max( wLine, ( 1.0 - smoothstep( wT2 * 0.6, wT2 * 1.3 + 0.4, wEp + ( wA.g - 0.5 ) * 1.1 ) ) * 0.85 );
		vec3 wInk = mix( uInk, wBase * uInk * 1.6, 0.45 );
		wOut = mix( wOut, wInk * mix( uLight, vec3( 1.0 ), 0.6 ), wLine * ( 0.22 + 0.60 * wBrk ) * ( 1.0 - 0.6 * wKeep ) * wNear );` : ''}
		outgoingLight = wOut + totalEmissiveRadiance;
	}
`; };
const LINK = (sh, ks) => { washTex(); for (const k of ks) sh.uniforms[k] = WASH.u[k]; if (PEN.on) for (const k of ['uWet', 'uDark', 'uTele', 'uPage']) sh.uniforms[k] = INKU[k]; };
export function washPatch(sh, { lift = .22, kind = 'env' } = {}) {
  LINK(sh, ['uWashTex', 'uPenTex', 'uPaper', 'uShade', 'uLight', 'uInk', 'uGlow', 'uKey', 'uPx', 'uLamp']);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aEdge; varying vec3 vWashP; varying vec3 vWashN; varying vec4 vWashE;').replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvWashP = position; vWashN = normal; vWashE = aEdge;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS + (PEN.on ? PEN_PARS : '')).replace('#include <gradientmap_pars_fragment>', GRAD)
    .replace('#include <lights_toon_fragment>', '#include <lights_toon_fragment>\n\tmaterial.diffuseColor = vec3( 1.0 );').replace('#include <lights_lambert_fragment>', '#include <lights_lambert_fragment>\n\tmaterial.diffuseColor = vec3( 1.0 );')
    .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(DIRS, 'wLampD = reflectedLight.directDiffuse;\n' + DIRS)) // 등불(점 빛)만의 몫을 해보다 먼저 덜어 둔다
    .replace('#include <opaque_fragment>', (PEN.on ? penBody : body)(lift, kind) + '\t#include <opaque_fragment>');
}
// 재질 하나에 거는 손질. 끄면 plain(예전 손질)만 남는다. 가장자리가 부드럽게 헤지도록 여러 점 뽑기의 덮는 몫을 쓴다.
export function washMat(m, key, o = {}, plain = null) {
  m.onBeforeCompile = (sh) => { if (WASH.on) washPatch(sh, o); else if (plain) plain(sh); };
  m.customProgramCacheKey = () => key + (WASH.on ? (PEN.on ? '|p' : '|w') + (o.kind || 'env') + (o.lift ?? '') : '');
  if (WASH.on && !m.transparent) { m.alphaToCoverage = true; m.userData.a2c = true;
    m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendEquationAlpha = THREE.MaxEquation; // 덮는 몫만 쓰고, 그림판의 투명도는 건드리지 않는다(헤진 자리로 뒤 종이가 비치지 않게)
    } return m;
}
// 넓고 납작한 물: 고인 데는 짙고, 색연필이 짧게 스친 자리에 종이가 비친다.
export function washFlat(m, key) {
  m.onBeforeCompile = (sh) => { if (!WASH.on) return; LINK(sh, ['uWashTex', 'uPenTex', 'uPaper', 'uLight']);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWashP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvWashP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uWashTex; uniform sampler2D uPenTex; uniform vec3 uPaper; uniform vec3 uLight;\nvarying vec3 vWashP;')
      .replace('#include <opaque_fragment>', `
	{
		vec4 wA = texture2D( uWashTex, vWashP.xy * 0.035 + vec2( 0.11, 0.53 ) );
		vec4 wB = texture2D( uWashTex, vWashP.xy * vec2( 0.07, 0.21 ) );
		vec3 wP = texture2D( uPenTex, vWashP.xy * vec2( 0.20, 0.34 ) ).rgb;
		outgoingLight *= 0.84 + 0.30 * wA.b;
		outgoingLight = mix( outgoingLight, outgoingLight * vec3( 0.74, 0.66, 0.78 ), wP.r * 0.34 );
		outgoingLight = mix( outgoingLight, uPaper, max( smoothstep( 0.62, 0.86, wB.r ) * 0.26, wP.g * 0.34 ) );
		outgoingLight *= mix( uLight, vec3( 1.0 ), 0.25 );
	}
	#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => key + (WASH.on ? '|w' : ''); return m;
}

// ---------- 하늘 ----------
// 땅끝에는 따뜻한 종이빛을 남기고, 위로 갈수록 맑은 물감을 한 겹씩 올린다(uLayers 겹: 안쪽 고장일수록 하나씩 는다). 그 위에 색연필이 여러 방향으로 짧게 스친다.
export const skyShader = () => (PEN.on ? PEN_SKY : SKY_WASH);
export const SKY_WASH = `varying vec3 d; uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 disc; uniform vec3 discDir; uniform vec3 tint; uniform vec3 uPaper;
      uniform float discSize; uniform float tintAmt; uniform float uLayers; uniform float uSeed; uniform sampler2D uWashTex; uniform sampler2D uPenTex;
      void main(){ vec3 n = normalize( d ); float h = clamp( n.y, -0.2, 1.0 );
        vec2 suv = vec2( atan( n.x, - n.z ), n.y * 1.35 );
        vec4 nA = texture2D( uWashTex, suv * 0.9 + vec2( uSeed * 0.37, uSeed * 0.11 ) );
        vec4 nB = texture2D( uWashTex, suv * 2.6 + vec2( uSeed * 0.13, uSeed * 0.71 ) );
        vec3 pn = texture2D( uPenTex, suv * 2.6 + vec2( uSeed * 0.21, 0.0 ) ).rgb;
        float L = max( uLayers, 1.0 );
        float t = smoothstep( -0.03, 0.40, h );
        float y = max( t * ( L + 0.2 ) + ( ( nA.r - 0.5 ) * ( 1.1 + 0.16 * L ) + ( nB.b - 0.5 ) * 0.34 ) * smoothstep( 0.0, 0.08, t ), 0.0 );
        float k = min( floor( y ), L - 1.0 ); float f = min( y - k, 1.0 ); float edge = step( 0.5, k );
        float wet = smoothstep( 0.0, 0.16, f ) * edge;
        float cov = ( k + mix( f, 0.62 * f + 0.38 * wet, edge ) ) / L;
        vec3 c = mix( hor, mid, smoothstep( 0.0, 0.52, cov ) ); c = mix( c, top, smoothstep( 0.42, 1.0, cov ) );
        c *= 1.0 + ( nB.r - 0.5 ) * 0.13 - wet * ( 1.0 - smoothstep( 0.10, 0.40, f ) ) * 0.05;
        c = mix( c, mix( c, hor, 0.55 ), smoothstep( 0.56, 0.86, nA.b ) * 0.42 * cov );
        c = mix( c, c * vec3( 0.80, 0.72, 0.80 ), pn.r * 0.22 );
        float cl = clamp( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) * 1.6, 0.0, 1.0 );
        c = mix( c, mix( c * 1.25, uPaper, 0.6 * cl ), pn.g * ( 0.14 + 0.14 * cl ) );
        c *= 1.0 + ( pn.b - 0.5 ) * 0.07;
        c = mix( c, hor * 0.92, smoothstep( 0.0, -0.18, h ) );
        float ds = max( discSize, 0.0001 ); float on = step( 0.0005, discSize );
        float a = acos( clamp( dot( n, normalize( discDir ) ), -1.0, 1.0 ) );
        c = mix( c, disc, smoothstep( ds * 6.5, 0.0, a ) * 0.42 * on );
        c = mix( c, disc, smoothstep( ds, ds * 0.80, a + ( nB.g - 0.5 ) * ds * 0.35 ) * on );
        c = mix( c, c * 0.55 + tint * 0.55, tintAmt * smoothstep( -0.1, 0.6, h ) );
        gl_FragColor = vec4( c, 1.0 );
        #include <colorspace_fragment>
      }`;

// ---------- 별: 색연필로 콕콕 찍은 점 ----------
const DAB = new Map();
function dabMat(att, key) {
  const id = att + '|' + key; let m = DAB.get(id); if (m) return m;
  m = new THREE.ShaderMaterial({ uniforms: { uVH: WASH.u.uVH, uPx: WASH.u.uPx, uOp: { value: 1 }, uAtt: { value: att ? 1 : 0 } }, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute float aS; attribute float aR; attribute vec3 aC; uniform float uVH; uniform float uPx; uniform float uAtt; varying vec3 vC; varying float vR;
      void main(){ vC = aC; vR = aR; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * mv;
        gl_PointSize = max( mix( aS * uPx, aS * uVH * 0.5 / max( - mv.z, 0.01 ), uAtt ), 1.5 ); }`,
    fragmentShader: `varying vec3 vC; varying float vR; uniform float uOp;
      void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float a0 = vR * 6.2832; float cs = cos( a0 ); float sn = sin( a0 ); p = vec2( cs * p.x - sn * p.y, sn * p.x + cs * p.y );
        float sq = 0.66 + 0.34 * fract( vR * 7.31 ); float r = length( vec2( p.x, p.y / sq ) ); float ang = atan( p.y, p.x );
        float lob = 1.0 + 0.16 * sin( ang * 3.0 + vR * 40.0 ) + 0.09 * sin( ang * 5.0 + vR * 17.0 );
        float al = max( ( 1.0 - smoothstep( 0.40 * lob, 0.56 * lob, r ) ) * 0.96, ( 1.0 - smoothstep( 0.2, 1.0, length( p ) ) ) * 0.30 );
        if ( al < 0.012 ) discard;
        gl_FragColor = vec4( vC, al * uOp );
        #include <colorspace_fragment>
      }` });
  DAB.set(id, m); return m;
}
/** 점 도형에 찍은 점의 값(크기·기울기·빛깔)을 붙이고 재질을 돌려준다. att가 1이면 멀수록 작아진다. */
export function dabify(g, size, { att = 1, seed = 5, spread = [.4, 1.9], key = '' } = {}) {
  const n = g.attributes.position.count, r = rnd(seed), S = new Float32Array(n), R = new Float32Array(n), C = new Float32Array(n * 3), col = g.attributes.color, K = new THREE.Color(0xfff2d0);
  for (let i = 0; i < n; i++) { const k = r(); S[i] = size * (spread[0] + (spread[1] - spread[0]) * k * k); R[i] = r(); if (col) C.set([col.getX(i), col.getY(i), col.getZ(i)], i * 3); else C.set([K.r, K.g, K.b], i * 3); }
  g.setAttribute('aS', new THREE.BufferAttribute(S, 1)); g.setAttribute('aR', new THREE.BufferAttribute(R, 1)); g.setAttribute('aC', new THREE.BufferAttribute(C, 3)); return dabMat(att, key);
}
// 빛무리: 더하는 빛은 밝은 바탕에서 레몬빛으로 뜬다. 맑은 물감 한 방울처럼 덮어 번지게 한다.
export const glowBlend = () => (WASH.on ? THREE.NormalBlending : THREE.AdditiveBlending);

// ---------- 안 될 때 ----------
/** 새 그림을 끄고, 이미 놓인 것들을 예전 모습으로 되돌린다. */
export function washOff(roots = []) {
  WASH.on = false;
  for (const root of roots) root.traverse((o) => { const m = o.material; if (!m) return; if (o.userData.plain) { o.material = o.userData.plain; return; } if (m.userData && m.userData.a2c) { m.alphaToCoverage = false; m.blending = THREE.NormalBlending; } if (o.isSprite && m.blending === THREE.NormalBlending && o.userData.lit) m.blending = THREE.AdditiveBlending; m.needsUpdate = true; });
}
const CALM = new WeakMap(); let calmBad = false;
// 얼굴도 길에서와 같은 펜으로 그린다. 바탕은 비워 둔다
function penCalm(r, sc, cam) { let p = CALM.get(r); if (!p) CALM.set(r, p = new Pen(r, WASH.u.uWashTex, { cut: true })); const d = INKU.uDark.value, t = INKU.uTele.value, g = INKU.uPage.value.clone(), W = r.getDrawingBufferSize(new THREE.Vector2()); INKU.uDark.value = 0; const ok = p.render(sc, cam, 0, Math.max(1, W.y / 260)); INKU.uDark.value = d; INKU.uTele.value = t; INKU.uPage.value.copy(g); return ok; }
/** 얼굴 그림처럼 고장 밖에서 한 번 그릴 때: 고장의 빛이 묻지 않게 고른 값으로 잠깐 돌려놓고 그린다. 새 셰이더가 안 되면 예전 모습으로 다시 그린다. */
export function washCalm(r, sc, cam, { key = 1.35, px = 1 } = {}) {
  const u = WASH.u, keep = [u.uShade.value.clone(), u.uLight.value.clone(), u.uKey.value, u.uPx.value, u.uLamp.value]; let bad = false;
  if (WASH.on) r.debug.onShaderError = () => { bad = true; };
  u.uShade.value.set(0xecc6c4); u.uLight.value.set(0xffffff); u.uKey.value = key; u.uPx.value = px; u.uLamp.value = 0;
  const pen = PEN.on, remake = () => sc.traverse((o) => { for (const m of [].concat(o.material || [])) m.needsUpdate = true; }); // 펜 셰이더가 안 되면 예전 물감으로 다시 엮어 그린다(한 번 안 된 것은 다시 해 보지 않는다)
  try { if (pen && !calmBad && penCalm(r, sc, cam) && !bad) return; if (pen && (bad || calmBad)) { calmBad = true; bad = false; PEN.on = false; remake(); } r.render(sc, cam); if (bad) { washOff([sc]); r.render(sc, cam); } } finally { if (pen && !PEN.on) { PEN.on = true; remake(); } u.uShade.value.copy(keep[0]); u.uLight.value.copy(keep[1]); u.uKey.value = keep[2]; u.uPx.value = keep[3]; u.uLamp.value = keep[4]; }
}
