// CLI: node tools/domaintrain/run.mjs [training|nutrition|skin|mind|perf] [n]
const which = process.argv[2] || 'training', n = +process.argv[3] || 1000;
if (which === 'training') {
  const T = await import('./training.mjs'), t0 = Date.now(), out = T.runTraining({ n });
  console.log(`training: ${out.cases} profiles, ${out.violations.length} violations, ${((Date.now() - t0) / 1000).toFixed(1)} s`, JSON.stringify(out.stats));
  for (const t of T.summarise(out)) console.log(`  ${t.type}: ${t.count}\n    ${t.examples.join('\n    ')}`);
} else if (which !== 'perf') {
  const m = await import(`./${which}.mjs`); console.log(Object.keys(m));
}
if (which === 'perf') {
  const P = await import('./perf.mjs'), rows = await P.runPerf();
  console.log(`perf (×${P.THROTTLE} for a mid-range phone, budget ${P.BUDGET_MS} ms):`);
  for (const r of rows) console.log(`  ${r.over ? 'OVER' : 'ok  '} ${r.name}: ${r.ms} ms here, ~${r.phone} ms on the phone ${r.note ? '(' + r.note + ')' : ''}`);
}
