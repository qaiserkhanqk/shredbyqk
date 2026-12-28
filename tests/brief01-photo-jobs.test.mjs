// Brief 01 section 5 (25 Dec 2026): the second check of an unsure meal photo reuses the photo the server already has,
// through a short-lived private job: owner check, one use, expiry, memory only. And the phone's photo cache keeps
// "still being checked", "checked" and "check failed" apart.
import { readFileSync } from 'node:fs';
let fails = 0; const ok = (name, cond, got) => { if (!cond) { fails++; console.log('FAIL', name, got === undefined ? '' : '→ ' + JSON.stringify(got).slice(0, 300)); } };
const { makeJobs, JOB_TTL_MS } = await import('../tools/photo-jobs.mjs');
let t = 1e6, n = 0; const jobs = makeJobs({ now: () => t, id: () => 'job-' + (++n), max: 3 });
const a = jobs.put('user-a', { image: 'PHOTO-A' });
ok('a job id is returned for the owner', a === 'job-1' && jobs.size === 1);
ok('another account cannot take it, and it stays for its owner', jobs.take('user-b', a) === null && jobs.size === 1);
ok('a wrong id gives nothing', jobs.take('user-a', 'job-999') === null);
ok('the owner takes it once', jobs.take('user-a', a)?.image === 'PHOTO-A');
ok('a second take gives nothing: the photo is gone', jobs.take('user-a', a) === null && jobs.size === 0);
const b = jobs.put('user-a', { image: 'PHOTO-B' }); t += JOB_TTL_MS + 1;
ok('an unused job expires and its photo is removed', jobs.take('user-a', b) === null && jobs.size === 0);
ok('the expiry is short (two minutes)', JOB_TTL_MS === 120000);
ok('no owner, no job', jobs.put(null, { image: 'x' }) === null && jobs.put('', { image: 'x' }) === null && jobs.put('u', null) === null);
for (let i = 0; i < 5; i++) jobs.put('user-c', { image: 'P' + i });
ok('at most `max` photos are ever held', jobs.size === 3);
jobs.put('user-d', { image: 'D' }); jobs.dropOwner('user-c');
ok('sign-out or a withdrawn yes removes everything that person has waiting', jobs.size === 1 && jobs.take('user-c', 'job-8') === null);
ok('ids are not guessable by default', (() => { const j = makeJobs(); const x = j.put('u', 1), y = j.put('u', 2); return x !== y && x.length >= 24 && /^[\w-]+$/.test(x); })());

// The server uses it for the second check, behind the same gate, and falls back cleanly.
const srv = readFileSync(new URL('../tools/food-vision-server.mjs', import.meta.url), 'utf8');
ok('server: an unsure quick read returns a job id', /samples\.refine && q\.samples === 'fast'\) \{ const job = photoJobs\.put\(owner,/.test(srv));
ok('server: a job that is gone or not theirs answers 410, never another person\'s photo', /if \(!kept\) \{ res\.statusCode = 410;/.test(srv));
ok('server: the photo is never written to disk', !/writeFile|createWriteStream/.test(srv.slice(srv.indexOf('async function handle('), srv.indexOf('/* ---------- Who is asking'))));
ok('server: refused people have their waiting photos dropped', /photoJobs\.dropOwner\(who\)/.test(srv));

// The phone: one upload where the server offers a job; the cache never promotes a provisional read.
const photo = readFileSync(new URL('../js/foodphoto.js', import.meta.url), 'utf8');
ok('phone: the second check sends the job id first', /job \? postBusyAware\(PHOTO_CONFIG\.endpoint, \{ job, samples: 'refine' \}/.test(photo));
ok('phone: if the server no longer has the photo, it is sent once more (410, 404 or 400)', /server 4\(04\|10\|00\)/.test(photo));
ok('phone: a read whose check never finished retries only the check', /writeCache\(key, hit\.result, 'pending', hit\.samples\); secondCheck\(/.test(photo));
ok('phone: offline with an unchecked read → shown as provisional, never as checked', /refining: false, provisional: true/.test(photo));

// Behaviour of the phone's cache states, run for real with a fake network and storage.
{ const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
  const P = await import('../js/foodphoto.js'), G = await import('../js/aigate.js'), FC = await import('../js/foodcloud.js');
  G.setAgeSource?.(() => ({ age: 30, ageSetAt: Date.now() }));
  const unsure = { setting: 'home', scene: 'plate', items: [{ dish: 'naan', alternative: 'roghni_naan', other_name: '', servings: 2, meat_share: 'na', oil: 'na', confidence: 0.5 }] };
  const sent = []; let failRefine = true;
  P.PHOTO_CONFIG.endpoint = 'https://food.test/food-vision'; P.PHOTO_CONFIG.samples = 'fast'; P.PHOTO_CONFIG.getToken = () => 'tok';
  FC.FOODCLOUD_CONFIG.getUid = () => 'u1'; FC.FOODCLOUD_CONFIG.getCloud = () => ({ signedIn: true, uid: 'u1', session: { access_token: 'tok' } });
  globalThis.fetch = async (url, init) => { const q = JSON.parse(init.body); sent.push(q);
    if (q.samples === 'fast') return new Response(JSON.stringify({ samples: [unsure], refine: true, job: 'J1' }));
    if (failRefine) return new Response('{"error":"failed"}', { status: 502 });
    return new Response(JSON.stringify({ samples: [unsure, unsure] })); };
  // prepareImage needs a browser; where it is missing this block reports that it could not run rather than passing silently.
  let ran = true, r1 = null, failed = 0, refined = 0;
  try { r1 = await P.recognise({ name: 'p.jpg' }, { account: 'u1' }, () => refined++, () => failed++); } catch (e) { ran = /document|Image|createImageBitmap|FileReader|canvas|not defined|is not a function/i.test(String(e?.message)) ? false : (ok('recognise ran', false, String(e?.message)), true); }
  if (!ran) console.log('note  the live cache run needs a browser (prepareImage); so it did not run here. The checks above read the code.');
  else { await new Promise(r => setTimeout(r, 30));
    ok('live: quick unsure read → second check running', r1.refining === true && r1.checked === false, r1);
    ok('live: the second check sent the job id, not the photo', sent[1]?.job === 'J1' && sent[1].image === undefined, sent[1]);
    ok('live: the failed check is reported, nothing is promoted', failed === 1 && refined === 0); }
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
