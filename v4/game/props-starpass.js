// 일곱째 세계 「별이 돋는 들판」의 소품. 이 파일만 고치면 된다(부르는 표는 worlds.js). 표에 없는 것은 원래 소품이 나온다. places-starpass.js의 stage가 있어야 쓰인다.
/** 모습 이름 → 하나 짓는 함수. 만남(meet-starpass.js)의 sets와 hide도 이 이름으로 부른다 */
export const PROPS = {};
/** 장면 id → { 소품 id: 모습 이름 또는 [모습 이름, 크기] }. 장면이 여기 있으면 적지 않은 소품은 원래 모습 그대로다 */
export const BY_ID = {};
/** 소품 kind → 모습 이름. BY_ID에 없는 장면(짧은 물음)에서만 쓴다 */
export const BY_KIND = {};
/** 이 세계로 들어오는 문의 색과 무늬(door.js의 DOORS 한 벌에서 바꿀 값만). 앞 세계의 만남 뒤에 서 있다. null이면 door.js의 것 */
export const DOOR = null;
