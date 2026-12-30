// One marathon door (user test, 30 Dec 2026): Performance Lab's marathon goes through the running flow, which starts from what
// they run now and offers the half first. Run: node tests/marathon-door.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPORT_PICK, raceConfig } from '../js/signup-flow.js';
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const doors = [...app.matchAll(/FW\.openGoal\(\{ main: 'sport', sport: '(\w+)'/g)].map(m => m[1]);
assert.ok(doors.length >= 3, 'the older doors still lead into the flow');
for (const d of doors) assert.ok(SPORT_PICK.some(s => s.id === d), `"${d}" is a sport the flow knows`);
assert.match(app, /rsport === 'marathon' && \['first', 'time'\][^\n]*sport: 'running', runGoal: 'marathon'/, 'first and timed marathon go to the running flow');
const c = o => raceConfig({ main: 'sport', sport: 'running', runGoal: 'marathon', adds: [] }, { total: 4, today: '2026-12-30', now: 0, ...o });
assert.equal(c({}).run.goal, 'half', 'nobody new to running starts on a marathon');
assert.ok(c({}).run.days >= 3, 'the week holds runs, not only the gym');
console.log('marathon-door: all checks passed');
