import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { webcrypto, createHmac } from 'node:crypto';
if (!globalThis.crypto) globalThis.crypto = webcrypto;
const source = await readFile(new URL('../workers/index.js', import.meta.url), 'utf8');
const worker = (await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))).default;
const base = { paymentId: 'pay_123', orderId: 'order_123', provider: 'tosspay', amount: 500 };
async function verify(body, env = {}) {
  const response = await worker.fetch(new Request('https://example.test/payments/portone/verify', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  }), env);
  return [response.status, await response.json()];
}
const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = () => { throw new Error('sandbox must not fetch'); };
  for (const provider of ['tosspay', 'kakaopay']) {
    const [status, result] = await verify({ ...base, provider }, { PORTONE_MODE: 'sandbox' });
    assert.equal(status, 200); assert.equal(result.mode, 'sandbox');
    assert.equal(result.provider, provider); assert.ok(result.unlockToken);
  }
  for (const body of [{ ...base, paymentId: '' }, { ...base, orderId: '../bad' }, { ...base, amount: 501 }, { ...base, provider: 'other' }]) {
    assert.equal((await verify(body))[0], 400);
  }
  for (const env of [{ PORTONE_MODE: 'live', UNLOCK_TOKEN_SECRET: 'secret' }, { UNLOCK_TOKEN_SECRET: 'secret' }]) {
    const [status, result] = await verify(base, env);
    assert.equal(status, 503);
    assert.deepEqual(result, { ok: false, error: 'payment verification secrets not configured' });
  }
  let payment = { paidAt: new Date().toISOString(), id: base.paymentId, customData: JSON.stringify({orderId: base.orderId}), status: 'PAID', amount: { total: 500 }, currency: 'KRW', method: {type: 'PaymentMethodEasyPay', provider: 'TOSSPAY'}, channel: {key: 'toss-channel'}, storeId: 'store' };
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.portone.io/payments/pay_123');
    assert.equal(options.headers.Authorization, 'PortOne secret');
    return new Response(JSON.stringify(payment), { status: 200 });
  };
  const env = { PORTONE_API_SECRET: 'secret', UNLOCK_TOKEN_SECRET: 'unlock-secret', PORTONE_STORE_ID: 'store', PORTONE_TOSSPAY_CHANNEL_KEY: 'toss-channel', PORTONE_KAKAOPAY_CHANNEL_KEY: 'kakao-channel' };
  const [paidStatus, paid] = await verify(base, env);
  assert.equal(paidStatus, 200);
  assert.equal('reviewUrl' in paid, false);
  async function consume(token, orderId = base.orderId, cfg = env) {
    const response = await worker.fetch(new Request('https://example.test/payments/portone/unlock', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ token, orderId }) }), cfg);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    return [response.status, await response.json()];
  }
  assert.equal((await consume(paid.unlockToken))[0], 200);
  const paidClaims = JSON.parse(Buffer.from(paid.unlockToken.split('.')[0], 'base64url'));
  assert.equal(paidClaims.issuedAt, Date.parse(payment.paidAt));
  const again = (await verify(base, env))[1];
  assert.equal(JSON.parse(Buffer.from(again.unlockToken.split('.')[0], 'base64url')).expiresAt, paidClaims.expiresAt);
  for (const paidAt of [undefined, 'invalid', new Date(Date.now() - 86400001).toISOString()]) { const saved = payment; payment = {...payment, paidAt}; assert.equal((await verify(base, env))[0], 400); payment = saved; }
  assert.equal((await consume(paid.unlockToken, 'other'))[0], 400);
  assert.equal((await consume(paid.unlockToken + 'x'))[0], 400);
  assert.equal((await consume(paid.unlockToken, base.orderId, { ...env, UNLOCK_TOKEN_SECRET: 'wrong' }))[0], 400);
  const signClaims = claims => { const payload = Buffer.from(JSON.stringify(claims)).toString('base64url'); return payload + '.' + createHmac('sha256', env.UNLOCK_TOKEN_SECRET).update(payload).digest('base64url'); };
  const claims = JSON.parse(Buffer.from(paid.unlockToken.split('.')[0], 'base64url'));
  for (const changes of [{ mode: 'sandbox' }, { scope: 'other' }, { intent: 'other' }, { expiresAt: Date.now() - 1, issuedAt: Date.now() - 86400001 }]) assert.equal((await consume(signClaims({...claims, ...changes})))[0], 400);
  for (const changed of [{ status: 'FAILED' }, { amount: { total: 499 } }, { storeId: 'other' }, { customData: JSON.stringify({orderId: 'other'}) }, { id: 'other' }, { currency: 'USD' }, { method: undefined }, { method: {type: 'PaymentMethodEasyPay', provider: 'KAKAOPAY'} }, { method: {type: 'PaymentMethodCard', provider: 'TOSSPAY'} }, { channel: {key: 'other'} }, { channel: {} }]) {
    const saved = payment; payment = { ...payment, ...changed };
    assert.equal((await verify(base, env))[0], 400); payment = saved;
  }
  assert.equal((await verify(base, { PORTONE_API_SECRET: 'secret' }))[0], 503);
  console.log('PortOne worker verification: PASS');
} finally { globalThis.fetch = originalFetch; }

// ===== 클라이언트(index.html) 회원가입 없는 간편결제 창·잠금 해제 흐름 =====
{
  const vm = await import('node:vm');
  const { createHmac } = await import('node:crypto');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const block = html.match(/<script id="portoneCheckout">([\s\S]*?)<\/script>/);
  assert.ok(block, 'portoneCheckout 스크립트 블록이 있어야 합니다.');
  const moduleCode = block[1];
  assert.ok(moduleCode.includes('/* PORTONE_CHECKOUT_START */') && moduleCode.includes('/* PORTONE_CHECKOUT_END */'));

  // 정적 마크업 계약
  for (const id of ['portoneCheckoutModal', 'portoneContactInput', 'portonePaySubmitBtn', 'portonePayCancelBtn', 'portonePayStatus', 'btnUnlockPaywall', 'portoneCopyLinkBtn', 'portoneProviderToss', 'portoneProviderKakao']) {
    assert.ok(html.includes(`id="${id}"`), `${id} 요소가 있어야 합니다.`);
  }
  const modalTag = html.match(/<div id="portoneCheckoutModal"[^>]*>/)[0];
  assert.match(modalTag, /role="dialog"/); assert.match(modalTag, /aria-modal="true"/);
  assert.match(html, /<p id="portonePayStatus"[^>]*role="status"/);
  assert.ok(html.includes('회원가입 없이 전체 리포트 열기'));
  assert.ok(html.includes('청구 없이 결제 체험하기') && html.includes('재열람 링크 복사'));
  assert.ok(html.includes('value="tosspay"') && html.includes('value="kakaopay"'));
  for (const phrase of ['500원 1회 결제', '24시간', '환불', '참고용', '체험 모드']) assert.ok(html.includes(phrase), `안내 문구 누락: ${phrase}`);
  const modalMarkup = html.slice(html.indexOf('<div id="portoneCheckoutBackdrop"'), html.indexOf('<script id="portoneCheckout">'));
  assert.match(modalMarkup, /실제 결제나 청구가 일어나지 않아요\. 결제 앱은 실행되지 않아요\./);
  assert.match(modalMarkup, /id="portoneRefundTerm" hidden/);
  assert.doesNotMatch(modalMarkup, /<img\b|https?:\/\//, '결제 창은 외부 이미지·외부 주소를 쓰지 않습니다.');

  assert.doesNotMatch(moduleCode, /(live|test)_(sk|ck)_|store-[0-9a-f]{8}-|channel-key-[0-9a-f]{8}-/i, '실결제 키가 없어야 합니다.');
  assert.equal((html.match(/공식/g) || []).length, 0);

  const SECRET = 'sandbox-demo-only';
  const b64u = buf => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const makeToken = (claims, secret = SECRET) => {
    const payload = b64u(JSON.stringify(claims));
    return payload + '.' + b64u(createHmac('sha256', secret).update(payload).digest());
  };

  function boot({ href = 'https://report.example/app/?ref=home#top', store = new Map(), outcome, live = false, fetcher, sdk } = {}) {
    const elements = new Map();
    const rootClasses = new Set();
    const docListeners = {};
    let networkCalls = 0;
    const doc = {
      activeElement: null,
      documentElement: { classList: { add: c => rootClasses.add(c), remove: c => rootClasses.delete(c), contains: c => rootClasses.has(c) } },
      getElementById: id => elements.get(id) || null,
      addEventListener: (t, fn) => { (docListeners[t] ||= []).push(fn); }
    };
    function makeEl(id, extra = {}) {
      const listeners = {};
      const classes = new Set();
      const attrs = {};
      const node = {
        id, value: '', checked: false, disabled: false, hidden: false, textContent: '',
        classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) },
        setAttribute: (k, v) => { attrs[k] = String(v); }, getAttribute: k => (k in attrs ? attrs[k] : null), removeAttribute: k => { delete attrs[k]; },
        addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); },
        focus() { doc.activeElement = node; },
        fire(t, ev = {}) { return (listeners[t] || []).map(fn => fn({ target: node, currentTarget: node, preventDefault() {}, ...ev })); },
        ...extra
      };
      elements.set(id, node);
      return node;
    }
    for (const id of ['btnUnlockPaywall', 'btnPremiumPay', 'portoneGateMeta', 'portoneCheckoutModal', 'portoneCloseBtn', 'portoneContactInput', 'portoneContactError', 'portonePaySubmitBtn', 'portonePayCancelBtn', 'portonePayStatus', 'portoneLockedView', 'portoneUnlockedView', 'portoneUnlockedMeta', 'portoneUnlockStatus', 'portoneCopyLinkBtn']) makeEl(id);
    makeEl('portoneCheckoutBackdrop').hidden = true;
    for (const id of ['portoneSandboxBanner', 'portoneCheckoutPrice', 'portoneTossHint', 'portoneKakaoHint']) makeEl(id);
    makeEl('portoneRefundTerm').hidden = true;
    makeEl('portoneProviderToss', { value: 'tosspay' }).checked = true;
    makeEl('portoneProviderKakao', { value: 'kakaopay' });
    const location = { href };
    const replaced = [];
    const clipboard = [];
    const ctx = {
      document: doc,
      localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
      location,
      history: { state: null, replaceState(_s, _t, url) { location.href = new URL(url, location.href).toString(); replaced.push(location.href); } },
      navigator: { clipboard: { writeText: async t => { clipboard.push(t); } } },
      fetch: (...args) => { networkCalls++; if (fetcher) return fetcher(...args); throw new Error('sandbox must not fetch'); },
      XMLHttpRequest: function () { networkCalls++; throw new Error('sandbox must not use XHR'); },
      crypto: webcrypto, URL, TextEncoder, btoa, atob, Uint8Array, setTimeout, Date, JSON, Promise,
      console,
      PAYMENT_TRIAL_ENABLED: true,
      __PORTONE_SANDBOX_DELAY_MS__: 0
    };
    if (outcome) ctx.__PORTONE_SANDBOX_OUTCOME__ = outcome;
    ctx.window = ctx;
    vm.createContext(ctx);
    ctx.PortOne = { requestPayment: sdk || (async request => ({ paymentId: request.paymentId })) };
    ctx.confirm = () => true;
    vm.runInContext(html.match(/<script id="clearLegacyCredentials">([\s\S]*?)<\/script>/)[1], ctx);
    const code = live ? moduleCode.replace('mode: "sandbox", storeId:', 'mode: "live", storeId:').replace('workerUrl: ""', 'workerUrl: "https://worker.example/"') : moduleCode;
    vm.runInContext(code, ctx);
    return {
      ctx, store, elements, rootClasses, replaced, clipboard, location,
      api: ctx.PortOneCheckout,
      el: id => elements.get(id),
      key: (key, extra = {}) => (docListeners.keydown || []).forEach(fn => fn({ key, preventDefault() {}, ...extra })),
      get networkCalls() { return networkCalls; }
    };
  }
  const KEY = 'mbti_chat_report_paywall_token';
  const assertLocked = (env, label) => {
    assert.equal(env.api.getState().unlocked, false, `${label}: 잠금 유지`);
    assert.ok(env.rootClasses.has('portone-locked') && !env.rootClasses.has('portone-unlocked'), `${label}: 잠금 클래스`);
    assert.equal(env.el('portoneLockedView').hidden, false); assert.equal(env.el('portoneUnlockedView').hidden, true);
  };

  // 1) 첫 화면: 기록 없음 → 잠금, 함수 노출
  let env = boot();
  await env.api.ready;
  assert.equal(typeof env.ctx.requestPortOneV2Payment, 'function');
  assert.equal(typeof env.ctx.restorePortOneUnlock, 'function');
  assertLocked(env, '첫 화면');

  // 2) 열기·닫기·Escape·바깥 클릭·포커스 관리·Tab 순환
  const trigger = env.el('btnUnlockPaywall');
  trigger.focus();
  trigger.fire('click');
  assert.equal(env.api.isOpen(), true, '전체 리포트 보기 버튼이 결제 창을 엽니다.');
  assert.equal(env.ctx.document.activeElement, env.el('portoneContactInput'), '열리면 연락처 칸으로 포커스가 이동합니다.');
  assert.ok(env.rootClasses.has('portone-modal-open'));
  env.el('portonePayCancelBtn').focus();
  env.key('Tab');
  assert.equal(env.ctx.document.activeElement, env.el('portoneCloseBtn'), '마지막 요소에서 Tab은 처음으로 순환합니다.');
  env.key('Tab', { shiftKey: true });
  assert.equal(env.ctx.document.activeElement, env.el('portonePayCancelBtn'), '처음 요소에서 Shift+Tab은 마지막으로 순환합니다.');
  env.key('Escape');
  assert.equal(env.api.isOpen(), false, 'Escape로 닫힙니다.');
  assert.equal(env.ctx.document.activeElement, trigger, '닫으면 열었던 버튼으로 포커스가 돌아갑니다.');
  assert.ok(!env.rootClasses.has('portone-modal-open'));
  trigger.fire('click');
  env.el('portoneCheckoutModal').fire('click');
  env.el('portoneCheckoutBackdrop').fire('click', { target: env.el('portoneCheckoutModal') });
  assert.equal(env.api.isOpen(), true, '창 안쪽 클릭으로는 닫히지 않습니다.');
  env.el('portoneCheckoutBackdrop').fire('click');
  assert.equal(env.api.isOpen(), false, '바깥(배경) 클릭으로 닫힙니다.');
  env.el('btnPremiumPay').fire('click');
  assert.equal(env.api.isOpen(), true, '기존 프리미엄 버튼 ID도 같은 창을 엽니다.');
  env.el('portonePayCancelBtn').fire('click');
  assert.equal(env.api.isOpen(), false, '닫기 버튼으로 닫힙니다.');

  // 3) 연락처 검증
  const v = env.api.validateContact;
  for (const ok of ['', '   ', 'name@example.com', 'a.b+c@mail.co.kr', '010-1234-5678', '01012345678', '010 1234 5678', '+82 10-1234-5678', '011-123-4567']) assert.equal(v(ok).ok, true, `허용: ${ok}`);
  assert.equal(v('name@example.com').type, 'email'); assert.equal(v('010-1234-5678').type, 'phone'); assert.equal(v('').type, null);
  for (const bad of ['hello', 'name@', '@example.com', 'name@example', '02-123-4567', '010-12-34', '0101234567890', 'abc010-1234-5678', 'a b@c.com', 'a@b..com', '..@a.com', 'a@b.c.']) assert.equal(v(bad).ok, false, `거부: ${bad}`);
  trigger.fire('click');
  env.el('portoneContactInput').value = '연락처아님';
  const invalid = await env.api.submitCheckout();
  assert.equal(invalid.code, 'invalid_contact');
  assert.equal(env.el('portoneContactInput').getAttribute('aria-invalid'), 'true');
  assert.ok(env.el('portonePayStatus').textContent.includes('형식'));
  assert.ok(env.el('portonePayStatus').classList.contains('is-error'));
  assert.equal(env.api.getState().lastPayload, null, '잘못된 연락처면 결제 요청을 만들지 않습니다.');
  assertLocked(env, '연락처 오류');
  assert.equal(env.store.size, 0);

  // 4) 직접 호출 가드: 금액·결제 수단
  assert.equal((await env.ctx.requestPortOneV2Payment({ provider: 'tosspay', amount: 5000 })).code, 'invalid_amount');
  assert.equal((await env.ctx.requestPortOneV2Payment({ provider: 'naverpay', amount: 500 })).code, 'invalid_provider');
  assert.equal(env.store.size, 0);

  // 5) 취소·실패·금액 불일치 → 잠금 유지, 상태 오염 없음
  for (const [outcome, phrase] of [['cancel', '취소'], ['fail', '완료하지 못했'], ['amount_mismatch', '금액'], ['weird', '완료하지 못했']]) {
    env.ctx.__PORTONE_SANDBOX_OUTCOME__ = outcome;
    env.el('portoneContactInput').value = '';
    const r = await env.api.submitCheckout();
    assert.equal(r.ok, false, `${outcome}: 실패여야 합니다`);
    assert.equal(r.code, outcome === 'weird' ? 'fail' : outcome);
    assert.ok(env.el('portonePayStatus').textContent.includes(phrase), `${outcome}: 안내 문구`);
    assert.ok(env.el('portonePayStatus').classList.contains('is-error'));
    assert.equal(env.api.isOpen(), true, `${outcome}: 창은 열린 채 다시 시도할 수 있습니다`);
    assert.equal(env.el('portonePaySubmitBtn').disabled, false);
    assertLocked(env, outcome);
    assert.equal(env.store.size, 0, `${outcome}: 저장 기록 없음`);
    assert.ok(!env.location.href.includes('unlock='), `${outcome}: 주소 변경 없음`);
  }

  // 6) 성공 (카카오페이 선택 + 휴대폰 연락처) → 잠금 해제·저장·주소·창 닫힘·링크 복사
  env.ctx.__PORTONE_SANDBOX_OUTCOME__ = 'success';
  env.el('portoneProviderToss').checked = false;
  env.el('portoneProviderKakao').checked = true;
  env.el('portoneContactInput').value = '010-9876-5432';
  const ok = await env.api.submitCheckout();
  assert.equal(ok.ok, true); assert.equal(ok.provider, 'kakaopay'); assert.equal(ok.amount, 500);
  assert.match(ok.message, /테스트 결제가 끝났어요/);
  assert.match(ok.orderId, /^ord_\d{8}_[0-9a-f]{16}$/);
  const payload = env.api.getState().lastPayload;
  assert.equal(payload.totalAmount, 500); assert.equal(payload.easyPay.easyPayProvider, 'KAKAOPAY'); assert.equal(payload.payMethod, 'EASY_PAY');
  assert.equal(payload.customData.orderId, ok.orderId); assert.equal(payload.customData.reviewContact, 'phone');
  assert.equal(env.api.isOpen(), false, '성공하면 창이 닫힙니다.');
  assert.equal(env.ctx.document.activeElement, env.el('portoneCopyLinkBtn'));
  assert.equal(env.api.getState().unlocked, true);
  assert.ok(env.rootClasses.has('portone-unlocked') && !env.rootClasses.has('portone-locked'));
  assert.equal(env.el('portoneUnlockedView').hidden, false); assert.equal(env.el('portoneLockedView').hidden, true);
  assert.ok(env.el('portoneUnlockedMeta').textContent.includes('카카오페이'));
  const rec = JSON.parse(env.store.get(KEY));
  assert.deepEqual(Object.keys(rec).sort(), ['amount', 'expiresAt', 'issuedAt', 'orderId', 'provider', 'token', 'unlocked', 'unlockedAt']);
  assert.equal(rec.unlocked, true); assert.equal(rec.amount, 500); assert.equal(rec.provider, 'kakaopay'); assert.equal(rec.orderId, ok.orderId);
  assert.equal(rec.expiresAt - rec.issuedAt, 86400000, '24시간 만료');
  const url = new URL(env.location.href);
  assert.equal(url.searchParams.has('orderId'), false); assert.equal(url.searchParams.has('unlock'), false);
  assert.equal(url.searchParams.get('ref'), 'home', '기존 주소 값은 보존합니다.'); assert.equal(url.hash, '#top');

  assert.equal(await env.api.copyReviewLink(), true);
  const copied = new URL(env.clipboard[0]);
  assert.equal(copied.searchParams.has('orderId'), false); assert.equal(copied.searchParams.has('unlock'), false);
  assert.ok(env.el('portoneUnlockStatus').textContent.includes('복사'));
  assert.equal(env.api.openPortOneCheckout(), false, '이미 열린 리포트에서는 결제 창을 다시 띄우지 않습니다.');
  // 기존 24시간 페이월 토큰 규칙(unlocked·amount 500·expiresAt 미래)과 호환
  assert.ok(rec.unlocked === true && rec.amount === 500 && rec.expiresAt > Date.now());

  // 7) 결제 요청·저장 기록에 연락처·대화 원문·출생 정보 없음
  const leakProbe = JSON.stringify(payload) + JSON.stringify(rec) + [...env.store.values()].join('');
  for (const secret of ['010-9876-5432', '01098765432', '9876', '김철수', '화자', 'birth', 'Birth', '생년', '1990', 'v2BirthDate', 'message', 'dialogue']) {
    assert.ok(!leakProbe.includes(secret), `결제 본문·저장 기록에 개인정보 흔적 없음: ${secret}`);
  }
  assert.equal(env.networkCalls, 0, '체험 결제는 네트워크 요청이 없습니다.');
  const savedToken = rec.token;
  const savedHref = env.location.href;

  // 8) 새로고침 복원: 주소(?orderId&unlock)만으로, 그리고 이 기기 기록만으로
  env = boot({ href: 'https://report.example/app/?orderId=' + ok.orderId + '&unlock=' + savedToken });
  assert.equal((await env.api.ready).unlocked, false, 'URL credentials never unlock');
  env = boot({ href: 'https://report.example/app/', store: new Map([[KEY, JSON.stringify(rec)]]) });
  assert.deepEqual({ ...(await env.api.ready) }, { unlocked: true, source: 'storage', orderId: ok.orderId });

  // 10) 위조·형식 오류·만료·주문번호 불일치 → 거부, 잠금 유지, 흔적 제거
  const now = Date.now();
  const good = { orderId: 'ord_x_1', paymentId: 'pay_x_1', provider: 'tosspay', amount: 500, issuedAt: now, expiresAt: now + 86400000, mode: 'sandbox' };
  const [p0, s0] = makeToken(good).split('.');
  const forged = {
    'amount 위조(재서명 없음)': [good.orderId, b64u(JSON.stringify({ ...good, amount: 1 })) + '.' + s0],
    '서명 변조': [good.orderId, p0 + '.' + (s0[0] === 'A' ? 'B' : 'A') + s0.slice(1)],
    '다른 키 서명': [good.orderId, makeToken(good, 'attacker')],
    '형식 오류': [good.orderId, 'abc'],
    '토큰 없음': [good.orderId, ''],
    '만료': [good.orderId, makeToken({ ...good, issuedAt: now - 2 * 86400000, expiresAt: now - 86400000 })],
    '만료 기간 조작': [good.orderId, makeToken({ ...good, expiresAt: now + 30 * 86400000 })],
    '금액 위조(재서명)': [good.orderId, makeToken({ ...good, amount: 50 })],
    '실결제 모드 사칭': [good.orderId, makeToken({ ...good, mode: 'live' })],
    '주문번호 불일치': ['ord_other', makeToken(good)],
    '결제 수단 위조': [good.orderId, makeToken({ ...good, provider: 'naverpay' })]
  };
  for (const [label, [orderId, token]] of Object.entries(forged)) {
    const q = new URLSearchParams({ keep: '1', orderId, unlock: token }).toString();
    env = boot({ href: 'https://report.example/app/?' + q });
    const r = await env.api.ready;
    assert.equal(r.unlocked, false, `${label}: 거부되어야 합니다`);
    assertLocked(env, label);
    const after = new URL(env.location.href);
    assert.equal(after.searchParams.has('unlock'), false, `${label}: 주소의 잘못된 토큰을 걷어냅니다`);
    assert.equal(after.searchParams.get('keep'), '1');

    assert.equal(env.store.has(KEY), false);
    // 같은 토큰을 이 기기 기록으로 넣어도 거부되고 기록은 지워진다
    env = boot({ href: 'https://report.example/app/', store: new Map([[KEY, JSON.stringify({ unlocked: true, amount: 500, orderId, provider: 'tosspay', issuedAt: now, unlockedAt: now, expiresAt: now + 86400000, token })]]) });
    assert.equal((await env.api.ready).unlocked, false, `${label}: 저장 기록도 거부`);
    assert.equal(env.store.has(KEY), false, `${label}: 위조 기록 제거`);
  }
  // 기존 데모 토큰(토큰 문자열 없는 레거시 기록)만으로는 열리지 않는다
  env = boot({ store: new Map([[KEY, JSON.stringify({ unlocked: true, amount: 500, unlockedAt: now, expiresAt: now + 3600000 })]]) });
  assert.equal((await env.api.ready).unlocked, false);
  env = boot({ store: new Map([[KEY, '{not json']]) });
  assert.equal((await env.api.ready).unlocked, false);
  // 잘못된 주소 + 유효한 기기 기록 → 기기 기록으로 복원
  env = boot({ href: 'https://report.example/?orderId=x&unlock=bad', store: new Map([[KEY, JSON.stringify({ ...rec })]]) });
  assert.equal((await env.api.ready).source, 'storage');

  assert.ok(env.el('portoneUnlockStatus').textContent.includes('대화 원문은 저장되지 않아'));

  // Live checkout and reopen use only the configured worker and never put the bearer in a URL.
  const liveEnv = { PORTONE_API_SECRET: 'secret', UNLOCK_TOKEN_SECRET: 'live-secret', PORTONE_STORE_ID: 'store', PORTONE_TOSSPAY_CHANNEL_KEY: 'toss-channel', PORTONE_KAKAOPAY_CHANNEL_KEY: 'kakao-channel' };
  let requested;
  globalThis.fetch = async () => new Response(JSON.stringify({ paidAt: new Date().toISOString(), id: requested.paymentId, status: 'PAID', amount: { total: 500 }, currency: 'KRW', storeId: 'store', customData: JSON.stringify({orderId: requested.orderId}), method: {type: 'PaymentMethodEasyPay', provider: 'TOSSPAY'}, channel: {key: 'toss-channel'} }));
  const calls = [];
  const workerFetch = async (url, options) => {
    calls.push({url, options});
    assert.equal(options.method, 'POST'); assert.equal(options.cache, 'no-store');
    assert.equal(options.credentials, 'omit');
    if (url.endsWith('/verify')) requested = JSON.parse(options.body);
    return worker.fetch(new Request(url, options), liveEnv);
  };
  try {
    env = boot({live: true, fetcher: workerFetch}); await env.api.ready;
    assert.equal(env.el('portoneSandboxBanner').hidden, true);
    assert.equal(env.el('portoneRefundTerm').hidden, false);
    assert.equal(env.el('portoneCheckoutPrice').textContent, '전체 리포트 · 500원');
    assert.equal(env.el('portoneTossHint').textContent, '토스 앱으로 결제');
    assert.equal(env.el('portoneKakaoHint').textContent, '카카오톡으로 결제');
    assert.equal(env.el('portonePaySubmitBtn').textContent, '500원 결제하기');
    assert.equal(env.el('portoneGateMeta').textContent, '500원 1회 결제 · 같은 브라우저에 24시간 열람 권한 저장');
    const liveResult = await env.ctx.requestPortOneV2Payment({ provider: 'tosspay', amount: 500 });
    assert.equal(liveResult.ok, true);
    assert.equal(liveResult.message, '결제가 확인됐어요. 전체 리포트를 열었어요.');
    assert.equal(env.api.getState().unlocked, true);
    const liveRecord = env.store.get(KEY);
    assert.ok(!env.location.href.includes(JSON.parse(liveRecord).token));
    assert.equal(calls.length, 2);
    assert.ok(calls.every(c => c.url.startsWith('https://worker.example/') && !c.url.includes(JSON.parse(liveRecord).token)));
    assert.doesNotMatch(JSON.stringify(calls), /birth|dialogue|conversation/);
    env = boot({live: true, store: new Map([[KEY, liveRecord]]), fetcher: workerFetch});
    assert.equal((await env.api.ready).source, 'storage');
    env = boot({live: true, store: new Map([[KEY, liveRecord]]), fetcher: async () => { throw Error('offline'); }});
    assert.equal((await env.api.ready).unlocked, false);
    env = boot({live: true, store: new Map([[KEY, JSON.stringify(rec)]]), fetcher: workerFetch});
    assert.equal((await env.api.ready).unlocked, false, 'sandbox token cannot unlock live');
  } finally { globalThis.fetch = originalFetch; }

  // Mobile redirect retains only identifiers and reconciles the same payment after reload.
  const pendingKey = 'mbti_chat_report_payment_pending';
  const mobileStore = new Map();
  let mobileRequest, sdkCalls = 0, offline = true;
  const mobileFetch = (...args) => { if (offline) throw Error('offline'); return workerFetch(...args); };
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ paidAt: new Date().toISOString(), id: requested.paymentId, status: 'PAID', amount: { total: 500 }, currency: 'KRW', storeId: 'store', customData: JSON.stringify({orderId: requested.orderId}), method: {type: 'PaymentMethodEasyPay', provider: 'TOSSPAY'}, channel: {key: 'toss-channel'} }));
    env = boot({ live: true, store: mobileStore, fetcher: mobileFetch, sdk: async req => { sdkCalls++; mobileRequest = req; throw Error('redirect'); } });
    await env.api.ready;
    assert.equal((await env.ctx.requestPortOneV2Payment({provider:'tosspay', amount:500, contact:'private@example.com'})).code, 'pending');
    assert.equal(mobileRequest.redirectUrl, 'https://report.example/app/?portone_callback=1');
    const pending = JSON.parse(mobileStore.get(pendingKey));
    assert.deepEqual(Object.keys(pending).sort(), ['createdAt','orderId','paymentId','provider']);
    assert.doesNotMatch(JSON.stringify(mobileStore.get(pendingKey)), /private@example/);
    env = boot({ live: true, store: mobileStore, href:'https://report.example/app/?portone_callback=1&paymentId=forged&code=PAID&token=secret#x', fetcher: mobileFetch, sdk: async () => { sdkCalls++; } });
    assert.equal(env.location.href, 'https://report.example/app/');
    assert.equal((await env.api.ready).unlocked, false);
    assert.equal((await env.ctx.requestPortOneV2Payment({provider:'tosspay', amount:500})).code, 'pending');
    assert.equal(sdkCalls, 1);
    offline = false;
    assert.equal((await env.ctx.requestPortOneV2Payment({provider:'tosspay', amount:500})).ok, true);
    assert.equal(mobileStore.has(pendingKey), false);
    assert.equal(requested.paymentId, pending.paymentId);
    assert.equal(requested.orderId, pending.orderId);
    const expired = {...pending, createdAt: Date.now() - 86400001};
    const expiredStore = new Map([[pendingKey, JSON.stringify(expired)]]);
    env = boot({live:true, store:expiredStore, fetcher: () => { throw Error('must not call'); }});
    assert.equal((await env.api.ready).unlocked, false);
    assert.equal((await env.ctx.requestPortOneV2Payment({provider:'tosspay', amount:500})).code, 'pending_expired');
    assert.equal(env.api.cancelPending(), true);
    assert.equal(expiredStore.has(pendingKey), false);
    env = boot({href:'https://report.example/app/?ref=home#top'});
    assert.equal(env.location.href, 'https://report.example/app/?ref=home#top');
    assert.equal(env.replaced.length, 0);
  } finally { globalThis.fetch = originalFetch; }

  console.log('PortOne client checkout modal & unlock flow: PASS');
}

// Worker CORS: 허용 목록과 정확히 일치하는 출처만 허용, 목록이 비면 모든 브라우저 출처 차단(fail-closed)
{
  const pre = (origin, env) => worker.fetch(new Request('https://example.test/payments/portone/unlock', { method: 'OPTIONS', headers: { Origin: origin } }), env);
  const ok = await pre('https://app.example', { ALLOWED_ORIGIN: 'https://app.example, https://b.example' });
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get('Access-Control-Allow-Origin'), 'https://app.example');
  assert.equal(ok.headers.get('Vary'), 'Origin');
  const evil = await pre('https://evil.example', { ALLOWED_ORIGIN: 'https://app.example' });
  assert.equal(evil.status, 403);
  assert.equal(evil.headers.get('Access-Control-Allow-Origin'), null);
  const unset = await pre('https://evil.example', {});
  assert.equal(unset.status, 403);
  assert.equal(unset.headers.get('Access-Control-Allow-Origin'), null);
  const post = await worker.fetch(new Request('https://example.test/payments/portone/unlock', { method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: '{}' }), { ALLOWED_ORIGIN: 'https://app.example' });
  assert.equal(post.status, 403);
  assert.equal(post.headers.get('Access-Control-Allow-Origin'), null);
  // 목록 미설정이면 결제 확인·열람 POST 도 모두 거부(fail-closed), 공백·빈 항목만 있는 설정도 미설정과 같다
  for (const env of [{}, { ALLOWED_ORIGIN: '' }, { ALLOWED_ORIGIN: ' , ' }]) {
    for (const path of ['/payments/portone/verify', '/payments/portone/unlock']) {
      const r = await worker.fetch(new Request('https://example.test' + path, { method: 'POST', headers: { Origin: 'https://app.example', 'Content-Type': 'application/json' }, body: '{}' }), env);
      assert.equal(r.status, 403, `${path} 미설정 거부`);
      assert.equal(r.headers.get('Access-Control-Allow-Origin'), null);
    }
  }
  // 부분 일치·대소문자·끝 슬래시 변형은 허용하지 않는다
  for (const o of ['https://app.example.evil', 'https://APP.example', 'https://app.example/', 'http://app.example']) {
    const r = await pre(o, { ALLOWED_ORIGIN: 'https://app.example' });
    assert.equal(r.status, 403, `변형 출처 거부: ${o}`);
  }
  console.log('Worker CORS allowlist (fail-closed): PASS');
}
