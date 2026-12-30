import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = html.match(/<style[^>]*>([\s\S]*?)<\/style>/i)[1];
const tokens = { light: {}, dark: {}, auto: {} };
for (const match of css.matchAll(/(:root(?:\[data-theme="(?:light|dark)"\]|:not\(\[data-theme="light"\]\))?(?:\s*,\s*:root\[data-theme="light"\])?)\s*\{([^{}]*)\}/g)) {
  const [, selector, body] = match;
  const target = selector.includes(':not(') ? 'auto' : selector.includes('[data-theme="dark"]') ? 'dark' : 'light';
  for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+)\s*;/g)) tokens[target][name] = value.trim();
}
const luminance = hex => {
  assert.match(hex || '', /^#[\da-f]{6}$/i, `Expected hex color: ${hex}`);
  const rgb = hex.slice(1).match(/../g).map(x => parseInt(x, 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
  return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
};
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((a,b) => b-a); return (x+.05)/(y+.05); };
// Explicit inventory of text and background combinations used by the interface.
const pairs = [
  ['--text-main','--bg'], ['--text-main','--card-bg'], ['--text-main','--surface-muted'], ['--text-main','--surface-subtle'], ['--text-main','--input-bg'], ['--text-main','--textarea-bg'], ['--text-main','--accent-soft'],
  ['--text-secondary','--bg'], ['--text-secondary','--card-bg'], ['--text-secondary','--surface-muted'],
  ['--text-muted','--bg'], ['--text-muted','--card-bg'], ['--text-muted','--surface-muted'], ['--text-muted','--surface-subtle'], ['--text-muted','--textarea-bg'], ['--text-muted','--input-bg'],
  ['--accent','--accent-soft'], ['--primary','--bg'], ['--primary','--card-bg'], ['--primary','--primary-light'], ['--primary','--surface-muted'],
  ['--btn-secondary-text','--btn-secondary-bg'], ['--btn-secondary-text','--btn-secondary-hover'],
  ['--status-ok-text','--status-ok-bg'], ['--status-lack-text','--status-lack-bg'],
  ['--notice-text','--surface-muted'], ['--notice-strong','--surface-muted'],
  ['--focus-ring','--bg',3], ['--focus-ring','--card-bg',3], ['--text-muted','--card-bg',3], ['--text-muted','--input-bg',3]
];
for (const theme of ['light','dark','auto']) {
  const t = theme === 'light' ? tokens.light : { ...tokens.light, ...tokens[theme] };
  for (const [fg,bg,min=4.5] of pairs) {
    const ratio = contrast(t[fg],t[bg]);
    assert.ok(ratio >= min, `${theme}: ${fg} on ${bg}: ${ratio.toFixed(2)} < ${min}`);
  }
  const buttonText = theme === 'light' ? '#ffffff' : '#1b1410';
  assert.ok(contrast(buttonText,t['--accent']) >= 4.5, `${theme}: primary button`);
}
assert.match(html, /<html\b[^>]*\blang\s*=\s*["'][^"']+["']/i);
assert.match(css, /:focus-visible\s*[,\{]/);
assert.doesNotMatch(html, /\btabindex\s*=\s*["']?[1-9]\d*/i);
const markup = html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const labels = [...markup.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label>/gi)];
for (const m of markup.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)) {
  const attrs = m[2], id = attrs.match(/\bid\s*=\s*["']([^"']+)/i)?.[1];
  const labelled = /\baria-label(?:ledby)?\s*=\s*["'][^"']+/i.test(attrs) || labels.some(l => (id && new RegExp(`\\bfor\\s*=\\s*["']${id}["']`).test(l[1]) && l[2].replace(/<[^>]*>/g, '').trim()) || l[0].includes(m[0]));
  assert.ok(labelled, `Unlabelled ${m[1]} ${id || m[0]}`);
}
for (const m of markup.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) {
  assert.ok(/\baria-label(?:ledby)?\s*=\s*["'][^"']+/i.test(m[1]) || m[2].replace(/<[^>]*>/g,'').trim(), `Unnamed button ${m[0]}`);
}
for (const m of markup.matchAll(/<[^>]+\brole\s*=\s*["']dialog["'][^>]*>/gi)) {
  assert.match(m[0], /\baria-modal\s*=\s*["']true["']/i);
  assert.match(m[0], /\baria-labelledby\s*=\s*["'][^"']+["']/i);
}
console.log('Accessibility static checks passed');
