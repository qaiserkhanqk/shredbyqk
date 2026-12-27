// Brief 01 section 6 (25 Dec 2026): the AI cost model and the routing policy.
// The frozen example must come out at USD 379.919 (about PKR 104,900) BY ARITHMETIC from the fixture sheet and the
// scenario: the answer is not written anywhere in tools/ai-cost.mjs, and changing a price or a volume changes it.
import { readFileSync } from 'node:fs';
let fails = 0; const ok = (name, cond, got) => { if (!cond) { fails++; console.log('FAIL', name, got === undefined ? '' : '→ ' + JSON.stringify(got).slice(0, 300)); } };
const C = await import('../tools/ai-cost.mjs'), P = await import('../tools/ai-policy.mjs');
const near = (a, b, tol = 5e-4) => Math.abs(a - b) <= tol, line = (r, f) => r.lines.find(l => l.feature.startsWith(f));
const F = C.loadSheet(C.FIXTURE), base = C.cost(F);

// --- the frozen example
ok('fixture: USD 379.919', near(base.totals.usd, 379.919), base.totals.usd);
ok('fixture: about PKR 104,900', Math.round(base.totals.pkr / 100) * 100 === 104900, base.totals.pkr);
ok('fixture: 281,000 model calls, 126,000 of them photo calls', base.totals.modelCalls === 281000 && base.totals.photoCalls === 126000, base.totals);
ok('the 5,000 complex chats REPLACE 5,000 of the 100,000', line(base, 'chat (routine)').calls === 95000 && line(base, 'chat (complex)').calls === 5000);
ok('each line by hand: chat 42.75, complex 110, reports 5.5, captions 10, photos 92.169, speech 55.5, voice 64', near(line(base, 'chat (routine)').usd, 42.75) && near(line(base, 'chat (complex)').usd, 110) && near(line(base, 'report').usd, 5.5) && near(line(base, 'recipe').usd, 10) && near(line(base, 'meal photos').usd, 92.169) && near(line(base, 'speech to text').usd, 55.5) && near(line(base, 'reading').usd, 64), base.lines.map(l => [l.feature, +l.usd.toFixed(3)]));
ok('photo tokens: 85% of the fixed part read from cache, 15% written, the personal part never cached', (t => t.cacheRead === 126000 * 14000 * 0.85 && near(t.cacheWrite, 126000 * 14000 * 0.15, 1) && t.input === 126000 * 2000)(line(base, 'meal photos').tokens), line(base, 'meal photos').tokens);
ok('the free voice allowance is applied once: 20M characters, 4M free, 16M billed', line(base, 'reading').billedChars === 16e6 && line(base, 'reading').freeChars === 4e6);
ok('labelled as modelled, on a fixture sheet, never as an invoice', base.kind === 'modelled' && base.sheet.kind === 'fixture' && /NOT current prices/.test(F.note) && /Not current prices, not an invoice/.test(C.table({ base }, F)));
{ const src = readFileSync(new URL('../tools/ai-cost.mjs', import.meta.url), 'utf8');
  ok('the answer is not written in the code', !/379|104[,.]?9|92\.169|276\.11/.test(src)); }
// it is arithmetic: change an input and the result moves by the amount arithmetic says
{ const dearer = { ...F, models: { ...F.models, routine: { ...F.models.routine, outputPerM: 1.0 } } };
  const extraOut = (95000 * 300 + 5000 * 1000 + 50000 * 200 + 126000 * 300) / 1e6 * 0.5;
  ok('doubling the routine output price adds exactly the routine output tokens × the difference', near(C.cost(dearer).totals.usd - base.totals.usd, extraOut), C.cost(dearer).totals.usd - base.totals.usd);
  ok('a different exchange rate changes PKR, not USD', (r => near(r.totals.usd, base.totals.usd) && near(r.totals.pkr, base.totals.usd * 300, 0.01))(C.cost({ ...F, fx: { ...F.fx, PKR: 300 } })));
  ok('half the clients, same billing account: not half the bill (the free voice allowance is shared once)', (r => r.totals.usd > base.totals.usd / 2 - 9 && near(line(r, 'reading').usd, (10e6 - 4e6) / 1e6 * 4))(C.cost(F, { clients: 500 })));
  ok('two billing accounts: the allowance is applied once per account, not per client', line(C.cost(F, { billingAccounts: 2 }), 'reading').billedChars === 12e6); }

// --- the scenarios the brief names
{ const S = C.allScenarios(F), usd = k => S[k].totals.usd;
  ok('all eight scenarios are produced', ['base', 'zeroReuse', 'writesNoHits', 'reuse50', 'reuse85', 'photosDoubled', 'voiceDoubled', 'premium'].every(k => S[k]));
  ok('zero reuse: the fixed photo input is plain input (126,000 × 16,000 tokens)', line(S.zeroReuse, 'meal photos').tokens.input === 126000 * 16000 && near(usd('zeroReuse'), base.totals.usd - 92.169 + 126000 * 16000 / 1e6 * 0.10 + 18.9), usd('zeroReuse'));
  ok('cache writes without hits cost MORE than not caching', usd('writesNoHits') > usd('zeroReuse') && near(line(S.writesNoHits, 'meal photos').usd, 126000 * 14000 / 1e6 * 0.125 + 25.2 + 18.9));
  ok('more reuse is cheaper: writes-no-hits > 50% > 85%', usd('writesNoHits') > usd('reuse50') && usd('reuse50') > usd('reuse85') && near(usd('reuse85'), usd('base')));
  ok('photos doubled: 252,000 photo calls, the photo line doubles', S.photosDoubled.totals.photoCalls === 252000 && near(line(S.photosDoubled, 'meal photos').usd, 2 * 92.169, 1e-3));
  ok('voice doubled: speech doubles; reading aloud more than doubles (the free allowance does not grow)', near(line(S.voiceDoubled, 'speech').usd, 111) && near(line(S.voiceDoubled, 'reading').usd, 144));
  ok('premium is labelled a judgement and costs more', /\[J/.test(S.premium.scenario) && usd('premium') > 2 * usd('base'));
  ok('budget words: inside the target at base; a warning (never an instruction to cut) above it', S.base.budget.state === 'inside the planning target' && !S.base.budget.warn && S.writesNoHits.budget.warn && /Do not lower accuracy, remove a safety check or limit an essential feature/.test(S.writesNoHits.budget.line));
  ok('the reserve and target are the brief\'s figures', C.BUDGET_PKR.targetLow === 100000 && C.BUDGET_PKR.targetHigh === 120000 && C.BUDGET_PKR.reserve === 150000 && C.budget(151000).state === 'over the reserve' && C.budget(90000).state === 'under the planning target'); }
// unavailable features cost nothing; billing minimums; retries
{ const r = C.cost(F, { available: { captions: false, voiceIn: false, voiceOut: false } });
  ok('a feature that does not exist is zero, not a guess', line(r, 'recipe').usd === 0 && line(r, 'recipe').calls === 0 && line(r, 'speech').usd === 0 && line(r, 'reading').usd === 0 && r.totals.modelCalls === 231000);
  const min = { ...F, stt: { ...F.stt, minimumSecondsPerClip: 10 } };
  ok('a per-clip billing minimum is a floor: 600 two-second clips each bill 10 s', near(line(C.cost(min, { perClient: { voiceBilledMinutes: 20, voiceClips: 600 } }), 'speech').billedHours, 1000 * 600 * 10 / 3600, 1e-6));
  ok('…and never lowers a longer bill', near(line(C.cost(min, { perClient: { voiceClips: 10 } }), 'speech').usd, 55.5));
  ok('10% retries add 10% to the model lines only', near(C.cost(F, { retryShare: 0.1 }).totals.usd, base.totals.usd + 0.1 * (42.75 + 110 + 5.5 + 10 + 92.169))); }
// a sheet that cannot price something says so
{ let msg = ''; try { C.cost(F, { routing: { photo: 'strong' } }); } catch (e) { msg = e.message; }
  ok('a model with no cache price is not silently priced at zero', /no cacheRead price|no cacheWrite price/.test(msg), msg);
  let bad = ''; try { C.loadSheet(new URL('./fixtures/does-not-exist.json', import.meta.url).pathname); } catch (e) { bad = e.message; } ok('a missing sheet is an error', !!bad); }

// --- the planning sheet is separate, dated, sourced, and its differences from the fixture are explainable
{ const Pl = C.loadSheet(C.PLANNING), r = C.cost(Pl), own = C.sheetScenarios(Pl);
  ok('planning sheet: its own file, kind and date; every price row has a source and a status', Pl.kind === 'planning' && Pl.id !== F.id && [...Object.values(Pl.models), Pl.stt, Pl.tts].every(m => m.source && m.status) && /^\d{4}-\d{2}-\d{2}$/.test(Pl.fx.asOf));
  ok('planning sheet: unverified rows say UNVERIFIED', Object.values(Pl.models).some(m => /UNVERIFIED/.test(m.status)));
  ok('difference from the fixture on the same volumes is the exchange rate alone (the candidate prices listed today equal the example)', near(r.totals.usd, base.totals.usd) && near(r.totals.pkr - base.totals.pkr, base.totals.usd * (Pl.fx.PKR - F.fx.PKR), 0.01), { usd: r.totals.usd, pkr: r.totals.pkr });
  ok('current state: unavailable features are zero and it is shown apart from the future scenario', own.currentState && line(own.currentState, 'recipe').usd === 0 && line(own.currentState, 'speech').usd === 0 && /BRIEF'S ASSUMPTIONS/.test(own.currentState.why) && own.currentState.totals.modelCalls === 231000);
  ok('current state warns when it is over the reserve', own.currentState.budget.warn === (own.currentState.totals.pkr > 120000)); }

// --- observed usage is priced separately and never mixed with the model
{ const m = P.makeMeter({ now: () => Date.parse('2026-12-25T10:00:00Z') });
  m.record({ feature: 'chat', provider: 'anthropic', model: 'claude-haiku-5-5', tokensIn: 3000, tokensOut: 300, totalMs: 900, secret: 'my message text' });
  m.record({ feature: 'food-photo', provider: 'gemini', model: 'gemini-3.8-flash', tokensIn: 16000, tokensOut: 300 });
  m.record({ feature: 'chat-answer', provider: 'local', localAnswers: 1 });
  const snap = m.snapshot(), o = C.observedCost(F, snap, { priceOf: r => (r.provider === 'anthropic' ? 'routine' : null) });
  ok('observed: labelled observed, priced from counted tokens', o.kind === 'observed' && near(o.totals.usd, 3000 / 1e6 * 0.10 + 300 / 1e6 * 0.50, 1e-9), o);
  ok('observed: a provider the sheet has no price for is listed as unpriced, never guessed', o.unpriced.length === 1 && o.unpriced[0].provider === 'gemini');
  ok('observed: local answers cost nothing and make no external call', !o.lines.some(l => l.provider === 'local'));
  ok('the meter keeps counts only: an unknown field (message text) is dropped', !JSON.stringify(snap).includes('my message text') && snap.observed === true);
  ok('speech billing minimum is recorded as billed seconds', (s => s.sttSeconds === 2 && s.sttBilledSeconds === 10)(m.stt(2, { minimumSeconds: 10 }))); }

// --- routing policy: named, checked, never chosen by which key happens to be set
{ const R = P.routeFor;
  // 27 Dec 2026, deliberate (QK's AI scope): nothing is on by default and approval is per exact model. Until this date a missing setting meant
  // "use the approved default". The full table is in tests/ai-routes.test.mjs and the real requests in tests/ai-transport.test.mjs.
  ok('no setting: off, whatever keys are set', ['chat', 'food-photo', 'voice-text', 'chat-voice'].every(f => R(f, { ANTHROPIC_API_KEY: 'k', OPENAI_API_KEY: 'k', GEMINI_API_KEY: 'k' }).ok === false));
  ok('another provider\'s key is never used instead (the reason says so)', /another provider's key is never used/.test(R('chat', { CHAT_AI: 'claude', GEMINI_API_KEY: 'k' }).why));
  ok('changing chat does not move meal photos off Claude', R('food-photo', { FOOD_AI: 'claude', CHAT_AI: 'gemini', ANTHROPIC_API_KEY: 'k', GEMINI_API_KEY: 'g' }).provider === 'anthropic' && R('chat', { CHAT_AI: 'gemini', ANTHROPIC_API_KEY: 'k', GEMINI_API_KEY: 'g' }).provider === 'gemini');
  ok('a candidate is refused until its exact model, kind and task are approved with a date (a provider-wide note is not enough)', R('voice-text', { VOICE_STT: 'groq', GROQ_API_KEY: 'k', AI_CANDIDATE_OK: 'groq:verified-2026-12-30' }).ok === false && R('voice-text', { VOICE_STT: 'groq', GROQ_API_KEY: 'k', AI_APPROVALS: 'groq/whisper-large-v3/stt/voice-text:2026-12-30' }).provider === 'groq');
  ok('a model that is not the provider\'s is refused', R('chat', { CHAT_AI: 'anthropic', ANTHROPIC_API_KEY: 'k', CHAT_MODEL: 'gpt-4o' }).code === 'not-approved');
  ok('a provider that cannot do the job is refused (ElevenLabs for chat text)', R('chat', { CHAT_AI: 'elevenlabs', ELEVENLABS_API_KEY: 'k' }).code === 'wrong-kind');
  ok('an unknown provider or a silly timeout is refused', R('chat', { CHAT_AI: 'somebody' }).code === 'unknown-provider' && R('chat', { CHAT_AI: 'claude', ANTHROPIC_API_KEY: 'k', CHAT_TIMEOUT_MS: '999999' }).code === 'timeout');
  ok('the route table shows names only, never a key', (t => t.length >= 4 && !JSON.stringify(t).includes('SECRET-VALUE'))(P.routeTable({ FOOD_AI: 'gemini', GEMINI_API_KEY: 'SECRET-VALUE' })));
  ok('the voice candidates are listed, not approved', P.CANDIDATES['voice-text'].model === 'whisper-large-v3' && P.CANDIDATES['chat-voice'].provider === 'google-tts' && !P.APPROVALS.some(a => a.kind === 'stt' || a.kind === 'tts')); }
// --- jobs: claims and bounded running (reusable by Brief 02)
{ let t = 1000; const c = P.makeClaims({ now: () => t });
  ok('one holder per key until done or expiry', c.claim('a', 'x', 100) && !c.claim('a', 'y', 100) && c.state('a') === 'claimed');
  t += 200; ok('an expired claim can be taken over', c.state('a') === 'expired' && c.claim('a', 'y', 100));
  c.done('a'); t += 1000; ok('a finished job is never claimed again', !c.claim('a', 'z', 100) && c.state('a') === 'done');
  ok('release frees an unfinished claim, not a finished one', (c.claim('b'), c.release('b'), c.claim('b')) && (c.release('a'), !c.claim('a')));
  let run = 0, peak = 0; const order = [];
  const out = await P.runBounded(['n1', 'n2', 'n3', 'n4', 'a1', 'b1', 'c1'], async k => { run++; peak = Math.max(peak, run); order.push(k); await new Promise(r => setTimeout(r, 15)); run--; if (k === 'b1') throw new Error('boom'); return k.toUpperCase(); }, { limit: 3, keyOf: k => k[0] });
  ok('never more than the limit at once', peak <= 3 && peak >= 2, peak);
  ok('results come back in the order given; one failure does not stop the rest', out[0] === 'N1' && out[6] === 'C1' && /boom/.test(out[5].error));
  ok('same key keeps its order and never overlaps', order.filter(k => k[0] === 'n').join() === 'n1,n2,n3,n4');
  ok('fair: the noisy key does not hold every slot (others start before its last item)', order.indexOf('a1') < order.indexOf('n4') && order.indexOf('c1') < order.indexOf('n4'), order); }

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
