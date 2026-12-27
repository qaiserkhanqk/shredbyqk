// QK Longevity privacy (21 Dec 2026, master brief §8): the four results and their inputs (S.lg) stay on the phone.
// Static check: only the Longevity screen and Owner preview may import the Longevity modules; sync, AI prompt, leaderboard,
// coach and share code must not read S.lg. Default-off switches. A failure here means private data may leave the phone.
import { readFileSync, readdirSync } from 'node:fs';
import { LG_FLAGS, readLgFlags } from '../js/lg-flags.js';
let pass = 0, fail = 0; const check = (n, ok, info = '') => { if (ok) pass++; else { fail++; console.log('FAIL', n, info); } };
const files = readdirSync('js').filter(f => f.endsWith('.js'));
// 23 Dec 2026, deliberate addition (audit fixes, cross map fix 1): js/exercise-safety.js sets and reads the three
// Longevity SAFETY flags only (urgent symptom, exertional symptom, acute illness), so one pre-exercise check holds
// training everywhere. It reads no result or input, and nothing it writes is uploaded (tests/privacy-payloads.test.mjs).
// 26 Dec 2026, deliberate addition (Longevity brief, section 03): js/lg-history.js holds the dated lists inside S.lg. The
// check is stricter than before: importing that module now counts as reading Longevity data too. New readers: the member's
// own Fitness Age screen (js/fitage-ui.js) and the restore step (js/backup-ui.js), which only carries deletions over.
// Same day: the page's leading action, the private month and the guided check read it on the member's own screen only.
// 27 Dec 2026, deliberate addition (six-month Twin brief, section 5): the six-month plan and its screen, on the member's own
// Longevity page only. Importing js/lg-six.js now counts as reading Longevity data, so the check is stricter than before.
const ALLOWED = new Set(['lg-six.js', 'lg-six-ui.js', 'lg-lead.js', 'lg-month.js', 'lg-physical.js', 'lg-phys-ui.js', 'lg-history.js', 'fitage-ui.js', 'backup-ui.js', 'lg-core.js', 'lg-model.js', 'lg-ui.js', 'lg-flags.js', 'longevity-ui.js', 'ownerpreview.js', 'exercise-safety.js']);
for (const f of files) {
  const src = readFileSync('js/' + f, 'utf8');
  // 22 Dec 2026: js/lg-core.js is pure formulas (no stored data), so any file may import it (the weekly Recovery score
  // in js/scores.js does). Reading the stored inputs (S.lg) or the model/screen modules stays restricted.
  const uses = /from '\.\/lg-(model|ui|flags|history|lead|month|physical|phys-ui|six|six-ui)\.js'|\bS\.lg\b|\bX\.S\.lg\b|\.lg\?\./.test(src);
  if (uses) check(`${f} may use Longevity data`, ALLOWED.has(f), f);
}
{ const S = { profile: { sex: 'male', age: 43 }, fitage: [] }, H = await import('../js/lg-history.js'); H.saveFit(S, { age: 43, waistCm: 87, rhr: 65, rhrProtocol: 'seated-rest', activity: { pick: 'neither' } });
  check('a private check never enters the list that shared readers use', S.fitage.length === 0 && (await import('../js/fitnessage.js')).visibleTests(S).length === 0);
  check('no shared reader imports the private history', !['report.js', 'report-ui.js', 'scores.js', 'mind.js', 'memory.js', 'picture.js', 'biology.js', 'dash.js', 'sync.js', 'chatbot.js'].some(f => files.includes(f) && /lg-history/.test(readFileSync('js/' + f, 'utf8')))); }
const outward = ['sync.js', 'leaderboard.js', 'boardstate.js', 'share.js', 'rehab-share.js', 'scoresync.js', 'healthsync.js'].filter(f => files.includes(f));
{ const xs = readFileSync('js/exercise-safety.js', 'utf8').replace(/\/\/.*$/gm, ''), read = [...xs.matchAll(/\blg\??\.(\w+)|\bL\.(\w+)/g)].map(m => m[1] || m[2]);
  check('exercise-safety.js touches only the three safety flags', read.every(k => ['urgentSymptom', 'exertionalSymptom', 'acuteIllness'].includes(k)), read.join()); }
for (const f of outward) check(`${f} never reads S.lg`, !/\blg\b/.test(readFileSync('js/' + f, 'utf8').replace(/\/\/.*$/gm, '')), f);
for (const f of files.filter(f => /^(ai|brain|coach|talk|prompt)/.test(f))) check(`${f} (AI or coach) never reads S.lg`, !/\bS\.lg\b|lg-model/.test(readFileSync('js/' + f, 'utf8')), f);
// 22 Dec 2026, deliberate change: QK switched every feature on, so `overview` ships on. Was: every switch ships off.
// The sample-data screen and the internal comparison still ship off, and the data-boundary checks above are unchanged.
check('overview ships on (QK, 22 Dec); sample reports and the internal comparison ship off', LG_FLAGS.overview === true && LG_FLAGS.specialist === false && LG_FLAGS.recoveryShadow === false);
const mem = { v: {}, getItem(k) { return this.v[k] ?? null; }, setItem(k, x) { this.v[k] = x; } };
check('on by default with no saved choice; a saved "off" is kept', readLgFlags(mem, '').overview === true && readLgFlags({ getItem: () => JSON.stringify({ overview: false }) }, '').overview === false);
check('?lgPreview=1 turns the preview on for one load', readLgFlags(mem, '?lgPreview=1').specialist === true);
check('scores.js uses only the formulas, never S.lg', !/\bS\.lg\b|lg-model/.test(readFileSync('js/scores.js', 'utf8')));
console.log(`lg-privacy: ${pass} passed, ${fail} failed`); if (fail) process.exit(1);
