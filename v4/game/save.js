// 이 게임은 태어난 때, 이름, 고른 것, 결과를 기기에 남기지 않는다. 창이 열려 있는 동안 메모리에만 둔다.
// localStorage·sessionStorage·IndexedDB·쿠키 어디에도 쓰지 않는다. 주소에는 본인이 보내는 결과 엽서만 실리고 받은 쪽은 읽기 전에 지운다. 옛 판이 남긴 것은 읽지 않고 지운다.
const OLD = ['bottari.v4.rest'];
export const Save = { purgeOld() { for (const k of OLD) { try { localStorage.removeItem(k); } catch (_) { /* 저장소를 막아 둔 브라우저에서는 지울 것도 없다 */ } } } };
