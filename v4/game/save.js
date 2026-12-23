// 쉬었다 가기: 사용자가 고를 때만 이 기기(localStorage)에 남긴다. 다른 곳으로 보내지 않는다.
// 남는 것: 태어난 때(날·시·성별·곳), 고른 길과 떠올린 말(성향 엔진의 세션), 어느 길(긴 길·지름길)인지, 남긴 때.
const KEY = 'bottari.v4.rest';
export const Save = {
  read() { try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); return j && j.v === 1 && j.session && j.answers ? j : null; } catch (_) { return null; } },
  write(app, next) { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, at: Date.now(), plan: app.planName || 'full', next, answers: app.answers, session: app.session })); return !!Save.read(); } catch (_) { return false; } },
  clear() { try { localStorage.removeItem(KEY); } catch (_) {} },
};
