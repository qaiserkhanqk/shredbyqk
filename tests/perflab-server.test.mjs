// Performance Lab with the server saving club tests itself (js/server3d.js perflabServerWrites, js/perflab-cloud.js
// withDraft; server side: server/body3d/tests/test_perflab_write.py). Run: node tests/perflab-server.test.mjs
import { SERVER3D_CONFIG, submitJob, pollJob } from '../js/server3d.js';
import { withDraft } from '../js/perflab-cloud.js';
import * as P from '../js/perflab.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };
const file = { size: 10, type: 'video/mp4' };
const urls = [];
const fetchFn = async (url, o = {}) => { urls.push({ url, method: o.method || 'GET' }); return { ok: true, status: 200, json: async () => ({ id: 'j1' }) }; };

ok('off by default', SERVER3D_CONFIG.perflabServerWrites === false);
const on = { ...SERVER3D_CONFIG, feature: true, endpoint: 'https://s/body3d/jobs' };
await submitJob(file, { preset: 'squat', perfAthlete: 'a-1' }, { config: on, fetchFn });
ok('flag off: the athlete id is not sent', !/perfAthlete/.test(urls.at(-1).url), urls.at(-1));
await submitJob(file, { preset: 'squat', perfAthlete: 'a-1' }, { config: { ...on, perflabServerWrites: true }, fetchFn });
ok('flag on: the athlete id goes with the video', /perfAthlete=a-1/.test(urls.at(-1).url), urls.at(-1));

const poll = body => pollJob('j1', { config: on, fetchFn: async (u, o = {}) => ({ ok: true, status: 200, json: async () => (o.method === 'DELETE' ? {} : body) }), sleep: async () => {} });
const saved = await poll({ status: 'done', testId: 't-9' });
ok('server saved it: only the test id comes back', saved.saved === true && saved.testId === 't-9' && !saved.summary, saved);
const plain = await poll({ status: 'done', result: { summary: { rows: [] } } });
ok('ordinary job: the result comes back as before', !!plain.summary && !plain.saved);

// The coach dashboard drafts a server-saved test from the same rule table.
const report = P.buildReport(P.sampleResult('squat', { hipAddL: 18 }), { preset: 'squat' });
const t = withDraft({ id: 't-9', at: Date.UTC(2026, 11, 10), report, draft: null });
ok('no draft from the server → drafted on the dashboard', t.draft?.findings?.length >= 3 && t.draft.findings.some(f => /knee moved in/.test(f.text)), t.draft);
const kept = { id: 't-8', report, draft: { findings: [{ text: 'coach edit' }] } };
ok('an existing draft is kept', withDraft(kept) === kept);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
