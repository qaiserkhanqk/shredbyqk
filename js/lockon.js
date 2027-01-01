// "Map me first" (QK, 2026-11-30): sitting on a chair and moving it was counted as reps. Before any set on the real
// camera, the person stands in front of it, whole body in view, for ~1.5 s. That map (their proportions) is then used to
// ignore frames where the "skeleton" doesn't match them (a chair, a shadow, someone walking past).
// Pure functions; tests/lockon.test.mjs.
import { viewOf } from './angles.js';
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v, b.v) });
export const LOCK_FRAMES = 45, LOCK_VIS = 0.6, MISMATCH = 0.4;
const KEY = [0, 11, 12, 23, 24, 25, 26, 27, 28];
const NEAR = { left: [0, 11, 23, 25, 27], right: [0, 12, 24, 26, 28] };

/** Whole body in view (head to ankles, inside the picture) and standing up straight. */
export function standingInView(px, w = Infinity, h = Infinity) {
  if (!px?.length) return { ok: false, why: 'none' };
  const inside = p => p.x >= 0 && p.y >= 0 && p.x <= w && p.y <= h;
  const seen = ids => ids.every(i => px[i] && px[i].v >= LOCK_VIS && inside(px[i]));
  // Side-on (the set-up most exercises ask for), the far side is hidden behind the body and gets low visibility, so it
  // never locked (audit 2026-12-06). Side-on, the side facing the camera is enough; facing the camera, both sides.
  let sh, hip, kn, an;
  if (seen(KEY)) { sh = mid(px[11], px[12]); hip = mid(px[23], px[24]); kn = mid(px[25], px[26]); an = mid(px[27], px[28]); }
  else {
    const near = Object.values(NEAR).find(ids => seen(ids));
    if (!near || viewOf(px) !== 'side') return { ok: false, why: 'view' };
    [, sh, hip, kn, an] = near.map(i => px[i]);
  }
  const T = dist(sh, hip) || 1;
  // Standing: head above shoulders above hips above knees above ankles, and knees well below the hips.
  const ordered = px[0].y < sh.y && sh.y < hip.y && hip.y < kn.y && kn.y < an.y;
  if (!ordered || (kn.y - hip.y) / T < 0.6) return { ok: false, why: 'stand' };
  return { ok: true };
}

/**
 * One frame of the map-me-first count. A frame that isn't clear takes a few frames off instead of starting again, so a
 * flicker of low confidence on one joint doesn't restart the 1.5 s (synthetic check 2026-12-10, side-on with ordinary
 * pose noise: mapping took up to 18 s because any single unclear frame reset it). Walking away still empties it fast.
 */
export const LOCK_MISS = 4;
export const lockStep = (n, ok) => (ok ? n + 1 : Math.max(0, n - LOCK_MISS));

/** This person's proportions, as multiples of their torso length (side or front view). */
export function proportions(px) {
  const T = dist(mid(px[11], px[12]), mid(px[23], px[24])) || 1;
  const side = (a, b) => Math.max(dist(px[a], px[b]), dist(px[a + 1], px[b + 1])) / T;
  // standH: hips above the ankles when standing, in torso lengths. A rep of a standing lift has to get back near this.
  const hip = mid(px[23], px[24]), an = mid(px[27], px[28]);
  return { thigh: side(23, 25), shin: side(25, 27), upperArm: side(11, 13), standH: (an.y - hip.y) / T };
}

/** A frame worth counting from: no segment more than 40% longer than the mapped body (shorter is just foreshortening). */
export function plausible(ref, px) {
  if (!ref) return true;
  const T = dist(mid(px[11], px[12]), mid(px[23], px[24])) || 1;
  const too = (k, a, b) => [[a, b], [a + 1, b + 1]].some(([i, j]) => px[i]?.v >= 0.5 && px[j]?.v >= 0.5 && dist(px[i], px[j]) / T > ref[k] * (1 + MISMATCH));
  return !(too('thigh', 23, 25) || too('shin', 25, 27) || too('upperArm', 11, 13));
}

// One person all the way (31 Dec 2026). The tracker finds one body a picture (js/pose.js), and when it loses that body it
// takes whoever it finds next, without a word: a real film of a runner followed the helper beside the treadmill. Bodies do
// not jump or change size at once, so a followed body that does is taken as somebody else, and from then on nothing is
// judged. It never goes back to judging by itself, not even when the first person seems to be back.
// What it cannot see: somebody else followed from the very first picture, or somebody of the same size in the same place.
export const SAME = Object.freeze({
  jump: 0.8,      // [J] trunk lengths away from where they were heading.
  size: 1.35,     // [J] times bigger or smaller at once
  sizePerS: 0.4,  // [J] and this much more for each second out of sight (walking up to the camera)
  lookMs: 400,    // [J] where they were heading is read from this much of the film...
  skipMs: 100,    // [J] ...leaving out the newest part, so a jump spread over a few pictures still counts
  blipMs: 150,    // [J] away for less than this is a bad picture, not a person
  leap: 0.25,     // [J] walking, pictures in a row: trunk lengths (about 12 cm) the trunk cannot leap at once. In 44 real good walks the
                  // biggest was 0.14 in the middle film and 0.18 or less in nine of ten; one film reached 0.31 (1 Jan 2027)
  leapMs: 300,    // [J] read from a line through this much before and this much after: twice blipMs, so bad pictures are outnumbered
  rowMs: 100,     // [J] pictures further apart than this are not "in a row": the wider line above is used
});
/** What the member is told. */
export const OTHER_PERSON = 'We lost you in this film, or someone else came into it, so there is no result. Film again with only you in the picture, and stay in view all the way.';
const mean = (a, k) => a.reduce((s, x) => s + x[k], 0) / a.length;
export class SamePerson {
  constructor() { this.reset(); }
  reset() { this.past = []; this.away = null; this.lost = false; }
  /** One picture. true: the same person, judge it. false: not sure, or lost: do not judge it. */
  push(px, t) {
    if (this.lost) return false;
    if (![11, 12, 23, 24].every(i => px?.[i]?.v >= 0.5)) return !this.away; // [J] 0.5. Trunk not seen: nothing to compare
    const sh = mid(px[11], px[12]), hip = mid(px[23], px[24]), an = mid(px[27], px[28]);
    const now = { t, x: (sh.x + hip.x) / 2, y: (sh.y + hip.y) / 2, trunk: dist(sh, hip), tall: dist(sh, an) };
    if (!(now.trunk > 0)) return !this.away;
    if (this.past.length && !this.fits(now)) {
      this.away ??= t;
      if (t - this.away >= SAME.blipMs) this.lost = true;
      return false;
    }
    this.away = null; this.past.push(now);
    while (this.past.length > 1 && t - this.past[0].t > SAME.lookMs) this.past.shift();
    return true;
  }
  fits(now) {
    const end = this.past.at(-1).t, old = this.past.filter(p => now.t - p.t >= SAME.skipMs), P = old.length >= 4 ? old : this.past; // [J] 4
    const c = { t: mean(P, 't'), x: mean(P, 'x'), y: mean(P, 'y') }, trunk = mean(P, 'trunk'), tall = mean(P, 'tall'), dt = now.t - c.t;
    // Where they were heading: the slope over those pictures. After a gap they may also have slowed, stopped or sped up a little.
    const q = P.reduce((s, p) => s + (p.t - c.t) ** 2, 0), v = k => (q > 0 ? P.reduce((s, p) => s + (p.t - c.t) * (p[k] - c[k]), 0) / q : 0);
    const go = { x: v('x') * dt * 1.3, y: v('y') * dt * 1.3 }, L = go.x ** 2 + go.y ** 2; // [J] 1.3
    const u = L ? Math.min(1, Math.max(0, ((now.x - c.x) * go.x + (now.y - c.y) * go.y) / L)) : 0;
    if (Math.hypot(now.x - c.x - u * go.x, now.y - c.y - u * go.y) > SAME.jump * trunk) return false;
    // Size: the trunk AND shoulders to ankles, so bending over or lifting the knees is not a change of person.
    const most = SAME.size + SAME.sizePerS * Math.max(0, now.t - end) / 1000, a = now.trunk / trunk, b = now.tall / (tall || 1);
    return !((a > most && b > most) || (a < 1 / most && b < 1 / most));
  }
}
/** Walking: did the followed trunk leap to another place between two pictures in a row? One body cannot; the tracker changing person does. */
export function leapt(frames) {
  const P = []; for (const { px, t } of frames) if (px && [11, 12, 23, 24].every(i => px[i]?.v >= 0.5)) { const s = mid(px[11], px[12]), h = mid(px[23], px[24]); P.push({ t, x: (s.x + h.x) / 2, y: (s.y + h.y) / 2, trunk: dist(s, h) }); }
  // A line made of medians: a few bad pictures do not bend it.
  const med = v => { v.sort((x, y) => x - y); const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
  const at = (Q, t, k) => { const v = med(Q.map(p => med(Q.filter(q => q !== p).map(q => (q[k] - p[k]) / (q.t - p.t || 1))))); return med(Q.map(p => p[k] + v * (t - p.t))); };
  for (let i = 1, a = 0, b = 0; i < P.length; i++) {
    while (P[i - 1].t - P[a].t > SAME.leapMs) a++;
    while (b < P.length && P[b].t - P[i].t <= SAME.leapMs) b++;
    const step = dist(P[i], P[i - 1]) / P[i - 1].trunk; if (P[i].t - P[i - 1].t > SAME.rowMs || !(step > SAME.leap)) continue; // the two pictures themselves must be apart: a quick turn only bends the line
    const A = P.slice(a, i), B = P.slice(i, b); if ([A, B].some(Q => Q.length < 4 || Q.at(-1).t - Q[0].t < SAME.leapMs - SAME.rowMs)) continue; // too little to tell, as at the very end
    const t = (P[i - 1].t + P[i].t) / 2;
    if (Math.hypot(at(A, t, 'x') - at(B, t, 'x'), at(A, t, 'y') - at(B, t, 'y')) > SAME.leap * mean([...A, ...B], 'trunk')) return true;
  }
  return false;
}
/** A whole film: is it one person all the way? A bad picture or two is not another person, at the end of the film either (review, 31 Dec 2026). */
export function onePerson(frames, { walk = false } = {}) {
  const s = new SamePerson();
  for (const f of frames) if (f.px) s.push(f.px, f.t);
  return !s.lost && !(walk && leapt(frames));
}
