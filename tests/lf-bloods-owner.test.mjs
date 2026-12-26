// Launch fixes, Team B, 26 Dec 2026: audit E01. A report with no readable name needs its own ownership answer before
// anything is saved; ticking every value is not that answer. Synthetic reports. Run in both zones.
import assert from 'node:assert/strict';
import * as I from '../js/bloodimport.js';
import * as B from '../js/bloods.js';
let n = 0; const ok = (name, c, info) => { assert.ok(c, `${name} ${JSON.stringify(info ?? '')}`); n++; };
const now = new Date('2026-12-26T12:00:00').getTime();
const page = (name, k) => [...(name ? [`Patient Name: ${name}`] : []), 'Collected: 20/12/2026 08:30', `Potassium ${k} mmol/L 3.5 - 5.1`, 'Ferritin 55 ng/mL 15 - 150'];
const tickAll = d => { for (const c of d.collections) for (const r of c.rows) r.ok = true; return d; };
const state = (name = 'Synthetic Member') => ({ profile: { name }, longevity: { bloods: [] } });
{ const d = tickAll(I.draftFrom(page('', '6.9'), { now })), S = state();
  ok('the sample report is read', d.collections[0].rows.length === 2 && !d.patient?.name);
  const r = I.applySave(S, d, { now }); ok('unnamed, every value ticked: nothing is saved and it says why', !r.ok && S.longevity.bloods.length === 0 && r.problems.some(p => /yours/.test(p)) && !S.longevity.reports, r.problems);
  ok('so no app warning comes from it as her result', B.safetyAlerts(S.longevity.bloods, null, { now }).length === 0);
  d.memberOk = true; ok('the older "all is fine" mark is not the answer either', !I.applySave(S, d, { now }).ok);
  const kept = JSON.parse(JSON.stringify(d)); I.keepDraft(S, kept); ok('finishing later keeps the question open', !I.applySave(S, I.savedDraft(S), { now }).ok && S.longevity.bloods.length === 0);
  const back = I.savedDraft(S); back.ownerSaid = true; const done = I.applySave(S, back, { now }); ok('her own yes saves it, as before', done.ok && S.longevity.bloods.length === 2 && S.longevity.bloods.some(e => e.id === 'k'), done.problems); }
{ const S = state(), d = I.draftFrom(page('', '4.2'), { now }); d.ownerSaid = true; ok('the answer alone saves nothing: values still need their ticks', !I.applySave(S, d, { now }).ok && S.longevity.bloods.length === 0); }
{ const S = state(), d = tickAll(I.draftFrom(page('Synthetic Member', '4.2'), { now })); ok('a printed name that matches needs no extra tick', !I.ownerNeeded(d) && I.applySave(S, d, { now }).ok); }
{ const S = state(), d = tickAll(I.draftFrom(page('Other Person', '4.2'), { now })); d.ownerSaid = true; ok('another printed name still asks its own question', !I.applySave(S, d, { now }).ok); d.memberOk = true; ok('…and her answer to it works', I.applySave(S, d, { now }).ok); }
{ const S = state(), d = tickAll(I.draftFrom([...page('Synthetic Member', '4.2'), ...page('Other Person', '6.9')], { now })); const r = I.applySave(S, d, { now });
  ok('a file with two people: only the page under her name is saved', r.ok && S.longevity.bloods.filter(e => e.id === 'k').map(e => e.value).join() === '4.2', [r.problems, S.longevity.bloods.map(e => e.value)]); }
{ const S = state(), d = I.emptyDraft({ now, date: '2026-12-20' }); I.addRow(d, 0, { id: 'ferritin', value: '40', unit: B.marker('ferritin').units[0] }).ok = true; ok('results she types with no report open need no question', !I.ownerNeeded(d) && I.applySave(S, d, { now }).ok);
  const p = I.emptyDraft({ now, source: 'photo', date: '2026-12-20' }); I.addRow(p, 0, { id: 'ferritin', value: '41', unit: B.marker('ferritin').units[0] }).ok = true; ok('typed beside a picture of a report: asked', I.ownerNeeded(p) && !I.applySave(state(), p, { now }).ok); }
/* ---------- sign-up's own bloods step ---------- */
{ const els = {}, root = { h: {}, addEventListener(k, f) { this.h[k] = f; } }; for (const k of ['#obBloodsBody', '#obBloodsTests', '#obbErr']) els[k] = { innerHTML: '', hidden: true }; els['#obBloods'] = root;
  globalThis.document = { querySelector: s => els[s] || null }; let lines = page('', '6.9'); globalThis.Capacitor = { Plugins: { TextScan: { scan: async () => ({ lines }) } } };
  const U = await import('../js/bloods-signup.js'), S = state(); let went = 0; U.initBloodsSignup({ S: () => S, persist() {}, next: () => { went++; }, toast() {} });
  const tap = (sel, data) => root.h.click({ target: { closest: s => (s === sel ? { dataset: data } : null) } }), html = () => els['#obBloodsBody'].innerHTML;
  const change = (id, x = {}) => root.h.change({ target: { id, matches: s => s === '[data-obbkeep]' && 'obbkeep' in (x.dataset || {}), dataset: {}, ...x } });
  await tap('[data-obchoice]', { obchoice: 'now' }).catch?.(() => {}); await tap('[data-obb]', { obb: 'scan' });
  await change('', { dataset: { obbkeep: 0 }, checked: true }); await change('', { dataset: { obbkeep: 1 }, checked: true });
  ok('sign-up: values ticked, the save button waits for whose report it is', /id="obbMine"/.test(html()) && /data-obb="save" disabled/.test(html()));
  await tap('[data-obb]', { obb: 'save' }); ok('sign-up: nothing is saved without it', S.longevity.bloods.length === 0 && went === 0);
  await change('obbMine', { checked: true }); ok('sign-up: her yes opens the button', !/data-obb="save" disabled/.test(html()));
  await tap('[data-obb]', { obb: 'scan' }); ok('sign-up: a second report asks again', /data-obb="save" disabled/.test(html()));
  await change('obbMine', { checked: true }); await tap('[data-obb]', { obb: 'save' }); ok('sign-up: then it saves', S.longevity.bloods.length >= 2 && went === 1, S.longevity.bloods.length); }
console.log(`lf-bloods-owner: ${n} checks passed (${Intl.DateTimeFormat().resolvedOptions().timeZone})`);
