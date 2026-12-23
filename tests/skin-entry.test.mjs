// The Skin and hair entry model (js/skin-entry.js) and the "when to see someone" structure (js/skin-escalation.js).
// Master brief 23 Dec 2026, section 08 B, D and E; journeys 09 and 10. Run: TZ=Asia/Dubai node tests/skin-entry.test.mjs
import fs from 'node:fs';
import * as E from '../js/skin-entry.js';
import * as X from '../js/skin-escalation.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got).slice(0, 400)}`}`); };
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const BANNED = /\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;
const words = s => String(s).trim().split(/\s+/).length;

// --- Four choices, each to a screen that already exists.
ok('four choices with the brief\'s labels', E.CHOICES.map(c => c.label).join('|') === 'Check my skin|Check my hair|My routine|Compare progress');
const html = read('index.html');
ok('each choice opens an existing screen', E.CHOICES.filter(c => c.go).every(c => html.includes(`<section class="screen" id="${c.go}"`)), E.CHOICES.map(c => c.go));
ok('the manual path is named', E.MANUAL_LABEL === 'Log without a photo');
ok('every next action with a route opens an existing screen', Object.values(E.NEXT).filter(n => n.go).every(n => html.includes(`<section class="screen" id="${n.go}"`)));

// --- Concerns: section 08 D, as reports only.
const ids = a => E.CONCERNS[a].map(c => c.id);
ok('face and body skin concerns are all there', ['dryness', 'oiliness', 'combination', 'sensitivity', 'acne', 'spots', 'postAcne', 'pigmentation', 'uneven', 'redness', 'texture', 'lines', 'sun', 'irritation', 'marks', 'body', 'facialHair', 'shaving', 'ingrown'].every(i => ids('skin').includes(i)));
ok('hair and scalp concerns are all there', ['shedding', 'breakage', 'thinning', 'scalpDiscomfort', 'flakes', 'productUse', 'colouring', 'traction', 'heat', 'wash', 'protective'].every(i => ids('hair').includes(i)));
const all = Object.values(E.CONCERNS).flat();
ok('concern ids are unique', new Set(all.map(c => c.id)).size === all.length);
ok('each concern says whether it is felt, seen or done', all.every(c => E.SENSE_WORDS[c.sense]));
ok('no concern carries a measure, score or cause', all.every(c => Object.keys(c).sort().join() === 'ask,id,label,next,sense'));

// --- A follow-up only when it changes the next action.
ok('acne alone: no follow-up question', E.followUpsFor(['acne']).length === 0);
ok('a mark or mole: one follow-up', E.followUpsFor(['marks']).length === 1 && E.followUpsFor(['marks'])[0].id === 'changing');
ok('shedding and thinning share one question (asked once)', E.followUpsFor(['shedding', 'thinning']).length === 1);
ok('every follow-up can change the action', Object.keys(E.FOLLOW_UPS).every(f => { const c = all.find(x => x.ask === f); return c && E.nextAction([c.id], { [f]: true }).id === 'doctor' && E.nextAction([c.id], { [f]: false }).id !== 'doctor'; }));
ok('a yes only ever adds care', E.nextAction(['acne', 'marks'], { changing: true }).id === 'doctor' && E.nextAction(['acne', 'marks'], {}).id === 'routine');
ok('an answer to a question that was not asked changes nothing', E.nextAction(['acne'], { changing: true }).id === 'routine');
ok('exactly one next action', ['id', 'label'].every(k => typeof E.nextAction(['thinning'])[k] === 'string') && E.nextAction(['thinning']).go === 'hair' && E.nextAction(['irregularPeriods']).go === 'cycle');

// --- Saving: the saved result, the evidence limit in one line, one next action.
const S = {};
const NOW = new Date(2026, 11, 23, 10).getTime();
const r = E.addReport(S, { concerns: ['acne', 'thinning', 'irregularPeriods'], note: '  worse this month  ', at: NOW });
ok('journey 09 example saves as one report', r.ok && S.skinHair.reports.length === 1 && r.report.concerns.length === 3 && r.report.note === 'worse this month');
ok('after saving: result, limit, one action', r.view.saved === 'Saved on this phone: Acne, Thinning, Irregular periods.' && r.view.limit === E.EVIDENCE_LIMIT && r.view.next.id === 'routine');
ok('the evidence limit is one sentence-pair of 20 words or fewer each', E.EVIDENCE_LIMIT.split(/(?<=\.)\s/).every(s => words(s) <= 20) && !/\n/.test(E.EVIDENCE_LIMIT));
ok('no photo is needed or stored', !('photo' in r.report) && !('image' in r.report));
ok('nothing is inferred: the report holds only what she chose', Object.keys(r.report).sort().join() === 'answers,at,concerns,id,next,note');
ok('no condition, calorie or supplement change is written anywhere', Object.keys(S).join() === 'skinHair' && Object.keys(S.skinHair).join() === 'reports');
ok('no concern: refused with a plain line', E.addReport(S, { concerns: [], at: NOW }).ok === false && E.addReport(S, { concerns: ['not-a-concern'], at: NOW }).ok === false && S.skinHair.reports.length === 1);
ok('an unanswered follow-up is not stored as no', Object.keys(E.addReport({}, { concerns: ['marks'], at: NOW }).report.answers).length === 0);
const d = E.addReport(S, { concerns: ['marks'], answers: { changing: true }, at: NOW + 1 });
ok('a changing mark: the one action is to see a doctor or dermatologist', d.view.next.id === 'doctor' && d.view.next.go === null && /doctor or dermatologist/.test(d.view.next.text));
ok('a long note is cut', E.addReport({}, { concerns: ['acne'], note: 'x'.repeat(999), at: NOW }).report.note.length === E.LIMITS.note);
ok('newest first', E.reportsOf(S)[0].id === d.report.id);
ok('one report can be deleted', E.removeReport(S, d.report.id) && S.skinHair.reports.length === 1 && !E.removeReport(S, 'nope'));
ok('all reports can be deleted', E.removeAllReports(S) === 1 && S.skinHair.reports.length === 0);

// --- What the camera can and cannot assess; the fallback.
ok('the camera lines exist both ways', E.CAMERA.can.length >= 2 && E.CAMERA.cannot.length >= 4);
ok('the camera cannot name a condition or call a mole safe', E.CAMERA.cannot.some(x => /Name a skin, scalp or hair condition/.test(x)) && E.CAMERA.cannot.some(x => /mole is safe/.test(x)));
ok('fallback line is the exact sentence', E.FALLBACK.line === "I can't assess that from this image");
ok('fallback offers Retake, Log manually, Get help', E.FALLBACK.actions.map(a => a.label).join('|') === 'Retake|Log manually|Get help');
const fb = E.fallbackHTML('sc');
ok('fallback block: the full line and both ways forward, to the entry', fb.includes('can&#39;t assess that from this image') && (fb.match(/data-go="skinhair"/g) || []).length === 2 && />Log manually</.test(fb) && />Get help</.test(fb));

// --- Compare progress goes to the screen that holds the photos.
const chk = (id, o = {}) => ({ id, at: NOW - id * 864e5, zones: {}, lightOk: true, quality: 'ok', ...o });
ok('no photos: nothing to compare yet', E.compareTargets({}).length === 0 && /two photos of the same view/.test(E.COMPARE_NEED));
ok('two usable face checks → the face screen', E.compareTargets({ skinCheck: { checks: [chk(1), chk(2)] } })[0].go === 'skincheck');
ok('a poor check does not count', E.compareTargets({ skinCheck: { checks: [chk(1), chk(2, { quality: 'poor' })] } }).length === 0);
ok('two scalp photos of different views are not a pair', E.compareTargets({ beauty: { hair: { scalp: { scans: [{ view: 'crown' }, { view: 'parting' }] } } } }).length === 0);
ok('two scalp photos of one view → the scalp screen', E.compareTargets({ beauty: { hair: { scalp: { scans: [{ view: 'crown' }, { view: 'crown' }] } } } })[0].go === 'scalp');

// --- Summary sources: photos by id and date only; cycle and condition items are marked.
const src = E.summarySources({ skinCheck: { checks: [chk(1, { photo: true })] }, beauty: { hair: { scalp: { scans: [{ id: 's9', at: NOW, view: 'crown' }] }, photos: [{ id: 'h1', at: NOW, light: 90 }] }, skin: { routine: { products: [{ id: 'p1', name: 'Plain moisturiser', at: NOW, text: 'INGREDIENTS…' }] } } },
  skinHair: { reports: [{ id: 'r1', at: NOW, concerns: ['acne', 'irregularPeriods'], note: 'n' }] }, profile: { conditionRecords: { pmos: { id: 'pmos', wording: 'PCOS', status: 'self-reported', at: NOW }, x: { id: 'x', wording: 'oops', status: 'entered-in-error' } } } });
ok('captures carry id, date, view and no picture', src.captures.length === 3 && src.captures.every(c => !('blob' in c) && !('url' in c) && Number.isFinite(c.at)));
ok('a period concern is a cycle item; a skin concern is not', src.symptoms.find(s => s.text === 'Irregular periods')?.source === 'cycle' && src.concerns.length === 1 && src.concerns[0].label === 'Acne');
ok('the condition record keeps her own words and is marked', src.reports.length === 1 && src.reports[0].source === 'condition' && /^PCOS \(/.test(src.reports[0].text));
ok('product ingredient text is not copied', src.products[0].name === 'Plain moisturiser' && !('text' in src.products[0]));

// --- When to see someone: structure only, plus the one cautious rule.
ok('six concerns, in the brief\'s order', X.CONCERNS.map(c => c.id).join() === 'lesion,bleeding,suddenHairLoss,painOrFastChange,reaction,severeMenstrual');
ok('wording, urgency and reviewed are all empty', X.CONCERNS.every(c => c.wording === null && c.urgency === null && c.reviewed === null && c.label));
ok('the register is empty', X.REVIEWED.length === 0 && X.list().every(l => l.pending && l.urgency === null && l.text === X.GENERAL_LINE));
ok('no phone numbers anywhere in the list', !/\d{3,}/.test(JSON.stringify(X.list()) + X.GENERAL_LINE + X.inconclusiveLine()));
ok('the inconclusive line is the exact sentence', X.inconclusiveLine() === "I can't assess that from this image. This is not a sign that things are fine. If you are worried, see a doctor or dermatologist.");
for (const c of [{ ok: false }, { inconclusive: true }, { quality: 'poor' }, { quality: 'low' }, null]) {
  const t = X.resultText(c, 'In short: nothing stands out on your scalp skin in this photo. Your plan keeps your scalp and hair in good shape. Retake it closer.');
  ok(`a poor or unread photo never reassures (${JSON.stringify(c)})`, !X.reassures(t.replace(X.inconclusiveLine(), '')) && t.endsWith(X.inconclusiveLine()) && /Retake it closer/.test(t), t);
}
ok('a poor photo with no text still gets the line', X.resultText({ ok: false }) === X.inconclusiveLine());
ok('a readable photo keeps its own text', X.resultText({ ok: true, quality: 'ok' }, 'Shine: a little.') === 'Shine: a little.');
ok('the line itself does not reassure', !X.reassures(X.inconclusiveLine()) && /not a sign that things are fine/.test(X.inconclusiveLine()));

// --- App text: banned words, short sentences.
const text = [E.TITLE, E.PRIVATE_LINE, E.MANUAL_LABEL, E.EVIDENCE_LIMIT, E.COMPARE_NEED, ...E.CHOICES.flatMap(c => [c.label, c.sub]), ...all.map(c => c.label), ...Object.values(E.FOLLOW_UPS), ...Object.values(E.NEXT).flatMap(n => [n.label, n.text || '']),
  ...E.CAMERA.can, ...E.CAMERA.cannot, E.FALLBACK.full, ...X.CONCERNS.map(c => c.label), X.GENERAL_LINE, X.PENDING_LINE];
ok('no banned word in any line', !text.some(t => BANNED.test(t)), text.filter(t => BANNED.test(t)));
ok('every sentence is 20 words or fewer', text.flatMap(t => t.split(/(?<=[.?!])\s+/)).every(s => words(s) <= 20), text.flatMap(t => t.split(/(?<=[.?!])\s+/)).filter(s => words(s) > 20));
ok('the screen file has no banned word in its strings', !BANNED.test(read('js/skin-entry-ui.js').replace(/\/\/.*$/gm, '')), (read('js/skin-entry-ui.js').replace(/\/\/.*$/gm, '').match(BANNED) || [])[0]);

// --- Telling the cycle diary (QK 23 Dec 2026): an offer, one answer, her account only.
{
  const U = await import('../js/cycle/setup-ui.js');
  ok('the offer is for "Irregular periods" only', E.tellsCycle(['acne', 'irregularPeriods']) && !E.tellsCycle(['acne', 'thinning']) && !E.tellsCycle([]) && !E.tellsCycle());
  ok('it passes on one answer: irregular', JSON.stringify(E.CYCLE_TELL.setup) === '{"regularity":"irregular"}');
  ok('the offer says permission comes first and names no cause', /asks your permission first/.test(E.CYCLE_TELL.body) && !/PCOS|PMOS|thyroid|hormon/i.test(E.CYCLE_TELL.title + E.CYCLE_TELL.body));
  U.holdPending({ contraception: 'none' }, 'u1'); U.holdAlso({ regularity: 'irregular' }, 'u1');
  ok('her answer is added to what sign-up already holds for her', JSON.stringify(U.takePending('u1')) === '{"contraception":"none","regularity":"irregular"}');
  ok('held once: a second read is empty', U.takePending('u1') === null);
  U.holdPending({ contraception: 'pill' }, 'u1'); U.holdAlso({ regularity: 'irregular' }, 'u2');
  ok('another account never inherits the first one\'s answers', JSON.stringify(U.takePending('u2')) === '{"regularity":"irregular"}' && U.takePending('u1') === null);
  U.holdAlso({ regularity: 'irregular' }, null);
  ok('no owner: nothing is held', U.takePending(null) === null && U.takePending('u1') === null);
  ok('the offer lines are 20 words or fewer and carry no banned word', [E.CYCLE_TELL.title, E.CYCLE_TELL.body, E.CYCLE_TELL.done].flatMap(t => t.split(/(?<=[.?!])\s+/)).every(s => words(s) <= 20) && !BANNED.test(Object.values(E.CYCLE_TELL).filter(v => typeof v === 'string').join(' ')));
}

console.log(fail ? `skin-entry: ${fail} of ${pass + fail} FAILED` : `skin-entry: all ${pass} pass`);
process.exit(fail ? 1 : 0);
