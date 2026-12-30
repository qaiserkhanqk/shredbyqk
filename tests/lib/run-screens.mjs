// Every running screen a member can reach, drawn from js/run-ui.js in many states, as [name, html]. Used by
// tests/run-ur.test.mjs (every piece of text has Urdu) and by nothing in the app. No browser: the sheet's html is caught.
import { readFileSync } from 'node:fs';
const SPRINT = readFileSync(new URL('../../js/sprint.js', import.meta.url), 'utf8'); // its findings, read from the file: each is drawn whatever the made-up run did
/** The live run's own words (js/hybrid-ui.js recordHtml, syncLive). tests/run-urdu-ui.cjs reads them on the real screen. */
const LIVE = ['No run to start today', 'Import runs from Apple Health', 'Log a run you already did', 'You have an unfinished run', 'Wednesday 07:15 · 3.20 km', 'Wednesday at 07:15 · 3.20 km', 'Keep it', 'Delete it', 'Record a run', 'You can lock your phone: distance, time, pace and the route keep recording.', 'Uses your phone\'s GPS while this screen is open: distance, time, pace, km splits read out by QK, and the route.',
  'Your route is saved on this phone only. Nothing is shared unless you choose to share a run, and even then the map stays off unless you turn it on. Because you are under 18, your location is never shared. Km splits are read out while the app is open.', 'Your route is saved on this phone only. Nothing is shared unless you choose to share a run, and even then the map stays off unless you turn it on. Keep the screen on and the app open: recording pauses if you switch apps or lock the phone.',
  'Shoes', 'No shoes chosen', 'Start run', 'Log a run without GPS', 'Run finished', '5.02 km in 31:10.', 'How hard was it? (1 easy – 10 all-out)', 'Name', 'Save run', 'Discard', 'Paused', 'Auto-paused', 'Recording', 'Waiting for GPS…', 'moving time', 'pace /km', 'Map of the route', 'Resume', 'Pause', 'Finish'];
/** The short messages at the foot of the screen, read from the files that say them. */
const SAID = ['run-ui', 'hybrid-ui'].flatMap(f => { const src = readFileSync(new URL(`../../js/${f}.js`, import.meta.url), 'utf8'), run = f === 'run-ui';
  return [...src.matchAll(run ? /A\.toast\(([^;\n]*)\)/g : /ctx\.toast\(([^;\n]*(?:to record a run|Precise Location|Paces)[^;\n]*)\)/g)].flatMap(m => [...m[1].matchAll(/'((?:[^'\\]|\\.)*[a-z]{2}(?:[^'\\]|\\.)*)'/g)].map(x => x[1].replace(/\\'/g, "'")).filter(t => /^[A-Z].*[.?]$/.test(t))); });
const DAY = 864e5, Real = Date;
export async function runScreens({ now = new Real(2026, 11, 30, 10).getTime() } = {}) {
  const keep = { Date: globalThis.Date, document: globalThis.document, localStorage: globalThis.localStorage };
  globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } };
  const hooks = {}; let html = '', fields = {}; const out = [], toasts = new Set();
  globalThis.document = { addEventListener: (n, f) => { (hooks[n] ||= []).push(f); }, getElementById: () => ({}), querySelector: s => (fields[s] ??= {}), querySelectorAll: () => [], head: { appendChild() {} }, createElement: () => ({}) };
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  try {
    const [RUI, R, RO, SP] = await Promise.all(['run-ui', 'running', 'run-offer', 'sprint'].map(f => import(`../../js/${f}.js`))), GP = await import('../../js/gaitplan.js'), DR = await import('../../js/rundrills.js');
    const CLEAR = { gate: { exercise: true }, guards: { active: [] }, areas: [] }, g = active => ({ ...CLEAR, guards: { active } });
    let athlete = false;
    const open = (S, ctx = CLEAR, name = '') => { html = ''; fields = {}; hooks.click = []; hooks.change = []; RUI.initRunUi({ S, runGuard: () => ctx, isAthlete: () => athlete, sportName: () => 'Cricket', openSheet: x => { html = x; }, closeSheet() {}, toast: x => toasts.add(x), persist() {}, renderToday() {}, tab() {}, setGaitMode() {}, startLive() {}, recordRun() {}, rehearsal() {}, stop() {}, DEMO: true }); RUI.renderRun(); if (name) out.push([name, html]); return html; };
    const fire = t => hooks.click.forEach(f => f({ target: t }));
    const id = (i, name, more = {}) => { fire({ id: i, dataset: {}, closest: () => null, ...more }); out.push([name || i, html]); };
    const on = (attr, data, name) => { fire({ id: '', dataset: {}, closest: s => (s.startsWith(`[data-${attr}]`) ? { dataset: data, closest: () => null } : null) }); out.push([name || attr, html]); };
    const TEST = { at: now, kind: 5000, distM: 5000, secs: 1500, vdot: 38.3 };
    const person = (id, back = 0, over = {}, plan = {}) => ({ profile: { gender: 'woman', age: 30 }, food: { supp: { flags: [] } }, sessions: [], gaits: [{ mode: 'run', at: now - DAY }], sprints: [], runs: [], plan: { days: [1, 3, 5] },
      run: { test: TEST, done: {}, log: [], plan: id && { id, days: R.TEMPLATES[id].days[0], startedAt: now - back * DAY, weeklyKm: 30, longestKm: 14, ...plan } }, ...over });
    // every plan, every week, with and without a test, and the gentler version
    for (const [pid, T] of Object.entries(R.TEMPLATES)) for (const days of T.days) for (const level of T.levels ? Object.keys(R.MARATHON_LEVELS) : [null]) for (const slower of [false, true]) {
      const S = person(pid, 9, {}, { days, slower, ...(level ? { level, days: R.MARATHON_LEVELS[level].days[0], weeklyKm: 62, longestKm: 24 } : {}), ...(pid === 'sprint' ? { sport: Object.keys(R.SPRINT_SPORTS)[days % 3] } : {}) }); if (slower) S.run.test = null;
      open(S, CLEAR, `${pid} ${days} ${level || ''}`); const n = R.planFor(S).weeks.length; for (let w = 1; w <= n; w++) on('runweek', { runweek: String(w) }, `${pid} ${days} week ${w}`); }
    for (const dv of Object.keys(R.HYROX_DIVISIONS || {})) { const S = person('hyrox', 0, {}, { division: dv }); open(S, CLEAR, `hyrox ${dv}`); for (let w = 1; w <= R.planFor(S).weeks.length; w++) on('runweek', { runweek: String(w) }, `hyrox ${dv} week ${w}`); }
    for (const sp of Object.keys(R.SPRINT_SPORTS)) { const S = person('sprint', 0, {}, { sport: sp }); open(S, CLEAR, `sprint ${sp}`); }
    open(person('half', -3), CLEAR, 'before the start'); open(person('k5', 80), CLEAR, 'plan finished');
    { const S = person('half', 0); S.run.log = [{ at: now - 3 * DAY, km: 5, key: 'x' }]; open(S, CLEAR, 'longest run note'); }
    // what changes today's run
    const CTX = { hold: { ...CLEAR, gate: { exercise: false, reason: 'stop', text: '' } }, unread: { gate: null }, care: g(['stage.care-limit']), joint: g(['joint-replacement.low-impact']), noRun: { ...CLEAR, guards: { active: [], noRun: true } }, knee: { ...CLEAR, areas: ['knee'] }, 'ankle, hip': { ...CLEAR, areas: ['ankle', 'hip'] }, 'shin, calf': { ...CLEAR, areas: ['shin', 'calf'] }, 'hamstring, groin': { ...CLEAR, areas: ['hamstring', 'groin'] },
      pregnancy: g(['pregnancy.safer']), heart: g(['bp-heart.no-max']), flag: { ...CLEAR, noHardIntervals: true }, lighter: { ...CLEAR, lighter: true }, red: { ...CLEAR, rehabLight: 'red' }, recover: { ...CLEAR, level: 'recover' }, extreme: { ...CLEAR, heat: 'extreme' }, adjust: { ...CLEAR, level: 'adjust' }, ramadan: { ...CLEAR, ramadan: true }, hot: { ...CLEAR, heat: 'hot' }, sugar: g(['diabetes.hypo-aware']), all: { ...g(['diabetes.hypo-aware', 'pregnancy.safer']), level: 'recover', heat: 'extreme', ramadan: true, rehabLight: 'red' }, painDue: { ...CLEAR, painDue: { area: 'Knee' } } };
    for (const [name, ctx] of Object.entries(CTX)) for (const pid of ['half', 'first5k', 'marathon', 'sprint', 'hyrox']) for (const back of [0, 1, 2, 3, 4, 5, 6, 9, 11]) { const S = person(pid, back); open(S, ctx, `${name} ${pid}`);
      const o = RO.runOffer(ctx, R.runningDay(S, now)); if (o && !o.auto) for (const c of ['accept', 'keep']) { on('runoffer', { runoffer: c }, `${name} ${c}`); } on('runweek', { runweek: '3' }, `${name} week 3`); on('runoffer', { runoffer: 'undo' }); }
    // every reason a run can be changed for, with a hard run, whatever day the test is run on
    { const S = person('half', 0), hard = R.planFor(S).weeks.flatMap((_, w) => R.runningWeek(S, w + 1).days.flatMap(d => d.items)).find(x => x.kind === 'run' && x.band === 'threshold');
      for (const [name, ctx] of Object.entries(CTX)) for (const item of [hard, { ...hard, km: 0, mins: 0 }]) { const o = RO.runOffer(ctx, [item]); if (o) out.push([`offer ${name}`, [o.head, o.why, o.keep, o.accept, ...o.notes, ...o.pairs.flatMap(p => [p.before.title, p.after.title, p.after.detail])].filter(Boolean).map(t => `<p>${t}</p>`).join('')]); } }
    out.push(['live run', LIVE.map(t => `<p>${t}</p>`).join('')]); out.push(['messages', SAID.map(t => `<p>${t}</p>`).join('')]);
    // not feeling 100%, holiday, after missed runs
    const rr = (act, name, form = null) => { fire({ id: '', dataset: {}, closest: s => (s.startsWith('[data-rr]') ? { dataset: { rr: act, rrat: 'run' }, closest: () => (form ? { querySelector: q => ({ value: form[/"(\w+)"/.exec(q)[1]] }) } : null) } : null) }); if (name) out.push([name, html]); };
    { const S = person('half', 9); open(S); rr('ask', 'warning signs'); rr('nosign', 'rest your runs'); rr('rest', 'resting'); rr('better', 'better'); rr('ease', 'easing'); rr('undo', 'undone'); rr('ask'); rr('nosign'); rr('ease', 'easier'); rr('undo'); rr('trip', 'holiday'); rr('trip-ease', 'holiday no dates', { from: '', until: '' }); rr('trip-ease', 'holiday easy', { from: '2026-12-30', until: '2027-01-05' }); rr('trip-end', 'back'); rr('trip'); rr('trip-rest', 'holiday later', { from: '2027-01-04', until: '2027-01-09' }); rr('trip-end'); rr('ask'); rr('nosign'); rr('keep'); }
    { const S = person('half', 20); open(S, CLEAR, 'missed runs'); rr('carry', 'carried'); const S2 = person('half', 9); open(S2); rr('ask'); rr('sign-fever', 'fever'); }
    // moving a run, done, the distance
    { const S = person('half', 9); for (let w = 2; w < 5; w++) for (const d of R.runningWeek(S, w).days) for (const x of d.items) if (x.kind === 'run') { open(S); on('runweek', { runweek: String(w) }); on('runmove', { runmove: x.key }, 'move'); }
      const x = R.runningWeek(S, 2).days.flatMap(d => d.items).find(i => i.kind === 'run'); open(S); on('rundone', { rundone: x.key, km: '5' }, 'how far'); id('runDoneAsPlanned', 'done', { dataset: { key: x.key, km: '5' } }); on('rundone', { rundone: x.key, km: '5' }, 'undone'); S.sessions = [{ runId: 'r', km: 5.2, at: now }]; on('rundone', { rundone: x.key, km: '5' }, 'how far, recorded');
      const st = R.runningWeek(S, 2).days.flatMap(d => d.items).find(i => i.kind === 'strength'); if (st) { on('rundone', { rundone: st.key, km: '0' }, 'strength done'); on('runweek', { runweek: '2' }); } }
    // choosing a plan
    const pick = (form, S = person(null), ctx = CLEAR, name = 'pick') => { S.run.plan = null; open(S, ctx, name); Object.assign(fields, Object.fromEntries(Object.entries({ runPlanId: 'half', runPlanDays: 4, runLongest: 12, runWeekly: 25, ...form }).map(([k, v]) => ['#' + k, { value: String(v) }])), { '#runInjured': { checked: !!form.injured } }); hooks.change.forEach(f => f({ target: { id: 'runPlanId', value: form.runPlanId || 'half', dataset: {} }, stopImmediatePropagation() {} })); out.push([`${name}: ${form.runPlanId || 'half'}`, html]); id('runPlanStart', `${name}: start ${form.runPlanId || 'half'}`); return S; };
    for (const p of Object.keys(R.TEMPLATES)) pick({ runPlanId: p }); pick({ runPlanId: 'marathon', runLevel: 'advanced', runLongest: 24, runWeekly: 40, runPlanDays: 5 }); pick({ runPlanId: 'marathon', runLongest: 5, runWeekly: 10 });
    { const S = person(null); S.gaits = []; pick({}, S); const T = person(null); T.gaits = []; pick({ runPlanId: 'sprint' }, T); const F = person(null); F.run.test = null; F.profile = { gender: 'man', age: 50, heightCm: 170, weightKg: 110 }; F.longevity = { tests: [{ id: 'waist', at: now, cm: 120, value: 120 }] }; pick({ injured: true }, F, CLEAR, 'first time'); }
    for (const why of [{ injured: true }, { age: 50 }, { bmi: true }]) { const S = person(null); S.run.injured = !!why.injured; if (why.age) { S.profile.age = 50; S.run.test = null; } if (why.bmi) { S.profile.weightKg = 120; S.profile.heightCm = 170; } open(S, CLEAR, 'gentler version'); }
    { const S = person(null); open(S); RUI.renderRun({ id: 'marathon', level: 'intermediate', levelLow: true, longest: 24, weekly: 45 }); out.push(['advanced too much', html]); }
    { const S = person(null); S.profile.stageRace = { closed: true, at: now }; pick({ runPlanId: 'half' }, S, g(['pregnancy.safer']), 'race plans wait'); }
    // the other sheets on this page
    { const S = person('half', 9); S.run.addons = []; open(S); id('runDrills', 'drills'); open(S); id('sprintCheck', 'sprint check'); }
    { const S = person('half', 9); S.run.test = { ...TEST, source: 'run', prev: { ...TEST, vdot: 36 } }; open(S, CLEAR, 'paces updated'); }
    { const S = person('half', 9); S.run.log = [{ at: now - 2 * DAY, km: 6, key: 'x' }]; open(S, CTX.hold, 'held with runs'); }
    { const box = { insertAdjacentHTML: (_, h) => out.push(['after a check', h]) }, S = person('half', 40), find = Object.keys(GP.PLAIN);
      const snap = { cadence: 150, hipExt: 5, contactKnee: 10, swingKnee: 80, trunk: 5, pelvicDrop: 9, kneeIn: 9, stepWidth: 10 }, after = { cadence: 160, hipExt: 5, contactKnee: 3, swingKnee: 95, trunk: 15, pelvicDrop: 3, kneeIn: 15, stepWidth: 1 };
      const M = { 'Hip extension': 'hipExt', 'Knee bend at landing': 'contactKnee', 'Knee bend in swing': 'swingKnee', 'Trunk lean': 'trunk', 'Pelvic drop': 'pelvicDrop', 'Knee alignment': 'kneeIn', 'Step width': 'stepWidth' };
      for (const source of ['gait', 'sprint']) for (const id of find) {
        const m = DR.forFinding(id), add = { id, source, gaitAt: now - 9 * DAY, at: now - 9 * DAY, because: `Added because your ${source === 'sprint' ? 'sprint check' : 'gait check'} showed ${GP.PLAIN[id]}.`, drills: m.drills.slice(0, 2).map(d => d.id), strength: m.strength.slice(0, 2).map(d => d.id), target: ['lowCadence', 'overstride'].includes(id) ? { from: 150, to: [158, 165] } : null };
        S.run.addons = [add]; open(S, CLEAR, `added: ${id}`); if (id === 'lowCadence') { add.gaitAt = add.at = now - 30 * DAY; open(S, CLEAR, 'recheck due'); add.gaitAt = add.at = now - 27 * DAY; open(S, CLEAR, 'recheck tomorrow'); } }
      const res = { mode: 'run', cadence: 160, findings: ['Foot lands ahead of the hips at speed', 'Leaning forward at top speed'].map(title => ({ title, ok: false })), metrics: Object.entries(M).map(([label, k]) => ({ label, value: String(after[k]) })) };
      S.run.addons = [{ id: 'overstride', source: 'gait', gaitAt: now - 30 * DAY, at: now - 30 * DAY, because: '', drills: [], strength: [] }]; S.gaits = [{ mode: 'run', at: now - 30 * DAY, snap }, { mode: 'run', at: now }]; open(S); RUI.afterGait(res, false, box); S.gaits = [{ mode: 'run', at: now }]; RUI.afterGait(res, true, box); S.run.plan = null; RUI.afterGait(res, false, box); S.run.pendingPlan = { id: 'half', days: 3 }; RUI.afterGait(res, false, box); RUI.afterGait({ ...res, findings: [] }, false, box); }
    for (const phase of ['accel', 'maxv']) for (const fps of [120, 30]) { open(person('sprint', 2)); const m = { contactMs: 160, flightMs: 100, stepRate: 4.2, stepLenM: phase === 'accel' ? 1.8 : null, stepLenLeg: 2.1, speed: 8, trunkEarly: 20, trunkLate: 25, thighAtToeOff: 30, heelFold: 90, footAhead: phase === 'accel' ? 0 : 0.2 }; const F = [...SPRINT.matchAll(/title: '([^']+)', why: (?:'((?:[^'\\]|\\.)*)'|`([^`]*)`), fix: \[(.*?)\] \}/g)].map(x => ({ title: x[1], why: (x[2] || x[3]).replace(/\\'/g, "'").replace(/\$\{[^}]*\}/g, '25'), fix: [...x[4].matchAll(/'([^']+)'/g)].map(y => y[1]) }));
      out.push([`sprint result ${phase} ${fps}`, RUI.sprintHTML({ ok: true, phase, steps: [1, 2, 3, 4], metrics: m, precision: SP.precision(fps), findings: F }, fps === 30)]); }
    { const S = person('half', 9); S.run.test = { ...TEST, at: now - 40 * DAY }; S.runs = [6, 4, 2].map(d => ({ id: 'r' + d, title: 'Morning run', at: now - d * DAY, distM: 5000, movingSec: 1290, rpe: 8, hrAvg: 170, best: { '5k': 1290 } })); open(S, CLEAR, 'faster paces'); S.runs = S.runs.map(r => ({ ...r, movingSec: 1800, best: { '5k': 1800 }, rpe: 9 })); open(S, CLEAR, 'slower paces'); on('x', {}); id('runPaceNo', 'paces kept'); }
    { const S = person('half', 9); S.loads = []; for (let d = 1; d <= 45; d++) S.loads.push({ at: now - d * DAY, rpe: d < 8 ? 8 : 4, minutes: d < 8 ? 70 : d % 2 ? 40 : 0, kind: 'run' }); open(S, CLEAR, 'training load high'); S.loads = S.loads.map((l, i) => ({ ...l, rpe: 5, minutes: i < 7 ? 55 : 40 })); open(S, CLEAR, 'training load up'); }
    athlete = true; for (const phase of ['off', 'pre', 'in']) for (const sport of ['football', 'cricket', 'boxing', 'basketball', 'tennis', 'mma']) { for (const mas of [null, 4]) { const S = person('half', 9, { athlete: { sport, phase } }); S.run.mas = mas; open(S, CLEAR, `conditioning ${sport} ${phase}`); } } athlete = false;
    return { screens: out, toasts: [...toasts].filter(Boolean) };
  } finally { Object.assign(globalThis, keep); }
}
/** The pieces of text in some html, as the screen's text nodes would be, with the attributes a screen reader says. */
export function pieces(html) {
  const un = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'), out = [];
  for (const m of html.matchAll(/(?:aria-label|placeholder|title)="([^"]*)"/g)) out.push(un(m[1]));
  for (const t of html.replace(/<[^>]+>/g, '\u0000').split('\u0000')) out.push(un(t));
  return out.map(t => t.replace(/\s+/g, ' ').trim()).filter(t => /[A-Za-z]/.test(t));
}
