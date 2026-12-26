// Short-lived private photo jobs (25 Dec 2026, Brief 01 section 5). When the quick read of a meal photo is unsure, the
// app asks for a second check. Before this, the phone uploaded the same photo twice. Now the server keeps the photo it
// already has, in memory only, for a short time, under a random id that only the same signed-in person can use once.
//   - memory only: nothing is written to disk, and a restart forgets every job (the phone then sends the photo again);
//   - owner check: the id works only for the account that sent the photo;
//   - one use: taking the photo removes it; an unused one is removed when it expires;
//   - bounded: at most `max` photos are held, oldest dropped first.
// Reusable: Brief 02 (recipe media) can hold a clip the same way. No network, no provider here.
import crypto from 'node:crypto';

export const JOB_TTL_MS = 2 * 60e3; // [J] the second check normally starts within a second of the first answer; two minutes covers a slow phone
export function makeJobs({ ttlMs = JOB_TTL_MS, max = 200, now = () => Date.now(), id = () => crypto.randomBytes(18).toString('base64url') } = {}) {
  const held = new Map(); // id → { owner, value, until }
  const sweep = () => { const t = now(); for (const [k, v] of held) if (v.until <= t) held.delete(k); while (held.size > max) held.delete(held.keys().next().value); };
  return {
    /** Keep `value` for `owner`. Returns the job id, or null when there is no owner to tie it to. */
    put(owner, value) { if (!owner || value == null) return null; sweep(); const k = id(); held.set(k, { owner: String(owner), value, until: now() + ttlMs }); sweep(); return k; },
    /** The value, once, for its owner only. Anyone else, a second take, or an expired job gets null (and learns nothing). */
    take(owner, k) { sweep(); const j = held.get(String(k || '')); if (!j || j.owner !== String(owner || '')) return null; held.delete(String(k)); return j.value; },
    /** Remove everything one person has waiting (sign-out, consent withdrawn). */
    dropOwner(owner) { for (const [k, v] of held) if (v.owner === String(owner)) held.delete(k); },
    get size() { sweep(); return held.size; },
  };
}
