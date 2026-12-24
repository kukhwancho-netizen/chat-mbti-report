// The tested code receives only context-owned objects and functions.
import vm from 'node:vm';
import assert from 'node:assert/strict';

export function networkContext() {
  const sandbox = Object.create(null);
  vm.createContext(sandbox, { codeGeneration: { strings: false, wasm: false } });
  const controls = vm.runInContext(`
    (() => {
    const networkAttempts = [];
    // Node.js v22 vm globalProxy invokes a throwing getter 3× per single property access; deduplicate API names while still throwing on every access.
    function denyNetwork(name) { if (!networkAttempts.includes(name)) networkAttempts.push(name); throw new Error('network prohibited: ' + name); }
    for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'require']) {
      Object.defineProperty(globalThis, name, { configurable: false, get() { return denyNetwork(name); } });
    }
    const navigator = {};
    Object.defineProperty(navigator, 'sendBeacon', { get() { return denyNetwork('navigator.sendBeacon'); } });
    Object.defineProperty(globalThis, 'navigator', { value: navigator });
    globalThis.window = globalThis;
    globalThis.self = globalThis;
    return { read: () => networkAttempts.slice(), deny: denyNetwork };
    })()
  `, sandbox);
  return {
    sandbox,
    get attempts() { return Array.from(controls.read()); },
    run(source, options = {}) {
      return new vm.Script(source, { importModuleDynamically() {
        return controls.deny('import()');
      } }).runInContext(sandbox, { timeout: 10000, ...options });
    },
    assertClean() { assert.deepEqual(this.attempts, [], `금지된 네트워크 접근: ${this.attempts.join(', ')}`); }
  };
}
