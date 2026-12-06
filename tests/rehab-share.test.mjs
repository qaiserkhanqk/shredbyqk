// Sharing a rehab programme with the physio, exports, and clinician identity (comparison doc 2026-12-06, Part 1
// gaps #6, #3 and #1). Requirement IDs PH-* are traced in docs/rehab-design-history.md. The database privacy rules for
// rehab_records are tested in tests/rls.sql. Run: node tests/rehab-share.test.mjs
import { setShare, rehabRecord, shareRow, recordRows, recordCsv, exportName, programmeId } from '../js/rehab-share.js';
import { Cloud, pushAll } from '../js/sync.js';
import { applyClinician, clinicianSetup, recordReading, reportData, reportText, clinicianWords } from '../js/rehab.js';
import { agreementCsv } from '../js/assess.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };

const mk = () => ({ cond: 'acl', phase: 0, injured: 'L', startedAt: 1765000000000, phaseStartedAt: 1765000000000, checkins: [{ at: 1765100000000, during: 3, nextMorning: 2 }], tests: [], psfs: [], notes: [], outcomes: [{ id: 'lefs', at: 1765200000000, value: 40, method: 'self' }] });

// PH-1 consent first
const p = mk();
check('PH-1 nothing is shared before the patient agrees', shareRow('u1', p) === null);
setShare(p, true, 1765300000000);
check('PH-1 agreeing is logged as consent, with its time', p.notes.slice(-1)[0].kind === 'consent' && p.notes.slice(-1)[0].at === 1765300000000 && /agreed to share/.test(p.notes.slice(-1)[0].text));
setShare(p, true, 1765400000000);
check('PH-1 the consent date stays the first one while sharing continues', p.share.since === 1765300000000 && p.notes.filter(n => n.kind === 'consent').length === 1);
const row = shareRow('u1', p, { name: 'Sara' }, 1765500000000);
check('PH-1 the row carries the consent time and the programme id', row.consent_at === new Date(1765300000000).toISOString() && row.programme_id === programmeId(p) && row.client_id === 'u1');
setShare(p, false, 1765600000000);
check('PH-1 stopping is logged, and nothing more is shared', shareRow('u1', p) === null && /stopped sharing/.test(p.notes.slice(-1)[0].text));

// PH-2 the record is complete and traceable
const q = mk(); setShare(q, true, 1765300000000);
recordReading(q, { test: 'kneeFlexion', value: 112, side: 'L', name: 'Knee bend' }, 1765310000000);
applyClinician(q, { type: 'rom', test: 'kneeFlexion', name: 'Knee bend', value: 118, side: 'L' }, { name: 'Dr A', role: 'Physiotherapist' }, 1765320000000);
const r = rehabRecord(q, { name: 'Sara' }, 1765330000000);
check('PH-2 every measurement keeps how it was taken and who took it', r.tests.length === 2 && r.tests[0].method === 'entered' && r.tests[1].method === 'clinician' && r.tests[1].by === 'Dr A');
check('PH-2 check-ins, questionnaire totals and the whole log are in it', r.checkins.length === 1 && r.outcomes[0].value === 40 && r.log.length === q.notes.length);
check('PH-2 the report summary is in it', r.report.condition && r.report.phase === 1 && r.v === 1);

// PH-3 exports
const rows = recordRows(r);
check('PH-3 one row per event, oldest first', rows.length >= 5 && rows.every((x, i) => !i || x.at >= rows[i - 1].at));
const csv = recordCsv(r), lines = csv.split('\n');
check('PH-3 CSV has a header and ISO times', lines[0] === 'at,type,item,side,value,method,by,detail' && /^\d{4}-\d\d-\d\dT/.test(lines[1]));
check('PH-3 CSV names the method of each measurement', /measurement,kneeFlexion,L,118,clinician,Dr A/.test(csv) && /measurement,kneeFlexion,L,112,entered/.test(csv));
const evil = recordCsv({ ...r, tests: [], checkins: [], outcomes: [], strength: [], log: [{ at: 1, text: '=HYPERLINK("x"),"quoted"' }] });
check('PH-3 a cell a spreadsheet would run as a formula is quoted and defused', /"'=HYPERLINK\(""x""\),""quoted"""/.test(evil), evil);
check('PH-3 negative numbers stay numbers', /,-5,/.test(recordCsv({ ...r, tests: [{ at: 1, test: 'kneeExtension', side: 'L', value: -5, method: 'camera' }], checkins: [], outcomes: [], strength: [], log: [] })));
check('PH-3 the file name has no patient name', !/sara/i.test(exportName(r, 'csv')) && /^shred-rehab-acl-\d{4}-\d\d-\d\d\.csv$/.test(exportName(r, 'csv')));

// PH-4 sync sends only a shared programme, and deletes one the patient stopped sharing
const calls = [];
const reply = (status, body) => ({ ok: status < 400, status, text: async () => (body == null ? '' : JSON.stringify(body)) });
const fetch = async (url, o) => { const u = new URL(url); calls.push({ path: u.pathname + u.search, method: o.method, body: o.body ? JSON.parse(o.body) : null }); return u.pathname.startsWith('/rest/v1/') ? reply(o.method === 'GET' ? 200 : 201, o.method === 'GET' ? [] : null) : reply(404); };
const cloud = new Cloud({ url: 'https://x.supabase.co', anonKey: 'anon', fetch, session: { access_token: 'A', refresh_token: 'R', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'u1' } } });
const S = { profile: { name: 'Sara' }, sessions: [], checkins: [], rehab: { active: mk(), unshare: [] } };
await pushAll(cloud, S, {});
check('PH-4 an unshared programme is never sent', !calls.some(c => c.path.startsWith('/rest/v1/rehab_records')));
setShare(S.rehab.active, true); calls.length = 0; await pushAll(cloud, S, {});
const up = calls.find(c => c.path.startsWith('/rest/v1/rehab_records') && c.method === 'POST');
check('PH-4 a shared programme is upserted, one row per programme', up && /on_conflict=client_id,programme_id/.test(up.path) && up.body[0].record.programmeId === programmeId(S.rehab.active));
S.rehab.unshare = ['1765000000000']; setShare(S.rehab.active, false); calls.length = 0; await pushAll(cloud, S, {});
check('PH-4 stopping sharing deletes the shared copy, then forgets the request', calls.some(c => c.method === 'DELETE' && /rehab_records\?client_id=eq\.u1&programme_id=eq\.1765000000000/.test(c.path)) && S.rehab.unshare.length === 0);

// PH-7 clinician identity: who acted is listed, never claimed as verified, and no licence number is taken
const rec = await clinicianSetup({ name: 'Dr A', role: 'Physiotherapist', pin: '4321', licence: 'DHA-12345' });
check('PH-7 no licence number is stored, since the app cannot verify it', !('licence' in rec));
check('PH-7 the programme records who acted, unverified', q.clinicians['Dr A'].role === 'Physiotherapist' && q.clinicians['Dr A'].verified === false);
const txt = reportText(reportData(q, { name: 'Sara' }));
check('PH-7 the report lists the clinician as entered in clinician mode, not verified', /Dr A, Physiotherapist \(entered in clinician mode, not verified by the app\)/.test(txt));
check('PH-7 the shared record lists the clinician too', r.clinicians.length === 1 && r.clinicians[0].name === 'Dr A');

// PH-8 the accuracy study export (gap #1) has one row per app-vs-goniometer pair
const v = agreementCsv([{ at: 1765000000000, test: 'kneeFlexion', method: 'sensor', app: 120, ref: 118, side: 'L', role: 'Physiotherapist' }]);
check('PH-8 accuracy CSV: header and one row per pair', v.split('\n').length === 2 && /pair1,kneeFlexion_sensor,120,118/.test(v));

console.log(fails ? `${fails} FAILED` : 'rehab-share: all pass'); if (fails) process.exit(1);
