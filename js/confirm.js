// Small, true action confirmations (follow-up brief 19 Dec 2026, Phase 7). Each line says only what is known at that
// moment: saved on this phone, waiting to sync, or confirmed by the server. "Updated everywhere." appears only after a
// sync the server accepted, and only soon after the save it confirms, so it never arrives as a late notification.
// Shown through the app's existing toast (js/app.js toast); nothing here sends a notification. Pure; tested by
// tests/lifecycle-1219.test.mjs.
//
// Also holds the DISABLED confirmation experiment (standard vs lightweight confirmation + one agreed next step).
// EXPERIMENT.on is false and nothing in the app switches it on; the analysis plan is in
// docs/review/followup-2026-12-19/lifecycle.md. Turning it on needs QK's decision and a consent review first.

export const LINES = Object.freeze({
  local: 'Saved on this phone.',
  waiting: 'Saved on this phone. Waiting to sync.',
  everywhere: 'Updated everywhere.',
  requestWaiting: 'Request waiting to send.',
  requestSent: 'Sent to your coach.',
  requestSeen: 'Your coach has seen your request.', // only with a real acknowledgement from the server
});

/** How long after a save a confirmed sync may still say "Updated everywhere." [J] */
export const EVERYWHERE_MS = 60e3;

/** Connected = signed in and joined to a coach (the same test js/app.js syncNow uses before it uploads anything). */
export const connected = S => !!(S?.cloud?.session && S?.cloud?.coach);

/** The line right after something is saved. Connected phones always wait for the server first, online or not. */
export function saveLine(S, { online = true } = {}) { void online; return connected(S) ? LINES.waiting : LINES.local; }

/** Saves waiting for a server confirmation. add(at) after a save; synced(now) after a sync the server accepted
 *  returns "Updated everywhere." when a save from the last EVERYWHERE_MS is now confirmed, else null. Either way the
 *  waiting saves are cleared, so one sync gives at most one line. */
export function pending() {
  let saves = [];
  return {
    add(at = Date.now()) { saves.push(+at); },
    synced(now = Date.now()) { const fresh = saves.some(t => t <= now && now - t <= EVERYWHERE_MS); saves = []; return fresh ? LINES.everywhere : null; },
    get size() { return saves.length; },
  };
}

/** The line for a support or physio request in a given state (js/dash.js supportState). Unknown → null. */
export function requestLine(state, { online = true } = {}) {
  void online;
  return { pending: LINES.requestWaiting, delivered: LINES.requestSent, acknowledged: LINES.requestSeen }[state] || null;
}

/* ---------- Disabled experiment ---------- */
// Arms: 'standard' (today's confirmations) and 'light' (the save line only, plus one next step the member agreed to).
// Unit of randomisation: the member (account id), never the phone or the session, so one person sees one arm.
export const EXPERIMENT = Object.freeze({ id: 'confirm-v1', on: false, arms: Object.freeze(['standard', 'light']) });

// FNV-1a: a stable, even split from the account id; no randomness at run time, so a reload never changes the arm.
function hash(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; }

/** The member's arm. Off (the default), or no account: 'standard'. opts.on exists for tests only. */
export function armOf(S, { on = EXPERIMENT.on } = {}) {
  const uid = S?.ownerUid; if (!on || !uid) return 'standard';
  return hash(`${EXPERIMENT.id}:${uid}`) % 2 ? 'light' : 'standard';
}
