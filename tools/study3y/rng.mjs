// study3y: counter-based random numbers. Every draw is a pure function of (person seed, stream, index), so
//  - a person is the same whatever shard or worker runs them (resumable, order-free), and
//  - the adaptive arm and the control arm share every outside event (illness, stress, noise, "would she open the app")
//    and differ only where the plan differs (common random numbers).
export function h32(a, b, c) {
  let x = (a ^ Math.imul(b | 0, 0x9E3779B1) ^ Math.imul(c | 0, 0x85EBCA77)) >>> 0;
  x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16;
  return x >>> 0;
}
/** Uniform in (0, 1). */
export const U = (seed, stream, i = 0) => (h32(seed, stream, i) + 0.5) / 4294967296;
/** Standard normal. */
export const N = (seed, stream, i = 0) => Math.sqrt(-2 * Math.log(U(seed, stream, i))) * Math.cos(2 * Math.PI * U(seed, stream + 7919, i));
export const personSeed = (master, id) => h32(master >>> 0, 0x51ED, id);
/** A small sequential generator for set-up draws (one per person, used in a fixed order). */
export function seq(seed, stream) {
  let i = 0;
  const u = () => U(seed, stream, i++), n = () => N(seed, stream, i++);
  return { u, n, int: (a, b) => a + Math.floor(u() * (b - a + 1)), pick: a => a[Math.floor(u() * a.length)], chance: p => u() < p, lognorm: (med, s) => med * Math.exp(s * n()), clampN: (m, s, lo, hi) => Math.min(hi, Math.max(lo, m + s * n())) };
}
// Stream ids (never renumber: results would change).
export const ST = Object.freeze({ setup: 1, mental: 10, mentalEv: 11, ill: 12, travel: 13, sleep: 14, hrv: 15, rhr: 16, temp: 17, heat: 18, cycle: 19, alcohol: 20,
  open: 30, checkin: 31, food: 32, weigh: 33, mood: 34, attend: 35, drop: 36, injury: 37, wear: 38, steps: 39, intake: 40, perf: 41, rir: 42, accept: 43, chat: 44,
  run: 45, scale: 46, logq: 47, cam: 48, comeback: 49, energy: 50, sore: 51, misc: 52, bloods: 53, expt: 54, feel: 55, tick: 56 });
