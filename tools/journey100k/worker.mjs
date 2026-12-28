// journey100k worker: a child process that loads one build's real modules (--root) and runs batches of scenarios.
// Every batch holds scenarios of ONE device time zone; the worker sets process.env.TZ to it before running (Node 24
// re-reads TZ on assignment, verified in tests/journey100k-generator.test.mjs), so one worker can serve every zone and
// the whole run stays within the worker cap. Writes nothing; sends compact verdict rows back.
import { loadApp } from './app.mjs';
import { runOne } from './runone.mjs';

const A = await loadApp(process.env.J100K_ROOT);
const quiet = () => {}; console.warn = quiet; console.log = quiet; console.info = quiet; // app modules may log

process.on('message', msg => {
  if (msg.type === 'batch') {
    if (process.env.TZ !== msg.tz) process.env.TZ = msg.tz;
    const rows = msg.scs.map(sc => runOne(sc, A));
    process.send({ type: 'done', batch: msg.batch, rows });
  } else if (msg.type === 'exit') process.exit(0);
});
process.send({ type: 'ready', errors: A.__errors });
