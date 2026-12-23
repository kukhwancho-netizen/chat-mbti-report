// 쉬었다 가기: 사용자가 고를 때만 이 기기(localStorage)에 남긴다. 다른 곳으로 보내지 않는다.
// 남는 것: 태어난 때(날·시·성별·곳), 고른 길과 떠올린 말(성향 엔진의 세션), 어느 길(긴 길·지름길)인지, 남긴 때.
const KEY = 'bottari.v4.rest';
export const Save = {
  read() { try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); return j && j.v === 1 && j.session && j.answers ? j : null; } catch (_) { return null; } },
  // 실패하면 Save.why에 까닭을 남긴다: blocked(브라우저가 저장을 막음), full(자리가 모자람), unknown
  why: '',
  write(app, next) { Save.why = ''; try { localStorage.setItem(KEY, JSON.stringify({ v: 1, at: Date.now(), plan: app.planName || 'full', next, answers: app.answers, session: app.session })); if (Save.read()) return true; Save.why = 'unknown'; return false; }
    catch (e) { Save.why = e && (e.name === 'QuotaExceededError' || e.code === 22) && Save.usable() ? 'full' : (e && (e.name === 'SecurityError' || e.name === 'QuotaExceededError' || e.name === 'TypeError' || e.name === 'ReferenceError')) ? 'blocked' : 'unknown'; return false; } },
  // 한 글자도 못 쓰면 막힌 것이고, 쓸 수 있는데 실패했으면 자리가 모자란 것이다
  usable() { try { localStorage.setItem(KEY + '.t', '1'); localStorage.removeItem(KEY + '.t'); return true; } catch (_) { return false; } },
  clear() { try { localStorage.removeItem(KEY); } catch (_) {} },
};
