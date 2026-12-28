// study3y: a cache in front of two built-in date calls, for speed only. The app's date helpers (js/health.js addDays,
// js/personal-model.js keyOf/dayIndex and others) turn the same few hundred midnights into text and back millions of
// times per person. Both calls are pure, so caching them cannot change any result; tests/study3y-smoke.test.mjs checks
// that a run with and without this file gives the same numbers. No app file is touched.
const DAY = 864e5, parse = Date.parse, iso = Date.prototype.toISOString, P = new Map(), I = new Map();
export function installFastDate() {
  if (Date.parse.__study3y) return;
  const fastParse = function (s) { if (typeof s !== 'string' || s.length !== 20 || !s.endsWith('T00:00:00Z')) return parse(s); let v = P.get(s); if (v === undefined) { v = parse(s); if (P.size > 20000) P.clear(); P.set(s, v); } return v; };
  fastParse.__study3y = true; Date.parse = fastParse;
  Date.prototype.toISOString = function () { const t = this.getTime(); if (t % DAY !== 0) return iso.call(this); let v = I.get(t); if (v === undefined) { v = iso.call(this); if (I.size > 20000) I.clear(); I.set(t, v); } return v; };
}
export function removeFastDate() { Date.parse = parse; Date.prototype.toISOString = iso; }
