#!/usr/bin/env node
// How far off is the food-photo calorie estimate on plates whose calories were WEIGHED?
// Uses Google's Nutrition5k (CC BY 4.0, commercial use allowed; Thames et al., CVPR 2021, arXiv 2103.03375):
// cafeteria plates photographed from above, every ingredient weighed, calories from USDA values.
//
// Nothing from the dataset goes into the repo. Work in a scratch folder outside it:
//
//   B=https://storage.googleapis.com/nutrition5k_dataset/nutrition5k_dataset
//   curl -O $B/metadata/dish_metadata_cafe1.csv -O $B/metadata/dish_metadata_cafe2.csv \
//        -O $B/dish_ids/splits/rgb_test_ids.txt
//
//   node tools/eval-food-n5k.mjs sample <scratch> --ids rgb_test_ids.txt --n 60 --seed 20261211 \
//        dish_metadata_cafe1.csv dish_metadata_cafe2.csv
//     Picks n test dishes at random (fixed seed), stratified by calorie size (5 equal-count bands; the
//     calories are used only to form the bands and are never printed), skips dishes with no overhead photo,
//     downloads only realsense_overhead/<dish>/rgb.png into <scratch>/img/NN.png (shuffled numbers) and
//     writes <scratch>/sample.json (photo number -> dish id). Waits 0.5 s between requests.
//
//   Recognition step: for each photo, write the answer the recognition server would give
//   (tools/food-vision-server.mjs: same prompt, catalogue, rules and JSON schema) into
//   <scratch>/answers.json as { "01": { "samples": [ { setting, scene, items: [...] } ], "fit": ["close"|"loose", ...] } }.
//   "fit" (one per item, not sent to the app code) records at answer time whether the chosen catalogue dish
//   is a close match for what is on the plate. Write every answer before running "score".
//
//   node tools/eval-food-n5k.mjs score <scratch> dish_metadata_cafe1.csv dish_metadata_cafe2.csv [--json out.json]
//     Passes each answer through the app's real code (consensus() from js/foodphoto.js, then the same
//     options js/food.js uses when it logs a photo, then estimate() from js/nutrition.js) and compares
//     with the weighed totals. Prints calorie and mass error (MAE, MAE as % of the mean true value,
//     which is the paper's metric, median, share within ±20%, bias) overall and split by catalogue fit.
//
// The ground truth is read only from the metadata CSVs given on the command line.
import fs from 'node:fs';
import path from 'node:path';
import { consensus } from '../js/foodphoto.js';
import * as N from '../js/nutrition.js';

const BASE = 'https://storage.googleapis.com/nutrition5k_dataset/nutrition5k_dataset';
const [cmd, dir, ...rest] = process.argv.slice(2);
const flag = (k, d) => { const i = rest.indexOf(k); if (i < 0) return d; const v = rest[i + 1]; rest.splice(i, 2); return v; };

/** Dish totals from the metadata CSVs: { dish_id: { kcal, mass, fat, carb, protein } }. */
export function readTruth(files) {
  const out = {};
  for (const f of files) for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    const c = line.split(','); if (!/^dish_/.test(c[0])) continue;
    out[c[0]] = { kcal: +c[1], mass: +c[2], fat: +c[3], carb: +c[4], protein: +c[5] };
  }
  return out;
}
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const wait = ms => new Promise(r => setTimeout(r, ms));

async function sample() {
  const n = +flag('--n', 60), seed = +flag('--seed', 20261211), idsFile = flag('--ids', null), bands = 5;
  const truth = readTruth(rest);
  let ids = Object.keys(truth);
  if (idsFile) { const keep = new Set(fs.readFileSync(idsFile, 'utf8').split(/\s+/).filter(Boolean)); ids = ids.filter(i => keep.has(i)); }
  ids = ids.filter(i => truth[i].kcal > 0).sort((a, b) => truth[a].kcal - truth[b].kcal || a.localeCompare(b));
  const r = rng(seed), per = Math.ceil(n / bands), picked = [];
  for (let b = 0; b < bands; b++) {
    const band = shuffle(ids.slice(Math.floor(b * ids.length / bands), Math.floor((b + 1) * ids.length / bands)), r);
    let got = 0;
    for (const id of band) {
      if (got >= per || picked.length >= n) break;
      const res = await fetch(`${BASE}/imagery/realsense_overhead/${id}/rgb.png`, { method: 'HEAD' }); await wait(500);
      if (res.ok) { picked.push({ dish: id, band: b + 1 }); got++; }
    }
  }
  fs.mkdirSync(path.join(dir, 'img'), { recursive: true });
  const order = shuffle(picked, r).map((p, i) => ({ photo: String(i + 1).padStart(2, '0'), dish: p.dish, band: p.band }));
  for (const o of order) {
    const res = await fetch(`${BASE}/imagery/realsense_overhead/${o.dish}/rgb.png`); await wait(500);
    if (!res.ok) throw new Error(`${o.dish}: ${res.status}`);
    fs.writeFileSync(path.join(dir, 'img', o.photo + '.png'), Buffer.from(await res.arrayBuffer()));
  }
  fs.writeFileSync(path.join(dir, 'sample.json'), JSON.stringify({ seed, from: ids.length, order }, null, 1));
  console.log(`${order.length} photos from ${ids.length} test dishes -> ${path.join(dir, 'img')}`);
}

/** One answer -> what the app would log: the same steps as place() in js/food.js for a new user. */
export function appEstimate(answer) {
  const r = consensus(answer.samples);
  const logged = !['cooking_or_display', 'not_food'].includes(r.scene); // otherwise the app asks before logging
  const style = r.setting === 'restaurant' ? 'restaurant' : r.setting === 'home' ? 'home' : 'home'; // new user: F().style = 'home'
  let kcal = 0, grams = 0; const items = [];
  for (const i of r.items) {
    if (!i.dish) { items.push({ other: i.otherName }); continue; } // "other": not logged, the person is asked to search
    const opts = { servings: Math.max(0.5, Math.round(i.servings * 2) / 2), style, styleKnown: false, meat: i.meat, oil: i.oil, size: 'm', topping: false, portionSd: 0.3 };
    const e = N.estimate({ t: 'dish', id: i.dish }, opts);
    kcal += e.kcal; grams += e.grams; items.push({ dish: i.dish, servings: opts.servings, kcal: Math.round(e.kcal) });
  }
  return { kcal: logged ? kcal : 0, grams: logged ? grams : 0, items, scene: r.scene, logged, others: items.filter(i => i.other).length };
}

function stats(rows, key) {
  const err = rows.map(x => x.est[key] - x.true[key]), abs = err.map(Math.abs), meanTrue = rows.reduce((a, x) => a + x.true[key], 0) / rows.length;
  const s = [...abs].sort((a, b) => a - b), med = s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
  const mae = abs.reduce((a, b) => a + b, 0) / rows.length;
  const rel = rows.map(x => Math.abs(x.est[key] - x.true[key]) / x.true[key]);
  return {
    n: rows.length, meanTrue: Math.round(meanTrue), mae: Math.round(mae), pmae: +(100 * mae / meanTrue).toFixed(1), medianAbs: Math.round(med),
    within20: Math.round(100 * rel.filter(v => v <= 0.2).length / rows.length), meanBias: Math.round(err.reduce((a, b) => a + b, 0) / rows.length),
    over: err.filter(e => e > 0).length, under: err.filter(e => e < 0).length,
  };
}

function score() {
  const jsonOut = flag('--json', null);
  const truth = readTruth(rest), S = JSON.parse(fs.readFileSync(path.join(dir, 'sample.json'), 'utf8')), A = JSON.parse(fs.readFileSync(path.join(dir, 'answers.json'), 'utf8'));
  const rows = S.order.map(o => {
    const a = A[o.photo]; if (!a) throw new Error('no answer for photo ' + o.photo);
    const e = appEstimate(a), t = truth[o.dish];
    const fits = a.fit || [], anyOther = e.others > 0, allClose = fits.length && fits.every(f => f === 'close') && !anyOther;
    return { photo: o.photo, dish: o.dish, band: o.band, true: { kcal: t.kcal, mass: t.mass }, est: { kcal: e.kcal, mass: e.grams }, items: e.items, covered: !!allClose, anyOther, logged: e.logged };
  });
  const groups = { all: rows, covered: rows.filter(r => r.covered), notCovered: rows.filter(r => !r.covered) };
  const out = { photos: rows.length, otherFallbackPhotos: rows.filter(r => r.anyOther).length, notLogged: rows.filter(r => !r.logged).length, kcal: {}, mass: {}, byBand: {} };
  for (const [g, rs] of Object.entries(groups)) if (rs.length) { out.kcal[g] = stats(rs, 'kcal'); out.mass[g] = stats(rs, 'mass'); }
  for (let b = 1; b <= 5; b++) { const rs = rows.filter(r => r.band === b); if (rs.length) out.byBand[b] = stats(rs, 'kcal'); }
  console.log(JSON.stringify(out, null, 1));
  for (const r of rows) console.log(`${r.photo} ${r.dish.padEnd(16)} true ${String(Math.round(r.true.kcal)).padStart(4)} kcal ${String(Math.round(r.true.mass)).padStart(4)} g | app ${String(Math.round(r.est.kcal)).padStart(4)} kcal ${String(Math.round(r.est.mass)).padStart(4)} g ${r.covered ? 'covered' : 'not covered'} | ${r.items.map(i => i.dish ? `${i.dish}x${i.servings}` : `other:${i.other}`).join(', ')}`);
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ summary: out, rows }, null, 1));
}

if (cmd === 'sample') await sample();
else if (cmd === 'score') score();
else if (cmd) console.log('usage: node tools/eval-food-n5k.mjs sample|score <scratch> ... (see the header)');
