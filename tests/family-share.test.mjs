// "Share the condition names with my coach" (department finding F1; brief §7A "Private sharing", 18 Dec 2026).
// Before: the switch saved a flag and said "Your coach can now see the condition names", but nothing was ever sent.
// Now: a preview shows the exact fields and where they go; only an approved snapshot of condition names goes, through
// the app's existing coach sync (js/sync.js pushAll → profiles row the linked coach can read); declining sends nothing;
// withdrawing clears the coach's copy; with no coach linked the screen says "not available yet". Synthetic data, a
// stub cloud (no server). Run: NODE_PATH=… TZ=Asia/Dubai node tests/family-share.test.mjs
import { readFileSync } from 'node:fs';
import * as F from '../js/family.js';
import { pushAll } from '../js/sync.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + String(d).slice(0, 300) : ''}`); };
const src = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-18T10:00:00+04:00');

// A stub of the existing cloud client: records every profile update; can be told the column is missing.
function stubCloud({ missing = false, offline = false } = {}) {
  const calls = [];
  return { calls, uid: 'client-1',
    upsert: async () => {}, deleteRehab: async () => {}, sendMenus: async () => {},
    updateMe: async f => { if (offline) throw new Error('Failed to fetch'); if (missing && 'family_share' in f) throw new Error('column "family_share" of relation "profiles" does not exist'); calls.push(f); } };
}
const sent = c => c.calls.filter(f => 'family_share' in f).map(f => f.family_share);
const person = () => { const S = { profile: { age: 40, name: 'Test' }, cloud: { coach: 'Coach Test' }, sessions: [], food: { log: [] } };
  F.save(S, 'reported', [{ k: 'diabetes', who: 'mother', type: 'type2' }, { k: 'heart', who: 'father', ageAt: 'under55' }], { kept: true, now: T0 }); return S; };

/* ---------- the preview: exact fields and destination ---------- */
{
  const S = person(), p = F.sharePreview(S);
  check('preview lists the exact condition names that would go', JSON.stringify(p.conditions) === JSON.stringify(['Diabetes', 'Heart attack or heart disease']), p.conditions);
  check('…names the destination: the linked coach, through the Shred account', p.available && /Coach Test/.test(p.destination) && /Shred account/.test(p.destination), p.destination);
  check('…and says what is NOT sent: which relative, side, type, age, notes', /relative/.test(p.notSent) && /age/.test(p.notSent) && /type/.test(p.notSent) && /notes/i.test(p.notSent), p.notSent);
  check('…no free text in the payload by default (names from the fixed list only)', p.conditions.every(n => F.CONDITIONS.some(c => c.label === n)));
  const none = { ...person(), cloud: {} };
  const q = F.sharePreview(none);
  check('no coach linked: "not available yet", and approving is refused', q.available === false && /not available yet/i.test(q.status) && F.approveShare(none, T0) === false && F.forCoach(none) === null);
  check('under 18: no preview at all', F.sharePreview({ profile: { age: 16 }, cloud: { coach: 'C' } }) === null);
}

/* ---------- nothing auto-sent; decline sends nothing ---------- */
{
  const S = person(), c = stubCloud();
  await pushAll(c, S);
  check('before any approval, sync sends no family field at all', sent(c).length === 0, JSON.stringify(c.calls.map(Object.keys)));
  F.declineShare(S, T0);
  await pushAll(c, S);
  check('declining sends nothing and stays off', sent(c).length === 0 && F.sharesCoach(S) === false && F.shareStatus(S).state === 'off');
}

/* ---------- approve → delivered through the existing coach sync ---------- */
{
  const S = person(), c = stubCloud();
  check('approve works with a coach linked', F.approveShare(S, T0) === true && F.shareStatus(S).state === 'pending', F.shareStatus(S));
  await pushAll(c, S, {}, T0 + 1000);
  const got = sent(c);
  check('sync delivers exactly the approved payload: condition names and the date, nothing else', got.length === 1 && JSON.stringify(Object.keys(got[0]).sort()) === '["at","conditions"]' && got[0].conditions.length === 2, got);
  check('…never which relative, side, type or age', !/mother|father|type2|under55|side/i.test(JSON.stringify(got)), got);
  check('status says delivered, to whom', F.shareStatus(S).state === 'delivered' && /Coach Test/.test(F.shareStatus(S).text), F.shareStatus(S));
  await pushAll(c, S);
  check('a delivered copy is not re-sent on every sync', sent(c).length === 1);
  // A condition added after approval is NOT sent until the person approves again.
  F.save(S, 'reported', [...F.history(S).rows, { k: 'stroke', who: 'brother' }], { kept: true, now: T0 + 2000 });
  check('a new condition needs a fresh approval (shown as such)', F.shareStatus(S).state === 'needs-approval' && !F.forCoach(S).conditions.includes('Stroke'), F.shareStatus(S));
  await pushAll(c, S);
  check('…and is not sent meanwhile', sent(c).length === 1);
  // Removing a condition: the coach's copy shrinks without asking (sharing less never needs approval).
  F.save(S, 'reported', F.history(S).rows.filter(r => r.k !== 'heart'), { kept: true, now: T0 + 3000 });
  await pushAll(c, S);
  check('removing a condition updates the coach copy to the smaller list', sent(c).length === 2 && JSON.stringify(sent(c)[1].conditions) === '["Diabetes"]', sent(c));
}

/* ---------- withdraw ---------- */
{
  const S = person(), c = stubCloud();
  F.approveShare(S, T0); await pushAll(c, S);
  F.withdrawShare(S, T0 + 5000);
  check('withdrawing stops sharing at once on the phone', F.sharesCoach(S) === false && F.forCoach(S) === null && F.shareStatus(S).state === 'withdrawing');
  await pushAll(c, S);
  check('…and the next sync clears the coach copy (sends null)', sent(c).length === 2 && sent(c)[1] === null, sent(c));
  check('…then it is off, and later syncs send nothing', F.shareStatus(S).state === 'off' && (await pushAll(c, S), sent(c).length === 2));
  // "Delete my family history" after sharing: the coach copy is cleared too.
  const S2 = person(), c2 = stubCloud();
  F.approveShare(S2, T0); await pushAll(c2, S2); F.forget(S2);
  check('deleting the family history leaves no family entry on the phone', !('family' in S2));
  await pushAll(c2, S2);
  check('…and clears the coach copy at the next sync', sent(c2).length === 2 && sent(c2)[1] === null && (await pushAll(c2, S2), sent(c2).length === 2));
}

/* ---------- delivery failures: accurate status, nothing claimed ---------- */
{
  const S = person(), c = stubCloud({ missing: true });
  F.approveShare(S, T0); await pushAll(c, S);
  check('server without the column: "not available yet", nothing claimed as sent', F.shareStatus(S).state === 'unavailable' && /not available yet/i.test(F.shareStatus(S).text) && /nothing was sent/i.test(F.shareStatus(S).text), F.shareStatus(S));
  check('…the rest of the sync still went through', c.calls.some(f => 'last_seen' in f));
  const S2 = person(), c2 = stubCloud({ offline: true });
  F.approveShare(S2, T0); await pushAll(c2, S2).catch(() => {});
  check('offline: still waiting to send, not "sent"', F.shareStatus(S2).state === 'pending' && !/sent to/i.test(F.shareStatus(S2).text), F.shareStatus(S2));
}

/* ---------- wiring and the server side ---------- */
{
  check('the screen opens a preview instead of a silent switch', /data-famshareprev/.test(src('js/family-ui.js')) && !/Your coach can now see the condition names/.test(src('js/family-ui.js')));
  check('sync.js sends only through family.js shareForSync (one consented path)', /shareForSync\(S\)/.test(src('js/sync.js')) && !/forCoach\(/.test(src('js/sync.js')));
  check('migration adds profiles.family_share, with a rollback', /add column if not exists family_share jsonb/.test(src('supabase/migrations/20261218_family_share.sql')) && /drop column if exists family_share/.test(src('supabase/migrations/rollback/20261218_family_share_down.sql')) && /family_share jsonb/.test(src('supabase/schema.sql')));
  check('the coach sees it read-only on the client page', /family_share/.test(src('js/coach-rehab.js') + src('js/coach-page.js')));
  check('family data never reaches analytics', !/family/i.test(src('js/usage.js')));
}

console.log(fails ? `family-share: ${fails} FAILED` : 'family-share: all pass');
if (fails) process.exit(1);
