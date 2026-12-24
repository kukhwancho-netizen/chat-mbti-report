// 일곱째 세계 「별이 돋는 들판」의 무대. 이 파일만 고치면 된다(부르는 표는 worlds.js). stage가 null이면 지금까지의 모습이 그대로 나온다.
// stage(c): c.spec.id가 장면 id다('meet'은 만남, 짧은 물음은 물음의 id). 하늘(c.hooks.mood)과 소품(c.hooks.prop)은 worlds.js가 먼저 걸어 두므로 바꿀 것만 다시 적는다.
// 땅·언덕·빛 덩이는 places-pen.js의 land·hills·put·lit, 펜 줄은 places-forest.js의 thread를 가져다 쓴다.
/** 이 세계의 하늘과 빛에서 바꿀 값만(tints.js의 칸 이름 그대로). null이면 tints.js의 것 */
export const TINT = null;
/** (c) => { … } 또는 null */
export const stage = null;
