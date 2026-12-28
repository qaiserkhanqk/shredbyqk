// journey100k: deterministic randomness. No Math.random anywhere in the suite: every draw comes from (seed, index, salt).
// h32: a 32-bit mix (splitmix32 finaliser). stream(): mulberry32 seeded from h32(seed, index, salt).

export function h32(...xs) {
  let h = 0x9e3779b9;
  for (const x of xs) {
    const s = typeof x === 'number' ? String(x >>> 0) + ':' + String(Math.floor(x / 4294967296)) : String(x);
    for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; }
    h = (h + 0x7f4a7c15) >>> 0;
  }
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
  return h >>> 0;
}

/** A seeded stream with helpers. Same (seed, index, salt) → same draws, on any machine and in any time zone. */
export function stream(...key) {
  let a = h32(...key) || 1;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const r = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: xs => xs[Math.floor(next() * xs.length)],
    chance: p => next() < p,
    /** Weighted pick: [[value, weight], ...]. */
    w: pairs => { const tot = pairs.reduce((s, [, x]) => s + x, 0); let u = next() * tot; for (const [v, x] of pairs) { if ((u -= x) < 0) return v; } return pairs[pairs.length - 1][0]; },
    /** A subset: each element kept with probability p, order preserved. */
    subset: (xs, p) => xs.filter(() => next() < p),
    shuffle: xs => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
  };
  return r;
}
