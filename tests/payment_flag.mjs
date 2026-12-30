import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const flag = html.match(/const PAYMENT_TRIAL_ENABLED = [^;]+;/)[0];
const moduleCode = html.match(/\/\* PORTONE_CHECKOUT_START \*\/([\s\S]*?)\/\* PORTONE_CHECKOUT_END \*\//)[1];
assert.match(html, /id="portoneUnlockGate" hidden/);
assert.match(html, /id="portoneCheckoutBackdrop"[^>]* hidden/);
assert.match(html, /jegalState\.shown = jegalState\.sections\.length/);
// Check the public markup after removing scripts, styles, and the hidden payment surfaces.
const publicMarkup = html
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
  .replace(/<section id="portoneUnlockGate"[\s\S]*?<\/section>/, '')
  .replace(/<div id="portoneCheckoutBackdrop"[\s\S]*?<\/body>/, '')
  .replace(/<span id="paymentPreservedNotice"[\s\S]*?<\/span>/, '')
  .replace(/<!--[\s\S]*?-->/g, '');
assert.doesNotMatch(publicMarkup.replace(/<[^>]+>/g, ''), /500원|결제/);

async function boot(enabled) {
  const classes = new Set();
  const elements = new Map();
  for (const id of ['portoneUnlockGate', 'portoneCheckoutBackdrop', 'portoneLockedView', 'portoneUnlockedView']) {
    elements.set(id, { hidden: id === 'portoneUnlockGate' || id === 'portoneCheckoutBackdrop', classList: { add() {}, remove() {} }, addEventListener() {} });
  }
  let sdkCalls = 0, writes = 0;
  const ctx = { document: { documentElement: { classList: { add: x => classes.add(x), remove: x => classes.delete(x) } }, getElementById: id => elements.get(id), addEventListener() {} }, localStorage: { getItem: () => null, setItem: () => writes++, removeItem() {} }, PortOne: { requestPayment: () => { sdkCalls++; } }, console, setTimeout, Date, Promise };
  if (enabled) ctx.PAYMENT_TRIAL_ENABLED = true;
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(flag + '\nglobalThis.PAYMENT_TRIAL_ENABLED = PAYMENT_TRIAL_ENABLED;', ctx);
  vm.runInContext(moduleCode, ctx);
  await ctx.PortOneCheckout.ready;
  return { ctx, elements, classes, get sdkCalls() { return sdkCalls; }, get writes() { return writes; } };
}
const off = await boot(false);
assert.equal(off.ctx.PAYMENT_TRIAL_ENABLED, false);
assert.equal(off.elements.get('portoneUnlockGate').hidden, true);
assert.equal(off.elements.get('portoneCheckoutBackdrop').hidden, true);
assert.equal(off.ctx.PortOneCheckout.openPortOneCheckout(), false);
assert.equal((await off.ctx.requestPortOneV2Payment({})).code, 'disabled');
assert.equal(off.sdkCalls, 0);
assert.equal(off.writes, 0);
assert.equal(off.classes.has('portone-locked'), false);
assert.equal(off.classes.has('portone-unlocked'), true);
const on = await boot(true);
assert.equal(on.elements.get('portoneUnlockGate').hidden, false);
assert.equal(on.classes.has('portone-locked'), true);
console.log('payment flag: PASS');
