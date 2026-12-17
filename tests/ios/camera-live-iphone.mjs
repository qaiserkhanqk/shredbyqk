// Live camera form check on a real iPhone, with a real person (needs someone in front of the phone).
// Opens a squat, starts the camera, then every second records what the app tells the lifter: the rep count,
// "step back / whole body in view" positioning, the form cue and any fault ("Knees caving in → push them out").
//   node tests/ios/camera-live-iphone.mjs https://<Mac-IP>:8443/ [seconds=90] [exercise=squat]
// The person taps Allow for the camera on the phone. Nothing is recorded: the app analyses video on the phone.
const APP = (process.argv[2] || '').replace(/\/?$/, '/'), SECS = +process.argv[3] || 90, EX = process.argv[4] || 'squat';
const WD = 'http://127.0.0.1:4444', EL = 'element-6066-11e4-a52e-4f735466cecf';
const wd = async (m, u, b) => { const r = await fetch(WD + u, { method: m, headers: { 'content-type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok || j.value?.error) throw new Error(j.value?.message || r.status); return j.value; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { sessionId: sid } = await wd('POST', '/session', { capabilities: { alwaysMatch: { platformName: 'iOS', browserName: 'Safari' } } });
const s = u => `/session/${sid}${u}`;
const run = (f, ...a) => wd('POST', s('/execute/sync'), { script: `return (${f}).apply(null, arguments)`, args: a });
const click = q => run(q => { const e = document.querySelector(q); if (!e) return false; e.scrollIntoView({ block: 'center' }); e.click(); return true; }, q);
const say = (...x) => console.log(new Date().toTimeString().slice(0, 8), ...x);
try {
  await wd('POST', s('/url'), { url: APP }); await sleep(2500);
  // A fresh sign-up so the run starts clean (test copy of the app on this Mac, not the live site).
  await run(async () => { localStorage.clear(); for (const { name } of (await indexedDB.databases?.() || [])) indexedDB.deleteDatabase(name); });
  await wd('POST', s('/url'), { url: APP + '?cam=' + Date.now() }); await sleep(3000);
  for (const q of ['#welcomeBtn', '[data-area=physical]', '[data-goal=muscle]', '#aboutNext', '#obBodySkip', '[data-steps=active]', '#obMindSkip', '#obDone']) { await click(q); await sleep(350); }
  await click('.tabs [data-tab=train]'); await sleep(500);
  await click('[data-muscle=All]'); await sleep(300);
  if (!(await click(`#exGrid [data-train=${EX}]`))) { await click('#exOpen'); await sleep(300); await click(`#exGrid [data-train=${EX}]`); }
  await sleep(600); await click('#startCam');
  // A propped-up phone faces the lifter: switch to the front camera once the back one is running (taps are blocked
  // for the person while Safari is under automation, so the test presses "Flip camera" itself).
  if (process.env.FRONT !== '0') { for (let i = 0; i < 40 && !(await run(() => { const b = document.querySelector('#flipCam'); return b && !b.hidden; })); i++) await sleep(500); await sleep(1500); await click('#flipCam'); say('FLIPPED to the front camera'); }
  say(`STARTED ${EX}: tap Allow for the camera on the phone, step back so your whole body is in view, then do slow reps.`);
  const keys = { status: '#status', cue: '#cueBox', hint: '#cueHint', fault: '#faultBanner', wrong: '#fbWrong', fix: '#fbFix', detect: '#detectTxt', track: '#trackChip', reps: '#repNum', readout: '#readout', meters: '#formMeters', line: '#repLine', caption: '[data-coach-caption]' };
  let last = {};
  for (let t = 0; t < SECS; t++) {
    const now = await run(k => {
      const o = {}; for (const [n, q] of Object.entries(k)) { const e = document.querySelector(q); o[n] = e && !e.closest('[hidden]') ? (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160) : ''; }
      const v = document.querySelector('#video'); o.camera = v ? `${v.videoWidth}x${v.videoHeight}${v.paused ? ' paused' : ''}` : 'none'; o.live = !document.querySelector('#live')?.hidden; return o;
    }, keys).catch(e => ({ error: e.message }));
    const changed = Object.entries(now).filter(([k, v]) => v !== last[k] && v !== '' && v != null);
    if (changed.length) say(changed.map(([k, v]) => `${k}=${JSON.stringify(v)}`).join('  '));
    last = now; await sleep(1000);
  }
  say('DONE', JSON.stringify(last));
  await click('#endLive').catch(() => {});
} finally { await wd('DELETE', s('')).catch(() => {}); }
