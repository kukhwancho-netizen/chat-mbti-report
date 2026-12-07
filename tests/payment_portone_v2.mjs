import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { webcrypto } from 'node:crypto';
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
    const [status, result] = await verify({ ...base, provider });
    assert.equal(status, 200); assert.equal(result.mode, 'sandbox');
    assert.equal(result.provider, provider); assert.ok(result.unlockToken);
  }
  for (const body of [{ ...base, paymentId: '' }, { ...base, orderId: '../bad' }, { ...base, amount: 501 }, { ...base, provider: 'other' }]) {
    assert.equal((await verify(body))[0], 400);
  }
  let payment = { id: base.paymentId, orderId: base.orderId, status: 'PAID', amount: { total: 500 }, storeId: 'store' };
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.portone.io/payments/pay_123');
    assert.equal(options.headers.Authorization, 'PortOne secret');
    return new Response(JSON.stringify(payment), { status: 200 });
  };
  const env = { PORTONE_API_SECRET: 'secret', UNLOCK_TOKEN_SECRET: 'unlock-secret', PORTONE_STORE_ID: 'store' };
  assert.equal((await verify(base, env))[0], 200);
  for (const changed of [{ status: 'FAILED' }, { amount: { total: 499 } }, { storeId: 'other' }, { orderId: 'other' }, { id: 'other' }]) {
    const saved = payment; payment = { ...payment, ...changed };
    assert.equal((await verify(base, env))[0], 400); payment = saved;
  }
  assert.equal((await verify(base, { PORTONE_API_SECRET: 'secret' }))[0], 503);
  console.log('PortOne worker verification: PASS');
} finally { globalThis.fetch = originalFetch; }
