// What the phone sends to the leaderboard (brief §5.4): corrections to zero, versions, bounded backfill, closed months
// untouched. Synthetic data, frozen clock. Run: TZ=Asia/Dubai node tests/scoresync.test.mjs
import assert from 'node:assert/strict';
import { planUploads, markSent, freezeTarget, RULES_VERSION, MAX_WEEKS } from '../js/scoresync.js';
import { weekKey, weekStart, weekScore } from '../js/leaderboard.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const NOW = new Date('2026-12-15T14:00:00+04:00').getTime(), D = 864e5, H = 3600e3, WK = weekKey(NOW), LAST = weekKey(NOW - 7 * D);
const S0 = { plan: { days: [1, 3, 5] }, sessions: [{ at: NOW - H, ex: 'squat', reps: 8 }] };

let p = planUploads(S0, { now: NOW, uid: 'u' });
ok(p.rows.length === 1 && p.rows[0].week === WK && p.rows[0].score > 0, 'a new positive week is sent');
// 18 Dec 2026: evidence_version 2 = the one competition-evidence layer (js/compevidence.js, V300 audit Phase 2).
// 19 Dec 2026: 3 = the competition reads the same eligibility rule as coaching (js/evidence.js recordWhy; QK final
// brief §3). Deliberate behaviour change: rows now say which eligibility they were scored under.
ok(p.rows[0].rules_version === RULES_VERSION && p.rows[0].evidence_version === 3 && p.rows[0].rev === NOW, 'versions and revision on every row');
let sent = markSent({}, p.rows);
ok(planUploads(S0, { now: NOW, uid: 'u', sent }).rows.length === 0, 'unchanged: nothing re-sent (retries are cheap and idempotent)');
// The session was a mistake and is deleted: the week drops to 0 and the 0 IS sent.
const S1 = { ...S0, sessions: [] }; p = planUploads(S1, { now: NOW, uid: 'u', sent });
ok(p.rows.length === 1 && p.rows[0].score === 0, 'a correction to zero is sent (the old code filtered score > 0)');
ok(planUploads(S1, { now: NOW, uid: 'u' }).rows.length === 0, 'a week that never had points is not sent');
// Bounded backfill: an edit to last week is sent; a week in a closed month becomes a correction for review.
const old = weekKey(NOW - 6 * 7 * D); sent = { [old]: { score: 50, rev: 1 } };
p = planUploads({ plan: { days: [1] } }, { now: NOW, uid: 'u', sent });
ok(!p.rows.some(r => r.week === old) && p.corrections.some(c => c.week === old && c.was === 50 && c.now === 0), 'a closed month is never changed from the phone: it waits for review');
ok(planUploads({ ...S0, sessions: [{ at: NOW - 7 * D, ex: 'squat', reps: 8 }] }, { now: NOW, uid: 'u' }).rows.some(r => r.week === LAST), 'last week is still open and is sent');
ok(MAX_WEEKS <= 9, 'bounded');
// 19 Dec 2026 (QK final brief §3): last week can belong to a closed board month. Week 2026-11-23 posted at 80 and
// corrected to 0: still open at 23:59:59 Dubai on 30 Nov; at 00:00 on 1 Dec and noon on 2 Dec it waits for review.
// (Reproduced: the old `i < 2` shortcut sent the rewrite.) Ported from the reference patch's test, reviewed.
{ const W = '2026-11-23', posted = { [W]: { score: 80, rev: 1 } };
  const q = iso => planUploads({}, { now: Date.parse(iso), uid: 'u', sent: posted, tz: 'Asia/Dubai' });
  ok(q('2026-11-30T23:59:59+04:00').rows.some(r => r.week === W && r.score === 0), 'last week still accepts a correction within grace');
  for (const iso of ['2026-12-01T00:00:00+04:00', '2026-12-02T12:00:00+04:00']) {
    const r = q(iso);
    ok(!r.rows.some(x => x.week === W) && r.corrections.some(c => c.week === W && c.was === 80 && c.now === 0), 'closed week correction waits for review ' + iso);
  } }
// Targets freeze once per week.
const S2 = { plan: { days: [1, 3, 5] } }; ok(freezeTarget(S2, NOW) && S2.weekTargets[WK] === 3, 'frozen on first sight'); S2.plan.days = [1];
ok(!freezeTarget(S2, NOW) && S2.weekTargets[WK] === 3, 'a later plan edit does not change this week\'s target');
// Stable replay: the same state and clock always give the same rows.
ok(JSON.stringify(planUploads(S0, { now: NOW, uid: 'u' })) === JSON.stringify(planUploads(S0, { now: NOW, uid: 'u' })), 'deterministic');

// §5.9 rewards: failure ≠ empty; confirmed empty clears a withdrawn award; duplicates collapse.
{ const { applyRewards } = await import('../js/scoresync.js');
  const S = { won: [{ month: '2026-11-01', place: 2 }] };
  assert.equal(applyRewards(S, null, 1), 'failed'); assert.equal(S.won.length, 1, 'a failed request keeps the last confirmed list'); assert.ok(S.wonSync.stale);
  assert.equal(applyRewards(S, [], 2), 'confirmed'); assert.equal(S.won.length, 0, 'a confirmed empty list removes a withdrawn award');
  applyRewards(S, [{ month: '2026-11-01', place: 1 }, { month: '2026-11-01', place: 1 }, { month: '2026-10-01', place: 4 }, { month: '2026-09-01', place: 2, status: 'under_review' }], 3);
  assert.equal(S.won.length, 1, 'duplicates collapse; invalid places and unconfirmed awards are not shown'); n += 3; }
console.log(`scoresync: all pass (${n})`);
