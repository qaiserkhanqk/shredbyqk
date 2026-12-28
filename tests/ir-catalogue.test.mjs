// Injury & Recovery brief §06 and §05 E (25 Dec 2026, care helper): the 200 proposed routes, the reading index, the
// blank clinical record and the validator (js/ir-routes-data.js, js/ir-catalogue.js).
// Run: TZ=Asia/Dubai node tests/ir-catalogue.test.mjs   (and again with TZ=Asia/Karachi)
import fs from 'fs';
import * as K from '../js/ir-catalogue.js';
import { COND, CONDITIONS } from '../js/rehab.js';
import { LIB } from '../js/library.js';
import { LAUNCH_FLAGS } from '../js/launch-flags.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 700) : ''}`); };
const NOW = new Date(2026, 11, 25, 10, 0, 0).getTime(), DAY = 864e5;
const { ROUTES, READING } = K;

// ---------- the data ----------
ok('200 routes, QKR-001 to QKR-200, in order, no gaps or repeats', ROUTES.length === 200 && ROUTES.every((r, i) => r.id === 'QKR-' + String(i + 1).padStart(3, '0')));
ok('every route is disabled and unsigned', ROUTES.every(r => r.enabled === false && r.signOff === null));
ok('every route has a topic, one of the five service types, and reading ids', ROUTES.every(r => r.topic.length > 3 && K.ROUTE_TYPES.includes(r.type) && r.reading.length > 0 && Array.isArray(r.legacy)));
ok('80 readings, 01 to 80, each with a topic, a source and an https link', READING.length === 80 && READING.every((b, i) => b.id === String(i + 1).padStart(2, '0') && b.topic && b.source && /^https:\/\//.test(b.url)));
ok('every reading id a route points to exists', ROUTES.every(r => r.reading.every(id => READING.some(b => b.id === id))));
ok('no reading is marked as checked for QK\'s use (nobody has recorded that)', READING.every(b => b.checked === null && b.reviewer === null));
ok('every adjacent programme id a route names is a real programme in this build', ROUTES.every(r => r.legacy.every(id => !!COND[id])), ROUTES.flatMap(r => r.legacy).filter(id => !COND[id]));
ok('the list cannot be edited in place', Object.isFrozen(ROUTES) && Object.isFrozen(ROUTES[0]) && (() => { try { ROUTES[0].enabled = true; } catch { /* strict mode throws */ } return ROUTES[0].enabled === false; })());
// The shipped list matches the brief when the brief file is on this machine (it is not part of the repo).
const brief = '/Users/qaiserkhan/shredbyqk-briefs/brief-injury-recovery.md';
if (fs.existsSync(brief)) {
  const lines = fs.readFileSync(brief, 'utf8').split('\n').map(l => /^(QKR-\d{3}) \| (.+?) \| (.+?) \| (.+?) \| (.+)$/.exec(l)).filter(Boolean);
  ok('topics and service types match the brief word for word', lines.length === 200 && lines.every((m, i) => ROUTES[i].id === m[1] && ROUTES[i].topic === m[2] && ROUTES[i].type === m[3] && ROUTES[i].legacy.join(',') === (m[4].trim() === '–' ? '' : m[4].trim().replace(/\s+/g, ''))), lines.length);
} else console.log('     (the brief file is not on this machine: the word-for-word comparison was skipped)');

// ---------- coverage, counted from the data ----------
const cov = K.coverage();
ok('coverage: 200 routes, none enabled, none clinician-reviewed, all deferred', cov.routes === 200 && cov.enabled === 0 && cov.clinicianReviewed === 0 && cov.deferred === 200 && cov.readingsChecked === 0);
ok('coverage: the five types add up', Object.values(cov.byType).reduce((a, b) => a + b, 0) === 200 && cov.safetyRoute === cov.byType.urgent + cov.byType.emergency && cov.assessmentOnly === 200 - cov.safetyRoute);
ok('coverage: routes beside existing code plus routes with none add up', cov.adjacentCode + cov.noAdjacentCode === 200 && cov.missingLegacyIds.length === 0);
console.log('     coverage: ' + JSON.stringify({ byType: cov.byType, adjacentCode: cov.adjacentCode, noAdjacentCode: cov.noAdjacentCode, safetyRoute: cov.safetyRoute, assessmentOnly: cov.assessmentOnly, programmesUsed: cov.programmesUsed, programmesInApp: cov.programmesInApp }));

// ---------- where a route goes today ----------
ok('every urgent or emergency route goes to the safety route, never to a programme', ROUTES.filter(r => r.type === 'urgent' || r.type === 'emergency').every(r => { const x = K.resolve(r.id); return x.target === 'safety' && x.level === r.type && x.adjacent.length === 0; }));
ok('every other route is assessment only while it is not activated', ROUTES.filter(r => r.type !== 'urgent' && r.type !== 'emergency').every(r => { const x = K.resolve(r.id); return x.target === 'assessment' && x.why === 'not-activated'; }));
ok('resolve never returns a programme to start', ROUTES.every(r => !('cond' in K.resolve(r.id)) && !('programme' in K.resolve(r.id)) && ['safety', 'assessment'].includes(K.resolve(r.id).target)));
ok('an unknown route id is the unknown-presentation route: assessment', (x => x.route === 'QKR-200' && x.target === 'assessment' && x.why === 'unknown-route')(K.resolve('QKR-999')));

// ---------- search never chooses care ----------
ok('nothing matched → assessment under QKR-200, no nearest keyword', (x => x.route === 'QKR-200' && x.target === 'assessment' && x.why === 'no-match' && x.matches.length === 0)(K.routeFor('my elbow feels like purple static')) || K.searchRoutes('purple static').length === 0);
ok('made-up words match nothing', K.searchRoutes('zzzqqq').length === 0 && K.routeFor('zzzqqq').target === 'assessment' && K.routeFor('').why === 'no-match');
ok('a bare body-part word never sends anyone to an emergency screen or a programme', ['knee', 'back', 'shoulder', 'ankle', 'hip'].every(w => { const x = K.routeFor(w); return x.target === 'assessment' && x.route === 'QKR-200' && x.why === 'several-matches'; }));
ok('when urgent topics are among the matches the caller is told to ask the safety questions first', K.routeFor('knee').safetyAmong === true);
ok('search needs every word, whole words only', K.searchRoutes('concussion').map(r => r.id).join() === 'QKR-026,QKR-027' && K.searchRoutes('concuss').length === 0);
ok('search lists urgent and emergency topics first', (h => h.length > 1 && h.findIndex(r => r.type === 'supported self-care' || r.type === 'review first' || r.type === 'clinician protocol') > h.findIndex(r => r.type === 'emergency' || r.type === 'urgent'))(K.searchRoutes('knee', { limit: 50 })));
ok('one exact topic → that route, still assessment only', (x => x.route === 'QKR-200' || x.target === 'assessment')(K.routeFor('Recent uncomplicated low back pain')) && K.routeFor('Recent uncomplicated low back pain').matches.includes('QKR-001'));
ok('one urgent topic matched alone → the safety route', (x => x.target === 'safety' && x.route === 'QKR-026')(K.routeFor('suspected sport concussion')));
// Roman Urdu
ok('Roman Urdu body words find the same routes as English', K.searchRoutes('ghutna').length === K.searchRoutes('knee').length && K.searchRoutes('kamar').length === K.searchRoutes('back').length && K.expandQuery('Ghutnay ka dard') === 'knee ka pain');
ok('Roman Urdu search still only ever answers safety or assessment', ['ghutna dard', 'kamar dard', 'kandha', 'takhna moch'].every(q => ['safety', 'assessment'].includes(K.routeFor(q).target)) && K.routeFor('ghutna dard').target === 'assessment');
ok('the Roman Urdu list holds body parts and everyday words only: no warning sign is translated', Object.values(K.ROMAN_URDU).every(v => /^(back|back pain|neck|shoulder|elbow|wrist|hand|finger|thumb|hip|knee|thigh|calf|ankle|foot|heel|pain|sprain|swelling)$/.test(v)));

// ---------- the blank record and the validator ----------
const blank = K.draftTemplate();
ok('the blank record is the brief\'s: version 0.1, disabled, DRAFT, with its warning', blank.templateVersion === '0.1' && blank.enabled === false && blank.reviewState === 'DRAFT' && /No permissions or live treatment can be inferred/.test(blank.warning) && blank.phases[0].clinicalClearanceRequired === true);
ok('each call gives a fresh copy', (a => { a.enabled = true; return K.draftTemplate().enabled === false; })(K.draftTemplate()));
const vb = K.validateTemplate(blank, { now: NOW, jurisdiction: 'AE' });
ok('the blank record is refused, with every gap named', vb.ok === false && vb.errors.length > 30 && vb.errors.includes('reviewState-not-APPROVED') && vb.errors.includes('unsigned:reviewer') && vb.errors.includes('missing:intendedUse') && vb.errors.includes('reviewer-not-verified'));
// a complete synthetic record (test fixture only; made-up content, never shipped)
const full = () => { const t = K.draftTemplate(); Object.assign(t, { reviewState: 'APPROVED', intendedUse: 'synthetic', pathwayId: 'synthetic-1', linkedProposalIds: ['QKR-001'], clinicalOwner: 'synthetic', intendedPopulation: 'synthetic adults', permittedJurisdictions: ['AE'], inclusion: ['x'], exclusion: ['y'], requiredDiagnosisSource: 'self-report', emergencyTriggers: ['e'], urgentTriggers: ['u'], reviewFirstTriggers: ['r'], newSymptomPolicy: 'stop and reassess', outcomeMeasures: ['psfs'], dischargeAndRecurrence: 'synthetic', references: ['08'] });
  t.phases = [{ purpose: 'p', entryCriteria: ['a'], minimumTimeSource: null, requiredEvidence: ['b'], permittedExerciseVariants: [{ exerciseId: 'gluteBridge', dose: { sets: 3, repsOrDuration: '10', frequency: '3/week' }, stopWhen: ['pain above limit'], source: '08' }], responseMonitoring: { before: 'q', during: 'q', after: 'q', nextMorning: 'q', missingData: 'ask', flare: 'ease', clinicalEscalation: 'review' }, exitCriteria: ['c'], clinicalClearanceRequired: true }];
  t.clinicalReview = { reviewer: 'synthetic-pro-1', profession: 'Physiotherapist', verifiedScope: 'msk', version: '1', signedAt: NOW - DAY, reviewDue: NOW + 90 * DAY, localisationApproval: 'synthetic' }; return t; };
const good = { now: NOW, jurisdiction: 'AE', verify: () => true, exerciseExists: id => !!LIB[id] };
ok('a complete, signed, in-date record for a listed jurisdiction with a verified reviewer passes', K.validateTemplate(full(), good).ok, K.validateTemplate(full(), good).errors);
const bad = (name, mut, err, opts = good) => { const t = full(); mut(t); const v = K.validateTemplate(t, opts); ok(`refused: ${name}`, !v.ok && v.errors.some(e => e === err || e.startsWith(err)), v.errors); };
bad('still a draft', t => { t.reviewState = 'DRAFT'; }, 'reviewState-not-APPROVED');
bad('"enabled: true" typed into a draft changes nothing', t => { t.reviewState = 'DRAFT'; t.enabled = true; }, 'reviewState-not-APPROVED');
bad('no reviewer', t => { t.clinicalReview.reviewer = null; }, 'unsigned:reviewer');
bad('no profession', t => { t.clinicalReview.profession = ' '; }, 'unsigned:profession');
bad('no verified scope', t => { t.clinicalReview.verifiedScope = null; }, 'unsigned:verifiedScope');
bad('no signature date', t => { t.clinicalReview.signedAt = null; }, 'unsigned:signedAt');
bad('no localisation approval', t => { t.clinicalReview.localisationApproval = null; }, 'unsigned:localisationApproval');
bad('signed in the future', t => { t.clinicalReview.signedAt = NOW + DAY; }, 'signature-date-invalid');
bad('review date passed (expired)', t => { t.clinicalReview.reviewDue = NOW - 1; }, 'expired');
bad('expired, given as an ISO date', t => { t.clinicalReview.reviewDue = '2026-01-01'; }, 'expired');
bad('no phases', t => { t.phases = []; }, 'missing:phases');
bad('a phase with no exercises', t => { t.phases[0].permittedExerciseVariants = []; }, 'missing:phase1.permittedExerciseVariants');
bad('an exercise that does not exist', t => { t.phases[0].permittedExerciseVariants[0].exerciseId = 'inventedExercise'; }, 'unknown-exercise:inventedExercise');
bad('a dose with no sets', t => { t.phases[0].permittedExerciseVariants[0].dose.sets = null; }, 'missing:phase1.variant1.dose.sets');
bad('no stop rule on an exercise', t => { t.phases[0].permittedExerciseVariants[0].stopWhen = []; }, 'missing:phase1.variant1.stopWhen');
bad('no source on an exercise', t => { t.phases[0].permittedExerciseVariants[0].source = null; }, 'missing:phase1.variant1.source');
bad('no rule for missing data', t => { t.phases[0].responseMonitoring.missingData = null; }, 'missing:phase1.responseMonitoring.missingData');
bad('no emergency triggers', t => { t.emergencyTriggers = []; }, 'missing:emergencyTriggers');
bad('linked to a proposal that does not exist', t => { t.linkedProposalIds = ['QKR-999']; }, 'unknown-proposal:QKR-999');
bad('a jurisdiction it is not permitted in', () => {}, 'jurisdiction-not-permitted', { ...good, jurisdiction: 'PK' });
bad('no jurisdiction given', () => {}, 'no-jurisdiction', { ...good, jurisdiction: null });
bad('a reviewer whose identity is not verified', () => {}, 'reviewer-not-verified', { ...good, verify: () => false });
bad('no way to verify the reviewer (a typed name is not a signature)', () => {}, 'reviewer-not-verified', { ...good, verify: null });
ok('nothing at all is refused', K.validateTemplate(null).ok === false && K.validateTemplate(undefined, good).errors[0] === 'no-record');

// ---------- activation ----------
ok('the routes switch ships off', LAUNCH_FLAGS.irRoutes === false);
ok('a valid record still does not activate with the switch off', K.activate('QKR-001', full(), good).errors.join() === 'switch-off');
ok('with the switch on, an incomplete record does not activate', K.activate('QKR-001', K.draftTemplate(), { ...good, switchOn: true }).ok === false);
ok('a record linked to another route does not activate this one', K.activate('QKR-002', full(), { ...good, switchOn: true }).errors.join() === 'record-not-linked-to-route');
ok('an urgent or emergency route can never become a programme', ROUTES.filter(r => r.type === 'urgent' || r.type === 'emergency').every(r => K.activate(r.id, { ...full(), linkedProposalIds: [r.id] }, { ...good, switchOn: true }).errors.join() === 'safety-route-is-never-a-programme'));
const act = K.activate('QKR-001', full(), { ...good, switchOn: true });
ok('switch on + valid record: a NEW enabled route object is returned; the shipped list is unchanged', act.ok && act.route.enabled === true && act.route.signOff.reviewer === 'synthetic-pro-1' && K.routeById('QKR-001').enabled === false && K.coverage().enabled === 0);
ok('the 60 existing programmes are not touched by the catalogue', CONDITIONS.length === 60 && Object.keys(COND).length === 61);
const src = fs.readFileSync(new URL('../js/ir-catalogue.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../js/ir-routes-data.js', import.meta.url), 'utf8');
ok('the catalogue ships no product, clinic or partner name as an endorsement and makes no network call', !/\bfetch\(|XMLHttpRequest/.test(src) && !/Hinge|Sword|Vori|oladoc|Okadoc/i.test(src));

// The catalogue, the route list and the service model sit in the offline cache (tests/sw.test.mjs wants every js file
// there) but nothing in the app loads them: only each other and the tests do.
{ const dir = new URL('../js/', import.meta.url), inert = ['ir-service.js', 'ir-catalogue.js', 'ir-routes-data.js'];
  const users = fs.readdirSync(dir).filter(f => f.endsWith('.js') && !inert.includes(f)).filter(f => /ir-(service|catalogue|routes-data)\.js/.test(fs.readFileSync(new URL(f, dir), 'utf8').split('\n').filter(l => /^\s*import\b|import\(/.test(l)).join('\n')));
  ok('no app file imports the catalogue, the route list or the service model', users.length === 0, users);
  ok('index.html does not load them either', !/ir-(service|catalogue|routes-data)/.test(fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'))); }
console.log(fail ? `${fail} FAILED (${pass + fail})` : `ALL PASS (${pass})`);
process.exit(fail ? 1 : 0);
