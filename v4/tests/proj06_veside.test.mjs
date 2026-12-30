import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildVesideUrl, makeVclid, trackEvent, createClickGuard } from '../game/analytics.js';
import { OWNER } from '../game/owner.js';

const id = '12345678-1234-4567-89ab-123456789abc';
test('owner has the configured GA4 measurement ID', () => {
  assert.equal(OWNER.ga4Id, 'G-C3FYVLWQK4');
});
test('referral URL has only the exact safe parameters', () => {
  for (const placement of ['inline_card', 'tab_mid']) {
    const url = new URL(buildVesideUrl(placement, 'habit_01', id));
    assert.equal(url.origin, 'https://veside.us'); assert.equal(url.pathname, '/');
    assert.deepEqual([...url.searchParams], [['utm_source','mbti'], ['utm_medium','referral'], ['utm_campaign','mbti_v4'], ['utm_content',placement], ['utm_term','habit_01'], ['vclid',id]]);
    assert.doesNotMatch(url.href, /birth|gender|saju|type|INTJ/i);
  }
  for (const args of [['other','habit_01',id], ['tab_mid','INTJ',id], ['tab_mid','habit_01','2000-01-01']]) assert.throws(() => buildVesideUrl(...args));
  assert.match(makeVclid(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
});
test('tracking strips private keys and unapproved values, and handles offline or missing configuration', () => {
  const oldWindow = globalThis.window, oldDocument = globalThis.document, oldNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const calls = [], scripts = [];
  try {
    globalThis.window = { __MBTI_GA4_ID__: '', location: { origin: 'https://example.com', pathname: '/v4/' }, gtag: (...args) => calls.push(args) };
    globalThis.document = { createElement: () => ({}), head: { appendChild: el => scripts.push(el) } };
    Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true });
    trackEvent('mbti_result_view'); assert.equal(scripts.length, 0);
    window.__MBTI_GA4_ID__ = 'G-TEST123'; trackEvent('mbti_result_view'); assert.equal(scripts.length, 0);
    navigator.onLine = true;
    trackEvent('veside_ad_click', { placement: 'tab_mid', copy_id: 'habit_01', vclid: id, birth: '2000-01-01', gender: 'female', saju: 'private', type: 'INTJ', share_kind: 'INTJ' });
    assert.equal(scripts.length, 1); assert.deepEqual(calls.at(-1), ['event', 'veside_ad_click', { placement: 'tab_mid', copy_id: 'habit_01', vclid: id }]);
    trackEvent('veside_ad_click', { placement: 'INTJ', copy_id: 'INTJ', vclid: '2000-01-01' }); assert.deepEqual(calls.at(-1), ['event', 'veside_ad_click', {}]);
    const count = calls.length; trackEvent('unknown', { birth: 'private' }); assert.equal(calls.length, count);
    assert.equal(calls.find(c => c[0] === 'config')[2].page_location, 'https://example.com/v4/');
  } finally {
    globalThis.window = oldWindow; globalThis.document = oldDocument;
    if (oldNavigator) Object.defineProperty(globalThis, 'navigator', oldNavigator); else delete globalThis.navigator;
  }
});
test('click guard accepts one click per second', () => {
  const old = Date.now; let now = 10000; Date.now = () => now;
  try { const guard = createClickGuard(); assert.equal(guard(), true); now += 999; assert.equal(guard(), false); now++; assert.equal(guard(), true); } finally { Date.now = old; }
});
test('result placements and required notices', () => {
  const s = readFileSync(new URL('../game/result.js', import.meta.url), 'utf8');
  assert.match(s, /\['me', '성향 자세히', me \+ path \+ inlineCard\], \['saju', '사주가 맞았나',[^\n]+\['contract', '계약할 때 내 습관', contract\], \['temper'/);
  assert.match(s, /data-impression="inline_card"/); assert.match(s, /IntersectionObserver/); assert.match(s, /impression\('tab_mid'\)/);
  assert.match(s, /오락·참고용이며 법률 판단이 아닙니다\./); assert.match(s, /비사이드는 사건 경위 정리 및 정보 탐색 보조 도구입니다\./);
  const block = s.slice(s.indexOf('const tips ='), s.indexOf('root.innerHTML ='));
  assert.doesNotMatch(block, /전문|수임|법무법인|변호사/);
});
