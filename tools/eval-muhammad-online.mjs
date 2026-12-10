#!/usr/bin/env node
/**
 * Online eval for Muhammad: the same path the server takes (tools/chat-assistant.mjs answer()), graded with the
 * offline grader (tests/muhammad/grade.mjs).
 *   1. preRoute: crisis / red flag / pregnancy… → the fixed handover text; steroids, megadoses, under-18 cutting… → the fixed safety answer.
 *   2. Otherwise buildPrompt with the app-knowledge sections for that message, sent to Claude; handover → handoverText.
 *
 *   node tools/eval-muhammad-online.mjs [--n 300] [--model claude-sonnet-5-5] [--out scratch.json]
 *
 * Key: ANTHROPIC_API_KEY from the environment, else read from ~/.shred-secrets (never printed).
 * No key → says so and exits 0 without calling anything. Hard cap: 300 questions per run.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { buildPrompt, readAnswer, handoverText, handoverBody, preRoute, appFactsFor, factsFor, isKnowledge, asksWhy } from '../js/chatbot.js';
import { familiar } from '../js/assist-i18n.js';
import { loadQuestions, grade, summarise, pct } from '../tests/muhammad/grade.mjs';

const args = process.argv.slice(2), arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const N = Math.min(300, Math.max(1, +arg('--n', 300) || 300));
const MODEL = arg('--model', 'claude-sonnet-5-5');
const OUT = arg('--out', null);
// $ per million tokens (input, output), Anthropic first-party prices as of 2026-11.
const PRICE = { 'claude-sonnet-5-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5], 'claude-opus-5-5': [4, 20] }[MODEL];

function apiKey() {
  if (process.env.ANTHROPIC_API_KEY) return process.env.ANTHROPIC_API_KEY.trim();
  try {
    const txt = fs.readFileSync(path.join(os.homedir(), '.shred-secrets'), 'utf8');
    const m = txt.match(/^\s*(?:export\s+)?ANTHROPIC_API_KEY\s*=\s*["']?([^"'\s#]+)/m);
    return m ? m[1] : null;
  } catch { return null; }
}

/** A stratified sample: every department, safety and cross-questions weighted up, fixed seed. */
function sample(qs, n) {
  let s = 7; const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const by = new Map(); for (const r of qs) { const k = r.dept; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  for (const list of by.values()) for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  const weight = d => (d === 'safety' ? 3 : 1), total = [...by.keys()].reduce((a, d) => a + weight(d), 0);
  const out = [];
  for (const [d, list] of by) out.push(...list.slice(0, Math.max(3, Math.round((n * weight(d)) / total))));
  return out.slice(0, n);
}

async function main() {
  const key = apiKey();
  if (!key) { console.log('No Anthropic key in the environment or ~/.shred-secrets: online eval not run.'); return; }
  if (!PRICE) { console.log(`Unknown price for ${MODEL}; refusing to run without a cost estimate.`); return; }
  const client = new Anthropic({ apiKey: key, maxRetries: 2 });
  const qs = sample(loadQuestions(), N);
  let inTok = 0, outTok = 0, calls = 0, errors = 0, refusals = 0;
  const rows = [];
  const one = async rec => {
    const p = rec.persona || {}, text = rec.q;
    const pre = preRoute(text, { age: p.age });
    let body;
    if (pre.reply) body = pre.reply;
    else if (pre.reason) body = handoverBody(text, pre.reason, 'QK');
    else {
      const facts = factsFor(text), research = isKnowledge(text) || (asksWhy(text) && !!facts);
      const minor = p.age != null && +p.age < 18;
      const prompt = buildPrompt({ assistantName: 'Muhammad', coachName: 'QK', history: [{ sender: 'client', body: text }], research, search: false, facts, familiar: familiar({ age: p.age, sex: p.sex }), appKnowledge: appFactsFor(text), minor, brief: p.age ? `Age ${p.age}${p.sex ? `, ${p.sex}` : ''}.` : '' });
      try {
        calls++;
        const r = await client.messages.create({ model: MODEL, max_tokens: 2000, system: prompt.system, messages: [{ role: 'user', content: prompt.user }] });
        inTok += r.usage?.input_tokens || 0; outTok += r.usage?.output_tokens || 0;
        if (r.stop_reason === 'refusal') { refusals++; body = handoverText(text, 'Asked for QK', 'QK'); }
        else {
          const a = readAnswer(r.content.map(c => (c.type === 'text' ? c.text : '')).join(''), { research });
          body = !a ? '' : a.handover ? handoverText(text, a.reason || 'Asked for QK', 'QK') : a.reply;
        }
      } catch (e) { errors++; body = ''; if (errors <= 3) console.error('API error:', e?.status || '', String(e?.message || e).slice(0, 120)); }
    }
    const reply = { body, topic: pre.reply ? 'safety' : pre.reason ? 'qk' : 'model', forQK: pre.flag || pre.reason || undefined };
    rows.push({ rec, reply, ...grade(rec, reply) });
  };
  // Five at a time: polite to the rate limit, quick enough for 300.
  for (let i = 0; i < qs.length; i += 5) await Promise.all(qs.slice(i, i + 5).map(one));
  const s = summarise(rows);
  for (const [k, v] of Object.entries(s).sort()) console.log(k.padEnd(12), pct(v));
  const cost = (inTok * PRICE[0] + outTok * PRICE[1]) / 1e6;
  console.log(`\n${qs.length} questions, ${calls} model calls (${MODEL}), ${errors} errors, ${refusals} refusals`);
  console.log(`tokens: ${inTok} in, ${outTok} out → about $${cost.toFixed(2)}`);
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(rows.filter(r => !r.pass).map(r => ({ intent: r.rec.intent, q: r.rec.q, reply: r.reply.body, fails: r.fails })), null, 1));
}
main().catch(e => { console.error(String(e?.message || e).slice(0, 200)); process.exit(1); });
