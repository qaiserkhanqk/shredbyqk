// Whose data is on this phone (master brief, 13 Dec 2026, journey 10: two people on one device).
// Signing out of the coach account leaves the history on the phone. Without this check, a second person signing in
// with their own account would have the first person's sessions, food and check-ins sent to their account.
// Rule: the first account that signs in owns the phone's data. Another account is refused while that data is here;
// the way forward is to sign back in as the owner, or to delete the data on this phone first (Settings).

/** Is there personal history on the phone? */
// `vault`: an encrypted Cycle record is on the phone (js/cycle/store.js hasCycleRecord), which S alone cannot show.
export const hasData = (S, { vault = false } = {}) => !!(vault || S?.sessions?.length || S?.checkins?.length || S?.food?.log?.length || S?.moodLog?.length || S?.bloods?.length || S?.profile?.name);

/** 'ok' (same person, or nothing to protect) | 'other' (someone else's data is here). */
export function check(S, uid, o = {}) {
  if (!uid || !S?.ownerUid || S.ownerUid === uid) return 'ok';
  return hasData(S, o) ? 'other' : 'ok';
}

/** After a sign-in: stamps the owner when allowed; returns the check result. */
export function claim(S, uid, o = {}) {
  const r = check(S, uid, o);
  if (r === 'ok' && uid) S.ownerUid = uid;
  return r;
}

export const OTHER_TEXT = 'This phone holds another person\'s training and health history, so your account was not connected here. Sign in as that person, or delete the data on this phone first (Settings › Delete all my data).';
