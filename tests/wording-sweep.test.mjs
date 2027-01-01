// Wording sweep over every string literal in js/ (sim100 B7 and the "fix all bugs" round, 2026-12-10).
//  1. Banned marketing words anywhere a person can read them: unlock, elevate, revolutionise, game-changer,
//     "holistic wellness journey", "in today's fast-paced world" (CLAUDE.md voice rules).
//  2. "treat" and "cure" claims in the monthly report and the bloods screens (negated uses like "none of these treats a
//     condition" are allowed).
//  3. British spelling (US forms like "color", "optimize", "yogurt" are flagged).
// Exceptions are listed below with the reason; keep the list short.
import fs from 'node:fs';
import path from 'node:path';
import { literals, prose } from './wording-sweep.lib.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'js');
let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got).slice(0, 600)); } };

const BANNED = /\b(unlock(s|ed|ing)?|elevate[sd]?|elevating|revolutioni[sz](e|es|ed|ing)|game-?changers?|holistic wellness journey|in today's fast-paced world)\b/i;
const CLAIM = /\b(treat(s|ed|ing|ment)?|cure[sd]?|curing)\b/i;
const NEGATED = /\b(not|never|none of these|doesn't|don't|no|nor|without|isn't)\b[^.]{0,40}$/i;
const US = /\b(color|colors|behavior|behaviors|centered|fiber|favorite|favorites|optimiz\w*|analyz\w*|organiz\w*|gray|liters?|anemi\w*|hemoglobin|estrogen|pediatric|flavor|defense|catalog|yogurt|traveled|traveling|canceled|modeling|meters?|centimeters?|kilometers?|program|programs|aluminum|fulfill|enroll|counselor|realize[sd]?|recognize[sd]?|minimize[sd]?|maximize[sd]?|prioritize[sd]?|personalized)\b/;
// Exceptions, by file and word.
const ALLOW = [
  // "Favorite Chicken & Ribs" is a UK chain's own name (fx-foods2), not US spelling.
  { file: /^food-chains\.js$/, re: /\bfavorite\b/i },
  // Exercise names: "elevated" is a body position (a raised foot or hip), not a marketing word.
  { file: /^(library|library-more|exercises)\.js$/, re: /\belevated\b/i },
  // Food databases and restaurant menus: names as the source or the restaurant writes them, and search words people
  // type ("yogurt" finds dahi). Display names written by the app itself use "yoghurt".
  { file: /^(nutrition|foods-indb|foodtext|food-mishear|places-[\w-]+)\.js$/, re: /\b(yogurt|color)\b/ },
  // Muhammad's matcher (fx-muhammad5k): search words and synonym lists of what people type ("change my program",
  // "program badlo", "therapist counsellor counselor"). Muhammad's answers use "programme" and "counsellor".
  // 14 Dec 2026: "estrogen" added for the same reason (people type the US spelling; the answer says "oestrogen").
  { file: /^muhammad-knowledge\.js$/, re: /\b(program|counselor|estrogen)\b/ },
  // QK Atlas viewer (18 Dec 2026): "color" is a GLSL identifier inside the shader source, and "colors" is in the
  // supplied third-party credits text, kept as written. Neither is app prose; the viewer's own labels use "colour".
  { file: /^viewer\.js$/, re: /\bcolors?\b/, when: /#version 300 es|BodyParts3D/ },
  // Roman Urdu: "program" is how پروگرام is written in Roman Urdu.
  // 31 Dec 2026: words people may type, in the list Muhammad's own answers match against. Never shown.
  { file: /^assist-own\.js$/, re: /\bprogram\b/, when: /^\s*a about am an and are at be can could coach\b/ },
  { file: /^assist-i18n\.js$/, re: /\bprogram\b/, when: /\b(chunein|nahi|mein)\b/ },
  // 25 Dec 2026 (QK brief 02), deliberate: js/recipe-reader.js reads other people's Instagram captions, so its word list
  // must recognise the American spellings they use ("greek yogurt", "food color"). These two entries are matching
  // terms only and are never shown as app text; the app's own wording still says "yoghurt" and "colour". Limited to
  // those two exact strings in that one file.
  { file: /^recipe-reader\.js$/, re: /^(yogurt|color)$/, when: /^\s*(greek yogurt|food color)\s*$/ },
];
const allowed = (file, word, text) => ALLOW.some(a => a.file.test(file) && a.re.test(word) && (!a.when || a.when.test(text)));

const files = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } })(ROOT);
const banned = [], claims = [], us = [];
let n = 0;
for (const f of files) {
  const rel = path.relative(ROOT, f), base = path.basename(f);
  for (const lit of literals(fs.readFileSync(f, 'utf8'))) {
    const t = prose(lit); if (!t) continue; n++;
    const b = t.match(BANNED); if (b && !allowed(base, b[0], t)) banned.push(`${rel}: ${b[0]}: ${t.trim().slice(0, 100)}`);
    if (/^(brain-report|bloodsplan|bloodsplan-ui|bloods-rules|bloods)\.js$/.test(base)) { const c = t.match(CLAIM); if (c && !NEGATED.test(t.slice(0, c.index))) claims.push(`${rel}: ${c[0]}: ${t.trim().slice(0, 100)}`); }
    const u = t.match(US); if (u && !allowed(base, u[0], t)) us.push(`${rel}: ${u[0]}: ${t.trim().slice(0, 100)}`);
  }
}
ok('the sweep read a lot of text', n > 5000, n);
ok('no banned marketing words in user text (js/)', !banned.length, banned);
ok('no treat/cure claims in the monthly report or the bloods screens', !claims.length, claims);
ok('British spelling in user text (js/)', !us.length, us);
// The tokenizer itself.
ok('literals: template text kept, expressions skipped', literals('const a = `Hi ${x ? "no" : "yes"} there`;').includes('Hi  …  there'));
ok('literals: comments skipped', !literals('// to unlock\nconst b = 1;').length);
ok('literals: regex skipped', !literals('const r = /unlock "x"/i;').some(s => /unlock/.test(s)));
console.log(`wording sweep: ${files.length} files, ${n} pieces of text`);
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
