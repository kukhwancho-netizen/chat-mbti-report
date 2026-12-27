// 권리 표시에 찍을 이름과 해. 화면과 저장 그림은 모두 여기 한 곳에서 읽는다.
// name이 비어 있으면 권리 줄을 어디에도 찍지 않는다. 이름은 소유자가 정해 여기에 적는다(다른 곳에서 지어 넣지 않는다).
// year는 처음 내놓은 해. 해가 바뀌어도 고치지 않는다(여러 해에 걸쳐 고쳤으면 '2026–2027'처럼 글로 적어도 된다).
export const OWNER = Object.freeze({ name: '상상국', year: 2026, ga4Id: 'G-C3FYVLWQK4' });

const tidy = (v) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
/** 권리 줄 「© 2026 이름」. 이름이 비어 있으면 빈 글을 돌려주고, 부르는 쪽은 그때 아무것도 찍지 않는다. */
export function ownerLine(o = OWNER) { const name = tidy(o && o.name), year = tidy(o && o.year); return name ? `© ${year ? year + ' ' : ''}${name}` : ''; }
/**
 * 저장되는 그림(캔버스)의 오른쪽 아래 구석에 권리 줄을 작게 적는다. 이름이 비어 있으면 아무것도 그리지 않는다 → 그렸는가.
 * 그림의 다른 글보다 작고 옅게 둔다. 글이 길면 폭에 맞춰 줄인다.
 */
export function stampOwner(g, W, H, { size = 22, pad = 36, color = '#3a2c25', alpha = .6, font = '"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif', line = ownerLine() } = {}) {
  if (!line) return false;
  g.save(); g.font = `500 ${size}px ${font}`; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.globalAlpha = alpha; g.fillStyle = color;
  g.fillText(line, W - pad, H - pad + Math.round(size * .36), W - pad * 2); g.restore(); return true;
}
