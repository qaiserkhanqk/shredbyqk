// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// Real-device test of the app in iPhone Safari, driven from a Mac with Apple's safaridriver (W3C WebDriver).
// No dependencies: plain fetch calls to the WebDriver API. Synthetic data only.
//
// Before running (see docs/real-phone-results-*.md for the full steps):
//   1. bash tests/ios/make-certs.sh <Mac-IP>; install tests/ios/.certs/ca.pem on the iPhone with FULL trust.
//   2. node tests/ios/serve-https.mjs <Mac-IP>        (separate terminal)
//   3. safaridriver -p 4444                            (separate terminal; iPhone unlocked, cable connected)
//   4. node tests/ios/run-iphone.mjs https://<Mac-IP>:8443/ [log-file]
//
// Ports the key checks of tests/e2e.cjs (cycle section), cycle-ui-pregnancy.cjs, cycle-ui-companion.cjs,
// cycle-ui-adjust.cjs, privacy-check.cjs and mobile-layout.cjs, plus "data survives a full reload".
// Differences from the Playwright versions, all forced by WebDriver on a real phone, are written to the log:
//   • JavaScript errors and console output are collected by a listener added right after each page load, so an error
//     thrown during the first moments of loading would be missed.
//   • Other-server requests are listed from the page's performance resource entries (per page, read before leaving it).
//   • confirm()/alert() are answered "OK" by a stub (as Playwright's dialog.accept()), so no system dialog blocks the run.
//   • Date and menu fields are set by script (the iOS date picker cannot be driven); buttons are real WebDriver taps,
//     falling back to a script click only when Safari reports the tap target covered; each fallback is logged.
//   • The export is read from the file the app hands to the browser, not from the Files app.
// Log: every check, the device and Safari details, and notes. The terminal shows only the totals.
import fs from 'node:fs';
import path from 'node:path';

const APP = (process.argv[2] || '').replace(/\/?$/, '/');
const WD = process.env.WD_URL || 'http://127.0.0.1:4444';
const LOG = process.argv[3] || `docs/test-logs/ios-combined-${new Date().toISOString().slice(0, 10)}.log`;
if (!/^https:\/\//.test(APP)) { console.error('usage: node tests/ios/run-iphone.mjs https://<Mac-IP>:8443/ [log-file]'); process.exit(1); }
fs.mkdirSync(path.dirname(LOG), { recursive: true });
const out = fs.createWriteStream(LOG, { flags: 'w' });
const say = s => out.write(s + '\n');
let fails = 0, count = 0, fallbacks = [], tapEvents = [];
const results = [];
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; results.push({ name, ok }); say(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 600) : ''}`); };
const section = s => say(`\n## ${s}`);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const dayStr = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const plus = dayStr;
const ALL = { cycleTracking: true, phaseEducation: true, patternInsights: true, symptomForecast: true, quickSuggestions: true, sensorPrompts: true, temperatureResearch: true, lhTests: true, comfortSuggestions: true, midlifeMode: true, companion: true, temperatureEstimate: true, pregnancyMode: true };
const APP_HOST = new URL(APP).host;

// ---------- WebDriver client ----------
let sid = null;
const EL = 'element-6066-11e4-a52e-4f735466cecf';
async function wd(method, url, body) {
  const r = await fetch(`${WD}${url}`, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || (j.value && j.value.error)) { const e = new Error(`${method} ${url}: ${j.value?.error || r.status} ${j.value?.message || ''}`.trim()); e.code = j.value?.error; throw e; }
  return j.value;
}
const s = u => `/session/${sid}${u}`;
const fnSrc = f => typeof f === 'function' ? `return (${f}).apply(null, arguments);` : f;
const run = (f, ...args) => wd('POST', s('/execute/sync'), { script: fnSrc(f), args });
const runAsync = (f, ...args) => wd('POST', s('/execute/async'), {
  script: `const cb = arguments[arguments.length - 1]; Promise.resolve().then(() => (${f}).apply(null, Array.prototype.slice.call(arguments, 0, -1))).then(v => cb({ ok: v === undefined ? null : v }), e => cb({ err: String(e && e.stack || e) }));`, args,
}).then(v => { if (v && v.err) throw new Error(v.err); return v?.ok; });

// Injected after each page load (see header): error/console collector, dialog stubs, export capture.
const HOOKS = function () {
  if (window.__qk) return;
  const q = window.__qk = { errs: [], logs: [], blobs: [] };
  addEventListener('error', e => q.errs.push(String(e.message || e)));
  addEventListener('unhandledrejection', e => q.errs.push('unhandled rejection: ' + String(e.reason && e.reason.message || e.reason)));
  for (const k of ['log', 'info', 'warn', 'error', 'debug']) { const o = console[k].bind(console); console[k] = (...a) => { try { q.logs.push(a.map(x => typeof x === 'string' ? x : (() => { try { return JSON.stringify(x); } catch { return String(x); } })()).join(' ')); } catch { /* ignore */ } o(...a); }; }
  window.confirm = () => true; window.alert = () => {}; window.prompt = () => null;
  try { performance.setResourceTimingBufferSize(5000); } catch { /* ignore */ }
  const oc = URL.createObjectURL.bind(URL);
  URL.createObjectURL = b => { try { if (b instanceof Blob) b.text().then(t => q.blobs.push(t)); } catch { /* ignore */ } return oc(b); };
};
const harvested = { errs: [], logs: [], hosts: [] };
async function harvest(label) {
  try {
    const h = await run(() => ({
      errs: (window.__qk && window.__qk.errs) || [], logs: (window.__qk && window.__qk.logs) || [],
      urls: performance.getEntriesByType('resource').map(e => e.name).concat(performance.getEntriesByType('navigation').map(e => e.name)),
    }));
    harvested.errs.push(...h.errs.map(e => `${label}: ${e}`)); harvested.logs.push(...h.logs);
    for (const u of h.urls) { if (!/^https?:/.test(u)) continue; const host = new URL(u).host; if (host !== APP_HOST) harvested.hosts.push(host); }
  } catch { /* page gone */ }
}
let pageLabel = 'start';
async function navigate(url, label = url) {
  await harvest(pageLabel); pageLabel = label;
  await wd('POST', s('/url'), { url });
  await waitFor(() => run(() => document.readyState === 'complete'), 30000);
  await run(HOOKS);
}
async function reload(label = 'reload') { await harvest(pageLabel); pageLabel = label; await wd('POST', s('/refresh'), {}); await waitFor(() => run(() => document.readyState === 'complete'), 30000); await run(HOOKS); }
async function waitFor(fn, ms = 8000, every = 150) {
  const end = Date.now() + ms; let last;
  while (Date.now() < end) { try { last = await fn(); if (last) return last; } catch { /* keep trying */ } await sleep(every); }
  return last;
}

// ---------- page helpers (Playwright equivalents) ----------
const exists = sel => run(q => !!document.querySelector(q), sel);
const visible = sel => run(q => { const el = document.querySelector(q); if (!el) return false; const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[hidden]'); }, sel);
const text = sel => run(q => (document.querySelector(q)?.textContent || '').replace(/\s+/g, ' '), sel);
const value = sel => run(q => document.querySelector(q)?.value ?? null, sel);
const count$ = sel => run(q => document.querySelectorAll(q).length, sel);
async function tap(sel, waitMs = 350) {
  const ok = await run(q => { const el = document.querySelector(q); if (!el) return false; el.scrollIntoView({ block: 'center' }); return true; }, sel);
  if (!ok) throw new Error(`no element ${sel}`);
  await sleep(120);
  // The self-test found WebDriver taps don't deliver a click on this iOS version: click by script (logged).
  if (tapEvents.length && !tapEvents.includes('click')) { fallbacks.push(`${sel} (taps don't click on this iOS)`); await run(q => document.querySelector(q).click(), sel); await sleep(waitMs); return; }
  const { [EL]: id } = await wd('POST', s('/element'), { using: 'css selector', value: sel });
  try { await wd('POST', s(`/element/${id}/click`), {}); }
  catch (e) {
    if (!/intercepted|not interactable|not visible/i.test(e.message)) throw e;
    fallbacks.push(`${sel} (${e.code})`); await run(q => document.querySelector(q).click(), sel);
  }
  await sleep(waitMs);
}
async function checkBox(sel) { if (!(await run(q => document.querySelector(q)?.checked, sel))) await tap(sel, 250); }
async function fill(sel, v) {
  await run((q, val) => { const el = document.querySelector(q); el.scrollIntoView({ block: 'center' }); const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, val); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, sel, v);
  await sleep(250);
}
const selectOption = fill;

async function resetSite() {
  // Clear everything this origin stored, so each scenario starts like a fresh Playwright context.
  await navigate(APP, 'reset');
  await runAsync(async () => {
    localStorage.clear(); sessionStorage.clear();
    if (indexedDB.databases) for (const { name } of await indexedDB.databases()) await new Promise(r => { const q = indexedDB.deleteDatabase(name); q.onsuccess = q.onerror = q.onblocked = () => r(); });
    else await new Promise(r => { const q = indexedDB.deleteDatabase('shred_cycle_keys'); q.onsuccess = q.onerror = q.onblocked = () => r(); });
    if (navigator.serviceWorker) for (const reg of await navigator.serviceWorker.getRegistrations()) await reg.unregister();
    if (self.caches) for (const k of await caches.keys()) await caches.delete(k);
  });
}
async function openCycle({ flags, consent = true } = {}) {
  await resetSite();
  if (flags) await run(f => localStorage.setItem('shred_flags_v1', JSON.stringify(f)), flags);
  await navigate(APP, 'app');
  await waitFor(() => exists('#welcomeBtn'), 15000);
  await goCycle(true);
  if (consent) { await checkBox('#cyAgree'); await tap('[data-act=consent]', 500); await waitFor(() => exists('#cyLog'), 5000); }
}
// The 2026-11-28 sign-up: name → focus → goal → about you → height & weight → activity → plan.
async function finishSignup({ area = 'physical', goal = 'lose' } = {}) {
  if (!(await visible('#welcomeBtn'))) return;
  await tap('#welcomeBtn', 300); await tap(`[data-area=${area}]`, 300);
  if (area === 'physical') await tap(`[data-goal=${goal}]`, 300);
  await tap('#aboutNext', 300);
  await fill('#obHeightCm', '175'); await fill('#obWeight', '78'); await tap('#obBodyNext', 300);
  await tap('[data-steps=active]', 400); await tap('#obMindSkip', 300); await tap('#obDone', 600);
}
async function goCycle(welcome = false) {
  if (welcome || await visible('#welcomeBtn')) await finishSignup();
  await goTool('cycle', 600);
}
// Opens a tool screen the way a finger would: a visible [data-go=id] tile is tapped; if the tile is not on screen
// (main's 4-tab layout puts tools under Today and Body), the same click is delivered to the tile by script.
async function goBody() { await goTool('body', 400); }
async function goTool(id, waitMs = 500) {
  if (await visible('.tabs [data-tab=today]')) await tap('.tabs [data-tab=today]', 250);
  const sel = `[data-go=${id}]`;
  if (await visible(sel)) return tap(sel, waitMs);
  if (await visible('[data-go=body]') && id !== 'body') { await tap('[data-go=body]', 300); if (await visible(sel)) return tap(sel, waitMs); }
  fallbacks.push(`${sel} (tile not on screen)`); await run(q => document.querySelector(q).click(), sel); await sleep(waitMs);
}
// Performance lab (3D biomechanics) and Injury rehab, worked through on the phone, with screenshots for the owner.
const SHOTS = process.env.SHOTS_DIR || 'docs/test-logs/ios-shots';
async function shot(name) { try { fs.mkdirSync(SHOTS, { recursive: true }); fs.writeFileSync(path.join(SHOTS, `${name}.png`), Buffer.from(await wd('GET', s('/screenshot')), 'base64')); } catch (e) { say(`note screenshot ${name} failed: ${e.message}`); } }
async function labRehab() {
  section('Performance lab (3D biomechanics) on the iPhone');
  await resetSite(); await navigate(APP, 'lab'); await waitFor(() => exists('#welcomeBtn'), 15000);
  await finishSignup({ area: 'performance' }); await sleep(1200);
  check('athlete sign-up: the sport picker opens by itself', await run(() => [...document.querySelectorAll('.sheet-wrap')].some(x => !x.hidden)));
  await shot('lab-0-athlete-sport');
  await run(() => document.querySelectorAll('.sheet-wrap').forEach(x => { x.hidden = true; }));
  await goTool('lab', 600);
  check('lab: filming guide and 4 camera slots', (await count$('.lab-cams input[type=file]')) === 4 && /not 3D/.test(await text('#lab')));
  await run(() => window.scrollTo(0, 0)); await shot('lab-1-setup');
  await tap('#labDemo', 800);
  await waitFor(() => visible('#labResult'), 30000);
  const lt = await text('#labResult');
  check('lab demo: cameras synced by the movement', /Synced by the movement/.test(lt), lt.slice(0, 200));
  check('lab demo: 3D measurements (knee bend, hips, trunk)', /Knee bend/.test(lt) && (await count$('#labTable .lab-row:not(.head)')) >= 5, `${await count$('#labTable .lab-row:not(.head)')} rows`);
  check('lab demo: what QK found (flags) in plain words', (await text('#labFlags')).trim().length > 20, (await text('#labFlags')).slice(0, 200));
  const drawn = () => run(() => { const c = document.querySelector('#labCanvas'); if (!c || !c.width) return null; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 997) h = (h * 31 + d[i]) >>> 0; return d.some(x => x) ? h : null; });
  const f1 = await drawn();
  check('lab demo: 3D skeleton drawn on the phone', f1 != null);
  await run(() => document.querySelector('#labResult').scrollIntoView({ block: 'start' })); await shot('lab-2-3d-result');
  await fill('#labScrub', '60'); await sleep(400);
  const f2 = await drawn();
  check('lab demo: scrubbing moves the skeleton (a different frame)', f2 != null && f2 !== f1);
  // Turn the 3D view: a drag on the canvas.
  await run(() => { const c = document.querySelector('#labCanvas'); c.setPointerCapture = () => {}; /* a scripted pointer can't be captured */ const r = c.getBoundingClientRect(), mk = (t, x) => new PointerEvent(t, { bubbles: true, clientX: r.left + x, clientY: r.top + r.height / 2, pointerId: 1, pointerType: 'touch', isPrimary: true });
    c.dispatchEvent(mk('pointerdown', r.width * 0.3)); c.dispatchEvent(mk('pointermove', r.width * 0.55)); c.dispatchEvent(mk('pointermove', r.width * 0.8)); c.dispatchEvent(mk('pointerup', r.width * 0.8)); });
  await sleep(300);
  const f3 = await drawn();
  check('lab demo: dragging turns the 3D view', f3 != null && f3 !== f2);
  await shot('lab-3-turned');
  await run(() => document.querySelector('#labFlags').scrollIntoView({ block: 'start' })); await shot('lab-4-findings');
  check('lab demo: saved to the athlete history without any video', await run(() => { const l = JSON.parse(localStorage.getItem('shred_qk_v1') || '{}').lab || []; return l.length >= 1 && !('frames' in l[l.length - 1]); }));

  section('Athlete Combine on the iPhone');
  await goTool('combine', 600);
  check('combine: the tests are listed', (await text('#combineRoot')).trim().length > 40, (await text('#combineRoot')).slice(0, 160));
  await run(() => window.scrollTo(0, 0)); await shot('combine-1');

  section('Injury rehab on the iPhone');
  await goTool('rehab', 600);
  await tap('[data-area=Knee]', 300); await tap('[data-cond=pfp]', 500);
  await shot('rehab-1-safety');
  const rows = await count$('#flagList .flag-q');
  check('rehab: safety check questions first', rows >= 3, `${rows} questions`);
  await run(() => { for (const r of document.querySelectorAll('#flagList .flag-q')) { const dx = r.getAttribute('data-i') === 'dx'; r.querySelector(dx ? '[data-v="1"]' : '[data-v="0"]').click(); } });
  await tap('#safetyGo', 500);
  check('rehab: movement check after the safety check', /Step 2 of 3/.test(await text('#rsheetBody')));
  await fill('#act0', 'Walking downstairs'); await tap('#aSettle [data-v=nextDay]', 200); await tap('#seePlan', 500);
  const plan = await text('#rsheetBody');
  check('rehab: a phased plan with a gentle start', /Step 3 of 3/.test(plan) && /Gentle start/.test(plan), plan.slice(0, 200));
  await shot('rehab-2-plan');
  await tap('#startPlan', 600);
  check('rehab: programme at phase 1 with exercises', /phase 1 of 3/i.test(await text('#rehabActive')) && (await count$('#rehabActive [data-train]')) >= 4);
  check('rehab: phase goals listed (what unlocks phase 2)', (await count$('#rehabActive .crit')) >= 3);
  await run(() => window.scrollTo(0, 0)); await shot('rehab-3-programme');
  check('rehab: Today now leads with the rehab session', await run(() => { document.querySelector('.tabs [data-tab=today]').click(); return true; }) && /Rehab/.test(await text('#nextCard')), (await text('#nextCard')).slice(0, 120));
}
// Every part of the combined app opens on the real iPhone: the screen shows, has content, fits the width,
// and throws no JavaScript error.
async function allScreens() {
  await resetSite(); await navigate(APP, 'all screens'); await waitFor(() => exists('#welcomeBtn'), 15000);
  // The sign-up itself, on the phone: every step, the plan, and the result.
  section('Sign-up journey on the iPhone');
  await fill('#welcomeName', 'Ali'); await tap('#welcomeBtn', 400);
  check('sign-up: 4 focus areas', (await count$('#obAreas [data-area]')) === 4);
  await tap('[data-area=physical]', 400); check('sign-up: 4 physical goals', (await count$('#obGoals [data-goal]')) === 4);
  await tap('[data-goal=recomp]', 400); check('sign-up: about you, with an age box', await visible('#aboutYears'));
  await tap('#aboutYou [data-about=gender][data-val=man]', 300); await fill('#aboutYears', '30'); await tap('#aboutNext', 400);
  check('sign-up: height and weight with unit switches', await visible('[data-hu=ftin]') && await visible('[data-wu=lb]'));
  await tap('[data-hu=ftin]', 200); await fill('#obHeightFt', '5'); await fill('#obHeightIn', '10'); await tap('[data-wu=lb]', 200); await fill('#obWeight', '170'); await tap('#obBodyNext', 400);
  check('sign-up: 5 step bands plus "Not sure"', (await count$('#obSteps [data-steps]')) === 6);
  await tap('[data-steps=very]', 600);
  check('sign-up: sleep and stress, 1 to 10', (await count$('#obSleep [data-sleep]')) === 10 && (await count$('#obStress [data-stress]')) === 10);
  await tap('#obSleep [data-sleep="5"]', 200); await tap('#obStress [data-stress="7"]', 200); await tap('#obMindNext', 600);
  const plan = await text('#obPlan');
  check('sign-up: the plan shows training, food (kcal) and mind', /Training/.test(plan) && /kcal/.test(plan) && /Mind/.test(plan), plan);
  await fill('#welcomeEmail', 'ali@example.com'); await tap('#obDone', 900);
  const prof = await run(() => window.__shred.S.profile);
  check('sign-up: saved 178 cm, 77.1 kg, age 30, steps, email, recomposition', prof.heightCm === 178 && Math.abs(prof.weightKg - 77.1) < 0.2 && prof.age === 30 && prof.stepsBand === 'very' && prof.email === 'ali@example.com' && prof.goal === 'recomp', JSON.stringify(prof).slice(0, 300));
  check('Today: day 1 is a workout, not a rest day', !/Rest is part of the plan/.test(await text('#nextCard')), await text('#nextCard'));
  check('Today: no wall of empty scores on day 1', !(await visible('#scoreCard')));
  // 19 Dec 2026 (journey brief §2 step 5): the floating button is retired; Muhammad is opened from Talk to Muhammad. Not run on a phone here.
  check('Talk to Muhammad in the top bar', await visible('#talkBtn'));
  await tap('#talkBtn', 500); await tap('#talkAssistant [data-talk-chat]', 900);
  check('Muhammad: chat opens from the button', await visible('#chatSheet'));
  await fill('#chatText', 'show me my workout'); await run(() => document.querySelector('#chatForm').requestSubmit()); await sleep(700);
  check('Muhammad: "show me my workout" lists today\'s exercises', /1\./.test(await text('#chatThread')) && /minutes/.test(await text('#chatThread')), (await text('#chatThread')).slice(-300));
  await fill('#chatText', 'add 2 roti and chicken karahi'); await run(() => document.querySelector('#chatForm').requestSubmit()); await sleep(700);
  check('Muhammad: "add 2 roti and chicken karahi" logs it', /Logged/.test(await text('#chatThread')) && /kcal/.test(await text('#chatThread')), (await text('#chatThread')).slice(-300));
  await fill('#chatText', 'मेरा वर्कआउट दिखाओ'); await run(() => document.querySelector('#chatForm').requestSubmit()); await sleep(700);
  check('Muhammad: Hindi request → Hindi reply with the exercises', /[\u0900-\u097F]/.test((await text('#chatThread')).slice(-400)) && /1\./.test((await text('#chatThread')).slice(-400)), (await text('#chatThread')).slice(-300));
  await fill('#chatText', 'میں کیا کھاؤں'); await run(() => document.querySelector('#chatForm').requestSubmit()); await sleep(700);
  check('Muhammad: Urdu request → Urdu reply with calories', /[\u0600-\u06FF]/.test((await text('#chatThread')).slice(-300)) && /\d/.test((await text('#chatThread')).slice(-300)), (await text('#chatThread')).slice(-300));
  await fill('#chatText', 'make me a diet plan, I like paratha and karahi, no beef, 3 meals'); await run(() => document.querySelector('#chatForm').requestSubmit()); await sleep(900);
  check('Muhammad: "make me a diet plan…" builds it, says what he heard', /diet plan is ready/.test((await text('#chatThread')).slice(-600)) && /no beef/.test((await text('#chatThread')).slice(-600)), (await text('#chatThread')).slice(-400));
  await fill('#chatText', "I don't like daal"); await run(() => document.querySelector('#chatForm').requestSubmit()); await sleep(700);
  check('Muhammad: "I don\'t like daal" is remembered', /No more daal/i.test((await text('#chatThread')).slice(-300)), (await text('#chatThread')).slice(-200));
  await fill('#chatText', 'take me to quran'); await run(() => document.querySelector('#chatForm').requestSubmit()); await sleep(600);
  await tap('#chatThread [data-chatgo=reader]', 900);
  check('Muhammad: "take me to quran" → the Open button opens the Quran reader', await run(() => document.querySelector('.screen.on')?.id) === 'reader');
  // Food memory on the phone: plan meals in the diary, and what QK has learned.
  await run(() => { document.querySelector('#chatSheet').hidden = true; });
  await tap('.tabs [data-tab=food]', 700);
  check('Food: plan meals still to eat today, with Ate it and Swap', /Still to eat today/.test(await text('#foodLog')) && (await count$('#foodLog [data-planswap]')) >= 1, (await text('#foodLog')).slice(0, 160));
  await tap('#foodLog [data-planswap]', 500);
  check('Food: Swap offers meals with the same calories and protein', (await count$('#foodLog .swap-opt')) >= 2, `${await count$('#foodLog .swap-opt')}`);
  check('Food: What the app has learned shows "You don\'t eat: daal"', /What the app has learned/.test(await text('#foodMemory')) && /Daal/i.test(await text('#foodMemory')), (await text('#foodMemory')).slice(0, 200));
  await run(() => document.querySelector('#foodMemory').scrollIntoView({ block: 'start' })); await shot('food-memory');
  const openOk = async (id, label) => {
    await sleep(300);
    const st = await run(q => { const el = document.getElementById(q); if (!el) return { missing: true };
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      return { shown: r.height > 0 && cs.display !== 'none' && !el.hidden, chars: (el.innerText || '').trim().length,
        overflow: Math.max(0, document.scrollingElement.scrollWidth - innerWidth), errs: (window.__qk?.errs || []).slice() }; }, id);
    check(`${label} opens on the iPhone and shows content`, st.shown && st.chars > 20, JSON.stringify(st));
    check(`${label}: no sideways scrolling`, st.overflow <= 1, `${st.overflow}px`);
    check(`${label}: no JavaScript error`, !(st.errs || []).length, (st.errs || []).join(' | '));
  };
  for (const [t, label] of [['today', 'Today tab'], ['train', 'Train tab'], ['food', 'Food tab'], ['progress', 'Me tab']]) {
    await tap(`.tabs [data-tab=${t}]`, 600); await openOk(t, label);
  }
  for (const [id, label] of [['body', 'Body hub'], ['rehab', 'Rehab'], ['combine', 'Athlete Combine'], ['lab', 'Biomechanics Lab'],
    ['scan', 'Posture scan'], ['gait', 'Gait'], ['calm', 'Calm'], ['vitals', 'Vitals'], ['fitage', 'Fitness age'], ['brain', 'Brain'],
    ['reader', 'Quran reader'], ['board', 'Leaderboard'], ['report', 'Weekly report']]) {
    try { await goTool(id, 800); await openOk(id, label); } catch (e) { check(`${label} opens on the iPhone and shows content`, false, e.message); }
  }
}
async function newFeatures() {
  section('Built on days 2 and 3: first-day guide, simpler tools, Muhammad, running, body, mind (real iPhone)');
  await resetSite(); await navigate(APP, 'new features'); await waitFor(() => exists('#welcomeBtn'), 15000); await finishSignup({ area: 'physical', goal: 'lose' }); await sleep(600);
  // The scripted sign-up skips the optional age question; a client who answers it has an age, which calorie targets need.
  await run(() => { const S = window.__shred.S; S.profile.age = 30; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }); await reload('with age'); await sleep(900);
  const chat = async t => { await run(x => { const b = document.querySelector('#chatText'); b.value = x; document.querySelector('#chatForm').requestSubmit(); }, t); await sleep(900); return run(() => [...document.querySelector('#chatThread').children].slice(-1)[0]?.innerText || ''); };
  check('sign-up asked where they live (prefilled) and saved it', !!(await run(() => window.__shred.S.profile.shopsIn)), await run(() => String(window.__shred.S.profile.shopsIn)));
  check('first-day guide: Muhammad\'s step 1 of 3 shows on Today', /1 of 3/i.test(await text('#guideCard')), await run(async () => JSON.stringify({ startedAt: window.__shred.S.profile.startedAt || null, guided: window.__shred.S.prefs?.guided || null, cards: (document.querySelector('#lifeCards')?.innerHTML || 'no #lifeCards').slice(0, 80), runBtn: !!document.querySelector('#runBtn'), toolsMore: document.querySelector('#toolsMore')?.tagName, kids: [...document.querySelector('#today').children].map(x => x.id || x.className.split(' ')[0]).join(','), fresh: /id="lifeCards"/.test(await (await fetch('index.html', { cache: 'no-store' })).text()), cached: /id="lifeCards"/.test(await (await fetch('index.html', { cache: 'force-cache' })).text()) })));
  await tap('[data-guide=next]', 300); await tap('[data-guide=next]', 300); await tap('[data-guide=next]', 400);
  check('…and it goes away after three steps', !(await exists('#guideCard')) && (await run(() => window.__shred.S.prefs.guided === true)));
  await goBody();
  const shown = () => run(() => [...document.querySelectorAll('#body .tile')].filter(t => t.offsetParent !== null).length);
  const n1 = await shown(); check('a new client sees only a few tools, with the rest behind "Show more"', n1 >= 2 && n1 <= 5 && /Show \d+ more/.test(await text('#toolsMoreHint')), `${n1} · ${await text('#toolsMoreHint')}`);
  await tap('#toolsMore', 300); check('…tapping it shows the rest', (await shown()) > n1);
  check('the recording Studio is hidden from clients', await run(() => document.querySelector('#studioCard').hidden === true));
  // Muhammad
  await tap('.tabs [data-tab=today]', 300); await tap('#talkBtn', 500); await tap('#talkAssistant [data-talk-chat]', 600);
  let r = await chat('I want to lose 10 kg in 3 weeks');
  check('Muhammad: an unrealistic goal is explained and options are offered', /doctor supervising/.test(r) && /Which one do you want/.test(r), r.slice(0, 200));
  r = await chat('the steady one');
  check('…choosing "the steady one" sets the plan and the food target', /Your food targets are updated/.test(r) && (await run(() => !!window.__shred.S.profile.goalPlan?.deficit)), r.slice(0, 160));
  r = await chat('I have a wedding on Sunday night');
  check('Muhammad: a meal out is planned with calories saved for it', /Planned\./.test(r) && /kcal saved/.test(r) && (await run(() => (window.__shred.S.food.events || []).length >= 1)), r.slice(0, 160));
  r = await chat('I wake up at 6, heavy training at 7 for 90 minutes, work 10 to 6, sleep at 11');
  check('Muhammad: a daily routine is understood and saved', /Got your day/.test(r) && (await run(() => window.__shred.S.profile.routine?.sessions?.length === 1)), r.slice(0, 160));
  r = await chat('how much water should I drink for a 90 min session in the heat');
  check('Muhammad: fluids and salts answer', /litres of drinks a day/.test(r) && /sodium per litre/.test(r), r.slice(0, 160));
  r = await chat('add 2 roti and daal');
  check('Muhammad: logging food still works', /Logged:/.test(r), r.slice(0, 120));
  r = await chat('kal raat shaadi hai');
  check('Muhammad: Roman Urdu "kal raat shaadi hai" is understood as a meal out', /Planned\./.test(r), r.slice(0, 120));
  await tap('#chatClose', 400);
  check('Today shows the goal card', await exists('#goalCard'));
  // Food: plan follows the routine
  await run(async () => { const F = await import('./js/food.js'); F.chatMakePlan('desi food, chicken and daal, 4 meals'); }); await tap('.tabs [data-tab=food]', 700);
  check('diet plan shows clock times and "after training"', /after training/i.test(await text('#foodPlan')) && await exists('#planTiming'), (await text('#foodPlan')).slice(0, 160));
  // Running
  await tap('.tabs [data-tab=train]', 400); await tap('#runBtn', 500);
  await run(() => { document.querySelector('#runTestKind').value = '5000'; document.querySelector('#runTestKind').dispatchEvent(new Event('change', { bubbles: true })); }); await fill('#runTestTime', '25:00'); await tap('#runTestSave', 500);
  check('running: a 5 km time sets the paces', /Your paces/.test(await text('#rsheetBody')) && /Threshold/.test(await text('#rsheetBody')), (await text('#rsheetBody')).slice(0, 160));
  await run(() => { document.querySelector('#runPlanId').value = 'k10'; }); await fill('#runLongest', '8'); await fill('#runWeekly', '20'); await tap('#runPlanStart', 500);
  check('running: a 10K plan starts at week 1 with sessions to tick off', /Week 1 of 10/.test(await text('#rsheetBody')) && await exists('[data-rundone]'), (await text('#rsheetBody')).slice(0, 200));
  check('running sheet fits the screen', await run(() => { const el = document.querySelector('#rsheetBody'); return el.scrollWidth <= el.clientWidth + 1; }));
  await shot('new-running');
  await run(() => { document.querySelector('#rsheet').hidden = true; });
  check('athlete-only "situations" button is hidden for a non-athlete', await run(() => document.querySelector('#situationsBtn').offsetParent === null));
  // Progress
  await tap('.tabs [data-tab=progress]', 600);
  check('Progress: "Personal to you" and "Your journey" cards', /Getting to know you|Learning your pattern|Built around you/.test(await text('#learnCard')) && /Your journey/i.test(await text('#lifeCard')));
  // Body: inches, known body fat
  await goTool('scan', 800); await tap('[data-tape=in]', 300);
  check('body: the tape switches to inches', (await text('[data-tapeunit]')) === 'in');
  await run(() => document.querySelectorAll('#scan details').forEach(d => { d.open = true; })); await fill('#bNeck', '15'); await fill('#bWaist', '34'); await fill('#bKnown', '18'); await tap('#calcBf', 400);
  check('body: a known body-fat figure is used as given; the waist is saved in cm', await run(() => { const x = window.__shred.S.scans.at(-1); return x.bf === 18 && x.bfFrom === 'device' && Math.abs(x.waistCm - 86.4) < 0.2; }), await run(() => JSON.stringify(window.__shred.S.scans.at(-1))));
  // Mind
  await goTool('brain', 800); if (!(await exists('[data-brain=gratitude]'))) { await run(() => document.querySelector('[data-go=brain]')?.click()); await waitFor(() => exists('[data-brain=gratitude]'), 6000); }
  check('mind tools are on the Brain screen', await exists('#brain [data-brain=gratitude]'), await run(() => JSON.stringify({ brainOn: document.querySelector('#brain')?.classList.contains('on'), tools: !!document.querySelector('#mindTools'), any: document.querySelectorAll('[data-brain]').length })));
  await run(() => document.querySelector('[data-brain=gratitude]').click()); await sleep(500);
  await fill('#gt0', 'Good session'); await tap('#gtSave', 400);
  check('mind: three good things saves', /Saved/.test(await text('#gtBox')) && (await run(() => window.__shred.S.reflect.gratitude.length === 1)));
  await tap('#gtFin', 300);
  check('reaction drills for athletes are hidden for a non-athlete', await run(() => document.querySelector('#sportReact').offsetParent === null));
  // Face lock
  const lock = await run(async () => { const L = await import('./js/lock.js'); return { supported: await L.lockSupported(), secure: isSecureContext }; }).catch(() => null);
  say(`note face lock: this iPhone ${lock?.supported ? 'supports' : 'does NOT report support for'} the phone's own Face ID lock in Safari (secure page: ${lock?.secure}). Turning it on needs a real Face ID scan, which automation cannot do: test by hand in Settings → Face lock.`);
  check('face lock: the switch is offered in Settings when the phone supports it', !lock?.supported || (await run(() => !document.querySelector('#pLockBtn').hidden)));
  // Athlete view
  await run(() => { const S = window.__shred.S; S.athlete = { sport: 'cricket', role: 'spin', phase: 'pre' }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }); await reload('athlete'); await sleep(900);
  await tap('.tabs [data-tab=train]', 400); await tap('#situationsBtn', 500);
  check('athlete: the situations sheet gives advice for their sport', /Carbohydrate|Training/i.test(await text('#sitRows')) && (await run(() => document.querySelector('#sitSport').value === 'cricket')), (await text('#sitRows')).slice(0, 160));
  await run(() => { const el = document.querySelector('#sitWhat'); el.value = 'bowling'; el.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(400);
  check('cricket: fast-bowling workload guidance shows', /balls a week|overs a spell/.test(await text('#sitRows')), (await text('#sitRows')).slice(0, 160));
  await shot('new-situations');
  await run(() => { document.querySelector('#rsheet').hidden = true; });
  check('no sideways scrolling anywhere in this run', await run(() => document.documentElement.scrollWidth <= innerWidth + 1));
}
async function matrixOnPhone() {
  section('Scenario matrix on the iPhone: every department, run by the phone itself');
  await navigate(APP, 'matrix'); await sleep(800);
  try { await wd('POST', s('/timeouts'), { script: 600000, pageLoad: 60000, implicit: 0 }); } catch { /* optional */ }
  const count = await runAsync(async () => { window.__matrix = await import('./tools/matrix-core.mjs'); return window.__matrix.departmentCount(); });
  check('the matrix loaded on the phone', count >= 30, String(count));
  let total = 0, broken = 0, ms = 0;
  for (let i = 0; i < count; i++) {
    const d = await runAsync(async k => window.__matrix.runDept(k), i);
    total += d.n; ms += d.ms; const nb = d.breaks.reduce((a, b) => a + b[1], 0); broken += nb;
    check(`${d.title}: ${d.n.toLocaleString('en-GB')} cases on the phone, no rule broken (${d.ms} ms)`, nb === 0 && d.crashed === 0, d.breaks.slice(0, 3).map(b => `${b[0]} × ${b[1]} e.g. ${b[2]}`).join(' | '));
  }
  const t = await run(() => window.__matrix.userTimings());
  say(`note matrix on the iPhone: ${total.toLocaleString('en-GB')} cases in ${(ms / 1000).toFixed(1)} s of phone processor time; ${broken} rule breaks.${t ? ` 50,000 simulated users: median ${t.median.toFixed(2)} ms each, 95% under ${t.p95.toFixed(2)} ms, slowest ${t.max.toFixed(1)} ms.` : ''}`);
  check('at least 100,000 cases ran on the phone', total >= 100000, String(total));
  try { await wd('POST', s('/timeouts'), { script: 60000, pageLoad: 60000, implicit: 0 }); } catch { /* optional */ }
}
async function deepOnPhone() {
  section('Deep run on the iPhone: 100,000+ cases in every department, run by the phone itself');
  await navigate(APP, 'deep'); await sleep(800);
  try { await wd('POST', s('/timeouts'), { script: 120000, pageLoad: 60000, implicit: 0 }); } catch { /* optional */ }
  const count = await runAsync(async () => { window.__deep = await import('./tools/deep.mjs'); return window.__deep.partCount(); });
  check('the deep run loaded on the phone', count >= 20, String(count));
  const t0 = Date.now();
  for (let k = 0; k < count; k++) {
    let d, last = 0;
    do { d = await runAsync(async i => window.__deep.step(i, 5000), k); if (Date.now() - last > 60000) { last = Date.now(); if (!d.done) say(`note … ${d.title.slice(0, 50)}: ${d.at.toLocaleString('en-GB')} of ${d.total.toLocaleString('en-GB')}`); } } while (!d.done);
    check(`${d.title}: ${d.cases.toLocaleString('en-GB')} cases on the phone, no rule broken (${(d.ms / 1000).toFixed(1)} s)`, d.broken === 0 && d.crashed === 0, d.breaks.slice(0, 3).map(b => `${b[0]} × ${b[1]} e.g. ${b[2]}`).join(' | '));
    if (d.note) say(`note ${d.note}`);
  }
  const sum = await run(() => window.__deep.summary());
  for (const g of sum) check(`${g.title}: at least 100,000 cases on the phone (${g.cases.toLocaleString('en-GB')})`, g.cases >= 100000 && g.broken === 0, `${g.cases} cases, ${g.broken} rule breaks`);
  say(`note deep run on the iPhone: ${sum.reduce((a, g) => a + g.cases, 0).toLocaleString('en-GB')} cases across ${sum.length} departments in ${((Date.now() - t0) / 60000).toFixed(1)} minutes; ${sum.reduce((a, g) => a + g.broken, 0)} rule breaks.`);
  try { await wd('POST', s('/timeouts'), { script: 60000, pageLoad: 60000, implicit: 0 }); } catch { /* optional */ }
}
async function reopenCycle(label) { await navigate(APP, label); await waitFor(() => exists('#welcomeBtn'), 15000); await goCycle(); await sleep(300); }

// ---------- mobile-layout measurement (copied from tests/mobile-layout.cjs; runs in the page) ----------
function measure() {
  const W = window.innerWidth, out = { overflowPx: Math.max(0, document.scrollingElement.scrollWidth - W), wide: [], small: [], smallText: [] };
  const name = el => { const id = el.id ? `#${el.id}` : '', act = el.dataset?.act ? `[data-act=${el.dataset.act}]` : el.dataset?.tab ? `[data-tab=${el.dataset.tab}]` : el.dataset?.go ? `[data-go=${el.dataset.go}]` : '';
    const txt = (el.getAttribute('aria-label') || el.textContent || el.value || el.name || '').trim().replace(/\s+/g, ' ').slice(0, 24); return `${el.tagName.toLowerCase()}${id}${act}${txt ? ` "${txt}"` : ''}`; };
  const visible = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[hidden]'); };
  const inScroller = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return true; } return false; };
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > W + 1 && !inScroller(el) && getComputedStyle(el).position !== 'fixed') out.wide.push(`${name(el)} (right edge ${Math.round(r.right)} > ${W})`);
  }
  for (const el of document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button]')) {
    if (!visible(el) || el.disabled) continue;
    const t = (el.type === 'checkbox' || el.type === 'radio') && el.closest('label') ? el.closest('label') : el;
    if (el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.parentElement && /^(P|LI|SPAN|SMALL|TD)$/.test(el.parentElement.tagName)) continue;
    const r = t.getBoundingClientRect();
    if (r.width < 24 - 0.5 || r.height < 24 - 0.5) out.small.push(`${name(el)} ${Math.round(r.width)}×${Math.round(r.height)}`);
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && !['checkbox', 'radio', 'range', 'button', 'submit', 'file', 'color'].includes(el.type) && parseFloat(getComputedStyle(el).fontSize) < 16) out.smallText.push(`${name(el)} ${getComputedStyle(el).fontSize}`);
  }
  const vp = document.querySelector('meta[name=viewport]')?.content || '';
  out.zoomDisabled = /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/.test(vp);
  out.wide = [...new Set(out.wide)]; out.small = [...new Set(out.small)]; out.smallText = [...new Set(out.smallText)];
  return out;
}
async function layout(label) {
  await sleep(400);
  const m = await run(measure);
  check(`iPhone · ${label}: nothing wider than the screen`, m.overflowPx <= 1 && m.wide.length === 0, `${m.overflowPx}px sideways; ${m.wide.slice(0, 4).join('; ')}`);
  check(`iPhone · ${label}: every control at least 24×24 px`, m.small.length === 0, `${m.small.length}: ${m.small.slice(0, 6).join('; ')}`);
  check(`iPhone · ${label}: input text at least 16 px (no iOS zoom on focus)`, m.smallText.length === 0, m.smallText.slice(0, 6).join('; '));
  return m;
}

// ---------- scenarios ----------
async function cycleE2E() {
  section('Cycle section of tests/e2e.cjs');
  await resetSite(); await navigate(APP, 'e2e');
  await waitFor(() => exists('#welcomeName'), 15000);
  await fill('#welcomeName', 'Sara'); await tap('#welcomeBtn', 400);
  await goBody();
  check('cycle: hidden by default (flag off)', !(await visible('#cycleTile')));
  await tap('.tabs [data-tab=progress]'); await tap('#diagCard summary'); await tap('#flagCycle'); await tap('#diagCard summary');
  await goBody(); check('cycle: tile shown once the prototype flag is on', await visible('#cycleTile'));
  await tap('[data-go=cycle]', 600); await waitFor(() => exists('#cyConsent'));
  const ct = await text('#cyConsent');
  check('cycle: consent screen first, says no sharing and not contraception', /not contraception/.test(ct) && /Nothing is shared/.test(ct));
  await tap('[data-act=consent]');
  check('cycle: consent needs the box ticked', await visible('#cyConsent'));
  await checkBox('#cyAgree'); await tap('[data-act=consent]', 600); await waitFor(() => exists('#cyEstimate'));
  check('cycle: no history → "not enough data", no range', /Not enough data/.test(await text('#cyHeadline')) && !(await exists('.cy-range')));
  for (const n of [-161, -132, -101, -71, -41, -10]) { await fill('#cyDate', dayStr(n)); await tap('[data-act=logStart]'); }
  const detail = await text('#cyDetail');
  check('cycle: 5 cycles → dates from past cycles, explained, never called a prediction interval', /From your past cycles/.test(await text('#cyHeadline')) && /between 29 and 31 days/.test(detail) && await visible('.cy-range') && !/Estimated range/.test(await text('#cyEstimate')), detail);
  check('cycle: "may come earlier or later" is visible without opening any section', await visible('#cyOutside') && /earlier or later/.test(await text('#cyOutside')));
  await fill('#cyDate', dayStr(-3)); await tap('[data-act=logSpotting]');
  check('cycle: spotting logged without changing the estimate', (await text('#cyDetail')) === detail);
  await tap('#cyHistory summary');
  await fill('#cyHistory [data-pid] [data-edit=start]', dayStr(-16)); await sleep(400);
  check('cycle: correcting the latest start updates the estimate', /between 25 and 31 days/.test(await text('#cyDetail')), await text('#cyDetail'));
  await tap('#cySettings summary'); await tap('#cySettings [data-cat=energy]', 500);
  await selectOption('#cyLog [data-sym=energy]', 'low'); await tap('[data-act=saveDay]');
  check('cycle: optional symptom (energy) logged after switching it on', /\(current\)[\s\S]*energy low/.test(await text('#cyHistory')));
  check('cycle: symptom-pattern findings hidden by default (research flag off)', !(await exists('#cyPatterns')) && !(await exists('#cyInsight')));
  await tap('#cySettings [data-flag=patternInsights]', 500);
  check('cycle: research flag on → pattern card shown, labelled unvalidated', /Energy: not enough data/.test(await text('#cyPatterns')) && /unvalidated/.test(await text('#cyPatterns')));
  await tap('[data-act=remindersOn]', 500); await tap('[data-act=addRem]', 500);
  check('cycle: reminder added with its next time and reason', (await count$('#cyReminders [data-rid]')) === 1 && /You asked for a daily reminder/.test(await text('#cyReminders')));
  await tap('#cyReminders [data-act=pauseRem]', 500);
  check('cycle: reminder paused', /Resume/.test(await text('#cyReminders [data-rid]')));
  await tap('#cyReminders [data-act=delRem]', 500);
  check('cycle: reminder deleted', (await count$('#cyReminders [data-rid]')) === 0);
  await tap('[data-act=wearableOn]', 1500);
  const wtxt = await text('#cyWearable');
  check('cycle: demo wearable labelled synthetic, skin temp not core temp, DS07 unavailable', /synthetic demo/.test(wtxt) && /°C/.test(wtxt) && /Not core body temperature/.test(wtxt) && /SWL DS07 \(not available\)/.test(wtxt), wtxt.slice(0, 200));
  await tap('#cySettings [data-flag=phaseEducation]', 500);
  check('cycle: phase education (opt-in) has a "not enough data" state, no day-14 assumption', /Not enough data|Menstruation/.test(await text('#cyPhase')) && !/day 14/i.test(await text('#cyPhase')));
  const rawRecord = () => runAsync(async () => { const m = await import('/js/cycle/store.js'); return m.indexedDbStorage().snapshot(localStorage.getItem('shred_cycle_uid')); });
  const ls = await run(() => Object.fromEntries(Object.entries(localStorage)));
  const rec = await rawRecord();
  check('cycle: stored encrypted in IndexedDB (no dates or words in the stored value)', !!rec?.text && /AES-GCM/.test(rec.text) && !/20\d\d-|spotting|energy/.test(rec.text));
  check('cycle: no cycle record left in localStorage', !Object.keys(ls).some(k => k.startsWith('shred_cycle_v1:')));
  check('cycle: nothing cycle-related in the main store or error log', !/spotting|period|energy|cycle/i.test((ls.shred_qk_v1 || '') + (ls.shred_errors_v1 || '')));

  // Data survives a full reload (extra check for the real phone): reload the page and read the history back.
  const before = await run(() => [...document.querySelectorAll('#cyHistory [data-edit=start]')].map(e => e.value).sort()), detailBefore = await text('#cyDetail');
  await reload('e2e after reload');
  await waitFor(() => exists('#welcomeBtn') || exists('.tabs'), 15000); await goCycle(); await waitFor(() => exists('#cyHistory'));
  if (!(await exists('#cyHistory[open]'))) await tap('#cyHistory summary');
  const after = await run(() => [...document.querySelectorAll('#cyHistory [data-edit=start]')].map(e => e.value).sort());
  check('reload: every logged period start is still there after a full page reload', before.length === 6 && JSON.stringify(before) === JSON.stringify(after), `before ${before.length}, after ${after.length}`);
  check('reload: the logged energy symptom is still there', /energy low/.test(await text('#cyHistory')));
  check('reload: the estimate is unchanged', (await text('#cyDetail')) === detailBefore, await text('#cyDetail'));
  // A brand-new page load from the address (not a reload) too.
  await reopenCycle('e2e fresh load');
  check('reload: still there after opening the address again (new page load)', /From your past cycles/.test(await text('#cyHeadline')));

  if (!(await exists('#cySettings[open]'))) await tap('#cySettings summary');
  await run(() => { window.__qk.blobs = []; });
  await tap('[data-act=export]', 1200);
  const blob = await waitFor(() => run(() => window.__qk.blobs.find(b => b.includes('shred-cycle-export')) || null), 5000);
  let exp = null; try { exp = JSON.parse(blob); } catch { /* not JSON */ }
  check('cycle: export contains the user\'s data (file content handed to Safari)', exp?.format === 'shred-cycle-export' && exp.data.periods.length === 6, blob ? blob.slice(0, 80) : 'no export file seen');
  await tap('[data-act=deleteAll]', 900);
  const gone = await rawRecord();
  check('cycle: delete all → data gone and consent asked again', await visible('#cyConsent') && gone?.text === null);
  await reopenCycle('e2e after delete');
  check('cycle: after delete + reload, nothing comes back', await visible('#cyConsent') && !(await exists('#cyUnavailable')));

  // Recovery path: unreadable data → reset button → consent screen.
  await checkBox('#cyAgree'); await tap('[data-act=consent]', 600);
  await runAsync(async () => {
    const uid = localStorage.getItem('shred_cycle_uid'), m = await import('/js/cycle/store.js'), snap = await m.indexedDbStorage().snapshot(uid);
    await new Promise((res, rej) => { const r = indexedDB.open('shred_cycle_keys', 2); r.onsuccess = () => { const db = r.result, t = db.transaction('records', 'readwrite');
      t.objectStore('records').put(JSON.stringify({ v: 2, gen: snap.gen, rev: 1, alg: 'AES-GCM-256', iv: 'AAAAAAAAAAAAAAAA', ct: 'AAAAAAAAAAAAAAAAAAAAAA==' }), uid); t.oncomplete = () => { db.close(); res(); }; t.onerror = rej; }; r.onerror = rej; });
  });
  await reopenCycle('e2e unreadable');
  const stuck = await visible('#cyUnavailable') && await visible('[data-act=resetStorage]');
  if (stuck) await tap('[data-act=resetStorage]', 900);
  check('unreadable data: a reset button is offered and returns to the consent screen', stuck && await visible('#cyConsent'));
  say('note not ported from e2e.cjs: two-tab tests (one Safari tab per WebDriver session on iPhone) and the mood-purge export test.');
}

async function pregnancy() {
  section('tests/cycle-ui-pregnancy.cjs');
  const openSit = async () => { if (!(await visible('#cyPregDue'))) await tap('#cySituation summary', 250); };
  const startPregnancy = async due => { await openSit(); await fill('#cyPregDue', due); await tap('[data-act=pregStart]', 800); };
  await openCycle({ flags: { cycleTracking: true } });
  await tap('#cySituation summary', 250);
  check('flag off: no pregnancy mode form', !(await exists('#cyPregDue')));
  await openCycle({ flags: { cycleTracking: true, pregnancyMode: true, companion: true } });
  await startPregnancy(plus(140));
  const card = await text('#cyPregnancy');
  check('pregnancy card: weeks today from her due date', /20 weeks/.test(card), card.slice(0, 200));
  check('…trimester and due date shown, described as an estimate', /trimester/i.test(card) && /estimate/i.test(card));
  check('…urgent warning signs are one tap away', /warning signs/i.test(card) && /bleeding/i.test(await text('#cyPregWarn')));
  check('…sources shown', /ACOG/.test(card));
  check('the dates-only estimate is paused', /paused/i.test(await text('#cyEstimate')));
  check('Zara checks in on the day a new week starts', /20 weeks/.test(await text('#cyCompanion')));
  await tap('#cySettings summary', 250);
  check('pregnancy symptoms can be switched on in settings', await exists('[data-cat=nausea]'));
  // Real-phone extra: the pregnancy card survives a full reload.
  await reload('pregnancy reload'); await goCycle(); await waitFor(() => exists('#cyPregnancy'));
  check('reload: pregnancy card and due date still there after a full reload', /20 weeks/.test(await text('#cyPregnancy')));
  await fill('#cyBirthDate', plus(0)); await tap('[data-act=pregBirth]', 800);
  check('"My baby was born": the pregnancy card is replaced by the postpartum card', !(await exists('#cyPregnancy')) && await exists('#cyPostpartum'));
  const pp = await text('#cyPostpartum');
  check('postpartum card: bleeding after birth is not a period; mood; check-ups; warning signs', /not a period/i.test(pp) && /2 weeks/.test(pp) && /12 weeks/.test(pp) && /warning signs/i.test(pp), pp.slice(0, 240));
  await tap('#cyPpWarn summary', 250);
  check('iPhone: postpartum card fits the screen', (await run(() => Math.max(0, document.scrollingElement.scrollWidth - window.innerWidth))) === 0);

  await openCycle({ flags: { cycleTracking: true, pregnancyMode: true } });
  await startPregnancy(plus(200));
  await fill('#cyEndDate', plus(0)); await tap('[data-act=pregEnded]', 800);
  check('"My pregnancy ended": mode ends without asking why, and no postpartum card', !(await exists('#cyPregnancy')) && !(await exists('#cyPostpartum')));
  check('a gentle message is shown', /sorry/i.test(await text('#cyPregEnded')));

  await openCycle({ flags: { cycleTracking: true, pregnancyMode: true } });
  await openSit(); await fill('#cyPregDue', plus(400)); await tap('[data-act=pregStart]', 700);
  check('an impossible due date is refused and nothing starts', !(await exists('#cyPregnancy')));

  await openCycle({ flags: { cycleTracking: true, pregnancyMode: true, companion: true } });
  await startPregnancy(plus(140)); await tap('#cyPregWarn summary', 250);
  check('iPhone: pregnancy card (warning signs open) fits the screen', (await run(() => Math.max(0, document.scrollingElement.scrollWidth - window.innerWidth))) === 0);
}

async function companion() {
  section('tests/cycle-ui-companion.cjs');
  const setup = async flags => { await openCycle({ flags }); await tap('#cySettings summary', 250); await checkBox('[data-cat=pain]'); await sleep(400); await tap('[data-act=logStart]', 700); };
  await setup({ cycleTracking: true });
  check('flag off: no companion card', !(await exists('#cyCompanion')));
  await setup({ cycleTracking: true, companion: true, comfortSuggestions: true });
  const card = await text('#cyCompanion');
  check('day 1 of a period: Zara asks how she is feeling (renamed from QK)', /how are you feeling/i.test(card) && /Zara/.test(card) && !/QK/.test(card), card.slice(0, 160));
  check('the card says her answers stay on her phone', /stay on this phone/i.test(card));
  check('the companion card is the first card on the screen (above the estimate)', await run(() => { const a = document.querySelector('#cyCompanion'), e = document.querySelector('#cyEstimate'); return !!a && !!e && !!(a.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING); }));
  check('it says why it is asking', /why/i.test(card));
  await tap('#cyCompanion [data-act=companionAnswer][data-ans=cramps]', 350);
  check('"Cramps" asks how strong, in one tap', (await count$('#cyCompanion [data-act=companionSeverity]')) === 3);
  await tap('#cyCompanion [data-act=companionSeverity][data-sev=moderate]', 800);
  check('after answering, the check-in closes for today', !(await exists('#cyCompanion')));
  check('her answer is saved in today\'s log', (await value('[data-sym=pain]')) === 'moderate');
  check('and what helped her before is offered (comfort card)', await exists('#cyComfort'));
  await reopenCycle('companion reload');
  check('reload: the saved answer (pain moderate) is still there after reopening', (await value('[data-sym=pain]')) === 'moderate');

  await setup({ cycleTracking: true, companion: true });
  if (!(await visible('#cyCompanionName'))) await tap('#cySettings summary', 250);
  await fill('#cyCompanionName', 'Amna'); await tap('[data-act=companionName]', 700);
  check('she can rename her companion in settings', /Amna/.test(await text('#cyCompanion')), await text('#cyCompanion'));

  await setup({ cycleTracking: true, companion: true });
  await tap('#cyCompanion [data-act=companionDismiss]', 700);
  check('"Not now" hides it', !(await exists('#cyCompanion')));
  await reopenCycle('companion dismissed');
  check('…and it stays hidden for the rest of today', !(await exists('#cyCompanion')));
}

async function adjust() {
  section('tests/cycle-ui-adjust.cjs');
  await openCycle({ flags: { cycleTracking: true } }); await tap('[data-act=logStart]', 700);
  check('flag off: no band-adjusted card', !(await exists('#cyAdjusted')));
  await openCycle({ flags: { cycleTracking: true, temperatureEstimate: true } }); await tap('[data-act=logStart]', 700);
  const card = await text('#cyAdjusted');
  check('flag on: the card is labelled research', /research/i.test(card), card.slice(0, 160));
  check('with no band data it says why it cannot adjust (band not connected)', /band is not connected/i.test(card), card);
  check('it states the evidence: synthetic only, not validated', /synthetic/i.test(card) && /not been validated/i.test(card));
  check('the dates-only estimate is still shown', await exists('#cyEstimate'));
  check('it never mentions ovulation or fertility', !/ovulat|fertil/i.test(card));
  check('when neither model can estimate, the card says "Not enough data yet."', /Not enough data yet\./.test(card), card);
}

async function privacy() {
  section('tests/privacy-check.cjs (every feature on)');
  const MARK = 'Zephyrine';
  harvested.hosts.length = 0; const logsFrom = harvested.logs.length;
  await openCycle({ flags: ALL });
  await tap('#cySettings summary', 250); await checkBox('[data-cat=pain]'); await sleep(400);
  await fill('#cyCompanionName', MARK); await tap('[data-act=companionName]', 600);
  await tap('[data-act=logStart]', 700);
  await selectOption('[data-sym=pain]', 'severe');
  if (await exists('[data-act=saveDay]')) await tap('[data-act=saveDay]', 700);
  if (!(await visible('#cyPregDue'))) await tap('#cySituation summary', 250);
  const due = plus(150); await fill('#cyPregDue', due); await tap('[data-act=pregStart]', 800);
  check('flows ran: pregnancy card shown', await exists('#cyPregnancy'));
  const stored = await runAsync(async () => {
    const out = [JSON.stringify({ ...localStorage })];
    const dbs = indexedDB.databases ? await indexedDB.databases() : [{ name: 'shred_cycle_keys' }];
    for (const { name } of dbs) {
      const db = await new Promise((res, rej) => { const r = indexedDB.open(name); r.onsuccess = () => res(r.result); r.onerror = rej; });
      for (const st of db.objectStoreNames) {
        const all = await new Promise(res => { const q = db.transaction(st).objectStore(st).getAll(); q.onsuccess = () => res(q.result); q.onerror = () => res([]); });
        out.push(JSON.stringify(all, (k, v) => (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) ? `[bytes:${v.byteLength}]` : (typeof CryptoKey !== 'undefined' && v instanceof CryptoKey) ? '[CryptoKey]' : v));
      }
      db.close();
    }
    return out.join('\n');
  });
  const secrets = [MARK, 'severe', due];
  await reload('privacy reload'); await goCycle(); await sleep(500);
  if (!(await visible('#cyCompanionName'))) await tap('#cySettings summary', 250);
  check('the data was saved (read back after a full reload: pain, companion name, due date)', (await value('[data-sym=pain]')) === 'severe' && (await value('#cyCompanionName')) === MARK && await exists('#cyPregnancy'));
  check('3. nothing she logged is readable in browser storage (encrypted at rest)', secrets.every(x => !stored.includes(x)) && stored.length > 0, `found: ${secrets.filter(x => stored.includes(x)).join(', ')}`);
  await harvest(pageLabel); pageLabel = 'privacy (after harvest)';
  const hosts = [...new Set(harvested.hosts)], fonts = hosts.filter(h => /fonts\.(googleapis|gstatic)\.com$/.test(h)), other = hosts.filter(h => !fonts.includes(h));
  check('1. no requests to any other server (performance resource entries)', other.length === 0, other.join(','));
  if (fonts.length) say(`note Google Fonts requested (${fonts.join(', ')}): no health data, but it reveals the visit to Google. Self-hosting the fonts is an open decision.`);
  const leaked = harvested.logs.slice(logsFrom).filter(l => secrets.some(x => l.includes(x)));
  check('2. nothing she logged appears in the console (output after page load)', leaked.length === 0, leaked.slice(0, 3).join(' | '));
}

async function mobileLayout() {
  section('tests/mobile-layout.cjs on the real iPhone screen');
  await resetSite(); await run(f => localStorage.setItem('shred_flags_v1', JSON.stringify(f)), ALL);
  await navigate(APP, 'layout'); await waitFor(() => exists('#welcomeBtn'), 15000);
  const first = await layout('welcome');
  check('iPhone: pinch-zoom is not disabled', first.zoomDisabled === false);
  await tap('#welcomeBtn');
  for (const tab of ['today', 'train', 'food', 'progress']) { await tap(`.tabs [data-tab=${tab}]`); await layout(`${tab} tab`); }
  for (const id of ['body', 'rehab', 'combine', 'lab', 'brain', 'reader']) { await goTool(id, 700); await layout(`${id} screen`); }
  await goTool('cycle', 600); await layout('cycle consent');
  await checkBox('#cyAgree'); await tap('[data-act=consent]', 500);
  await runAsync(async today => {
    const S = await import('/js/cycle/store.js'), M = await import('/js/cycle/model.js'), D = await import('/js/cycle/dates.js');
    const repo = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: localStorage.getItem('shred_cycle_uid') });
    await repo.update(s => {
      for (const k of ['energy', 'mood', 'sleep', 'pain', 'training']) try { M.setCategory(s, k, true); } catch { /* category may not exist */ }
      const last = D.addDays(today, -12), starts = Array.from({ length: 5 }, (_, i) => D.addDays(last, -29 * (4 - i)));
      for (const st of starts) M.logPeriodStart(s, st, { today });
      starts.slice(0, 4).forEach(st => { for (let k = 1; k <= 29; k++) M.logDay(s, D.addDays(st, k - 1), { energy: k > 22 ? 'low' : 'usual' }, { today }); });
      M.logDay(s, today, { pain: 'moderate' }, { today });
      M.setSituation(s, 'perimenopause', true); for (const k of ['hotFlushes', 'focus']) M.setCategory(s, k, true);
    });
  }, dayStr(0));
  await goTool('cycle', 700);
  await layout('cycle screen with synthetic history');
  const sumSel = await run(() => { const b = [...document.querySelectorAll('[data-act=summary]')].find(e => e.getBoundingClientRect().width > 0); if (!b) return null; b.setAttribute('data-qk-sum', '1'); return '[data-qk-sum="1"]'; });
  if (sumSel) { await tap(sumSel, 600); await layout('cycle summary'); } else say('note the summary button was not shown in this state (same as the Playwright test, which skips it)');
}

// ---------- main ----------
(async () => {
  let sessionCaps = null;
  try {
    // IOS_UDID names the phone. Without it safaridriver can refuse ("Some devices were found, but could not be used")
    // when the Mac also sees another Apple device.
    const sess = await wd('POST', '/session', { capabilities: { alwaysMatch: { platformName: 'iOS', browserName: 'Safari', ...(process.env.IOS_UDID ? { 'safari:deviceUDID': process.env.IOS_UDID } : {}) } } });
    sid = sess.sessionId; sessionCaps = sess.capabilities;
  } catch (e) { console.error(`Could not start Safari on the iPhone: ${e.message}`); say(`could not start a session: ${e.message}`); out.end(); process.exit(2); }
  try { await wd('POST', s('/timeouts'), { script: 60000, pageLoad: 60000, implicit: 0 }); } catch { /* optional */ }
  say(`# Shred by QK — real iPhone Safari run, ${new Date().toString()}`);
  say(`app: ${APP}  (served from this Mac over HTTPS on the local network; synthetic data only)`);
  say(`safaridriver session capabilities: ${JSON.stringify(sessionCaps)}`);
  const started = Date.now();
  try {
    await wd('POST', s('/url'), { url: APP });
    await waitFor(() => run(() => document.readyState === 'complete'), 30000); await run(HOOKS);
    const env = await run(() => ({ ua: navigator.userAgent, secure: window.isSecureContext, crypto: !!(window.crypto && crypto.subtle), w: innerWidth, h: innerHeight, dpr: devicePixelRatio, standalone: !!navigator.standalone, title: document.title, sw: !!navigator.serviceWorker, idb: !!window.indexedDB, notif: typeof Notification }));
    say(`device: ${JSON.stringify(env)}`);
    // Tap self-test: does a WebDriver element click on this iOS version deliver a real "click" to the page?
    // (On iOS 27.2.1 it does not: touchstart arrives, but touchend only arrives when the next tap starts, so no click
    // fires and the next tap is reported "intercepted". When that happens every tap falls back to a script click.)
    await run(() => { const b = document.createElement('button'); b.id = '__qkTap'; b.textContent = 'tap test'; b.style.cssText = 'position:fixed;top:120px;left:40px;width:200px;height:60px;z-index:2147483647'; window.__qkTapped = []; for (const t of ['touchstart', 'touchend', 'click']) b.addEventListener(t, () => window.__qkTapped.push(t)); document.body.appendChild(b); });
    const { [EL]: tid } = await wd('POST', s('/element'), { using: 'css selector', value: '#__qkTap' });
    try { await wd('POST', s(`/element/${tid}/click`), {}); } catch (e) { say(`note tap self-test click error: ${e.message}`); }
    await sleep(800);
    tapEvents = await run(() => { const v = window.__qkTapped; document.getElementById('__qkTap')?.remove(); return v; });
    say(tapEvents.includes('click') ? `note tap self-test: WebDriver taps deliver real clicks on this phone (${tapEvents.join(', ')})`
      : `note tap self-test: a WebDriver tap did NOT deliver a click on this phone (events seen: ${tapEvents.join(', ') || 'none'}). This is a safaridriver limitation, so taps below fall back to script clicks; finger taps are covered by the manual checklist instead.`);
    section('Secure context');
    check('the app loaded over HTTPS with the local certificate trusted (secure context)', env.secure === true && /Shred/i.test(env.title + (await text('body')).slice(0, 2000)), JSON.stringify(env));
    check('Web Crypto (crypto.subtle) is available', env.crypto === true);
    if (!env.secure) throw new Error('not a secure context: the certificate is not trusted on the iPhone');
    for (const [name, fn] of [['all screens', allScreens], ['new features', newFeatures], ['matrix', matrixOnPhone], ['deep', deepOnPhone], ['lab and rehab', labRehab], ['cycle e2e', cycleE2E], ['pregnancy', pregnancy], ['companion', companion], ['adjust', adjust], ['privacy', privacy], ['mobile layout', mobileLayout]].filter(([n]) => !process.env.ONLY || process.env.ONLY.split(',').includes(n))) {
      try { await fn(); } catch (e) { check(`${name}: run completed`, false, e.message); try { await wd('POST', s('/alert/accept'), {}); } catch { /* no dialog */ } }
    }
  } catch (e) { check('run completed', false, e.message); }
  await harvest(pageLabel);
  section('Whole run');
  check('no JavaScript errors (collected after each page load)', harvested.errs.length === 0, [...new Set(harvested.errs)].slice(0, 8).join(' | '));
  if (fallbacks.length) say(`note ${fallbacks.length} tap(s) used a script click after the WebDriver tap was refused (${tapEvents.includes('click') ? 'Safari reported the target covered' : 'most likely the unfinished-tap limitation from the self-test above, not a covered button'}): ${[...new Set(fallbacks)].join(', ')}`);
  else say('note every tap was a real WebDriver tap (no script-click fallbacks)');
  try { await resetSite(); } catch { /* leave nothing behind if possible */ }
  try { await wd('DELETE', s('')); } catch { /* ignore */ }
  const mins = ((Date.now() - started) / 60000).toFixed(1);
  say(`\n${fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`} in ${mins} min`);
  out.end();
  console.log(`${count - fails} of ${count} checks passed on the iPhone (${mins} min). Log: ${LOG}`);
  if (fails) console.log('Failed: ' + results.filter(r => !r.ok).map(r => r.name).join(' | '));
  process.exit(fails ? 1 : 0);
})();
