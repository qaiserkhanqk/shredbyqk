import fs from 'fs';
// Founder tables (V300 Phase 8) from one pair report folder: node tools/study100k/founder-agg.mjs [reportDir]
const R = process.argv[2] || process.env.HOME + '/shredbyqk-study100k/v2/reports/v300-pair', OUT = R + '/founder';
const rd = (d, f) => { const t = fs.readFileSync(`${R}/${d}/${f}.csv`, 'utf8').trim().split('\n'); const h = t[0].split(','); return t.slice(1).map(l => { const c = []; let q = false, s = ''; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { c.push(s); s = ''; } else s += ch; } c.push(s); return Object.fromEntries(h.map((k, i) => [k, c[i]])); }); };
const cand = r => r.run && r.run.startsWith('cand-1411b121') && !/-off-/.test(r.run) && !/(quickstart|reminders|competition|recognition|lighter)-off/.test(r.run);
const C365 = 'central-365-s20261217', C1095 = 'central-1095-s20261217';
const sum = (rows, k = 'count') => rows.reduce((a, r) => a + +r[k], 0);
const group = (rows, key, k = 'count') => { const m = {}; for (const r of rows) m[key(r)] = (m[key(r)] || 0) + +r[k]; return m; };
const out = {};
// A. funnel
const fun = rd(C365, 'funnel').filter(cand);
out.funnel = group(fun, r => r.step);
// status ledger rule 28
const led = d => rd(d, 'status-ledger').filter(r => cand(r) && r.rule_days === '28' && r.features === '{}');
const L365 = led(C365), L1095 = led(C1095);
const byH = rows => { const m = {}; for (const r of rows) { (m[r.horizon] ||= {})[r.status] = ((m[r.horizon] || {})[r.status] || 0) + +r.count; } return m; };
out.ledger = byH(L365); out.ledger1095 = byH(L1095);
const ACT = ['active-plan', 'active-maintenance', 'active-returning'];
const started = out.funnel['started'];
out.retention = {};
for (const [h, m] of Object.entries({ ...out.ledger, 730: out.ledger1095['730'], 1095: out.ledger1095['1095'] })) { const a = ACT.reduce((s, k) => s + (m[k] || 0), 0); const tot = Object.values(m).reduce((s, v) => s + v, 0); out.retention[h] = { active: a, of_entrants_pct: +(100 * a / tot).toFixed(2), of_starters_pct: +(100 * a / started).toFixed(2), total: tot }; }
// cohorts (H): by family, country, panel — started and active day 365
out.cohorts = { family: {}, country: {}, panel: {} };
for (const dim of ['family', 'country', 'panel']) { const g = {}; for (const r of fun) { const k = r[dim]; (g[k] ||= {})[r.step] = ((g[k] || {})[r.step] || 0) + +r.count; } out.cohorts[dim] = g; }
// C/E goals
const goals = rd(C365, 'goals').filter(cand);
out.goalsByOutcome = group(goals.filter(r => r.goal_kind !== 'none'), r => r.outcome);
out.goalsByFamilyOutcome = {}; for (const r of goals.filter(r => r.goal_kind !== 'none')) { const f = out.goalsByFamilyOutcome[r.family] ||= {}; f[r.outcome] = (f[r.outcome] || 0) + +r.count; }
out.goalsByGoalSupport = group(goals.filter(r => r.goal_kind !== 'none'), r => `${r.goal}|${r.support}`);
out.missReasons = group(goals.filter(r => r.miss_reason), r => r.miss_reason);
out.appVsTruth = group(goals.filter(r => r.app_vs_truth), r => r.app_vs_truth);
out.noGoal = sum(goals.filter(r => r.goal_kind === 'none'));
out.goalCoverage = rd(C365, 'goal-coverage').filter(cand).map(r => ({ goal: r.goal, support: r.support, people: +r.people_with_goal, TP: +r.TP, FP: +r.FP, FN: +r.FN, TN: +r.TN }));
// D exits
const ex = rd(C365, 'exit-reasons').filter(r => cand(r) && r.scope === 'all episodes');
out.exitLatent = group(ex, r => r.latent_reason_model_only, 'episodes');
out.exitDeclared = group(ex, r => r.declared_reason, 'episodes');
out.exitKind = group(ex, r => r.exit_kind, 'episodes');
const ep = rd(C365, 'exit-people').filter(cand); out.exitPeople = group(ep.filter(r => r.unit === 'people'), r => r.measure);
const ret = rd(C365, 'returns').filter(cand); out.returnEpisodes = sum(ret, 'return_episodes'); out.returnsByAfter = group(ret, r => r.returned_after, 'return_episodes'); out.returnsByGap = group(ret, r => r.gap, 'return_episodes');
// G
out.decisions = rd(C365, 'department-accuracy').filter(cand).map(r => ({ dept: r.department, module: r.module, executed: r.decisions_executed, disagree: r.disagreements_with_reference, agree: r.agreement_pct, note: r.note }));
out.recognition = group(rd(C365, 'recognition').filter(cand), r => `${r.activity}|${r.true_outcome}|${r.class}`);
out.scoring = rd(C365, 'scoring-reconciliation').filter(cand).map(r => ({ measure: r.measure, unit: r.unit, count: +r.count, note: r.note }));
// F features
out.features = {}; for (const f of ['quickstart', 'reminders', 'competition', 'recognition', 'lighter']) out.features[f] = rd('feature-' + f, 'features').map(r => ({ outcome: r.outcome, gained: +r.gained_only, lost: +r.lost_only, diff: +r.difference_pct_points, lo: +r.ci95_lo, hi: +r.ci95_hi }));
// pairs
out.pairs = {}; for (const d of fs.readdirSync(R).filter(d => /^(neutral|conservative|central|favourable)/.test(d))) out.pairs[d] = rd(d, 'uncertainty').filter(r => r.panel === 'all').map(r => ({ outcome: r.outcome, base: +r.baseline_yes, cand: +r.candidate_yes, gained: +r.gained_only, lost: +r.lost_only, diff: +r.difference_pct_points, lo: +r.ci95_lo, hi: +r.ci95_hi }));
// I runs
out.runs = []; for (const d of fs.readdirSync(R).filter(d => !d.includes('.') && d !== 'founder')) { const s = JSON.parse(fs.readFileSync(`${R}/${d}/summary.json`)); for (const r of s.runs) out.runs.push({ run: r.run, people: r.people, planned: r.planned, complete: r.complete, harnessErrors: r.harnessErrors, appExceptions: r.appExceptions }); }
out.runs = [...new Map(out.runs.map(r => [r.run, r])).values()];
fs.writeFileSync(OUT + '/founder-summary.json', JSON.stringify(out, null, 1));
const csv = (name, rows) => { if (!rows.length) return; const h = Object.keys(rows[0]); fs.writeFileSync(`${OUT}/${name}.csv`, [h.join(','), ...rows.map(r => h.map(k => JSON.stringify(r[k] ?? '')).join(','))].join('\n') + '\n'); };
csv('A-funnel', Object.entries(out.funnel).map(([step, people]) => ({ step, people })));
csv('A-status-ledger', Object.entries({ ...out.ledger, 730: out.ledger1095['730'], 1095: out.ledger1095['1095'] }).flatMap(([h, m]) => Object.entries(m).map(([status, people]) => ({ day: +h, status, people }))));
csv('B-retention', Object.entries(out.retention).map(([day, v]) => ({ day: +day, ...v })));
csv('C-goals-by-family', Object.entries(out.goalsByFamilyOutcome).flatMap(([family, m]) => Object.entries(m).map(([outcome, people]) => ({ family, outcome, people }))));
csv('C-goal-coverage', out.goalCoverage);
csv('D-exit-reasons', ex.map(r => ({ family: r.family, panel: r.panel, latent_reason_model_only: r.latent_reason_model_only, declared_reason: r.declared_reason, exit_kind: r.exit_kind, episodes: +r.episodes, people: +r.people })));
csv('E-miss-reasons', Object.entries(out.missReasons).map(([reason, goals]) => ({ reason, goals })));
csv('F-features', Object.entries(out.features).flatMap(([f, rows]) => rows.map(r => ({ switched_off: f, ...r }))));
csv('G-decisions', out.decisions);
csv('H-cohorts-family', Object.entries(out.cohorts.family).map(([k, m]) => ({ family: k, ...m })));
csv('H-cohorts-country', Object.entries(out.cohorts.country).map(([k, m]) => ({ country: k, ...m })));
csv('I-runs', out.runs);
console.log(JSON.stringify({ funnel: out.funnel, retention: out.retention, ledger365: out.ledger['365'], ledger1095: out.ledger1095['1095'], goalsByOutcome: out.goalsByOutcome, missReasons: out.missReasons, appVsTruth: out.appVsTruth, noGoal: out.noGoal, exitLatent: out.exitLatent, exitDeclared: out.exitDeclared, exitKind: out.exitKind, exitPeople: out.exitPeople, returnEpisodes: out.returnEpisodes, runs: out.runs.length, badRuns: out.runs.filter(r => !r.complete || r.harnessErrors || r.appExceptions || r.people !== 100000) }, null, 1));
