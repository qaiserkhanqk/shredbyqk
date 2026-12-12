// The first proof from QK's brief (12 Dec 2026): two invented clients with the same lab-flagged low ferritin.
// Client A reported tiredness, heavier periods and hair shedding. Client B reported nothing.
// Shows: why their summaries differ, why neither gets an acne alert, what changes when the lab value is corrected,
// and the same event in the private timeline, the client's Today card and the coach's authorised view.
// Run: node tests/ferritin-two-clients.test.mjs
import * as C from '../js/connections.js';
import * as BP from '../js/bloodsplan.js';
import * as B from '../js/bloods.js';

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${got !== undefined ? ` — ${JSON.stringify(got).slice(0, 300)}` : ''}`); } else console.log(`ok   ${name}`); };
const DAY = 864e5, NOW = Date.UTC(2026, 11, 10, 9);
const unit = B.marker('ferritin').units[0];
const client = () => ({ profile: { sex: 'female' }, longevity: { bloods: [{ id: 'ferritin', si: 18, unit, lo: 30, hi: 400, at: NOW - 3 * DAY }] } });

const A = client(), Bc = client();
C.report(A, 'tired', true, NOW - 10 * DAY); C.report(A, 'heavy', true, NOW - 9 * DAY); C.report(A, 'shedding', true, NOW - 8 * DAY);
BP.update(A, NOW); BP.update(Bc, NOW);
const fa = C.ferritin(A, NOW), fb = C.ferritin(Bc, NOW);

/* ---------- Same result, different summaries ---------- */
ok('both: the same ferritin is flagged below the lab range', fa.flagged && fb.flagged);
ok('A: links come only from what A reported (lab flag, periods, tiredness, shedding)', fa.links.map(l => l.id).join() === 'ferritin.lowFlag,ferritin.heavyPeriods,ferritin.tired,ferritin.shedding', fa.links.map(l => l.id));
ok('B: only the lab flag (nothing invented)', fb.links.map(l => l.id).join() === 'ferritin.lowFlag', fb.links.map(l => l.id));
ok('A: one invitation naming what A mentioned', /You also mentioned tiredness, hair shedding and heavier periods\. Would you like a short summary/.test(fa.invitation), fa.invitation);
ok('B: no invitation built on symptoms', fb.invitation === null);
ok('B: Today says "ask your doctor" and that training does not change', /Worth asking your doctor/.test(fb.todayCard) && /Nothing in your training changes/.test(fb.todayCard), fb.todayCard);
ok('A: can choose a lighter day; B is not offered one', fa.choices.some(c => c.id === 'lighter') && !fb.choices.some(c => c.id === 'lighter'));
const sa = C.summaryDraft(A, NOW), sb = C.summaryDraft(Bc, NOW);
ok('A\'s summary lists what A noticed, with dates, and a periods question', /What I have noticed/.test(sa) && /Heavier periods \(noted/.test(sa) && /Could heavier periods be part of this\?/.test(sa), sa);
ok('B\'s summary has the result and questions, no "noticed" section', /Ferritin/.test(sb) && !/What I have noticed/.test(sb) && !/periods/.test(sb), sb);
ok('both summaries say "Not a diagnosis"', /Not a diagnosis/.test(sa) && /Not a diagnosis/.test(sb));

/* ---------- Training: nothing changes unless the person chooses ---------- */
ok('neither gets an automatic lighter day or diet change', ![A, Bc].some(S => S.bloodPlan.changes['ferritin:lighterDay'] || S.bloodPlan.changes['ferritin:ironFoods']));
ok('B cannot be given a lighter day (feels well)', C.chooseLighter(Bc, true, NOW) === false && !Bc.bloodPlan.changes['ferritin:lighterDay']);
ok('A chooses a lighter day: it is added, marked as chosen', C.chooseLighter(A, true, NOW) && A.bloodPlan.changes['ferritin:lighterDay']?.chosen === true);

/* ---------- No acne alert, no mood link, for either ---------- */
for (const [who, f] of [['A', fa], ['B', fb]]) {
  ok(`${who}: acne is excluded, with the reason`, f.excluded.some(x => x.id === 'ferritin.acne' && /no reliable evidence/i.test(x.why)) && !f.links.some(l => /acne/.test(l.id)));
  ok(`${who}: ferritin is not used to explain mood or mental health`, f.excluded.some(x => x.id === 'ferritin.mood') && !JSON.stringify(f.links).match(/mood|mental/i));
}
ok('the register keeps acne as "insufficient evidence" and mood as "do nothing"', C.REGISTER.find(r => r.id === 'ferritin.acne').action === 'insufficient evidence' && C.REGISTER.find(r => r.id === 'ferritin.mood').action === 'do nothing');

/* ---------- The same event in three views ---------- */
ok('private timeline (A): the result and each report, in date order', fa.timeline.length === 4 && fa.timeline.every((x, i, a) => !i || a[i - 1].at <= x.at) && /Ferritin .*below the range/.test(fa.timeline[3].what), fa.timeline);
ok('Today (A) is the invitation', fa.todayCard === fa.invitation);
const coachA = JSON.stringify(BP.forSync(A)), coachB = JSON.stringify(BP.forSync(Bc));
ok('coach view: sees the ferritin result for both', /ferritin/i.test(coachA) && /ferritin/i.test(coachB));
const onlyA = JSON.parse(coachA).changes.filter(c => !JSON.parse(coachB).changes.some(d => d.key === c.key));
ok('coach view (A): the only extra is the lighter day A chose, without why A felt the need', onlyA.length === 1 && onlyA[0].key === 'ferritin:lighterDay' && !/tired|period|shedding|hair/i.test(JSON.stringify(onlyA)), onlyA);
ok('coach view: no reports in either copy', !/shedding|heavier periods|reported|noticed/i.test(coachA + coachB));
ok('coach view: A and B differ only by A\'s chosen change', JSON.parse(coachA).results.length === JSON.parse(coachB).results.length);

/* ---------- Correcting the report ---------- */
C.report(A, 'heavy', false, NOW);
const fa2 = C.ferritin(A, NOW);
ok('A unticks heavier periods: that link and its summary line go at once', !fa2.links.some(l => l.id === 'ferritin.heavyPeriods') && !/periods/i.test(C.summaryDraft(A, NOW)));
C.report(A, 'heavy', true, NOW); A.profile.cycleLinks = false;
ok('A switches cycle links off: the periods link is removed', !C.ferritin(A, NOW).links.some(l => l.id === 'ferritin.heavyPeriods'));
A.profile.cycleLinks = true;

/* ---------- Correcting the lab value ---------- */
A.longevity.bloods[0].si = 80; BP.update(A, NOW + DAY);
const fa3 = C.ferritin(A, NOW + DAY);
ok('lab value corrected to 80: no longer flagged, no links, no invitation', !fa3.flagged && !fa3.links.length && !fa3.invitation && !fa3.todayCard);
ok('…the summary is gone', C.summaryDraft(A, NOW + DAY) === null);
ok('…and a lighter day can no longer be chosen on it', C.chooseLighter(A, true, NOW + DAY) === false);
ok('…the reports themselves stay (they are A\'s, not the lab\'s)', !!C.reported(A).tired);

// Who it is for (compliance review, 2026-12-12): adults only, not in pregnancy; and "your report flags" only when it did.
{ const minor = client(); minor.profile.age = 16; const preg = client(); preg.profile.pregnant = true; const bf = client(); bf.profile.healthFlags = ['Breastfeeding'];
  ok('under 18: no connections card, links, food ideas or lighter-day offer', C.ferritin(minor, NOW) === null);
  ok('pregnant or breastfeeding: the same', C.ferritin(preg, NOW) === null && C.ferritin(bf, NOW) === null);
  const lab = C.ferritin(client(), NOW), typ = client(); delete typ.longevity.bloods[0].lo; delete typ.longevity.bloods[0].hi; const t = C.ferritin(typ, NOW);
  ok('a lab range on the report: "Your report flags low ferritin"', /^Your report flags low ferritin\./.test(lab.todayCard));
  ok('no lab range: says "typical range", never "your report flags"', !t?.flagged || (/below the typical range/.test(t.todayCard) && !/report flags/.test(t.todayCard)), t?.todayCard);
  ok('food ideas do not suggest liver', !C.FOOD_IDEAS.some(x => /kaleji|liver/i.test(x))); }

console.log(fails ? `ferritin-two-clients: ${fails} of ${n} FAILED` : `ferritin-two-clients: all ${n} pass`);
process.exit(fails ? 1 : 0);
