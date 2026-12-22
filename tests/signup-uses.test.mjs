// Stored-but-unused sign-up answers, each used once or no longer asked (audit finding 6), 23 Dec 2026.
// Run: TZ=Asia/Dubai node tests/signup-uses.test.mjs
import { wellTime, WELL_TIMES, signInEmail, lastTiltLine } from '../js/signup-uses.js';
import fs from 'node:fs';
let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)}`}`); };
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

ok('best time: morning and evening give a clock time', wellTime({ wellbeing: { time: 'morning' } }) === '07:30' && wellTime({ wellbeing: { time: 'evening' } }) === '20:30');
ok('best time: "any", nothing, or no profile gives none (the app offers "now" as before)', wellTime({ wellbeing: { time: 'any' } }) === null && wellTime({}) === null && wellTime(null) === null);
ok('times are valid HH:MM', Object.values(WELL_TIMES).every(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)));
ok('email: a real-looking one is returned lower-case, trimmed', signInEmail({ email: ' Sara@Example.com ' }) === 'sara@example.com');
ok('email: none or junk gives nothing', signInEmail({}) === '' && signInEmail({ email: 'not an email' }) === '' && signInEmail(null) === '');
ok('tilt: no earlier reading, no line', lastTiltLine(undefined) === '' && lastTiltLine({ deg: 'x', at: 1 }) === '' && lastTiltLine({ deg: 5 }) === '');
{ const l = lastTiltLine({ deg: -8, at: Date.parse('2026-12-03T10:00:00+04:00') }, 'en-GB');
  ok('tilt: the last reading is shown with its date, no verdict', l === ' Last time (3 Dec): about 8°.', l); }

/* The hooks are in place, and what is no longer asked is hidden, not removed. */
const app = read('js/app.js'), calm = read('js/calm.js'), html = read('index.html');
ok('Sukoon reminder offers the sign-up time first', /value="\$\{wellTime\(ctx\.S\.profile\) \|\| nowHHMM\(\)\}"/.test(calm) && /wellTime\(ctx\.S\.profile\) \|\| nowHHMM\(\) \}/.test(calm));
ok('the sign-in box is filled from the sign-up email', /ce\.value = signInEmail\(S\.profile\)/.test(app));
ok('the tilt result shows the last reading before saving the new one', app.indexOf("$('#tiltHelp').textContent += lastTiltLine(S.pelvicTilt)") > 0 && app.indexOf("textContent += lastTiltLine(S.pelvicTilt)") < app.indexOf('S.pelvicTilt = { at: Date.now(), deg: r.deg }'));
ok('shifts: the question is hidden; its element and id remain', /<div class="about-q" hidden><b>Shifts<\/b><div class="ob-pick" id="obShifts"/.test(html));
ok('minutesWanted: no read is left', !/minutesWanted \|\||minutesWanted \?/.test(app));
console.log(fail ? `signup-uses: ${fail} of ${pass + fail} FAILED` : `signup-uses: all ${pass} pass`);
process.exit(fail ? 1 : 0);
