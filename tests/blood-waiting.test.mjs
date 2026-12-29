// An urgent value the app has read keeps its warning until it is SAVED, or she is shown it by name and drops it (30 Dec 2026).
// Through the app's own taps, on a page that is not there. Run: TZ=Asia/Dubai node tests/blood-waiting.test.mjs
import { registerHooks } from 'node:module'; import fs from 'node:fs'; import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = process.env.APPJS ? pathToFileURL(process.env.APPJS + '/').href : new URL('../js/', import.meta.url).href;
registerHooks({ load(url, ctx, next) { if (!url.startsWith(APP)) return next(url, ctx); const file = fileURLToPath(url); let src = fs.readFileSync(file, 'utf8');
  if (file.endsWith('/bloods-ui.js')) src = src.replace("keepOpen($('#lgBloods'), draw);", 'globalThis.__draws=(globalThis.__draws||0)+1;');
  if (file.endsWith('/bloodimport-ui.js')) src += '\nexport const useDraft = d => { draft = d; last = null; meta = { pageCount: 1, truncated: false }; editRow = null; problems = []; busy = ""; autoSave(); }; export const newMember = () => { draft = null; last = null; }; export const lastOf = () => last;';
  if (file.endsWith('/bloods-signup.js')) src += '\nexport const resetSignup = () => { open = false; found = []; keep = new Set(); note = ""; mine = false; day = ""; };';
  return { format: 'module', source: src, shortCircuit: true }; } });
const now = new Date(2026, 11, 28, 12).getTime(); Date.now = () => now; const st8 = { boxes: {}, onDoc: [] };
const el = (o = {}) => new Proxy(function () {}, { get: (t, k) => (k in o ? o[k] : k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? [][Symbol.iterator] : ['value', 'innerHTML', 'textContent', 'id'].includes(k) ? '' : ['childElementCount', 'length'].includes(k) ? 0 : k === 'open' ? false : ['classList', 'dataset', 'style'].includes(k) ? el({}) : k === 'then' ? undefined : k === 'querySelectorAll' ? () => [] : k === 'closest' ? () => null : () => el()), set: (t, k, v) => { o[k] = v; return true; }, apply: () => el() });
const roots = {}, find = q => q in roots ? roots[q] : (q in st8.boxes ? st8.boxes[q] : el({ hidden: true, value: '' }));
globalThis.document = { querySelector: find, querySelectorAll: () => [], getElementById: i => find('#' + i), createElement: () => el(), addEventListener: (t, f) => { if (t === 'click') st8.onDoc.push(f); }, body: el(), documentElement: el(), head: el() }; globalThis.CSS = { escape: x => x }; globalThis.localStorage ||= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.requestAnimationFrame ||= f => f(); globalThis.matchMedia ||= () => ({ matches: false, addEventListener() {} });
const at = f => import(APP + f + '.js');
const [I, B, G, A, RU, R, ST, UI, SU, LG, U, BP] = await Promise.all(['bloodimport', 'bloods', 'blood-guard', 'bloodalerts-ui', 'bloodreport-ui', 'bloodreport', 'bloods-stage', 'bloods-ui', 'bloods-signup', 'lg-model', 'bloodimport-ui', 'bloodsplan'].map(at));
const w = { S: null, persists: 0, toasts: [], asks: [], saved: null, repaint: 0 };
const persist = () => { w.persists++; w.saved = JSON.stringify(w.S); };
const handlers = []; roots['#bloods'] = el({ addEventListener: (t, f) => handlers.push([t, f]) }); roots['#obBloods'] = el({ addEventListener: (t, f) => handlers.push(['su' + t, f]), innerHTML: '' });
UI.initBloods({ get S() { return w.S; }, persist, toast: t => w.toasts.push(t), onSaved() {} }); SU.initBloodsSignup({ S: () => w.S, persist, toast: t => w.toasts.push(t), next() {} });
const pc = handlers.find(h => h[0] === 'click')[1]; const suC = handlers.find(h => h[0] === 'suclick')[1], suCh = handlers.find(h => h[0] === 'suchange')[1];
A.installAlerts({ S: () => w.S, persist, tab() {}, repaint() { w.repaint++; }, toast: t => w.toasts.push(t) }); const dc = st8.onDoc.at(-1);
U.initImport({ S: () => w.S, persist, toast: t => w.toasts.push(t), rerender() {}, onSaved() {}, canScan: () => true });
const tgt = (name, val, extra = {}) => ({ target: { id: '', closest: s => (s.split(',').some(p => p.trim() === `[data-${name}]`) ? { dataset: { [name]: String(val), ...(extra.data || {}) }, hasAttribute: () => false, closest: () => null, ...extra } : null), matches: () => false }, preventDefault() {}, stopPropagation() {} });
const strip = h => String(h).replace(/<select[\s\S]*?<\/select>/g, ' ').replace(/<input[^>]*value="([^"]*)"[^>]*>/g, ' $1 ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
/** answer: 'yes' | 'no' | 'hold' (kept open; w.pending) | function */
const setAnswer = a => { w.answer = a; }; w.answer = 'no';
G.setAsk((xs, yes, no) => { w.asks.push(strip(G.askHTML(xs))); if (w.asks.length > 40) throw new Error('endless'); if (w.answer === 'yes') yes(); else if (w.answer === 'no') no(); else if (w.answer === 'hold') w.pending = { yes, no }; else w.answer(xs, yes, no); });
const at_ = (d, t = '12:00') => new Date(`${d}T${t}`).getTime();
function rec(id, value, unit, o = {}) { const d = o.date || '2026-12-10', t = o.time || ''; const r = B.readResult({ id, value: String(value), unit, at: at_(d, t || '12:00'), now }); if (!r.ok) throw new Error(id + value + unit + r.error); const e = { ...r.entry, confirmed: true, ...(o.via === 'typed' ? { via: 'typed' } : { via: 'report', draw: o.draw || `d${d}${t}`, drawDate: d, ...(t ? { drawTime: t } : {}) }), ...(o.x || {}) }; if (o.q) e.q = o.q; return e; }
function fresh(rows = [], profile = {}) { U.newMember(); w.S = { profile: { name: 'Omar Test Khan', sex: 'male', age: 40, ...profile }, longevity: { bloods: rows, reports: [] } }; B.ensureResultIds(rows); w.persists = 0; w.toasts = []; w.asks = []; w.saved = null; w.repaint = 0; w.answer = 'no'; w.pending = null; persist(); w.persists = 0; return w.S; }
const alerts = (S = w.S) => BP.safetyAlertsFor(S, now).map(a => `${a.kind}:${a.entry.id} ${a.entry.q || ''}${a.entry.value} ${a.entry.unit} ${B.dayKey(a.entry.at)}`);
const live = (S = w.S) => S.longevity.bloods.filter(B.isLive).map(e => `${e.id} ${e.q || ''}${e.value} ${e.unit} ${B.dayKey(e.at)}${e.drawTime ? ' ' + e.drawTime : ''}`);
const withB = (b, f) => { st8.boxes = Object.fromEntries(Object.entries(b).map(([k, v]) => [k, typeof v === 'object' ? el(v) : el({ value: String(v) })])); try { return f(); } finally { st8.boxes = {}; } };
const type = (id, value, unit, date = '2026-12-10') => withB({ '#lgbDate': date, '#lgbId': id, '#lgbVal': value, '#lgbUnit': unit, '#lgbLo': '', '#lgbHi': '', '#lgbPhaseRow': { hidden: true }, '#lgbTimeRow': { hidden: true }, '#lgbErr': {} }, () => pc(tgt('lgbadd', '')));
const edit = (rid, value, date) => withB({ '#lgeVal': value, '#lgeDate': date, '#lgeErr': {} }, () => pc(tgt('lgesave', rid)));
const remove = rid => pc(tgt('lgdel', rid)); export const putBack = () => pc(tgt('bdundo', ''));
const click = (n, v, x) => U.onClick(tgt(n, v, x));
const signup = (id, value, unit, date = '2026-12-10') => { suCh({ target: { id: 'obbDate', value: date } }); withB({ '#obbId': id, '#obbVal': value, '#obbUnit': unit, '#obbErr': {} }, () => { suC(tgt('obb', 'add')); suC(tgt('obb', 'save')); }); };
const NAME = 'Patient Name: Omar Test Khan';
let un = 0; export const upload = (lines, o = {}) => { const d = I.draftFrom([NAME, ...lines], { source: 'pdf', pages: 1, now, sex: w.S.profile.sex }); d.id += '-u' + ++un; o.draft?.(d); U.useDraft(d); return d; };
const paste = lines => { U.startFromLines([NAME, ...lines], { source: 'paste', pages: 1 }); return U.currentDraft(); };
const screen = () => strip(U.reviewHTML() || ''); export const html = () => U.reviewHTML() || '';
const banner = () => A.alertsHTML(w.S, { now, where: 'bloods' });
const tapBanner = m => { const h = banner(); if (m === 'two') { const b = h.match(/data-batwo="([^"]*)"/); return dc(tgt('batwo', b[1])); } const all = [...h.matchAll(/data-bakeep="([^"]*)" data-bai="(\d+)" data-baid="([^"]*)" data-bashown="([^"]*)">([^<]*)/g)], b = all.find(x => x[5].includes(m)); return dc(tgt('bakeep', b[1], { data: { bai: b[2], baid: b[3], bashown: b[4] } })); };
const show = (t) => console.log(`${t}\n   live: ${live().join(' | ')}\n   alerts: ${alerts().join(' | ') || 'none'}\n   asked ${w.asks.length}: ${w.asks.join(' // ')}\n   saves ${w.persists}, toasts: ${w.toasts.join(' / ')}`);

let n = 0, bad = 0; const ok = (m, c, d) => { n++; if (!c) { bad++; console.log(`FAIL ${m}${d !== undefined ? '  ' + JSON.stringify(d).slice(0, 500) : ''}`); } };
const K = v => `Potassium   ${v}   mmol/L   3.5 - 5.1`, N = 'Sodium   140   mmol/L   135 - 145', F = 'Ferritin   60   ug/L   30 - 400', D = 'Collected: 10/12/2026';
const warns = v => ['bloods', 'today'].every(where => new RegExp(`Potassium ${v.replace('.', '\\.')}\\b`).test(strip(A.alertsHTML(w.S, { now, where })))), asked = v => w.asks.some(a => a.includes(v)), rows = () => (w.S.longevity.importDraft?.collections || []).flatMap(c => c.rows);
const reopen = () => { U.newMember(); w.S = JSON.parse(w.saved); };
const tick = f => rows().forEach((r, i) => { if (f(r)) click('lgkeep', i, { checked: true }); });
/** Every way out: "Keep it" leaves the warning, "Go on" was asked by name first. */
const both = (name, start, tap) => { for (const a of ['no', 'yes']) { start(); w.asks = []; w.answer = a; tap(); ok(`${name}: asked by name`, asked('7.4'), w.asks); ok(`${name}, ${a === 'no' ? '"Keep it": the warning stays, also after a restart' : '"Go on": it goes'}`, a === 'no' ? warns('7.4') && (reopen(), warns('7.4')) : !warns('7.4') && w.asks.length === 1, { asks: w.asks, live: live(), rows: rows().length }); } };

/* 1. Undo takes back what was saved; the 7.4 goes on waiting. */
fresh(); upload([D, K('7.4'), N, F]); ok('1. the normal results are saved, 7.4 waits', live().length === 2 && warns('7.4'), live()); click('biundo', '');
ok('1. Undo: the saved ones go, the 7.4 still warns, no question', !live().length && warns('7.4') && !w.asks.length && rows().length === 1, { live: live(), asks: w.asks }); reopen(); ok('1. and after a restart', warns('7.4')); screen();
click('biyes', rows()[0]?.rid); ok('1. "Yes, that is right" still saves it, as urgent', live().length === 1 && alerts().some(a => a.startsWith('urgent:k 7.4')) && !rows().length, { live: live(), alerts: alerts() });
fresh(); upload([D, N, F]); click('biundo', ''); ok('1. nothing urgent: Undo leaves nothing waiting', !live().length && !rows().length && !w.asks.length, rows());
/* 2. A tick is not a save. */
for (const [m, f] of [['one tick', () => tick(r => r.id === 'k')], ['tick all', () => click('lgball', '')]]) { fresh(); paste([D, K('7.4'), N]); f(); ok(`2. ${m}: still warns`, warns('7.4')); ok(`2. ${m}: the words are true`, /not saved yet/.test(banner()) && !/not confirmed it/.test(banner()), strip(banner())); click('bilater', ''); reopen(); ok(`2. ${m}, Finish later, restart: still warns`, warns('7.4')); }
/* 3. Save without it. */
both('3. Save the others', () => { fresh(); paste([D, K('7.4'), N, F]); tick(r => r.id !== 'k'); }, () => click('lgbkeep', ''));
fresh(); paste([D, K('7.4'), N]); click('lgball', ''); click('lgbkeep', ''); ok('3. saved with it: no question, now confirmed urgent', !w.asks.length && alerts().some(a => a.startsWith('urgent:k 7.4')), { asks: w.asks, alerts: alerts() });
/* 4. Discard. */
both('4. Discard (paste)', () => { fresh(); paste([D, K('7.4'), N]); }, () => click('lgbdrop', '')); both('4. Discard (upload)', () => { fresh(); upload([D, K('7.4'), N]); }, () => click('lgbdrop', ''));
both('4. Discard at "Is this your report?"', () => { fresh(); upload([D, K('7.4')], { draft: d => { d.patient = { name: 'Someone Else' }; } }); }, () => click('lgbdrop', ''));
fresh(); paste([D, N]); click('lgbdrop', ''); ok('4. nothing urgent: Discard asks nothing', !w.asks.length && !rows().length, w.asks);
/* The page is drawn again while the question is open: the answer still counts. */
for (const a of ['no', 'yes']) { fresh(); paste([D, K('7.4'), N]); w.answer = 'hold'; click('lgbdrop', ''); screen(); w.pending?.[a](); ok(`4. drawn again while asked, "${a}"`, warns('7.4') === (a === 'no') && !!U.currentDraft() === (a === 'no'), rows().length); }
/* A 7.4 saved from another day does not stand in for the one that waits. */
both('4. Discard with a 7.4 of another day saved', () => { fresh([rec('k', 7.4, 'mmol/L', { date: '2026-11-01' }), rec('k', 4.4, 'mmol/L', { date: '2026-11-20' })]); paste([D, K('7.4'), N]); }, () => click('lgbdrop', ''));
/* A later normal result, saved or waiting, does not end the warning of one that waits. */
fresh([rec('k', 4.4, 'mmol/L', { date: '2026-12-20' })]); paste([D, K('7.4'), N]); ok('a newer normal one is saved: the waiting 7.4 is still named somewhere', /7\.4/.test(strip(banner())), strip(banner()));
/* From the independent check: one saved 7.4 never stands for two days. */
both('two samples with 7.4, only one ticked', () => { fresh([rec('k', 4.4, 'mmol/L', { date: '2026-12-05' })]); paste(['Collected: 01/12/2026', K('7.4'), D, K('7.4')]); const ds = w.S.longevity.importDraft.collections, i = ds.flatMap(c => c.rows.map(() => c.date)).indexOf('2026-12-01'); click('lgkeep', i, { checked: true }); }, () => click('lgbkeep', ''));
/* Its own number on the row she taps is being shown it: no second question. */
fresh(); paste([D, K('7.4'), N]); click('birm', rows().find(r => r.id === 'k').rid); ok('Leave out on its own row: no question, gone', !w.asks.length && !warns('7.4') && rows().length === 1, w.asks);
/* 5. Printed twice. */
for (const [a, b] of [['7.4', '7.2'], ['7.4', '4.4'], ['4.4', '7.4']]) { fresh(); upload([D, K(a), K(b), N]); ok(`5. ${a} and ${b}: warns`, warns('7.4'), strip(banner())); ok(`5. ${a} and ${b}: asks which is right`, [a, b].every(v => screen().includes(v)) && /data-bipick/.test(html()), screen()); reopen(); ok(`5. ${a} and ${b}: after a restart`, warns('7.4')); }
for (const [pick, stays] of [[1, true], [0, false]]) { fresh(); upload([D, K('7.4'), K('4.4'), N]); w.asks = []; click('bipick', `${rows()[0]?.rid}:${pick}`); ok(`5. she picks ${pick ? "7.4: it warns" : "4.4: her answer, no question"}`, warns('7.4') === stays && !w.asks.length, { b: strip(banner()), asks: w.asks }); }
for (const [how, f] of [['paste', paste], ['upload', upload]]) { fresh(); f([D, 'Potassium   7.4   4.4   mmol/L', N]); ok(`5. two numbers on one line (${how}): warns`, warns('7.4'), { b: strip(banner()), rows: rows() }); }
/* 6. Sign-up: the warning comes before Save, and stays if she walks away. */
{ const body = {}, q = document.querySelector; document.querySelector = s => (s === '#obBloodsBody' ? body : q(s)); const obb = v => suC(tgt('obb', v)), later = v => suC(tgt('obchoice', v)), text = () => strip(body.innerHTML || '');
  const scan = async lines => { globalThis.Capacitor = { Plugins: { TextScan: { scan: async () => ({ lines: [NAME, ...lines] }) } } }; await obb('scan'); }, begin = () => { fresh(); SU.resetSignup(); SU.render(); later('now'); };
  begin(); await scan([D, K('7.4'), N]); ok('6. read: the warning is on the sign-up page before Save', /Potassium 7\.4/.test(text()) && /urgent|medical|today/i.test(text()), text().slice(0, 300)); ok('6. and on Home', warns('7.4'));
  later('later'); reopen(); ok('6. "I\'ll do it later": it still warns after a restart', warns('7.4'));
  const keepRow = i => suCh({ target: { id: '', dataset: { obbkeep: i }, checked: true, matches: s => s === '[data-obbkeep]' } }), mine = () => suCh({ target: { id: 'obbMine', checked: true, dataset: {}, matches: () => false } });
  for (const a of ['no', 'yes']) { begin(); await scan([D, K('7.4'), N]); keepRow(1); mine(); w.answer = a; w.asks = []; obb('save'); ok(`6. saved without it, "${a}": asked by name`, asked('7.4') && warns('7.4') === (a === 'no'), { asks: w.asks, live: live() }); if (a === 'no') ok('6. and nothing was saved', !live().length, live()); }
  begin(); await scan([D, K('7.4'), N]); keepRow(0); keepRow(1); mine(); w.asks = []; obb('save'); ok('6. saved with it: no question, urgent, nothing left waiting', !w.asks.length && alerts().some(a => a.startsWith('urgent:k 7.4')) && !w.S.longevity.importDraft, { asks: w.asks, live: live() });
  const G30 = 'Fasting glucose   30   mmol/L   3.9 - 5.5', other = ['Patient Name: Bilal Other Person', D, K('7.8')], type30 = () => withB({ '#obbId': 'glucose', '#obbVal': 30, '#obbUnit': 'mmol/L', '#obbErr': {} }, () => obb('add')), g30 = () => ['bloods', 'today'].every(where => /glucose 30/i.test(strip(A.alertsHTML(w.S, { now, where }))));
  begin(); await scan([D, K('7.4'), ...other]); type30(); ok('6. a family report, then glucose 30: both warn, not the other person\'s 7.8', warns('7.4') && g30() && !/7\.8/.test(banner()), strip(banner()));
  begin(); type30(); await scan([D, K('7.4'), ...other]); ok('6. the other way round too', warns('7.4') && g30() && !/7\.8/.test(banner()), strip(banner()));
  begin(); await scan([K('7.4'), N]); suCh({ target: { id: 'obbDate', value: '2026-12-03', matches: () => false } }); suCh({ target: { id: 'obbDate', value: '2026-12-04', matches: () => false } }); keepRow(0); mine(); w.asks = []; obb('save'); ok('6. the day is changed before Save: no needless question', !w.asks.length && live().join() === 'k 7.4 mmol/L 2026-12-04' && !w.S.longevity.importDraft, { asks: w.asks, live: live() });
  begin(); await scan([D, N]); ok('6. nothing urgent: nothing kept, no warning', !w.S.longevity.importDraft && !/alert urgent/.test(body.innerHTML), text().slice(0, 200)); document.querySelector = q; }
console.log(bad ? `${bad} of ${n} FAILED` : `${n} blood-waiting checks passed.`); process.exit(bad ? 1 : 0);
