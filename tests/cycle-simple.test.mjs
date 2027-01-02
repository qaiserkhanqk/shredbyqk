// QK, 1 Jan 2027: the short Cycle page, its ring, and the menstrual cycle row on Home.
import assert from 'node:assert'; import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'); let n = 0; const ok = (w, c) => { assert.ok(c, w); n++; };
const { dial, dialHTML, homeRow, homeRowHTML, DIAL_NOTE } = await import('../js/cycle/dial.js');
const { addDays } = await import('../js/cycle/dates.js');
const start = '2026-12-24', f = { status: 'shown', past: [], current: { start, length: 28, likely: { from: '2027-01-02', to: '2027-01-07' }, possible: { from: '2026-12-31', to: '2027-01-10' } } };
const est = { rangeStart: '2027-01-18', rangeEnd: '2027-01-24' }, at = (d, o = {}) => dial(f, { period: 5, today: addDays(start, d - 1), est, ...o });
ok('nothing is drawn without an estimate', dial({ status: 'vary', current: null }, { today: start }) === null && dialHTML(null) === '');
ok('day 9 is day 9', at(9).day === 9); ok('a possibly fertile day says so', at(9).word === 'Possibly fertile');
for (let d = 1; d <= 27; d++) { const day = addDays(start, d - 1), x = at(d); if (day >= f.current.possible.from && day <= f.current.possible.to) ok(`day ${d}: never "before" or "after" inside the possible days`, !/Before|After/.test(x.word)); }
ok('bleeding says period', at(2, { bleeding: true }).word === 'Period');
ok('the four parts close the ring', Math.abs(at(9).parts.at(-1).to - 360) < .01 && at(9).parts[0].from === 0);
ok('a late period has no next date', at(9, { est: { ...est, overdue: true } }).next === null);
ok('the ring says any day can be fertile', dialHTML(at(9)).includes(DIAL_NOTE) && /fertile/.test(DIAL_NOTE));
ok('the picture is described for a screen reader', /role="img" aria-label="Day 9, estimated\./.test(dialHTML(at(9))));
// Home
const x = { short: { day: 9, length: 28, text: 'Next period 18 to 24 Jan' } };
ok('Home: day and next period', /Menstrual cycle/.test(homeRowHTML(homeRow(x))) && /18 to 24 Jan/.test(homeRowHTML(homeRow(x))));
ok('Home: details hidden means no day and no date', !/9|Jan/.test(homeRowHTML(homeRow(x, { state: 'off' })).replace(/<svg.*?<\/svg>/g, '')));
ok('Home: not started yet says Start', homeRow(null, { state: 'start' }).text === 'Start');
const app = read('js/app.js'), ui = read('js/cycle/ui.js'), css = read('css/styles.css');
ok('Home: only women it is offered to, or who track; a hidden Cycle stays hidden', /cycleHomeCard\(S[^\n]*cycleOffered\(S\) \? 'start' : null/.test(app));
const { cycleOffered } = await import('../js/cycle/visibility.js');
ok('not offered to a man, a minor or when hidden', !cycleOffered({ profile: { gender: 'man', age: 30 } }) && !cycleOffered({ profile: { gender: 'woman', age: 16 } }) && !cycleOffered({ profile: { gender: 'woman', age: 30 }, prefs: { cycleHidden: true } }));
ok('Home never names fertile days', !/fertile/i.test(ui.slice(ui.indexOf('const short = count'), ui.indexOf('const short = count') + 400)));
// Shorter never hides a warning
const P = read('js/cycle/plain.js'); for (const id of ['cyLearn_doctor', 'cyComfortFlags', 'cyDoctor', 'cyOverdueNext', 'cyImpactSupport', 'cy-banner', 'cyConsent', 'cyFertileNote']) ok(`${id} is never on the hide list`, !P.slice(0, P.indexOf('const hide')).includes(id));
ok('comfort and its doctor list stay on the front', ui.indexOf('short && f.comfortSuggestions') < ui.indexOf("rest('cyRest'"));
ok('the contraception line stands on the consent page too, in both layouts (1 Jan 2027)', /return `\$\{banner\(\)[^}]*\}\$\{simple\(\) \? '' : hello\}<div class="card stack" id="cyConsent">/.test(read('js/cycle/ui.js')));
ok('the banner is never hidden by the style sheet outside the logging page', !/\.cy-banner[^{]*\{[^}]*display: none/.test(css));
console.log(`cycle-simple: ${n} passed`);
