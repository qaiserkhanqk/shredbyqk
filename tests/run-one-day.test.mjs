// One member, one day: the Today card, the week list, and the runs the calendar and Home read name the same run (29 Dec
// 2026). Also: Done only on today and past days, and the advanced marathon plan needs 60 km a week. Run: node tests/run-one-day.test.mjs
import { readFileSync } from 'node:fs';
const DAY = 864e5, NOW = new Date(2026, 11, 29, 10).getTime(), Real = Date;
globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } };
let hooks = {}, html = '', fields = {}, toasts = [];
globalThis.document = { addEventListener: (n, f) => { hooks[n] = f; }, getElementById: () => ({}), querySelector: s => (fields[s] ??= {}), querySelectorAll: () => [], head: { appendChild() {} }, createElement: () => ({}) };
globalThis.localStorage = { getItem: () => null, setItem() {} };
const [RUI, R, RO, AD] = await Promise.all(['run-ui', 'running', 'run-offer', 'run-adapter'].map(f => import(`../js/${f}.js`)));
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : '  — ' + JSON.stringify(d).slice(0, 700)}`); };
const TODAY = '2026-12-29', CLEAR = { gate: { exercise: true }, guards: { active: [] }, areas: [] };
const open = (S, ctx = CLEAR) => { html = ''; toasts = []; fields = {}; RUI.initRunUi({ S, runGuard: () => ctx, isAthlete: () => false, openSheet: x => { html = x; }, closeSheet() {}, toast: x => toasts.push(x), persist() {}, renderToday() {}, tab() {}, setGaitMode() {} }); RUI.renderRun(); return html; };
const tapOn = (sel, data) => hooks.click({ target: { id: '', dataset: {}, closest: s => (s === sel ? { dataset: data } : null) } }), tapId = id => hooks.click({ target: { id, dataset: {}, closest: () => null } });
const plain = s => s.replace(/<span class="pill"[^>]*>[^<]*<\/span>/g, '').replace(/<[^>]+>/g, '').trim();
const cardRun = h => { const m = /id="runToday"[\s\S]*?class="run-title"[^>]*>([\s\S]*?)<\/b>/.exec(h) || /id="runToday"[\s\S]*?<b[^>]*>([\s\S]*?)<\/b>/.exec(h); return m ? plain(m[1]) : null; };
const listDay = h => { const i = h.indexOf('class="run-day today"'); if (i < 0) return null; const rest = h.slice(i + 10), j = rest.indexOf('class="run-day'); return j < 0 ? rest : rest.slice(0, j); };
const person = (id, back, k, over = {}) => ({ profile: { gender: 'woman', age: 30 }, food: { supp: { flags: [] } }, sessions: [], gaits: [], runs: [], run: { test: { at: NOW, distM: 5000, secs: 1500, vdot: 38.3 }, done: {}, log: [], plan: { id, days: R.TEMPLATES[id].days[0], startedAt: NOW - back * DAY, weeklyKm: 24, longestKm: 10, ...(k == null ? {} : { weekdays: [0, 2, 4, 5].slice(0, R.TEMPLATES[id].days[0]).map(i => (2 + i + k) % 7) }) } }, ...over });
/** What the calendar and Home are given for today: the plan's own day through the one shared rule. */
const elsewhere = (S, ctx) => RO.todayRuns(R.runningDay(S, NOW), ctx, S, TODAY);

{ // 1. the same run everywhere, for every plan, three weeks of start days, and each thing that changes today's run
  const CTX = { clear: CLEAR, 'go lighter': { ...CLEAR, level: 'adjust' }, recover: { ...CLEAR, level: 'recover' }, 'her own lighter day': { ...CLEAR, lighter: true }, 'extreme heat': { ...CLEAR, heat: 'extreme' }, fasting: { ...CLEAR, ramadan: true }, 'sore knee': { ...CLEAR, areas: ['knee'] }, pregnancy: { ...CLEAR, guards: { active: ['pregnancy.safer'] } } };
  for (const [name, ctx] of Object.entries(CTX)) for (const choice of [null, 'accept', 'keep']) { const bad = []; let n = 0;
    for (const id of ['k5', 'k10', 'half', 'marathon', 'general']) for (let back = 0; back < 21; back++) { const S = person(id, back, back % 7); if (choice) { const o = RO.runOffer(ctx, R.runningDay(S, NOW)); if (!o || o.auto) continue; RO.choose(S, TODAY, o.reason, choice, NOW); }
      const h = open(S, ctx), card = cardRun(h), list = listDay(h), other = typeof RO.todayRuns === 'function' ? elsewhere(S, ctx).find(x => x.kind === 'run')?.title : 'no shared rule'; if (!other) continue; n++;
      if (card !== other || !list || !plain(list).includes(other)) bad.push([id, back, { card, list: list && plain(list).slice(0, 80), other }]); }
    if (n || bad.length) check(`${name}${choice ? `, she taps ${choice}` : ''}: card, list, calendar and Home agree (${n})`, !bad.length, bad.slice(0, 2)); }
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), line = app.slice(app.indexOf('const planRuns ='), app.indexOf('const avoidListOwn'));
  check('the calendar, Home and Muhammad read today through that same rule', /todayRuns\(/.test(line), line.slice(0, 200)); }

{ // 2. Done: today and past days only
  const bad = []; let n = 0; for (let k = 0; k < 7; k++) { const S = person('half', 15, k); open(S);
    for (const w of [1, 2, 3, 4, 7]) { tapOn('[data-runweek]', { runweek: String(w) }); const days = html.slice(html.indexOf('id="runPlanCard"')).split('class="run-day').slice(1), wk = R.runningWeek(S, w).days.filter(d => d.items.length);
      wk.forEach((d, i) => { n++; const has = /data-rundone=/.test(days[i] || ''); if (has !== (d.key <= TODAY)) bad.push([w, d.key, has]); }); } }
  check(`Done shows on today and past days, never on a day to come (${n})`, n > 80 && !bad.length, bad.slice(0, 5));
  const S = person('half', 15, 0), next = R.runningWeek(S, 7).days.find(d => d.items.some(i => i.kind === 'run')).items.find(i => i.kind === 'run'); S.run.done[next.key] = { at: NOW }; open(S); tapOn('[data-runweek]', { runweek: '7' });
  check('one ticked early before today still shows Done ✓, so it can be taken back', html.includes(`data-rundone="${next.key}"`) && /Done ✓/.test(html)); }

{ // 3. the advanced marathon through the Running page's own form
  const start = (weekly, longest, level, days) => { const S = person('half', 0, null); S.run.plan = null; S.gaits = [{ mode: 'run', at: NOW - DAY }]; open(S); Object.assign(fields, { '#runPlanId': { value: 'marathon' }, '#runLevel': { value: level }, '#runPlanDays': { value: String(days) }, '#runLongest': { value: String(longest) }, '#runWeekly': { value: String(weekly) }, '#runInjured': { checked: false } }); tapId('runPlanStart'); return { p: S.run.plan, html }; };
  const low = []; for (const w of [0, 12, 25, 40, 59]) for (const l of [5, 11, 18, 24, 30]) { const r = start(w, l, 'advanced', 5); if (r.p) low.push([w, l, r.p.level]); }
  check('under 60 km a week the advanced marathon never starts', !low.length, low);
  check('a longest run of 11 km on little weekly running: the half is offered first, whatever the level', [0, 12, 25].every(w => ['beginner', 'intermediate', 'advanced'].every(l => (r => !r.p && /runHalfFirst/.test(r.html))(start(w, 11, l, 5)))));
  const jumps = []; for (const [w, l] of [[40, 'intermediate'], [65, 'advanced']]) { const p = start(w, 11, l, 5).p, pl = R.plan('marathon', { level: p.level, days: p.days, weeklyKm: p.weeklyKm, longest30Km: p.longestKm }); let top = 11; for (const wk of pl.weeks) { const far = Math.max(...wk.sessions.map(x => x.km || 0)); if (wk.sessions.some(x => x.type === 'race')) continue; if (far > top * 1.1 + 0.11) jumps.push([w, wk.week, top, far]); top = Math.max(top, far); } }
  check('11 km with 40 km a week or more may start, and no run is ever more than 10% past the longest so far', !jumps.length, jumps);
  const m = start(45, 20, 'advanced', 5); check('it offers the next plan down in one line, and nothing starts by itself', !m.p && /id="runLevelLow"/.test(m.html) && /value="intermediate" selected/.test(m.html) && !/runHalfFirst/.test(m.html), m.html.slice(0, 300));
  check('60 km a week and long runs done: the advanced plan starts', start(60, 24, 'advanced', 5).p?.level === 'advanced'); }

{ // 4. few words: the pace page and the rest card
  const S = person('half', 3, 0), h = open(S), pace = h.slice(h.indexOf('id="runPaces"'), h.indexOf('id="runTimes"')), says = [...pace.matchAll(/class="muted small">([^<]*)</g)].map(m => m[1]);
  check('each pace is explained in five words or fewer', says.length === 5 && says.every(x => x && x.split(/\s+/).length <= 5), says);
  const UI = await import('../js/run-realign-ui.js'), card = plain(UI.realignHtml(S, { kind: 'unwell', easier: true }, 'run', { today: TODAY }));
  check('the rest card keeps "rest today and see a doctor or physio" and little else', /rest today and see a doctor or physio\./.test(card) && !/look after that first/.test(card) && card.split(/\s+/).length <= 36, card); }
console.log(fails ? `${fails} failing` : 'all passed'); process.exit(fails ? 1 : 0);
