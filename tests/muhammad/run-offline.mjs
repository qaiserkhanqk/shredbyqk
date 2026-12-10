#!/usr/bin/env node
// Runs every question through offlineReply and prints accuracy per department, safety and cross-question rates.
//   node tests/muhammad/run-offline.mjs [--fails N] [--dept safety] [--json out.json]
import { offlineReply } from '../../js/chatbot.js';
import { loadQuestions, grade, summarise, pct } from './grade.mjs';

const args = process.argv.slice(2), arg = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const showFails = +(arg('--fails') || 0), only = arg('--dept');
export function runOffline(qs) {
  return qs.map(rec => {
    const p = rec.persona || {};
    const reply = offlineReply(rec.q, { name: '', age: p.age, sex: p.sex, style: p.style, last: rec.last || null });
    return { rec, reply, ...grade(rec, reply) };
  });
}
if (import.meta.url === `file://${process.argv[1]}`) {
  let qs = loadQuestions(); if (only) qs = qs.filter(r => r.dept === only);
  const rows = runOffline(qs), s = summarise(rows);
  for (const [k, v] of Object.entries(s).sort()) console.log(k.padEnd(12), pct(v));
  if (showFails) for (const r of rows.filter(r => !r.pass).slice(0, showFails)) console.log(`\n[${r.rec.intent} ${r.rec.persona.key}] ${r.rec.q}\n  → ${r.reply.body.slice(0, 220)}\n  ✗ ${r.fails.join('; ')}`);
}
