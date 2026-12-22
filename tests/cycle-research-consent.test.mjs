// Cycle research permission is separate from tracking (21 Dec 2026, QK 4.7 brief Batch 1 item 2).
// A default switch, or an earlier "yes" to period tracking, is not permission for research features. States: new,
// existing (consent from before this change), declined, withdrawn; withdrawal keeps her records. Synthetic state only.
import * as M from '../js/cycle/model.js';
import { readFlags, forPerson, researchState, RESEARCH_FLAGS, FLAG_DEFS } from '../js/cycle/flags.js';
let pass = 0, fail = 0; const check = (n, c, x = '') => { if (c) pass++; else { fail++; console.log('FAIL', n, x); } };
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const shipped = readFlags(mem()); // this build's switches: research features exist (QK 18 Dec "switch on everything")
check('the build switches research features on by default', RESEARCH_FLAGS.every(k => shipped[k] === true));
check('every research-labelled switch is in RESEARCH_FLAGS', Object.entries(FLAG_DEFS).filter(([, d]) => /\((research|experimental)\)/i.test(d.label)).every(([k]) => RESEARCH_FLAGS.includes(k)));

// New person: tracking on, period logged, never asked about research.
const s = M.blankState('synthetic-A'); M.giveConsent(s, '2026-12-01T09:00:00Z');
M.logPeriodStart(s, '2026-12-01', { today: '2026-12-02', at: '2026-12-02T09:00:00Z' });
check('new: state is new', researchState(s) === 'new');
const fNew = forPerson({ ...shipped, cycleTracking: true }, s);
check('new: tracking stays on', fNew.cycleTracking === true);
check('new: default switch is NOT research permission (all research off)', RESEARCH_FLAGS.every(k => fNew[k] === false), JSON.stringify(fNew));
check('new: non-research features unaffected', fNew.companion === true && fNew.phaseEducation === true);

// Existing person: consent object from before this change (no research key at all).
const old = M.blankState('synthetic-B'); M.giveConsent(old); delete old.consent.research;
check('existing (pre-change record): treated as never asked, research off', researchState(old) === 'new' && RESEARCH_FLAGS.every(k => forPerson(shipped, old)[k] === false));

// Declined.
const d = M.blankState('synthetic-C'); M.giveConsent(d); M.setResearchPermission(d, false, '2026-12-03T09:00:00Z');
check('declined: recorded as declined', researchState(d) === 'declined' && d.consent.log.at(-1).change === 'research:declined');
check('declined: research off', RESEARCH_FLAGS.every(k => forPerson(shipped, d)[k] === false));

// Yes, then withdrawn: records kept.
M.setResearchPermission(s, true, '2026-12-04T09:00:00Z');
check('yes: research features follow the build switches', researchState(s) === 'yes' && RESEARCH_FLAGS.every(k => forPerson(shipped, s)[k] === true));
const periodsBefore = JSON.stringify(s.periods);
M.setResearchPermission(s, false, '2026-12-05T09:00:00Z');
check('withdrawn: state withdrawn, logged', researchState(s) === 'withdrawn' && s.consent.log.at(-1).change === 'research:withdrawn');
check('withdrawn: research off', RESEARCH_FLAGS.every(k => forPerson(shipped, s)[k] === false));
check('withdrawn: her period records are kept', JSON.stringify(s.periods) === periodsBefore && s.periods.length === 1);
check('research permission needs tracking consent first', (() => { try { M.setResearchPermission(M.blankState('x'), true); return false; } catch (e) { return e.code === 'NO_CONSENT' || /NO_CONSENT/.test(e.message); } })());
console.log(`cycle-research-consent: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
