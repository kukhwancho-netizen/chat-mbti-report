// 그림 저장과 링크 보내기. 휴대폰에서는 기기의 공유 창으로 넘기고, 안 되면 그림을 화면에 띄워 길게 눌러 저장하게 한다.
// 보내는 주소는 shareUrl() 한 곳에서 만든다(지금은 게임 첫 화면 주소뿐). 태어난 때는 주소에도, 그림 파일 이름에도 싣지 않는다. 기기에 남기는 것도 없다.
import { $, esc } from './ui.js';
import { STORY } from './story.js';

/** 게임 첫 화면 주소: 물음표 뒤와 # 뒤는 떼고, 끝의 index.html도 뗀다. */
export const gameUrl = () => (location.origin + location.pathname).replace(/index\.html$/, '');
/**
 * 친구에게 보낼 주소를 만드는 곳은 여기 하나다. 단추, 공유 창, 복사가 모두 이 함수가 돌려준 주소를 쓴다.
 * 지금은 게임 첫 화면 주소만 돌려준다. 결과를 실어 보내는 일은 설계(결과공유_설계)가 정해지면 여기에 넣는다.
 * 무엇을 싣게 되든 태어난 날·시각·곳, 여덟 글자, 낱낱의 답은 싣지 않는다.
 */
export function shareUrl(app) { void app; return gameUrl(); }
/** 링크 단추 이름과, 링크에 무엇이 담기는지 알리는 한 줄. 카드 끝 장·풀이의 공유 종이·주소 상자가 모두 이 둘을 쓴다. shareUrl()이 싣는 것이 바뀌면 이 글도 여기서 함께 바꾼다. */
export const LINK_LABEL = '친구에게 링크 보내기', LINK_NOTE = '링크에는 게임 첫 화면 주소만 담깁니다. 내 결과와 태어난 때는 따라가지 않습니다.';
const coarse = () => { try { if (matchMedia('(pointer: coarse)').matches) return true; } catch (_) { /* 물어볼 수 없으면 이름표로 본다 */ } return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || ''); }; // 손가락으로 쓰는 기기인가
/** 메신저·포털 앱 안에서 뜬 창인지(여기서는 내려받기가 막혀 있는 일이 많다). */
export const inApp = () => /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|FB_IAB|Line\/|DaumApps|BAND\//i.test(navigator.userAgent || '');
const canShareFile = (file) => { try { return !!(file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })); } catch (_) { return false; } };

/** 짧게 알리는 말. 화면낭독기에도 읽힌다. */
export function toast(text, ms = 2800) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = $('div', 'toast'); t.setAttribute('role', 'status'); t.textContent = text; document.body.append(t);
  requestAnimationFrame(() => t.classList.add('on')); setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 320); }, ms);
  return t;
}

async function copyText(text) {
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; } } catch (_) { /* 막혀 있으면 옛 방식으로 해 본다 */ }
  try { const ta = document.createElement('textarea'); ta.value = text; ta.readOnly = true; ta.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px'; document.body.append(ta); ta.select(); ta.setSelectionRange(0, text.length); const ok = document.execCommand('copy'); ta.remove(); return !!ok; } catch (_) { return false; }
}

/** 친구에게 링크 보내기. 공유 창이 없으면 주소를 복사하고 알린다. 복사도 막힌 곳에서는 주소를 보여 준다. */
export async function shareLink(app) {
  const url = shareUrl(app);
  if (navigator.share) { try { await navigator.share({ title: STORY.title, url }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; /* 공유 창을 못 열면 복사로 넘어간다 */ } }
  if (await copyText(url)) { toast('주소를 복사했습니다. 대화방에 붙여 넣어 보내세요.'); return 'copied'; }
  await app.ui.sheet((sh, close) => {
    sh.innerHTML = `<h3>${esc(LINK_LABEL)}</h3><p class="d">이 주소를 길게 눌러 복사해 보내세요.</p><input class="urlbox" readonly aria-label="게임 주소" value="${esc(url)}"><small>${esc(LINK_NOTE)}</small><div class="acts"><button type="button" class="btn" data-x="c">닫기</button></div>`;
    const i = sh.querySelector('.urlbox'); i.onfocus = () => i.select(); sh.querySelector('[data-x=c]').onclick = () => close(null);
  });
  return 'shown';
}

function download(blob, name) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }

// 그림을 화면에 띄운다: 길게 눌러 저장한다. 공유 창이 되는 기기는 그 단추를, 안 되는 기기는 내려받기 단추를 곁에 둔다.
// 공유 창에 「저장」이 없는 기기(안드로이드)도 있어, 앱 안 창이 아니면 내려받기도 함께 둔다(앱 안 창은 내려받기가 막혀 있는 일이 많다)
function showPicture(sh, close, r, name) {
  const share = canShareFile(r.file), both = share && !inApp();
  sh.innerHTML = `<h3>그림을 길게 눌러 저장하세요</h3><p class="d">그림을 길게 누르면 뜨는 메뉴에서 저장을 고르면 됩니다.${inApp() ? ' 여기서 저장이 안 되면 이 창의 메뉴에서 「다른 브라우저로 열기」를 눌러 다시 해 보세요.' : ''}</p><img class="shot-img" alt="저장할 결과 그림" src="${r.canvas.toDataURL('image/png')}"><div class="acts"><button type="button" class="btn sub" data-x="c">닫기</button>${both ? '<button type="button" class="btn sub" data-x="w">내려받기</button>' : ''}<button type="button" class="btn" data-x="d">${share ? '공유하기' : '내려받기'}</button></div>`;
  sh.scrollTop = 0; sh.querySelector('[data-x=c]').onclick = () => close(true);
  if (both) sh.querySelector('[data-x=w]').onclick = () => download(r.blob, name);
  sh.querySelector('[data-x=d]').onclick = () => { if (!share) return download(r.blob, name); navigator.share({ files: [r.file] }).then(() => close(true), () => { /* 그만두었거나 막혔다: 그림은 그대로 떠 있다 */ }); };
  const h = sh.querySelector('h3'); h.id = h.id || 'sheet-title'; h.tabIndex = -1; h.focus({ preventScroll: true });
}

/**
 * 그림 저장을 맡는다. draw()는 캔버스를(또는 그 약속을) 돌려주고, name()은 파일 이름을 돌려준다.
 * prep()은 고른 것이 바뀔 때마다 불러 미리 그려 둔다. 누른 그 자리에서 곧바로 공유 창을 열어야 막히지 않는 기기가 있어서다.
 * save()가 돌려주는 값: 'download'(컴퓨터), 'shared'(공유 창으로 보냄), 'shown'(화면에 띄움. 공유 창을 그냥 닫았거나 막혔을 때도 여기로 온다), 'fail'
 */
export function imageSaver(sh, close, { draw, name }) {
  let job = 0, ready = null, busy = null;
  const prep = () => { const my = ++job; ready = null; return (busy = (async () => {
    try { const canvas = await draw(), blob = await new Promise((res) => canvas.toBlob(res, 'image/png')); if (my !== job || !blob) return null; let file = null; try { file = new File([blob], name(), { type: 'image/png' }); } catch (_) { /* 파일로 묶지 못하는 기기는 화면에 띄운다 */ } return (ready = { canvas, blob, file }); }
    catch (_) { return null; } })()); };
  const save = async () => {
    const r = ready || await (busy || prep()) || await prep();
    if (!r) { toast('그림을 만들지 못했습니다. 한 번 더 눌러 주세요.'); return 'fail'; }
    if (!coarse()) { download(r.blob, name()); close(true); return 'download'; }
    if (canShareFile(r.file)) { try { await navigator.share({ files: [r.file] }); close(true); return 'shared'; } catch (_) { /* 공유 창을 그냥 닫았거나(저장할 곳이 없었을 수 있다) 누른 뒤 시간이 지나 막혔다: 그림을 띄워 길게 눌러 저장하거나 다시 열게 한다 */ } }
    showPicture(sh, close, r, name()); return 'shown';
  };
  return { prep, save };
}
