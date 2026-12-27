// The three cost views are separate, and nothing unknown is ever priced (27 Dec 2026).  node tests/ai-cost-views.test.mjs
import * as C from '../tools/ai-cost.mjs';
import { KEYS, checker } from './ai-fakes.lib.mjs';
const { ok, finish } = checker('ai-cost-views'), near = (a, b, e = 0.01) => Math.abs(a - b) <= e, line = (r, w) => r.lines.find(l => l.feature.startsWith(w)).usd;
const F = C.loadSheet(C.FIXTURE), base = C.cost(F), all = C.allScenarios(F);
ok("the brief's frozen figures: 281,000 calls, 126,000 photos, USD 379.919, about PKR 104,900", base.totals.modelCalls === 281000 && base.totals.photoCalls === 126000 && near(base.totals.usd, 379.919, 0.001) && near(base.totals.pkr, 104900, 5), base.totals);
ok('…caching off: USD 508.25, about PKR 140,334', [all.zeroReuse, all.writesNoHits].some(r => near(r.totals.usd, 508.25, 0.01) && near(r.totals.pkr, 140334, 5)), [all.zeroReuse.totals, all.writesNoHits.totals]);
{ const v = C.views({ env: KEYS }); ok('keys alone switch nothing on, so the configured view is zero', v.configured.totals.usd === 0 && v.configured.totals.modelCalls === 0 && v.pilot.totals.usd > 0 && near(v.example.totals.usd, 379.919, 0.001)); }
{ const v = C.views({ env: { ...KEYS, CHAT_AI: 'claude' } }); ok('chat only: photos and reports cost nothing', line(v.configured, 'chat (routine)') > 0 && line(v.configured, 'meal photos') === 0 && line(v.configured, 'report') === 0);
  ok('…and without the complex route those messages are priced on the routine model', v.configured.lines.find(l => l.feature === 'chat (complex)').route === 'routine'); }
{ const v = C.views({ env: { ...KEYS, CHAT_AI: 'claude', CHAT_COMPLEX_AI: 'claude', REPORT_AI: 'claude', FOOD_AI: 'claude' } }); ok('with the whole plan switched on, view 2 equals view 3', near(v.configured.totals.usd, v.pilot.totals.usd, 1e-6), [v.configured.totals.usd, v.pilot.totals.usd]); }
{ const v = C.views({ env: { ...KEYS, CHAT_AI: 'openai', CHAT_MODEL: 'gpt-x', AI_APPROVALS: 'openai/gpt-x/text/chat:2026-12-27', VOICE_STT: 'groq' } }); ok('a model with no listed price is said to be unknown, not guessed', v.configured.unknown.some(x => /gpt-x/.test(x)) && line(v.configured, 'chat (routine)') === 0, v.configured.unknown); }
ok('paid voice and search are in no pilot figure', ['speech', 'reading'].every(w => line(C.views({}).pilot, w) === 0)); ok('cost grows with clients', near(C.views({ clients: 20 }).pilot.totals.usd * 50, C.views({ clients: 1000 }).pilot.totals.usd, 0.01));
finish();
