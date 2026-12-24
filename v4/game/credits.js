// 「만든 것들」: 권리 표시, 빌려 쓴 것과 그 라이선스, 알아 둘 것. 첫 화면 아래의 작은 글, 멈춤 창, 결과 화면에서 연다. 닫으면 보던 자리로 돌아간다.
// 권리 줄(해와 이름)은 owner.js에서 읽고, 이름이 비어 있으면 권리 대목을 통째로 뺀다. 빌려 쓴 것과 알아 둘 것은 늘 보인다.
import { esc } from './ui.js';
import { STORY } from './story.js';
import { ownerLine } from './owner.js';

export const CREDITS = Object.freeze({
  title: '만든 것들', open: '만든 것들', close: '닫기',
  rights: '모든 권리 보유. 이 게임의 글과 그림, 장면, 코드는 허락 없이 옮기거나 고쳐 쓸 수 없습니다.',
  borrowed: '빌려 쓴 것',
  // [이름, 무엇에 썼나, 라이선스와 저작권 줄, 라이선스 글 파일]
  items: Object.freeze([
    ['three.js 0.170.0', '화면의 3D 그림을 그리는 데 썼습니다.', 'MIT 라이선스 · © 2010-2024 three.js authors', 'vendor/three-LICENSE.txt'],
    ['명조 글꼴', '나눔명조에서 화면에 쓰는 글자만 남기고, 이름을 바꿔 실었습니다.', 'SIL Open Font License 1.1 · © 2010 NHN Corporation', 'assets/fonts/OFL-NanumMyeongjo.txt'],
    ['한자 글꼴', 'Noto Serif KR에서 여덟 글자에 쓰는 한자 쉰 자만 남겨 실었습니다.', 'SIL Open Font License 1.1 · © 2014-2021 Adobe', 'assets/fonts/OFL-NotoSerifKR.txt'],
    ['둥근 글꼴', '주아(Jua)에서 화면에 쓰는 글자만 남겨 실었습니다.', 'SIL Open Font License 1.1 · © 2018 The Jua Project Authors', 'assets/fonts/OFL-Jua.txt'],
  ]),
  made: '그 밖의 그림과 인물, 물건, 소리는 모두 이 게임에서 직접 그리고 만든 것입니다.',
  know: '알아 두기',
  fun: '재미로 보는 이야기입니다. 진단이나 예언이 아닙니다.',
  keep: '입력한 것은 기기 밖으로 나가지 않습니다. 태어난 때와 고른 길은 이 창 안에서만 쓰이고, 창을 닫으면 사라집니다. 밖으로 나가는 것은 내가 직접 보내는 결과 그림과 엽서뿐입니다.',
  license: '라이선스 글 보기', where: (f) => `게임과 함께 올린 글 파일: ${f}`,
});

/** 권리 줄과 「만든 것들」 단추의 글(HTML). 이름이 비어 있으면 단추만 나온다. 넣은 뒤 wireOwn으로 단추를 잇는다. */
export function ownHtml(cls = '') {
  const line = ownerLine();
  return `<p class="own${cls ? ' ' + esc(cls) : ''}">${line ? `<span class="own-c">${esc(line)}</span>` : ''}<button type="button" class="own-b" data-a="credits">${esc(CREDITS.open)}</button></p>`;
}
/** root 안의 「만든 것들」 단추를 잇는다. 누른 손길이 뒤의 화면(자막 넘기기 등)으로 새지 않게 한다. */
export function wireOwn(root, app) {
  for (const b of root.querySelectorAll('[data-a=credits]')) {
    b.onclick = () => openCredits(app);
    for (const ev of ['pointerdown', 'pointerup']) b.addEventListener(ev, (e) => e.stopPropagation());
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });
  }
}
/**
 * 첫 화면 아래에 놓는 작은 글. 돌려주는 off()를 부르면 걷어 낸다(첫 물음이 시작될 때).
 * 놓여 있는 동안 화면 뿌리에 has-own 표시를 달아, 아래에 붙는 자막과 「어떤 그림으로 볼까」 종이가 이 글의 자리만큼 올라서게 한다(app.css).
 */
export function ownFoot(app) {
  const box = document.createElement('div'); box.innerHTML = ownHtml('foot'); const el = box.firstChild, root = app.ui.root;
  root.append(el); root.classList.add('has-own'); wireOwn(el, app);
  return () => { el.remove(); root.classList.remove('has-own'); };
}

/** 「만든 것들」 종이를 연다. 닫으면 보던 자리 그대로다(3D 장면은 열려 있는 동안 멈춘다). */
export function openCredits(app) {
  const st = app.stage, was = st ? st.paused : false, C = CREDITS, line = ownerLine(); if (st) st.paused = true;
  return app.ui.sheet((sh, close) => {
    sh.classList.add('credits');
    sh.innerHTML = `<h3>${esc(C.title)}</h3>
      ${line ? `<div class="cr-own"><p><b>${esc(STORY.title)}</b> <span>${esc(line)}</span></p><p class="d">${esc(C.rights)}</p></div>` : ''}
      <h4>${esc(C.borrowed)}</h4>
      <ul class="cr-list">${C.items.map(([name, what, lic, file]) => `<li><b>${esc(name)}</b><span>${esc(what)}</span><small>${esc(lic)}</small><details data-file="${esc(file)}"><summary>${esc(C.license)}</summary><iframe title="${esc(name)} ${esc(C.license)}" loading="lazy"></iframe><em>${esc(C.where(file))}</em></details></li>`).join('')}</ul>
      <p class="d">${esc(C.made)}</p>
      <h4>${esc(C.know)}</h4><p class="d">${esc(C.fun)}</p><p class="d">${esc(C.keep)}</p>
      <div class="acts"><button type="button" class="btn" data-x="c">${esc(C.close)}</button></div>`;
    sh.querySelector('[data-x=c]').onclick = () => close(null);
    // 라이선스 글은 펼칠 때 게임과 같은 곳의 글 파일을 작은 창에 띄운다(바깥으로 나가지 않고, 이 화면을 떠나지 않는다)
    for (const d of sh.querySelectorAll('details[data-file]')) d.addEventListener('toggle', () => { const f = d.querySelector('iframe'); if (d.open && !f.getAttribute('src')) f.setAttribute('src', d.dataset.file); });
  }).finally(() => { if (st) st.paused = was; });
}
