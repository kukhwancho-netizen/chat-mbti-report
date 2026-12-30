import { OWNER } from './owner.js';

export const GA4_ID_DEFAULT = '';
const EVENTS = new Set(['mbti_result_view', 'mbti_share_click', 'veside_ad_impression', 'veside_ad_click']);
const PLACEMENTS = new Set(['inline_card', 'tab_mid']);
const COPIES = new Set(['habit_01', 'habit_02', 'habit_03']);
const SHARES = new Set(['menu', 'image', 'link']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let loadedId = '';

function ready() {
  if (typeof window === 'undefined' || typeof document === 'undefined' || (typeof navigator !== 'undefined' && navigator.onLine === false)) return false;
  const id = window.__MBTI_GA4_ID__ || OWNER.ga4Id || GA4_ID_DEFAULT;
  if (typeof id !== 'string' || !/^G-[A-Z0-9]+$/.test(id)) return false;
  if (loadedId === id) return true;
  try {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
    script.onerror = () => { loadedId = ''; };
    document.head.appendChild(script);
    loadedId = id;
    window.gtag('js', new Date());
    window.gtag('config', id, { send_page_view: false, page_location: window.location.origin + window.location.pathname, page_referrer: '' });
    return true;
  } catch (_) { return false; }
}

export function trackEvent(name, params = {}) {
  if (!EVENTS.has(name) || !ready()) return;
  const safe = {};
  if (PLACEMENTS.has(params.placement)) safe.placement = params.placement;
  if (COPIES.has(params.copy_id)) safe.copy_id = params.copy_id;
  if (typeof params.vclid === 'string' && UUID.test(params.vclid)) safe.vclid = params.vclid;
  if (SHARES.has(params.share_kind)) safe.share_kind = params.share_kind;
  try { window.gtag('event', name, safe); } catch (_) { /* tracking must never interrupt the game */ }
}

export function makeVclid() {
  try { if (globalThis.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (_) { /* use fallback */ }
  const bytes = new Uint8Array(16);
  try { if (globalThis.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes); else throw new Error(); }
  catch (_) { for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256); }
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  const hex = [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function buildVesideUrl(placement, copyId, vclid) {
  if (!PLACEMENTS.has(placement) || !COPIES.has(copyId) || typeof vclid !== 'string' || !UUID.test(vclid)) throw new TypeError('Invalid referral parameters');
  return `https://veside.us/?utm_source=mbti&utm_medium=referral&utm_campaign=mbti_v4&utm_content=${placement}&utm_term=${copyId}&vclid=${vclid}`;
}

export function createClickGuard(ms = 1000) {
  let last = -Infinity;
  return () => { const now = Date.now(); if (now - last < ms) return false; last = now; return true; };
}
