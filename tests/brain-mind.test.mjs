// Mind tools: worry time (park now, review in a 15-minute slot) and the 1-minute grounding exercise.
// Run: node tests/brain-mind.test.mjs
import { readFileSync } from 'node:fs';
import * as M from '../js/mind.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const DAY = 864e5, at = (h, m = 0, d = 29) => new Date(2026, 10, d, h, m).getTime();

// Parking
{
  let w = M.parkWorry(undefined, '  The rent   is due  ', at(9));
  check('park: first worry creates the list with the default 18:00 slot', w.items.length === 1 && w.slot === '18:00' && w.items[0].text === 'The rent is due' && !w.items[0].done);
  check('park: empty text is ignored', M.parkWorry(w, '   ', at(9)).items.length === 1 && M.parkWorry(w, null, at(9)).items.length === 1);
  check('park: long text is cut to 240 characters', M.parkWorry(w, 'x'.repeat(999), at(9)).items[1].text.length === 240);
  const before = JSON.stringify(w); M.parkWorry(w, 'another', at(10));
  check('park: does not change the list passed in', JSON.stringify(w) === before);
  w = M.parkWorry(w, 'Exam on Monday', at(10));
  check('park: each worry has its own id', new Set(w.items.map(x => x.id)).size === 2);
  let big = undefined; for (let i = 0; i < 45; i++) big = M.parkWorry(big, `worry ${i}`, at(9) + i);
  check('park: at most 40 open worries, the oldest drop off', M.openWorries(big).length === 40 && big.items[0].text === 'worry 5');
}

// The slot and where things stand
{
  check('slot: today at the chosen time', new Date(M.slotAt('18:30', at(9))).getHours() === 18 && new Date(M.slotAt('18:30', at(9))).getMinutes() === 30 && new Date(M.slotAt('18:30', at(9))).getDate() === 29);
  check('slot: a bad value falls back to 18:00', M.setWorrySlot({}, '25:99').slot === '18:00' && M.setWorrySlot({}, '').slot === '18:00' && M.setWorrySlot({}, '07:15').slot === '07:15');
  check('worry time is 15 minutes', M.WORRY.minutes === 15 && M.worryState({}, at(9)).minutes === 15);
  check('state: nothing parked → empty', M.worryState(undefined, at(9)).phase === 'empty' && M.worryState({}, at(20)).phase === 'empty');
  let w = M.parkWorry(M.parkWorry(undefined, 'Rent', at(9)), 'Exam', at(10));
  check('state: parked before the slot → waits', M.worryState(w, at(12)).phase === 'parked' && M.worryState(w, at(12)).open === 2);
  check('state: at the slot → due', M.worryState(w, at(18)).phase === 'due' && M.worryState(w, at(17, 59)).phase === 'parked');
  check('state: moving the slot changes when it is due', M.worryState(M.setWorrySlot(w, '11:00'), at(12)).phase === 'due');

  // Worry time itself
  const [rent, exam] = w.items.map(x => x.id);
  w = M.resolveWorry(w, rent, 'step', '  Pay it on the 1st  ', at(18, 2));
  check('review: "one next step" closes the worry and keeps the step', M.openWorries(w).length === 1 && w.items[0].done && w.items[0].how === 'step' && w.items[0].step === 'Pay it on the 1st');
  const kept = M.resolveWorry(w, exam, 'keep', '', at(18, 5));
  check('review: "keep for tomorrow" leaves it open', M.openWorries(kept).length === 1 && kept.items[1].kept === 1);
  const let_ = M.resolveWorry(w, exam, 'letgo', 'ignored', at(18, 5));
  check('review: "let it go" closes it with no step', M.openWorries(let_).length === 0 && let_.items[1].how === 'letgo' && let_.items[1].step === '');
  check('review: an unknown id changes nothing', JSON.stringify(M.resolveWorry(w, 'nope', 'letgo')) === JSON.stringify({ ...w }));
  const done = M.finishWorryTime(kept, at(18, 15));
  check('after worry time: done for today, what is left waits', M.worryState(done, at(19)).phase === 'done' && M.worryState(done, at(19)).open === 1);
  check('next day at the slot: due again', M.worryState(done, at(18, 0, 30)).phase === 'due' && M.worryState(done, at(9, 0, 30)).phase === 'parked');
  const all = M.finishWorryTime(let_, at(18, 15));
  check('everything dealt with → done today, empty tomorrow', M.worryState(all, at(19)).phase === 'done' && M.worryState(all, at(9, 0, 30)).phase === 'empty');
  check('steps written this week are listed, newest first', M.worrySteps(done, at(19)).length === 1 && M.worrySteps(done, at(19))[0].step === 'Pay it on the 1st' && M.worrySteps(done, at(19) + 8 * DAY).length === 0);
  check('finished worries are dropped after 30 days; open ones are kept', M.finishWorryTime(done, at(19) + 31 * DAY).items.length === 1 && !M.finishWorryTime(done, at(19) + 31 * DAY).items[0].done);
}

// Grounding
{
  const g = M.GROUNDING;
  check('grounding: 5-4-3-2-1 over one minute', g.seconds === 60 && g.steps.map(s => s.n).join('') === '54321' && M.groundingStepMs() === 12000);
  check('grounding: see, feel, hear, smell, taste', g.steps.map(s => s.sense).join() === 'see,feel,hear,smell,taste' && g.steps.every(s => s.text.includes(String(s.n))));
}

// Wording: small effect for worry time, no outcome claim for grounding, nothing clinical
{
  const ui = readFileSync(new URL('../js/brainui.js', import.meta.url), 'utf8'), mind = readFileSync(new URL('../js/mind.js', import.meta.url), 'utf8');
  check('worry time says "may help", and that the effect is small', /may help people spend less time worrying\. The effect is small/.test(ui));
  check('worry time says it is not treatment and points to a person', /self-help skill, not treatment/.test(ui) && /talk to a doctor or someone you trust/.test(ui));
  check('grounding makes no outcome claim', /we make no claim about what it does/.test(ui));
  const text = ui.slice(ui.indexOf('Mind tools: worry time')) + mind.slice(mind.indexOf('Worry time and grounding'));
  const bad = [/\btreats?\b/i, /\bcures?\b/i, /\bheals?\b/i, /\bprevents?\b/i, /PHQ|GAD-7/i, /depress/i, /reduces anxiety/i, /therap/i].filter(r => r.test(text));
  check('mind tools: no treat/cure/heal/prevent wording, no screening, no depression or therapy framing', !bad.length, bad.join(' '));
  check('the existing mind check still works', typeof M.mindDue === 'function' && M.reply('good', {}, at(9)).title === 'Glad to hear it');
}

if (fails) { console.log(`\n${fails} failed`); process.exit(1); }
console.log('\nbrain-mind: all passed');
