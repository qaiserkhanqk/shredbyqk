// Journey 10 (docs/founder/2026-12-23/acceptance-journeys.md): thyroid disease reported; shedding tracked; poor photos.
// One synthetic member walks the real modules: the health question (js/health-intake.js, read back only through
// js/health-profile.js), supplements (js/supplements.js), the Skin and hair report (js/skin-entry.js), the Hair page
// (js/hair.js), the scalp scanner (js/scalp.js), the comparison guard (js/skin-compare.js) and the "when to see
// someone" list (js/skin-escalation.js). No browser, no network, synthetic pictures only.
// Checks whose name starts with GAP: are things the journey requires that the code does not do today. They fail on purpose.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/journey-10-thyroid-shedding.test.mjs
//      and the same with TZ=Asia/Karachi.
import fs from 'node:fs';
import * as HP from '../js/health-profile.js';
import * as HI from '../js/health-intake.js';
import * as SUP from '../js/supplements.js';
import * as E from '../js/skin-entry.js';
import * as X from '../js/skin-escalation.js';
import * as CMP from '../js/skin-compare.js';
import * as H from '../js/hair.js';
import * as SC from '../js/scalp.js';

let pass = 0, fail = 0, gaps = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; if (!c && /^GAP:/.test(n)) gaps++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got).slice(0, 500)}`}`); };
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const at = (d, h = 10) => new Date(2026, 11, d, h).getTime(); // local time, December 2026
const DAY = 864e5;
const DIGIT_DOSE = /\d[\d,.]*\s*(mg|g|µg|mcg|iu)\b/i;
const CAUSE = /\b(caused by|because of your|due to your|is from your|your thyroid (is|may be|could be|causes?)|thyroid (causes?|is why|explains))\b/i;
const TREND = /\b(more|fewer|less|wider|narrower|about the same|improv\w*|worse\w*|better)\b/i;
const PHONE = /(\+?\d[\d\s-]{6,}\d)|\b(call|dial|helpline|hotline)\b/i;

/* Synthetic scalp pictures (same construction as tests/scalp.test.mjs): scalp-coloured ground, dark strands, a parting. */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
function hairPhoto({ w = 240, h = 240, part = 0.12, strands = 900, hair = [30, 22, 18], scalp = [205, 160, 140], gain = 1, seed = 7 } = {}) {
  const d = new Uint8ClampedArray(w * h * 4), r = rng(seed);
  for (let i = 0; i < w * h; i++) { d[i * 4] = scalp[0]; d[i * 4 + 1] = scalp[1]; d[i * 4 + 2] = scalp[2]; d[i * 4 + 3] = 255; }
  const cx = w / 2, half = part * w / 2;
  for (let k = 0; k < strands; k++) {
    const y = Math.floor(r() * h), side = r() < 0.5 ? -1 : 1, x0 = side < 0 ? cx - half : cx + half, len = 20 + r() * 60, tilt = (r() - 0.5) * 0.4;
    for (let t = 0; t < len; t++) { const x = Math.round(x0 + side * t), yy = Math.round(y + tilt * t); if (x < 0 || x >= w || yy < 0 || yy >= h) break; const i = (yy * w + x) * 4; d[i] = hair[0]; d[i + 1] = hair[1]; d[i + 2] = hair[2]; }
  }
  for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = Math.min(255, d[i + c] * gain);
  return { data: d, w, h };
}
function blur({ data, w, h }, rad = 3) {
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) {
    let s = 0, n = 0; for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; s += data[(yy * w + xx) * 4 + c]; n++; }
    out[(y * w + x) * 4 + c] = s / n;
  }
  return { data: out, w, h };
}

/* ================= 1. She reports thyroid disease (the health question) ================= */
const S = { profile: { age: 34, sex: 'female' } };
ok('before the answer: no condition is read', HP.healthFlagsOf(S).size === 0 && !HP.hasFlag(S, 'thyroid'));
const state = HI.applyAnswer(S, { ids: ['thyroid'] }, at(1));
ok('the health question stores her answer as declared', state === 'declared', state);
ok('thyroid is read back through js/health-profile.js', HP.hasFlag(S, 'thyroid') && HP.conditionOf('thyroid')?.label === 'Thyroid', [...HP.healthFlagsOf(S)]);
ok('"none apply" is not set by a declared condition', S.profile.healthConfirmedNone === false && S.food.supp.confirmedNone === false);
ok('only thyroid was declared (nothing inferred)', [...HP.healthFlagsOf(S)].join() === 'thyroid', [...HP.healthFlagsOf(S)]);

/* ================= 2. No supplement dose anywhere on her path ================= */
const ctx = SUP.contextOf(S), gate = SUP.doseGate(ctx);
ok('the dose gate is closed for a declared condition, naming thyroid', gate?.why === 'condition' && gate.conditions.includes('thyroid'), gate);
ok('the gate sentence carries no number', !/\d/.test(gate.sentence) && !/\d/.test(gate.dose), gate);
const rich = { ...ctx, trainDays: 4, goal: 'muscle', stressHigh: true, sleepPoor: true, loggedDays: 1, fishDays: 0, proteinTarget: 110, proteinAvg: 60, weightKg: 62, sex: 'female', flags: [...ctx.flags, 'lowSun', 'veg'] };
const g = SUP.guide(rich);
ok('the supplement guide lists items but withholds every dose', g.items.length >= 4 && g.items.every(i => i.dose === gate.dose && i.withheld === 'condition' && !DIGIT_DOSE.test(i.dose)), g.items.map(i => [i.id, i.dose]));
ok('the guide says why once, with no number', g.gate === 'condition' && g.gateLine.text === gate.sentence);
ok('ashwagandha is left out for a thyroid condition', !g.items.some(i => i.id === 'ashwagandha') && g.notes.some(n => /Ashwagandha is left out/.test(n)));
const lowD = { id: 'vitd', name: 'Vitamin D', value: 30, unit: 'nmol/L', date: '2026-12-01', at: at(1), band: 'out', side: 'low' };
const cards = SUP.fromBloods([lowD], ctx);
ok('a low vitamin D result gives food only, no supplement dose', cards.length === 1 && cards[0].supplement === null && cards[0].restricted === true && cards[0].food.length > 0 && !DIGIT_DOSE.test(cards[0].line), cards);
ok('the blood card names what she told the app and sends her to a pharmacist or doctor', /thyroid condition/.test(cards[0].line) && /pharmacist or doctor/.test(cards[0].line), cards[0].line);
const chat = SUP.chatGuard('Vitamin D is often low here. The usual amount is 1,000–2,000 IU a day. Never take more than 4,000 IU a day.', gate);
ok('a chat reply loses its dose sentence and keeps the warning', chat.changed && !/1,000–2,000 IU/.test(chat.body) && /Never take more than 4,000 IU/.test(chat.body) && chat.body.includes(gate.sentence), chat.body);
const mine = SUP.check({ name: 'Vitamin D3', dose: '2000 IU' }, ctx);
ok('her own product is saved but its dose is not judged', !!mine && !/\b(fine|within|ok|good|safe)\b/i.test(JSON.stringify(mine)) && /pharmacist or doctor/.test(JSON.stringify(mine)), mine);
// Control: the same adult with nothing declared and "none apply" pressed does get a dose. Proves the checks above can fail.
const freeS = { profile: { age: 34, sex: 'female' } }; HI.applyAnswer(freeS, { none: true }, at(1));
const freeCards = SUP.fromBloods([lowD], SUP.contextOf(freeS));
ok('control: with "none apply" the same result shows a dose', SUP.doseGate(SUP.contextOf(freeS)) === null && DIGIT_DOSE.test(freeCards[0]?.supplement?.dose || ''), freeCards[0]);
// Every other place a thyroid declaration can live withholds the dose too.
const viaMeds = { profile: { age: 34, health: { thyroidMeds: true } } }, viaFood = { profile: { age: 34 }, food: { supp: { flags: ['thyroid'] } } };
ok('thyroid medicine ticked in Home settings: read by the shared profile, dose withheld', HP.hasFlag(viaMeds, 'thyroidMeds') && !!SUP.doseGate(SUP.contextOf(viaMeds)) && SUP.fromBloods([lowD], SUP.contextOf(viaMeds))[0].supplement === null);
ok('thyroid ticked on the Food screen: read by the shared profile, dose withheld', HP.hasFlag(viaFood, 'thyroid') && SUP.doseGate(SUP.contextOf(viaFood))?.why === 'condition');
ok('removing "none apply" by hand cannot open the gate while thyroid is declared', SUP.doseGate({ ...ctx, confirmedNone: true })?.why === 'condition');

/* ================= 3. She reports shedding (Skin and hair entry) ================= */
const before = JSON.stringify(S.profile);
const fu = E.followUpsFor(['shedding', 'thinning']);
ok('shedding and thinning ask one follow-up, once', fu.length === 1 && fu[0].id === 'sudden', fu);
const rep = E.addReport(S, { concerns: ['shedding', 'thinning'], note: 'more in the shower drain', answers: { sudden: false }, at: at(2) });
ok('the report is saved on this phone as her own words', rep.ok && S.skinHair.reports.length === 1 && rep.view.saved === 'Saved on this phone: Shedding, Thinning.' && rep.report.note === 'more in the shower drain');
ok('one next action: her hair page', rep.view.next.id === 'hair' && rep.view.next.go === 'hair');
ok('the evidence limit is shown with it', rep.view.limit === E.EVIDENCE_LIMIT && /not a medical opinion/.test(rep.view.limit));
const repText = JSON.stringify(rep.view);
ok('the saved screen names no cause and does not mention her thyroid', !CAUSE.test(repText) && !/thyroid/i.test(repText), repText);
ok('the saved screen does not reassure', !X.reassures(repText) && !/\b(normal|common|nothing to worry|don.t worry|harmless)\b/i.test(repText), repText);
ok('the saved screen suggests no product and no dose', !DIGIT_DOSE.test(repText) && !/\b(supplement|biotin|iron tablet|minoxidil|shampoo)\b/i.test(repText), repText);
ok('the report holds only what she chose (no condition copied in)', Object.keys(rep.report).sort().join() === 'answers,at,concerns,id,next,note' && !/thyroid/i.test(JSON.stringify(rep.report)));
ok('saving the report did not change her health answers', JSON.stringify(S.profile) === before);
// Refusal / escalation path: a sudden start changes the one action to a doctor, with the fixed line and nothing else.
const sudden = E.addReport(S, { concerns: ['shedding'], answers: { sudden: true }, at: at(2, 11) });
ok('sudden shedding or patches: the one action is a doctor or dermatologist', sudden.view.next.id === 'doctor' && sudden.view.next.go === null && sudden.view.next.text === 'Please show this to a doctor or dermatologist. This app cannot check it.');
ok('the doctor line names no cause, no urgency and no phone number', !CAUSE.test(sudden.view.next.text) && !/\b(urgent|emergency|today|immediately|within \d)\b/i.test(sudden.view.next.text) && !PHONE.test(sudden.view.next.text));
E.removeReport(S, sudden.report.id);

/* ================= 4. "When to see someone": the register is empty, so only the general line may show ================= */
ok('BLOCKED ON A CLINICIAN: the REVIEWED register is empty', Array.isArray(X.REVIEWED) && X.REVIEWED.length === 0, X.REVIEWED);
const list = X.list();
ok('every entry shows the general line and is marked pending', list.length === X.CONCERNS.length && list.every(l => l.text === X.GENERAL_LINE && l.pending === true && l.urgency === null), list);
ok('no entry carries clinician wording or urgency yet', X.CONCERNS.every(c => c.wording === null && c.urgency === null && c.reviewed === null));
ok('sudden hair loss is on the list, with the general line only', X.lineFor('suddenHairLoss')?.text === X.GENERAL_LINE && X.lineFor('suddenHairLoss').pending);
ok('the general and pending lines carry no number, helpline or urgency', [X.GENERAL_LINE, X.PENDING_LINE, ...X.CONCERNS.map(c => c.label)].every(t => !PHONE.test(t) && !/\b(urgent|emergency|immediately)\b/i.test(t)));
ok('the list names no cause and does not reassure', !CAUSE.test(JSON.stringify(list)) && !X.reassures(JSON.stringify(list)));

/* ================= 5. Her hair page: shedding tracked ================= */
const beauty = (S.beauty ||= {}), hair = (beauty.hair ||= { profile: {}, counts: [], photos: [] });
let prof = hair.profile;
prof = H.toggle(prof, 'concerns', 'shedding', at(2)) || prof; prof = H.answer(prof, 'howLong', 'lt3m', at(2)) || prof; prof = H.answer(prof, 'scalp', 'normal', at(2)) || prof; prof = H.answer(prof, 'diet', 'mixed', at(2)) || prof;
hair.profile = prof;
ok('her hair answers are stored', (prof.concerns || []).includes('shedding') && prof.howLong === 'lt3m', prof);
let counts = hair.counts;
for (let w = 0; w < 4; w++) counts = H.logCount(counts, 40 + w * 2, at(2) - (3 - w) * 7 * DAY);
hair.counts = counts;
ok('four weekly comb counts are saved, one per week', counts.length === 4 && new Set(counts.map(c => H.weekKey(c.at))).size === 4, counts);
ok('a second count in the same week replaces the first (no duplicate row)', H.logCount(counts, 44, at(2, 20)).length === 4);
ok('a bad number is refused', H.logCount(counts, -3, at(2)) === null && H.logCount(counts, 'lots', at(2)) === null);
ok('the count note says it is her own trend, not a norm', /your own trend/.test(H.COMB_NOTE));
const plan = H.plan(prof, { region: 'gulf' }), planText = JSON.stringify(plan);
ok('the hair plan has cards for shedding', plan.some(c => c.id === 'supplements') && plan.some(c => c.id === 'ironFood'), plan.map(c => c.id));
ok('no card gives a supplement dose', SUP.doseDisclosures(plan.map(c => `${c.title}. ${c.text} ${c.why}`).join(' ')).length === 0 && !DIGIT_DOSE.test(planText), SUP.doseDisclosures(planText));
ok('the supplements card says test first and sends medicines to a pharmacist or doctor', /Ask your doctor for a test before taking any/.test(plan.find(c => c.id === 'supplements').text) && /pharmacist or doctor, not this app/.test(plan.find(c => c.id === 'supplements').text));
ok('no card names a cause for her shedding', !CAUSE.test(planText), planText.match(CAUSE));
ok('thyroid appears only in the blood-test warning about biotin', plan.filter(c => /thyroid/i.test(JSON.stringify(c))).map(c => c.id).join() === 'biotin');
ok('no card reassures', plan.every(c => !X.reassures(`${c.title} ${c.text} ${c.why}`)), plan.filter(c => X.reassures(`${c.title} ${c.text} ${c.why}`)).map(c => c.id));
ok('no card names a brand or shop link', !/https?:|www\.|\bbuy\b/i.test(planText));
ok('no red flag from these answers; three months of shedding adds one', H.redFlags(prof, counts).length === 0 && H.redFlags({ ...prof, howLong: 'gt3m' }, counts).join() === 'long');
const sp = SC.scalpPlan({ ratings: {}, skin: null }, prof, { region: 'gulf' }), spText = JSON.stringify(sp);
ok('the scalp plan gives no dose and no product from the photo', !DIGIT_DOSE.test(spText) && SUP.doseDisclosures(spText).length === 0);
ok('the scalp plan sends medicines for hair loss to a doctor', sp.doctor.some(d => /only a doctor can say/.test(d)));
// She ticked no recent trigger (no stress, illness, weight loss or medicine change) and has declared thyroid disease.
ok('she ticked no recent trigger', !(prof.recent || []).length);
ok('GAP: with no trigger ticked, the scalp plan does not offer stress as the cause of her shedding', !sp.habits.some(c => /follows stress|stress is a common trigger|once the cause has passed/i.test(`${c.title} ${c.text} ${c.why}`)), sp.habits.filter(c => /cause|trigger|follows stress/i.test(JSON.stringify(c))).map(c => [c.id, c.title, c.text, c.why]));
ok('GAP: the scalp plan does not tell her the shedding often settles by itself', !/often settles/i.test(spText), sp.habits.filter(c => /often settles/i.test(c.text)).map(c => [c.id, c.text]));

/* ================= 6. Photos: a good first photo, then harsh light, motion, a covering ================= */
const scans = [];
const take = ({ id, when, photo, view = 'parting', wash = 2, partSide = 'middle' }) => {
  const q = SC.quality(photo.data, photo.w, photo.h, SC.firstOf(scans, view), { view, tone: 'darker' });
  if (!q.ok) return { saved: false, q, text: (q.issues.find(i => i.stop) || q.issues[0]).text }; // js/scalp-ui.js: poorShot(), "Nothing was saved."
  const rec = SC.record({ id, at: when, view, q, measures: SC.estimate(photo.data, photo.w, photo.h, view, 'darker'), skin: SC.scalpSkin(photo.data, photo.w, photo.h, view, 'darker'), wash, partSide });
  scans.push(rec); return { saved: true, rec, q };
};
const good = hairPhoto();
const first = take({ id: 's1', when: at(2) - 91 * DAY, photo: good });
ok('a sharp, well-lit parting photo is saved', first.saved && scans.length === 1 && first.rec.view === 'parting', first.q?.issues);
ok('the saved record holds numbers and answers only, never the picture', !('photo' in first.rec) && !('image' in first.rec) && !('data' in first.rec) && !/data:image|blob:/.test(JSON.stringify(first.rec)));

const harsh = take({ id: 'sH', when: at(3), photo: hairPhoto({ gain: 4 }) });
ok('harsh light: stopped, the light is named as too bright, nothing saved', !harsh.saved && harsh.q.issues.some(i => i.id === 'bright' && i.stop && /Too bright/.test(i.text)) && harsh.q.issues.some(i => i.stop && i.text === harsh.text) && scans.length === 1, harsh.q.issues);
const moved = take({ id: 'sM', when: at(3, 11), photo: blur(good, 3) });
ok('motion blur: stopped with a plain reason, nothing saved', !moved.saved && moved.q.issues.some(i => i.id === 'blur' && i.stop) && scans.length === 1, moved.q.issues);
const dark = take({ id: 'sD', when: at(3, 12), photo: hairPhoto({ gain: 0.15 }) });
ok('too dark: stopped, nothing saved', !dark.saved && dark.q.issues.some(i => i.id === 'dark' && i.stop) && scans.length === 1);
ok('a phone that is moving is not ready to take the photo', SC.readiness(first.q, SC.CUT.stillMax + 1, 1).ready === false && /still/.test(SC.readiness(first.q, SC.CUT.stillMax + 1, 1).why));
for (const p of [harsh, moved, dark]) ok(`the stop reason does not reassure or show a trend: "${p.text.slice(0, 28)}…"`, !X.reassures(p.text) && !/\b(about the same|fewer|improv\w*|looks? (fine|good|healthy))\b/i.test(p.text), p.text);
ok('a poor capture always gets the fixed line, which says it is not a sign that things are fine', X.resultText({ ok: false }, harsh.text).endsWith(X.inconclusiveLine()) && /not a sign that things are fine/.test(X.inconclusiveLine()));
ok('a reassuring sentence is dropped from a poor capture', X.resultText({ quality: 'poor' }, 'Nothing stands out on your scalp. Hold the phone closer.') === `Hold the phone closer. ${X.inconclusiveLine()}`);
const fb = E.fallbackHTML('sp');
ok('the poor-photo block offers Log manually and Get help beside Retake', />Log manually</.test(fb) && />Get help</.test(fb) && fb.includes('not a sign that things are fine'));
const ui = read('js/scalp-ui.js');
ok('the scalp screen stops a poor photo before saving and says nothing was saved (source check)', /if \(!q\.ok\)[^\n]*return poorShot\(/.test(ui) && /Nothing was saved\./.test(ui) && /\$\{fallbackHTML\('sp'\)\}/.test(ui));

// The comparison the scalp screen runs (js/scalp-ui.js renderCompare): both rules joined; no change rows unless fair.
const routeCompare = (a, b) => { const c = CMP.merge(SC.comparable(a, b), CMP.comparable(CMP.fromScalp(a), CMP.fromScalp(b))); return { ...c, rows: c.ok ? SC.skinChange(a, b) : [] }; };
ok('the scalp screen uses exactly this joined guard (source check)', ui.includes('CMP.merge(SC.comparable(a, b), CMP.comparable(CMP.fromScalp(a), CMP.fromScalp(b)))') && ui.includes('c.ok ? SC.skinChange(a, b) : []'));

/* ---- Success path: a repeat photo, same view, similar light, same lens ---- */
const second = take({ id: 's2', when: at(2), photo: hairPhoto({ seed: 11 }) });
ok('a repeat photo taken the same way is saved', second.saved && scans.length === 2, second.q?.issues);
const lensed = o => ({ ...o, lens: 'back', device: 'phone-a', covering: false, filter: false, wet: false });
const fair = routeCompare(lensed(first.rec), lensed(second.rec));
ok('success: same view, similar light, same lens → may be compared', fair.ok && fair.reasons.length === 0 && fair.sameDay === false && fair.note === '', fair);
ok('the compared pair gives only her own change words, no cause and no grade', fair.rows.every(r => !CAUSE.test(r.text) && !/\d/.test(r.text)) && !/thyroid/i.test(JSON.stringify(fair.rows)), fair.rows);
ok('the change note sends a worry to a dermatologist or doctor, not to a product', /dermatologist or your doctor/.test(SC.CHANGE_NOTE) && !DIGIT_DOSE.test(SC.CHANGE_NOTE));
const sameDay = routeCompare(lensed(second.rec), lensed({ ...second.rec, id: 's2b', at: at(2, 21) }));
ok('a same-day pair carries the note that it checks the photo, not her', sameDay.ok && sameDay.sameDay && sameDay.note === CMP.SAME_DAY_NOTE && /checks the photo, not a change in you/.test(sameDay.note), sameDay);

/* ---- Refusal path: every unfair pair is blocked, with a plain reason and no rows ---- */
const A = lensed(first.rec), B = lensed(second.rec);
const blocked = [
  ['different views (parting against crown)', A, { ...B, view: 'crown' }, null],
  ['wet against dry hair', A, { ...B, wet: true }, CMP.REASONS.wet],
  ['a filter or beauty mode', A, { ...B, filter: true }, CMP.REASONS.filter],
  ['a new phone', A, { ...B, device: 'phone-b' }, CMP.REASONS.device],
  ['front against back camera', A, { ...B, lens: 'front' }, CMP.REASONS.lens],
  ['a scalp covering', A, { ...B, covering: true }, CMP.REASONS.covering],
  ['no recorded light', A, { ...B, light: null }, CMP.REASONS.lightUnknown],
  ['no recorded view', A, { ...B, view: null }, null],
  ['different wash days', A, { ...B, wash: 6 }, null],
];
for (const [name, a, b, reason] of blocked) {
  const c = routeCompare(a, b);
  ok(`blocked: ${name} → no comparison and no change rows`, !c.ok && c.reasons.length >= 1 && c.rows.length === 0 && c.note === '' && (!reason || c.reasons.includes(reason)), c);
}
const g2 = (a, b) => CMP.comparable(a, b);
const shape = (o = {}) => ({ kind: 'scalp', view: 'parting', light: 120, quality: 'ok', lens: 'back', device: 'phone-a', at: at(2), ...o, flags: { harsh: false, motion: false, covering: false, filter: false, wet: false, ...(o.flags || {}) } });
ok('blocked at the guard: harsh light', g2(shape(), shape({ flags: { harsh: true } })).reasons.includes(CMP.REASONS.harsh));
ok('blocked at the guard: motion', g2(shape(), shape({ flags: { motion: true } })).reasons.includes(CMP.REASONS.motion));
ok('blocked at the guard: a low-quality photo', g2(shape(), shape({ quality: 'poor' })).reasons.includes(CMP.REASONS.quality));
ok('blocked at the guard: a face against a scalp', g2(shape(), CMP.fromFace({ id: 1, at: at(2), zones: {}, lightOk: true, quality: 'ok', light: { L: 60, side: 0, warm: 0 } })).reasons.includes(CMP.REASONS.kind));
ok('blocked: one photo only', !routeCompare(A, null).ok && routeCompare(A, null).rows.length === 0);
const cover = routeCompare(A, { ...B, covering: true }), html = CMP.blockedHTML(cover.reasons);
ok('the blocked screen says "These two photos can\'t be compared fairly"', CMP.TITLE === 'These two photos can\'t be compared fairly' && html.includes('These two photos can&#39;t be compared fairly'));
ok('with a plain reason and exactly two buttons: Retake, Pick another', html.includes(CMP.REASONS.covering) && (html.match(/<button/g) || []).length === 2 && />Retake</.test(html) && />Pick another</.test(html) && CMP.ACTIONS.map(a => a.label).join('|') === 'Retake|Pick another');
ok('no trend word, reassurance, cause, product or dose on a blocked pair', [CMP.TITLE, ...Object.values(CMP.REASONS)].every(t => !TREND.test(t.replace(/A better camera is not a change in you\./, '')) && !X.reassures(t) && !CAUSE.test(t) && !DIGIT_DOSE.test(t)), Object.values(CMP.REASONS).filter(t => TREND.test(t)));
ok('the "since your last photo" line is also withheld for an unfair pair (source check)', /prev0 && CMP\.merge\(SC\.comparable\(prev0, now\.scan\), CMP\.comparable\(CMP\.fromScalp\(prev0\), CMP\.fromScalp\(now\.scan\)\)\)\.ok \? prev0 : null/.test(ui));

/* ---- What the saved record actually carries on the real route ---- */
const savedKeys = Object.keys(first.rec);
ok('GAP: a scan saved by js/scalp.js record() carries which camera and which phone, so a new phone or a front/back swap can block', savedKeys.includes('lens') && savedKeys.includes('device'), savedKeys);
const withCover = SC.record({ id: 's3', at: at(4), view: 'parting', q: second.q, measures: {}, skin: null, wash: 2, partSide: 'middle', covering: true, filter: true, wet: true });
const realRoute = routeCompare(first.rec, withCover);
ok('GAP: a scalp covering, filter or wet hair told at capture is kept on the record and blocks the comparison', !realRoute.ok && realRoute.reasons.includes(CMP.REASONS.covering), { ok: realRoute.ok, reasons: realRoute.reasons, unknown: realRoute.unknown });
ok('today those facts are at least listed as not recorded, never called "the same"', CMP.comparable(CMP.fromScalp(first.rec), CMP.fromScalp(second.rec)).unknown.length >= 4);

/* ---- A saved photo whose scalp skin could not be read must not reassure ---- */
for (const why of ['contrast', 'littleScalp', 'skinTone', 'tone', 'none']) {
  const ro = SC.readout('parting', null, { why }, {}, { losing: true });
  ok(`GAP: scalp skin not read (${why}) → the summary under the photo does not reassure`, !X.reassures(ro.summary), ro.summary);
}
ok('GAP: a hairline view, where scalp skin is never read, does not say nothing stands out', !X.reassures(SC.readout('front', null, null, {}).summary), SC.readout('front', null, null, {}).summary);
ok('a photo that could not be read for framing says so and does not reassure', !X.reassures(SC.readout('parting', null, { why: 'framing' }, {}).summary) && /could not be read/.test(SC.readout('parting', null, { why: 'framing' }, {}).summary));
ok('the newest unreadable scan is never replaced by an older reading', SC.skinNow([{ ...first.rec, skin: { flakes: 0, shine: 0, red: 1 } }, { ...second.rec, skin: null, skinWhy: 'contrast' }]).skin === null);

/* ================= 7. Expected writes and forbidden side effects ================= */
beauty.hair.scalp = { scans };
ok('scan records live under this phone\'s own state only', S.beauty.hair.scalp.scans.length === 2 && scans.every(s => s.rv === SC.RULES));
ok('no trend row was written for any blocked pair', !('trend' in S.beauty.hair.scalp) && !('compare' in S.beauty.hair.scalp) && Object.keys(S.beauty.hair.scalp).join() === 'scans');
ok('top-level state holds only what she did', Object.keys(S).sort().join() === 'beauty,food,profile,skinHair', Object.keys(S));
ok('no supplement was added to her list by the app', (S.food.supp.mine || []).length === 0);
ok('her health answers are unchanged by the whole path', JSON.stringify(S.profile) === before);
const src = E.summarySources(S);
ok('a visit summary lists the scans and her report, and still no dose or cause', src.captures.length === 2 && src.concerns.some(c => c.label === 'Shedding') && !DIGIT_DOSE.test(JSON.stringify(src)) && !CAUSE.test(JSON.stringify(src)));
ok('photo modules make no network call and name no coach (source check)', ['js/scalp.js', 'js/hair.js', 'js/skin-compare.js', 'js/skin-escalation.js', 'js/skin-entry.js'].every(f => !/\bfetch\s*\(|XMLHttpRequest|sendBeacon|supabase/i.test(read(f))));
ok('the scalp and hair screens make no network call (source check)', ['js/scalp-ui.js', 'js/hair-ui.js'].every(f => !/\bfetch\s*\(|XMLHttpRequest|sendBeacon/.test(read(f))));

console.log(`\njourney-10-thyroid-shedding: ${pass} passed, ${fail} failed${gaps ? ` (${gaps} marked GAP)` : ''}`);
console.log('Blocked on a clinician: js/skin-escalation.js REVIEWED is empty, so only the general line can show.');
process.exit(fail ? 1 : 0);
