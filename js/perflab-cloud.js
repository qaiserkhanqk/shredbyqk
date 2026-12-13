// Performance Lab on the club server (Supabase; tables and privacy rules in
// supabase/migrations/20261210_perflab.sql). Same object shapes as the local fallback in js/perflab.js.
// Used only when the app (or coach dashboard) is signed in; otherwise everything stays on the device.
// Row-level security is the real guard: an athlete can read perf_releases rows for themselves only and can never
// read perf_tests (the full report and draft); approving goes through the perf_approve function, coaches only.
import * as P from './perflab.js';

const athlete = r => ({ id: r.id, clubId: r.club_id, userId: r.user_id, name: r.name, dob: r.birth_date, team: r.team, position: r.position, heightCm: r.height_cm,
  adultConsentAt: r.adult_consent_at ? Date.parse(r.adult_consent_at) : null, consentVersion: r.adult_consent_version, parentConsentAt: r.parent_consent_at ? Date.parse(r.parent_consent_at) : null, parentConsentBy: r.parent_consent_by });
const test = r => ({ id: r.id, clubId: r.club_id, athleteId: r.athlete_id, recordedBy: r.recorded_by, at: Date.parse(r.at), preset: r.preset, engine: r.engine, keyNumbers: r.key_numbers || [], report: r.report, draft: r.draft, status: r.status });
const release = r => ({ ...(r.content || {}), testId: r.test_id, athleteId: r.athlete_id, clubId: r.club_id, at: Date.parse(r.at), preset: r.preset, releasedAt: Date.parse(r.released_at) });
// Tests the analysis server saved itself (server/body3d perflab.py, supabase/migrations/20261211_perflab_server.sql)
// arrive without a draft: it is made here from the same rule table, and saved when the coach edits or approves.
export const withDraft = t => (t.draft || !t.report ? t : { ...t, draft: P.draftFor(t.report, { now: t.at }) });
const club = r => ({ id: r.id, name: r.name, ownerId: r.owner_id, retestDays: r.retest_days, inviteCode: r.invite_code });

/** cloud: a signed-in js/sync.js Cloud. */
export function perfCloud(cloud) {
  const q = (path, o) => cloud.req(path, o);
  const rpc = (fn, body) => q(`/rest/v1/rpc/${fn}`, { method: 'POST', body });
  return {
    /* athlete */
    async myAthletes() { return (await q(`/rest/v1/perf_athletes?user_id=eq.${cloud.uid}&select=*`)).map(athlete); },
    joinClub: (code, name, dob) => rpc('perf_join_club', { code, athlete_name: name, birth: dob }),
    giveConsent: () => rpc('perf_give_consent', {}),
    withdrawConsent: () => rpc('perf_withdraw_consent', {}),
    parentConsent: (athleteId, parentName) => rpc('perf_parent_consent', { aid: athleteId, parent_name: parentName }),
    /** The athlete reads approved versions only (perf_releases). perf_tests is never requested here. */
    async athleteView() {
      const [rel, waiting] = await Promise.all([q('/rest/v1/perf_releases?select=*&order=at.desc'), rpc('perf_waiting', {})]);
      return { reports: rel.map(release), waiting: +waiting || 0 };
    },
    /** A new test. The draft is made here from the rule table; the server stores it with status 'review'. */
    async addTest(a, { result, preset, arm, lib }) {
      const report = P.buildReport(result, { preset, arm });
      await q('/rest/v1/perf_tests', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { club_id: a.clubId, athlete_id: a.id, recorded_by: cloud.uid, preset, engine: report.engine, key_numbers: P.keyNumbers(report), report, draft: P.draftFor(report, { lib }) } });
    },
    /* coach and analyst */
    async staffDb() {
      const clubs = (await q('/rest/v1/perf_clubs?select=*')).map(club);
      const ids = clubs.map(c => c.id).join(',');
      if (!ids) return { ...P.emptyDb(), clubs };
      const [staff, athletes, tests] = await Promise.all([
        q(`/rest/v1/perf_staff?club_id=in.(${ids})&select=*`), q(`/rest/v1/perf_athletes?club_id=in.(${ids})&select=*&order=name.asc`), q(`/rest/v1/perf_tests?club_id=in.(${ids})&select=*&order=at.asc&limit=5000`)]);
      return { ...P.emptyDb(), clubs, staff: staff.map(s => ({ clubId: s.club_id, userId: s.user_id, role: s.role })), athletes: athletes.map(athlete), tests: tests.map(test).map(withDraft) };
    },
    saveDraft: (testId, draft) => q(`/rest/v1/perf_tests?id=eq.${encodeURIComponent(testId)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { draft } }),
    /** Approve & send: the database writes the athlete's version and marks the test released, in one step. */
    approve: (t, draft, lib) => { const v = P.athleteVersion(t, draft, lib); return rpc('perf_approve', { tid: t.id, new_draft: draft, content: { ...(draft.manualReview ? { manualReview: { at: draft.manualReview.at, label: draft.manualReview.label } } : {}), findings: v.findings, retestAt: v.retestAt, keyNumbers: v.keyNumbers, presetName: v.presetName } }); },
    addAthlete: (clubId, a) => q('/rest/v1/perf_athletes', { method: 'POST', headers: { Prefer: 'return=representation' }, body: { club_id: clubId, name: a.name, birth_date: a.dob || null, team: a.team || null, position: a.position || null } }).then(r => athlete(r[0])),
    uid: () => cloud.uid,
  };
}
