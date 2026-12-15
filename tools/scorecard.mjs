#!/usr/bin/env node
// Launch scorecard (launch brief §10). Reads docs/launch/scorecard.json, checks the matrix is well formed and that the
// criteria have not changed since they were locked, scores each department and writes docs/launch/scorecard.md.
//   node tools/scorecard.mjs           → check + write the report
//   node tools/scorecard.mjs --lock    → (re)lock the definitions; do this only BEFORE a scored run
// Rules from the brief: each criterion is worth 0.5; only "pass" with evidence earns it; missing = pending = 0;
// any critical fail, or a critical criterion still pending, blocks launch even at 19/20; no rounding up; UX and
// Retention need 20/20, every other department 19/20. A readiness score is never a claim of clinical accuracy.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DIMS = ['correctness', 'useful action', 'personalisation', 'accessibility', 'reliability', 'data integrity', 'privacy', 'validation', 'failure handling', 'observed usability'];
export const KINDS = ['auto', 'human', 'external'];
export const STATUSES = ['pass', 'fail', 'pending'];

export function definitionsHash(m) {
  const defs = m.departments.map(d => [d.id, d.required, d.criteria.map(c => [c.id, c.dim, c.kind, !!c.critical, c.text])]);
  return crypto.createHash('sha256').update(JSON.stringify(defs)).digest('hex').slice(0, 16);
}

export function validate(m) {
  const errs = [];
  for (const d of m.departments) {
    if (d.criteria.length !== 20) errs.push(`${d.id}: ${d.criteria.length} criteria, needs exactly 20`);
    const ids = new Set(), texts = new Set();
    for (const c of d.criteria) {
      if (ids.has(c.id)) errs.push(`${d.id}: duplicate id ${c.id}`); ids.add(c.id);
      const t = c.text.trim().toLowerCase(); if (texts.has(t)) errs.push(`${d.id}: duplicate criterion "${c.text}"`); texts.add(t);
      if (!DIMS.includes(c.dim)) errs.push(`${d.id}/${c.id}: unknown dimension ${c.dim}`);
      if (!KINDS.includes(c.kind)) errs.push(`${d.id}/${c.id}: unknown kind ${c.kind}`);
      if (!STATUSES.includes(c.status)) errs.push(`${d.id}/${c.id}: unknown status ${c.status}`);
      if (c.status === 'pass' && !(c.evidence && c.reviewer && c.date && c.build && c.denominator)) errs.push(`${d.id}/${c.id}: a pass needs evidence, reviewer, date, build and denominator`);
      if (c.status === 'pass' && c.kind !== 'auto' && /^claude/i.test(c.reviewer || '')) errs.push(`${d.id}/${c.id}: a human or external check can't be passed by Claude`);
      if (c.status === 'pass' && c.kind === 'auto' && (c.evidence || '').startsWith('tests/') && !fs.existsSync(path.join(ROOT, c.evidence.split(/[ #]/)[0]))) errs.push(`${d.id}/${c.id}: evidence file missing ${c.evidence}`);
    }
    const dims = new Set(d.criteria.map(c => c.dim)); if (!d.structure && dims.size < 8) errs.push(`${d.id}: covers only ${dims.size} of 10 dimensions`);
  }
  return errs;
}

export function score(d) {
  const passed = d.criteria.filter(c => c.status === 'pass').length;
  const critFail = d.criteria.filter(c => c.critical && c.status === 'fail'), critPending = d.criteria.filter(c => c.critical && c.status === 'pending');
  const points = passed * 0.5, blocked = critFail.length > 0 || critPending.length > 0, enough = passed >= d.required;
  return { passed, points, of: 10, blocked, ready: enough && !blocked, critFail: critFail.map(c => c.id), critPending: critPending.map(c => c.id),
    pending: d.criteria.filter(c => c.status === 'pending').length, failed: d.criteria.filter(c => c.status === 'fail').length,
    auto: d.criteria.filter(c => c.kind === 'auto' && c.status === 'pass').length };
}

export function render(m) {
  const rows = m.departments.map(d => ({ d, s: score(d) }));
  const lines = [`# Launch scorecard`, ``, `Matrix ${m.version} · definitions locked ${m.locked?.at || 'NOT LOCKED'} (hash ${m.locked?.hash || '—'}) · build ${m.build}`, ``,
    `Each criterion is 0.5 points; only a pass with recorded evidence counts. Pending earns nothing. A critical fail or a critical criterion still pending blocks launch. UX and Retention need 20/20, every other department 19/20. These are readiness scores, not clinical accuracy.`, ``,
    `| Department | Passed | Points | Needs | Pending | Failed | Launch |`, `|---|---|---|---|---|---|---|`,
    ...rows.map(({ d, s }) => `| ${d.name} | ${s.passed}/20 | ${s.points}/10 | ${d.required}/20 | ${s.pending} | ${s.failed} | ${s.ready ? 'ready' : s.blocked ? '**blocked**' : 'not yet'} |`),
    ``, `**Overall: ${rows.every(r => r.s.ready) ? 'ready for public launch' : 'public launch blocked'}.** ${rows.filter(r => r.s.ready).length} of ${rows.length} departments ready.`, ``];
  for (const { d, s } of rows) {
    lines.push(`## ${d.name}`, ``, `${s.passed}/20 passed (${s.auto} automated). ${s.critPending.length ? `Critical still pending: ${s.critPending.join(', ')}. ` : ''}${s.critFail.length ? `Critical failed: ${s.critFail.join(', ')}. ` : ''}`, ``,
      `| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |`, `|---|---|---|---|---|---|---|---|`,
      ...d.criteria.map(c => `| ${c.id} | ${c.dim} | ${c.text} | ${c.kind} | ${c.critical ? 'yes' : ''} | ${c.status} | ${c.status === 'pass' ? `${c.evidence} (${c.reviewer}, ${c.date}, ${c.build}, ${c.denominator})` : c.evidence || ''} | ${c.risk || ''} |`), ``);
  }
  return lines.join('\n') + '\n';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const f = path.join(ROOT, 'docs/launch/scorecard.json'), m = JSON.parse(fs.readFileSync(f, 'utf8'));
  const errs = validate(m); if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
  const h = definitionsHash(m);
  if (process.argv.includes('--lock')) { m.locked = { at: new Date().toISOString().slice(0, 10), hash: h }; fs.writeFileSync(f, JSON.stringify(m, null, 2) + '\n'); console.log('locked', h); }
  else if (m.locked?.hash && m.locked.hash !== h) { console.error(`criteria changed after they were locked (${m.locked.hash} → ${h}). Re-lock only before a scored run, and say why in the commit.`); process.exit(1); }
  fs.writeFileSync(path.join(ROOT, 'docs/launch/scorecard.md'), render(m));
  for (const d of m.departments) { const s = score(d); console.log(`${d.name.padEnd(40)} ${String(s.passed).padStart(2)}/20  ${s.ready ? 'ready' : s.blocked ? 'BLOCKED' : 'not yet'}`); }
}
