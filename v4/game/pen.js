// 가는 펜 선과 종이. 그림은 셋(펜 선·묽은 수채·깊은 밤)이고, 셋은 셈에 넣는 값만 다르다. 무대·동물·연출은 한 벌이라 바꿀 때 아무것도 새로 쌓지 않는다.
// 하는 일은 셋이다. 재질은 물감 한 겹만 남기고(penBody), 하늘은 종이에 물감을 한두 겹 올리고(PEN_SKY), 마지막 한 장에서 깊이가 꺾이는 자리에 연한 밤색 선을 긋는다(Pen). 선은 조금만 떨리고, 물감은 선 안에 거의 맞게 찬다.
// 기기에서 안 되면 PEN.on을 끄고 예전 그림으로 그린다(stage.js의 penFail). 고른 그림은 이 모듈의 변수에만 있다: 기기에도 주소에도 남기지 않고, 점수·씨앗·길에는 쓰지 않는다.
import * as THREE from '../vendor/three-0.170.0.module.min.js';

/** 고를 수 있는 그림. base가 기본(고르지 않거나 건너뛰면 이것) */
export const DRAWS = [{ id: 'line', name: '펜 선' }, { id: 'wash', name: '묽은 수채', base: true }, { id: 'night', name: '깊은 밤' }];
export const BOLD = { line: [.0021, .7], wash: [.0011, .15], night: [.0011, .15] };
export const DRAW_BASE = DRAWS.find((d) => d.base).id;
export const PEN = { on: true, draw: DRAW_BASE };
export const PAPER = 0xfff6e3, LAMP = 0xf3c455;
const BEND = PEN.on ? .0125 : 0; // 땅이 둥글게 휜 정도
export const bendY = (x, z) => { if (z > 28) z -= 46; return -BEND * (x * x + z * z); }; // 회상 무대는 멀리(z 46) 따로 서 있으므로 거기서는 그 자리가 가운데다
const FLAT_VERTEX = THREE.ShaderChunk.project_vertex; // 휘기 전의 셈(눈에 붙어 다니는 물건에 쓴다: unbent)
if (BEND) THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;', `vec4 penW = modelMatrix * mvPosition; vec2 penQ = vec2( penW.x, penW.z - 46.0 * step( 28.0, modelMatrix[3].z + 0.001 ) ); penW.y -= ${BEND.toFixed(4)} * dot( penQ, penQ ); mvPosition = viewMatrix * penW;`);

// 빛무리와 김(늘 눈을 보는 조각)도 같은 만큼 내려앉는다. 그러지 않으면 멀리 매달린 등불의 빛이 등불 위에 뜬다
if (BEND) THREE.ShaderLib.sprite.vertexShader = THREE.ShaderLib.sprite.vertexShader.replace(/vec4 mvPosition = modelViewMatrix\[ ?3 ?\];/, `vec4 penW = modelMatrix[ 3 ]; vec2 penQ = vec2( penW.x, penW.z - 46.0 * step( 28.0, penW.z + 0.001 ) ); penW.y -= ${BEND.toFixed(4)} * dot( penQ, penQ ); vec4 mvPosition = viewMatrix * penW;`);
// 화면 밖이라 그리지 않아도 되는지 가르는 셈도 휜 자리로 한다(그러지 않으면 먼 자리의 머리가 통째로 빠진다). 그림자 쪽 셈은 휘지 않은 자리라 둘 중 하나만 들어와도 그린다
if (BEND) { const F = THREE.Frustum.prototype, was = F.intersectsSphere; F.intersectsSphere = function (s) { if (was.call(this, s)) return true; const y = s.center.y; s.center.y += bendY(s.center.x, s.center.z); const r = was.call(this, s); s.center.y = y; return r; }; }

/** 눈에 붙어 다니는 물건(손에 들어 보는 두루마리·해시계·지도)의 재질은 땅을 따라 휘지 않게 한다.
 *  휘면 눈이 멀리 있을수록 화면 아래로 가라앉아 단추 밑에 깔리고, 손가락으로 누른 자리(휘지 않은 셈)와도 어긋난다. */
export function unbent(m) {
  if (!BEND || !m) return m; const c = m.clone(), was = m.onBeforeCompile, key = m.customProgramCacheKey; /* 제 몫의 사본: 같은 재질을 나눠 쓰는 세상의 물건은 그대로 휜다 */
  c.onBeforeCompile = function (sh, r) { if (was) was.call(this, sh, r); sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', FLAT_VERTEX).replace(/vec4 penW = modelMatrix\[ 3 \];[^]*?vec4 mvPosition = viewMatrix \* penW;/, 'vec4 mvPosition = modelViewMatrix[ 3 ];'); };
  c.customProgramCacheKey = function () { return (key ? key.call(m) : '') + '|unbent'; }; return c;
}

// ---------- 고른 그림 ----------
const hear = new Set();
const mark = () => { try { const c = document.documentElement.classList; c.toggle('pen', PEN.on); for (const d of DRAWS) c.toggle('ink-' + d.id, PEN.on && d.id === PEN.draw); } catch (_) { /* 창이 없는 시험 */ } };
/** 그림을 바꾼다. 모르는 이름이면 그대로 둔다 */
export function setDraw(id) { if (!DRAWS.some((d) => d.id === id) || id === PEN.draw) return PEN.draw; PEN.draw = id; INKU.uBold.value.set(...BOLD[id]); mark(); for (const f of hear) f(id); return id; }
/** 그림이 바뀔 때 부를 것. 돌려주는 함수를 부르면 그만 듣는다 */
export const onDraw = (f) => { hear.add(f); return () => hear.delete(f); };
/** 잉크 선이 안 되는 기기: 예전 그림으로 돌아가고 고르는 자리도 내지 않는다 */
export function penOff() { PEN.on = false; mark(); }
mark();
/** 지금 하늘이 밤인가(0~1). 하늘 위쪽 색의 밝기와 별로 가른다 */
export function nightOf(m) { const c = new THREE.Color(m.top), L = c.r * .2126 + c.g * .7152 + c.b * .0722, k = Math.min(1, Math.max(0, (L - .05) / .11)); return Math.max(1 - k * k * (3 - 2 * k), L < .16 ? Math.min(1, Math.max(0, m.stars || 0)) : 0); }
/** 그림과 하늘 때 → 셈에 넣을 값. wet 물감을 올리나, dark 하늘이 짙은가 */
export const drawValues = (draw, night) => ({ wet: draw === 'line' ? 0 : 1, dark: draw === 'line' ? 0 : draw === 'night' ? 1 : night });

// ---------- 셈에 넣는 값 ----------
export const INKU = { uBold: { value: new THREE.Vector2() }, // 주인공과 말 거는 이의 선: 가장 가는 굵기(화면 높이에 견준 몫), 끊기지 않는 정도
  uWet: { value: PEN.draw === 'line' ? 0 : 1 }, uDark: { value: 0 }, uPage: { value: new THREE.Vector2(1, 1) }, uTele: { value: 1 },
  uSkyD: { value: new THREE.Color(0xc4d3d3) }, uSkyN: { value: new THREE.Color(0x67809f) }, uSkyM: { value: new THREE.Color(0x2c3a58) }, uStar: { value: 0 }, uMoon: { value: 0 } };
INKU.uBold.value.set(...BOLD[PEN.draw]);
const HUES = [[.02, 0xdccfa6], [.2, 0xcfd2ae], [.3, 0xdcd9ae], [.47, 0xdfdcbe], [.58, 0xe2dcc2], [.7, 0xe2dcc6], [.71, 0xc8c6d8], [.75, 0xc4bbd2], [.8, 0xd2cccc], [.86, 0xddd2b0], [1.02, 0xdccfa6]]; // 고장의 하늘빛 → 빛바랜 물감(분홍은 모래빛으로)
/** 하늘빛 표(mood)를 물감 셋으로: 낮의 한 겹, 밤의 옅은 겹, 밤의 짙은 겹 */
export function skyPigments(m, u = INKU) {
  const h = {}, T = m.paint ? [[0, m.paint], [1, m.paint]] : HUES /* paint: 표에 없는 하늘 물감을 세계가 스스로 고를 때 */; new THREE.Color(m.top).getHSL(h, THREE.SRGBColorSpace); let i = 0; while (i < T.length - 2 && T[i + 1][0] < h.h) i++; const [a, ca] = T[i], [b, cb] = T[i + 1];
  u.uSkyD.value.set(ca).lerp(new THREE.Color(cb), Math.min(1, Math.max(0, (h.h - a) / (b - a)))); const green = h.h > .16 && h.h < .5 ? 1 : 0; // 숲의 밤은 청록
  const violet = h.h > .738 && h.h < .8 ? 1 : 0; // 다리의 안개는 보랏빛
  u.uSkyN.value.set(green ? 0x7da095 : violet ? 0x857aa8 : 0x6a809e); u.uSkyM.value.set(green ? 0x41685f : violet ? 0x4a3f68 : 0x2c3957);
}

const lin = (h) => { const c = new THREE.Color(h); return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`; }, f = (x) => x.toFixed(3);
// ---------- 재질: 마른 색 몇 가지로 옮긴 물감 한 겹 ----------
export const PEN_PARS = `
uniform float uWet; uniform float uDark; uniform float uTele; uniform vec2 uPage;
vec3 penDry( vec3 c, out float amt, out float warm, out float ink ) {
	vec3 s = sqrt( max( c, 0.0 ) ); float mx = max( s.r, max( s.g, s.b ) ), mn = min( s.r, min( s.g, s.b ) ), d = max( mx - mn, 0.0001 ), sat = d / max( mx, 0.001 ), h;
	if ( mx == s.r ) h = mod( ( s.g - s.b ) / d, 6.0 ); else if ( mx == s.g ) h = ( s.b - s.r ) / d + 2.0; else h = ( s.r - s.g ) / d + 4.0;
	h /= 6.0; vec3 p = mix( ${lin(0xf3dcae)}, ${lin(0xe2b377)}, smoothstep( 0.30, 0.62, sat ) );
	p = mix( p, ${lin(0xdb8d72)}, clamp( 1.0 - smoothstep( 0.035, 0.075, h ) + smoothstep( 0.93, 0.97, h ), 0.0, 1.0 ) * smoothstep( 0.30, 0.50, sat ) );
	p = mix( p, ${lin(0xb4bd86)}, smoothstep( 0.165, 0.215, h ) * ( 1.0 - smoothstep( 0.42, 0.50, h ) ) );
	p = mix( p, ${lin(0xa9c0bd)}, smoothstep( 0.44, 0.52, h ) * ( 1.0 - smoothstep( 0.88, 0.95, h ) ) );
	p = mix( p, ${lin(0xa396ba)}, smoothstep( 0.695, 0.710, h ) * ( 1.0 - smoothstep( 0.745, 0.760, h ) ) * smoothstep( 0.17, 0.21, sat ) ); // 보랏빛 안개(검은 털은 이 자리 밖이다)
	p = mix( p, ${lin(0xf6d496)}, smoothstep( 0.095, 0.106, h ) * ( 1.0 - smoothstep( 0.14, 0.16, h ) ) * smoothstep( 0.60, 0.67, sat ) * smoothstep( 0.86, 0.96, mx ) ); // 밝은 황금빛 털
	p = mix( p, ${lin(0xe09a58)}, smoothstep( 0.055, 0.066, h ) * ( 1.0 - smoothstep( 0.082, 0.092, h ) ) * smoothstep( 0.64, 0.70, sat ) * smoothstep( 0.76, 0.84, mx ) ); // 당근빛
	p *= mix( 0.62, 1.0, smoothstep( 0.30, 0.74, mx ) );
	ink = 1.0 - smoothstep( 0.24, 0.34, mx ); amt = smoothstep( 0.10, 0.34, sat ); warm = smoothstep( 0.045, 0.09, h ) * ( 1.0 - smoothstep( 0.17, 0.22, h ) ) * smoothstep( 0.18, 0.4, sat );
	return p;
}`;
export const penBody = (lift, kind) => { const cloud = kind === 'cloud'; return `
	{
		float pAmt, pWarm, pInk; vec3 pPig = penDry( diffuseColor.rgb, pAmt, pWarm, pInk );${kind === 'soft' ? `
		float pOwn = step( vWashE.x, -40.0 ); pPig = mix( pPig, diffuseColor.rgb, pOwn ); pAmt = mix( pAmt, 1.06, pOwn ); float pLum = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ), pLight = smoothstep( 0.62, 0.84, pLum ), pCream = pOwn * smoothstep( 0.865, 0.895, pLum ); // 제 물감을 그대로 쓰는 털(animals-pen.js의 inked)` : ''}
		vec3 pPap = ${lin(PAPER)};
		vec4 wA = texture2D( uWashTex, vWashP.xy * 0.21 + vWashP.zz * vec2( 0.19, 0.13 ) );
		vec4 wB = texture2D( uWashTex, vWashP.xz * 0.27 + vWashP.yy * vec2( -0.27, 0.31 ) + vec2( 0.37, 0.61 ) );
		float wBlot = ( wA.r + wB.b ) * 0.5, wNdv = clamp( dot( normalize( vViewPosition ), normal ), 0.0, 1.0 );
		float wKeep = clamp( ( ${f(lift)} - 0.24 ) * 1.45, 0.0, 1.0 ), pFar = length( vViewPosition ) * uTele;
		float wKey = dot( reflectedLight.directDiffuse * PI, vec3( 0.2126, 0.7152, 0.0722 ) ) / max( uKey, 0.05 );
		float wLit = smoothstep( 0.20, 0.34, wKey + ( wBlot - 0.5 ) * 0.22 );
		float pFlat = ${kind === 'env' ? 'smoothstep( 0.86, 0.96, abs( vWashN.y ) ) * ( 1.0 - smoothstep( 0.10, 0.45, vWashP.y ) )' : '0.0'};
		// 물감은 고르지 않게 한 번. 한쪽 가장자리는 덜 차서 종이가 남고, 땅은 화면 끝까지 칠하지 않는다
		float a = pAmt * ( 0.94 + 0.10 * wBlot ) * ( 1.0 + 0.16 * uDark ) * mix( 1.0, smoothstep( 0.05, 0.12, wNdv + ( wA.b - 0.42 ) * 0.30 ), 0.75 * ( 1.0 - pFlat ) );
		vec2 pG = gl_FragCoord.xy / uPage.y; float pE = min( min( pG.x, uPage.x / uPage.y - pG.x ), pG.y - 0.030 ) - 0.018 + ( texture2D( uWashTex, pG * 1.3 ).r - 0.5 ) * 0.030 + ( texture2D( uWashTex, pG * 4.7 ).b - 0.5 ) * 0.006;
		a *= mix( 1.0, smoothstep( 0.0, 0.004, pE ) * ( 1.0 + 0.22 * ( 1.0 - smoothstep( 0.004, 0.016, pE ) ) ), pFlat );
		a *= 1.0 - 0.72 * smoothstep( 20.0, 44.0, pFar );
		a *= uWet;
		vec3 wOut = mix( pPap, pPig * mix( 1.0, 0.90, uDark ), clamp( a, 0.0, 1.0 ) );
		wOut = mix( wOut, ${lin(0x34333a)}, pInk * ( 1.0 - smoothstep( 20.0, 34.0, pFar ) ) );
		// 그늘은 물기 많은 잿빛 한 번. 펜 선 그림에는 없다
		float pSh = ( 1.0 - wLit ) * ( 1.0 - wKeep ) * ( 1.0 - pFlat * 0.4 ) * ( 1.0 - smoothstep( 16.0, 34.0, pFar ) )${cloud ? ' * 0.0' : ''};
		wOut *= mix( vec3( 1.0 ), vec3( 0.88, 0.77, 0.70 ), pSh * ${kind === 'soft' ? '( 1.0 - 0.55 * pCream ) * ' : ''} uWet * ( 0.35 + 0.5 * wBlot ) );
${kind === 'soft' ? `		// 흰 털은 흰 종이에 묻히지 않게 가장자리와 아래쪽에 옅은 회갈색을 한 번 더
		float pPale = mix( 1.0 - smoothstep( 0.28, 0.46, pAmt ), 0.46 * pLight * ( 1.0 - pCream ), pOwn ) * ( 1.0 - pInk ) * uWet; wOut = mix( wOut, ${lin(0xae9e87)}, pPale * clamp( 0.05 + 0.66 * ( 1.0 - smoothstep( 0.30, 0.86, wNdv + ( wBlot - 0.5 ) * 0.25 ) ) + 0.22 * ( 1.0 - wLit ), 0.0, 0.8 ) );
` : ''}		// 하나뿐인 따뜻한 빛: 등불과 그 언저리의 노란 물감
		float pLamp = smoothstep( 0.6, 4.2, dot( wLampD * PI, vec3( 0.2126, 0.7152, 0.0722 ) ) + ( wBlot - 0.5 ) * 1.2 );
		wOut = mix( wOut, wOut * ${lin(0xffdc8c)}, pLamp * 0.85 * ( 1.0 - wKeep ) );
		wOut = mix( wOut, mix( ${lin(LAMP)}, ${lin(0xf7d98a)}, wBlot ), smoothstep( 0.85, 1.0, wKeep ) * pWarm );
${cloud ? '		diffuseColor.a *= smoothstep( 0.02, 0.62, wNdv ) * 0.6;' : ''}
${kind === 'env' ? '		if ( vWashE.w > 50.0 ) diffuseColor.a *= smoothstep( -0.04, 0.05, vWashE.w - 100.0 - 0.12 - 0.70 * wB.b );' : ''}
		outgoingLight = wOut;
	}
`; };

// ---------- 하늘: 종이에 물감 한두 겹, 펜으로 찍은 별과 달 ----------
// 화면 둘레에는 붓이 닿지 않은 종이가 남는다. uDark가 오르면 짙은 물감이 얼룩 따라 번져 온다(뚝 바뀌지 않는다).
export const PEN_SKY = `varying vec3 d; uniform vec3 discDir; uniform float discSize; uniform float uSeed; uniform sampler2D uWashTex;
	uniform float uWet; uniform float uDark; uniform vec2 uPage; uniform vec3 uSkyD; uniform vec3 uSkyN; uniform vec3 uSkyM; uniform float uStar; uniform float uMoon; uniform float uTele;
	float arm( vec2 q, float a, float L, float w ) { vec2 t = vec2( cos( a ), sin( a ) ); float al = abs( dot( q, t ) ), ac = abs( q.x * t.y - q.y * t.x ); return ( 1.0 - smoothstep( w * 0.5, w * 1.2, ac ) ) * ( 1.0 - smoothstep( L * 0.85, L, al ) ); }
	void main(){ vec3 n = normalize( d ); vec2 suv = vec2( atan( n.x, - n.z ), n.y ) / ( 0.933 * uTele ), g = gl_FragCoord.xy / uPage.y; float wide = uPage.x / uPage.y, px = max( 1.0 / uPage.y, 0.0009 ); // 1은 화면 높이
		vec4 nA = texture2D( uWashTex, g * 0.42 + vec2( uSeed * 0.37, uSeed * 0.11 ) ), nB = texture2D( uWashTex, g * 1.35 + vec2( uSeed * 0.13, uSeed * 0.71 ) ), nC = texture2D( uWashTex, g * 4.7 );
		vec3 pap = ${lin(PAPER)}, c = pap; float rag = ( nB.r - 0.5 ) * 0.032 + ( nC.b - 0.5 ) * 0.006;
		float side = min( min( g.x, wide - g.x ), 1.0 - g.y );                                  // 화면 끝까지의 거리
		float dk = smoothstep( 0.0, 0.16, uDark * 1.16 - nB.b );                                  // 짙은 물감이 번져 온 자리
		float low = suv.y - mix( 0.03, -0.24, dk ) + ( nA.r - 0.5 ) * mix( 0.42, 0.16, dk );       // 땅 위로 남긴 종이
		float e = min( side - mix( 0.020, 0.010, dk ) + rag, low * 0.55 + rag * 0.8 ), body = smoothstep( 0.0, 0.004, e ), rim = body * ( 1.0 - smoothstep( 0.003, 0.018, e ) );
		float e2 = min( side - 0.014 + rag * 1.3, ( suv.y - 0.27 + ( nA.b - 0.5 ) * 0.36 ) * 0.55 + rag ), deep = smoothstep( 0.0, 0.012, e2 ) * dk;
		float mott = ( nB.b - 0.5 ) * 0.30 + ( nA.r - 0.5 ) * 0.26 + ( nC.r - 0.5 ) * 0.08;
		c = mix( c, mix( uSkyD, uSkyN, dk ), clamp( body * ( mix( 0.86, 0.94, dk ) + mott ) + rim * 0.10, 0.0, 1.0 ) * uWet );
		c = mix( c, uSkyM, clamp( deep * ( 0.80 + mott * 1.3 ), 0.0, 0.97 ) * uWet );
		float on = clamp( body * dk * uWet, 0.0, 1.0 ); vec3 ink = mix( ${lin(0x2f2b2d)}, ${lin(0xfaf3dc)}, step( 0.5, on ) ); // 짙은 하늘의 별은 종이색, 흰 종이의 별은 펜
		vec2 cell = floor( suv / 0.150 ), fr = ( fract( suv / 0.150 ) - 0.5 ) * 0.150; vec4 r = fract( textureLod( uWashTex, ( cell + 0.5 ) * vec2( 0.173, 0.317 ), 0.0 ) * vec4( 37.0, 53.0, 71.0, 91.0 ) );
		vec2 q = fr - ( r.xy - 0.5 ) * 0.10; float L = mix( 0.0045, 0.0100, r.z * r.z ), a0 = r.x * 1.2, w = px * 0.62;
		float s = max( max( arm( q, a0, L, w ), arm( q, a0 + 1.05, L * 0.92, w ) ), arm( q, a0 + 2.12, L, w ) ) * step( r.w, 0.62 * uStar ) * step( 0.08, suv.y );
		c = mix( c, ink, s * mix( 0.72, 1.0, r.y ) );
		// 해와 달: 밤에는 눈썹달
		if ( discSize > 0.0005 ) { float R = discSize * 1.07; vec2 m = suv - vec2( discDir.x, discDir.y ) / max( - discDir.z, 0.05 ) * 1.07 + ( nC.rb - 0.5 ) * R * 0.10;
			float o = length( m ) - R, b = length( m - vec2( -0.52, 0.16 ) * R ) - R * 0.98, k = mix( o, max( o, - b ), step( 0.5, uMoon ) );
			c = mix( c, ${lin(0xf4dc92)}, 1.0 - smoothstep( - px, px, k ) ); c = mix( c, ${lin(0x2f2b2d)}, ( 1.0 - smoothstep( px * 0.5, px * 1.3, abs( k + px * 0.6 ) ) ) * 0.85 * smoothstep( 0.22, 0.34, nC.a ) ); }
		gl_FragColor = vec4( c, 1.0 );
		#include <colorspace_fragment>
	}`;

// ---------- 마지막 한 장: 펜 선 ----------
const FRAG = `uniform sampler2D tC; uniform sampler2D tD; uniform sampler2D tN; uniform vec2 uRes; uniform float uPr; uniform float uN; uniform float uF; uniform float uBeat; uniform float uTf; uniform float uCut; varying vec2 vUv;
	float iz( vec2 p ) { return ( uF - ( uF - uN ) * texture2D( tD, p ).x ) / ( uN * uF ); } // 깊이의 역수: 평평한 면에서는 고르게 변해서 선이 서지 않는다
	float edge( vec2 p, float r ) { vec2 t = r / uRes; float c = iz( p ), a = iz( p + vec2( t.x, 0.0 ) ), b = iz( p - vec2( t.x, 0.0 ) ), e = iz( p + vec2( 0.0, t.y ) ), g = iz( p - vec2( 0.0, t.y ) );
		return max( abs( a + b - 2.0 * c ), abs( e + g - 2.0 * c ) ) / max( max( max( a, b ), max( e, g ) ), max( c, 0.004 ) ); }
	void main() {
		vec2 q = gl_FragCoord.xy / uPr; // 화면의 px
		vec4 n1 = texture2D( tN, q * 0.0021 + uBeat * vec2( 0.37, 0.19 ) ), n2 = texture2D( tN, q * 0.0083 + 0.31 + uBeat * 0.23 ), n3 = texture2D( tN, q * 0.0047 + 0.77 );
		vec2 w = ( ( n1.rb - 0.5 ) * 1.5 + ( n2.br - 0.5 ) * 0.4 ) * uPr / uRes;
		// 물감은 선과 조금 어긋난다: 밖으로 번지고, 덜 찬 데가 남는다
		vec2 m = ( ( n3.rb - 0.5 ) * 1.4 + ( n2.rb - 0.5 ) * 0.5 ) * uPr / uRes * ( 1.0 - 0.55 * uCut );
		vec4 c0 = texture2D( tC, vUv + m ), cc = texture2D( tC, vUv ); float skyHere = 1.0 - step( 0.008, iz( vUv + m ) ) * step( 0.008, iz( vUv ) );
		vec4 c4 = mix( c0, cc, mix( 0.10, uCut > 0.5 ? 0.10 : 1.0, skyHere * step( iz( vUv + m ), 0.008 ) * step( iz( vUv ), 0.008 ) ) ); c4 = mix( c4, cc, 1.0 - smoothstep( 0.045, 0.12, dot( c0.rgb / max( c0.a, 0.02 ), vec3( 0.2126, 0.7152, 0.0722 ) ) ) ) ; vec3 c = c4.rgb;  // 짙은 점은 두 번 찍히지 않게, 하늘(별·달)은 어긋나지 않게 그대로
		float press = n2.a * 0.7 + n3.a * 0.5;                        // 눌린 힘
		float near = iz( vUv + w ), nk = near / uTf, far = 1.0 - smoothstep( 0.022, 0.060, nk );
		float r = uPr * mix( 0.62, 0.92, smoothstep( 0.30, 0.85, press ) ) * mix( 1.0, 0.70, far );
		float l = smoothstep( 0.012, 0.030, edge( vUv + w, r ) );
		float l2 = smoothstep( 0.05, 0.12, edge( vUv + w * 1.9 + vec2( 1.7, 1.1 ) * uPr / uRes * ( n1.a - 0.3 ), uPr * 0.40 ) ) * smoothstep( 0.58, 0.70, n3.b );  // 한 번 더 그은 자리
		float gap = smoothstep( 0.20, 0.30, n2.r * 0.6 + n1.a * 0.45 );   // 끊긴 자리
		float ink = max( l * mix( 0.86, 1.0, press ) * mix( 0.62, 1.0, gap ), l2 * 0.0 ) * mix( 1.0, 0.66, far );
		vec4 raw = texture2D( tC, vUv + w * 0.6 ); float dot0 = clamp( ( 1.0 - smoothstep( 0.045, 0.10, dot( raw.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ) ) * step( 0.016, near ) * step( 0.5, raw.a ), 0.0, 1.0 ); vec3 tip = mix( ${lin(0x7a5844)}, ${lin(0x33261f)}, dot0 ); ink = max( ink, dot0 ); // 눈동자는 선보다 짙게: 눈처럼 작고 짙은 것은 펜으로 찍는다
		c *= 0.978 + 0.044 * texture2D( tN, q * 0.0125 ).g;      // 종이의 고운 결
		c = mix( c, tip, clamp( ink, 0.0, 1.0 ) );
		float al = mix( 1.0, max( c4.a, ink ), uCut );
		gl_FragColor = vec4( uCut > 0.5 ? mix( c4.rgb / max( c4.a, 0.02 ), tip, clamp( ink, 0.0, 1.0 ) ) : c, 1.0 );
		#include <colorspace_fragment>
		gl_FragColor.rgb *= al; gl_FragColor.a = al;
	}`;
export class Pen {
  /** cut: 바탕을 비워 둔다(얼굴 그림처럼 다른 종이에 얹을 때) */
  constructor(renderer, noise, { cut = false } = {}) {
    this.r = renderer; this.size = new THREE.Vector2(); this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); renderer.info.autoReset = false; this.samples = 4;
    this.u = { tC: { value: null }, tD: { value: null }, tN: noise, uRes: { value: new THREE.Vector2(1, 1) }, uPr: { value: 1 }, uN: { value: .1 }, uF: { value: 400 }, uBeat: { value: 0 }, uTf: { value: 1 }, uCut: { value: cut ? 1 : 0 } };
    const gl = renderer.getContext(); this.type = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: FRAG })); this.quad.frustumCulled = false; this.scene.add(this.quad);
  }
  fit() { const s = this.r.getDrawingBufferSize(this.size); if (this.rt && this.rt.width === s.x && this.rt.height === s.y && this.rt.samples === this.samples) return; this.free();
    const d = new THREE.DepthTexture(s.x, s.y, THREE.UnsignedIntType); this.rt = new THREE.WebGLRenderTarget(s.x, s.y, { samples: this.samples, type: this.type, depthTexture: d }); this.u.tC.value = this.rt.texture; this.u.tD.value = d; this.u.uRes.value.copy(s); this.fresh = true; }
  free() { if (this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); this.rt = null; } }
  dispose() { this.free(); this.quad.geometry.dispose(); this.quad.material.dispose(); }
  /** beat: 선을 다시 긋는 박자(1초에 두 번쯤 아주 조금 달라진다. 움직임을 줄이면 멈춘다). 그림 자리를 못 만드는 기기면 false */
  render(scene, camera, beat = 0, pr = this.r.getPixelRatio()) { const r = this.r, u = this.u; r.info.reset(); this.fit(); u.uPr.value = pr; u.uN.value = camera.near; u.uF.value = camera.far; u.uBeat.value = beat;
    u.uTf.value = INKU.uTele.value = Math.tan(camera.fov * Math.PI / 360) / .4663; INKU.uPage.value.copy(this.size); // 멀리서 당겨 볼 때도 「먼 데」의 기준이 같게
    r.setRenderTarget(this.rt); if (this.fresh) { this.fresh = false; const gl = r.getContext(); this.good = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; } const ok = this.good; /* 안 되는 그림 자리는 다음 번에도 안 된다 */
    if (ok) r.render(scene, camera); r.setRenderTarget(null); if (ok) r.render(this.scene, this.cam); return ok; }
}
/** 빛무리의 색: 살구빛을 모두 등불의 노랑으로 */
export const penGlow = (h) => { if (!PEN.on) return h; const c = new THREE.Color(h); return c.r >= c.b * 1.05 ? 0xf6cf62 : 0xdfe8ee; };
/** 몸의 비율: 머리는 조금 작게, 팔다리는 조금 길게, 눈은 점 */
export const PEN_BODY = { head: .98, bodyH: 1.18, bodyW: .84, limb: 1.2, eyeDy: -.01, eyeS: .56, eyeX: 1.0 };
/** 눈을 멀리 물리고 좁게 본다: 틀은 그대로인데 원근이 눌려 종이 그림처럼 납작해진다 */
export const tele = (r, k = 2) => ({ ...r, pos: r.look.clone().add(r.pos.clone().sub(r.look).multiplyScalar(k)), fov: Math.atan(Math.tan(r.fov * Math.PI / 360) / k) * 360 / Math.PI });
