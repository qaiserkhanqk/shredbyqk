// Cycle Impact (js/cycle/impact.js): QK brief section 5. Synthetic data only. Run: node tests/cycle-impact.test.mjs
import * as M from '../js/cycle/model.js';
import { IMPACT_QUESTION, logImpact, deleteImpact, impactOn, impactProminence, impactHistory } from '../js/cycle/impact.js';
import { premenstrualPatterns } from '../js/cycle/premenstrual.js';
import { findPatterns } from '../js/cycle/patterns.js';
import { readFileSync } from 'node:fs';

let fails = 0, count = 0;
const check = (n, ok, d = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const throws = (fn, code) => { try { fn(); return false; } catch (e) { return e.code === code; } };
const AT = '2026-12-13T08:00:00.000Z', T = '2026-12-13';

const s = M.blankState('owner-1');
check('needs consent', throws(() => logImpact(s, T, 3), 'NO_CONSENT'));
M.giveConsent(s, AT);
check('the question wording', IMPACT_QUESTION === 'How much did cycle symptoms affect your usual activities today?');
check('no default: nothing stored until she answers', impactOn(s, T) === null && !s.impact);
for (let v = 0; v <= 10; v++) check(`integer ${v} is accepted`, logImpact(s, '2026-12-01', v, { today: T, at: AT }).value === v);
for (const bad of [-1, 11, 2.5, '5', null, NaN]) check(`${JSON.stringify(bad)} is refused`, throws(() => logImpact(s, T, bad, { today: T }), 'INVALID_INPUT'));
check('a future date is refused', throws(() => logImpact(s, '2026-12-14', 2, { today: T }), 'FUTURE_DATE'));
{
  const e = logImpact(s, T, 4, { today: T, at: AT, tz: 'Asia/Dubai', source: 'typed' });
  check('stores observed time, time zone, source and revision', e.observedAt === AT && e.tz === 'Asia/Dubai' && e.source === 'typed' && e.rev === 1);
  const e2 = logImpact(s, T, 8, { today: T, at: '2026-12-13T20:00:00.000Z', tz: 'Asia/Dubai' });
  check('one value per date: editing makes a new revision and keeps the earlier one in history', e2.value === 8 && e2.rev === 2 && e2.hist.length === 1 && e2.hist[0].value === 4 && Object.keys(s.impact).filter(d => d === T).length === 1);
  check('0 is zero, not missing', logImpact(s, '2026-12-02', 0, { today: T }).value === 0 && impactOn(s, '2026-12-02') === 0 && impactOn(s, '2026-12-03') === null);
}
check('7–10 raises support prominence on the private screen', impactProminence(s, T) === 'raised');
logImpact(s, T, 6, { today: T });
check('6 does not', impactProminence(s, T) === 'normal');
deleteImpact(s, T);
check('deletion removes the value and its history', impactOn(s, T) === null && !(T in s.impact));
{
  const h = impactHistory(s, T, 14);
  check('history shows real counts and gaps', h.days === 14 && h.logged === 2 && h.notLogged === 12, JSON.stringify(h));
}
{
  // Never derived, and kept apart from pain, bleeding, patterns and scores.
  const t = M.blankState('u'); M.giveConsent(t, AT); M.setCategory(t, 'pain', true);
  M.logPeriodStart(t, '2026-12-01', { today: T }); M.logDay(t, '2026-12-01', { pain: 'severe', painImpact: 'yes', flowImpact: 'yes' }, { today: T });
  check('never derived from a period, pain or bleeding impact', !t.impact && impactOn(t, '2026-12-01') === null);
  check('logDay refuses it, so it cannot leak into the symptom fields', throws(() => M.logDay(t, T, { impact: 5 }), 'INVALID_INPUT'));
  logImpact(t, '2026-12-01', 9, { today: T });
  check('not a symptom category: patterns never read it', !('impact' in M.CATEGORIES) && JSON.stringify(findPatterns(t)).indexOf('impact"') === -1);
  check('premenstrual patterns ignore it', !JSON.stringify(premenstrualPatterns(t, T)).includes('"impact"'));
  const old = JSON.parse(JSON.stringify(M.blankState('legacy')));
  check('migration safe: an older state with no impact field reads as unknown', impactOn(old, T) === null && impactHistory(old, T).logged === 0);
}
{
  const src = readFileSync(new URL('../js/cycle/impact.js', import.meta.url), 'utf8');
  check('no score, streak or ranking code touches it', !/import[^;]*(scores|rewards|leaderboard|streak)/i.test(src));
  const ui = readFileSync(new URL('../js/cycle/ui.js', import.meta.url), 'utf8');
  check('the private log has the question as an accessible 0–10 radio group with "Not logged"', /role="radiogroup"/.test(ui) && /name="cyImpact"/.test(ui) && /length: 11/.test(ui) && /<legend/.test(ui) && /'Not logged'/.test(ui));
}

console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`);
process.exit(fails ? 1 : 0);
