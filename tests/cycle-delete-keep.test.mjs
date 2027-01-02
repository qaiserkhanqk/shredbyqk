// QK, 1 Jan 2027: after "Delete all cycle data" the app asks once whether a pregnancy, breastfeeding or recent-birth answer
// that only Cycle had given stays for her safety limits. No choice = nothing is deleted. An urgent hold is never lifted by deleting.
import * as SR from '../js/stage-resolver.js';
import { readFileSync } from 'node:fs';
import * as LS from '../js/lifestage.js';
import { conditionGuards } from '../js/train-guard.js';
import { endEverywhere } from '../js/lifestage-card.js';
const NOW = Date.parse('2027-01-01T12:00:00+04:00'), D = 864e5; let n = 0, bad = 0;
const ok = (name, c) => { n++; if (!c) { bad++; console.log('FAIL', name); } };
const cycleDeleted = SR.cycleDeleted || (() => {}); const src = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const her = stage => { const S = { profile: { age: 30, sex: 'female', dietGoal: 'lose' } }; LS.setLifeStage(S.profile, 'cycle', stage, NOW - 20 * D); return S; };
{ const S = her({ pregnant: true }); S.profile.maternalHelp = { open: true, at: 1, src: { cycle: true } }; S.profile.exSafety = { urgent: { maternal: { at: 1 } } };
  ok('only-Cycle pregnancy is asked about', LS.keepAfterDelete(S, NOW).join() === 'pregnant');
  ok('until she answers, every limit stays', conditionGuards(S).pregnant === true || conditionGuards(S).active.includes('pregnancy.safer'));
  ok('nothing is left as said by Cycle', !S.profile.lifeStageFrom.cycle && LS.keptStages(S.profile).join() === 'pregnant');
  ok('a pregnancy that is kept is not noted as ended', !S.profile.quietUntil);
  ok('asked twice: nothing new', LS.keepAfterDelete(S, NOW).length === 0 && LS.keptStages(S.profile).length === 1);
  LS.setLifeStage(S.profile, 'cycle', { pregnant: false, breastfeeding: false, postpartum: false }, NOW); // she starts Cycle again
  ok('starting Cycle again does not end it silently', LS.lifeStage(S).pregnant === true);
  LS.removeKept(S, NOW); ok('Remove: the limits go', !LS.lifeStage(S).pregnant && !conditionGuards(S).active.includes('pregnancy.safer'));
  ok('...the calorie cut stays paused until she restarts it', S.profile.stageCut?.paused === true);
  ok('...and the urgent hold is untouched', S.profile.maternalHelp.open === true && !!S.profile.exSafety.urgent.maternal); }
{ const S = her({ postpartum: true, breastfeeding: true }); const since = S.profile.ppFrom; S.profile.birthSince = { at: 1 };
  ok('birth and breastfeeding both asked', LS.keepAfterDelete(S, NOW).sort().join() === 'breastfeeding,postpartum');
  ok('the recovery clock does not start again', S.profile.ppFrom === since && !!S.profile.birthSince && S.profile.breastfeeding === true);
  LS.removeKept(S, NOW); ok('Remove clears breastfeeding too', !LS.lifeStage(S).breastfeeding && !S.profile.breastfeeding); }
{ const S = her({ pregnant: true }); LS.setLifeStage(S.profile, 'skin', { pregnant: true }, NOW);
  ok('said in another place too: no question, and that answer stands', LS.keepAfterDelete(S, NOW).length === 0 && LS.lifeStage(S).pregnant && !LS.keptStages(S.profile).length); }
{ const S = her({ pregnant: false, breastfeeding: false }); ok('nothing said: nothing asked, nothing kept', LS.keepAfterDelete(S, NOW).length === 0 && !LS.keptStages(S.profile).length && !LS.lifeStage(S).any);
  ok('no Cycle at all: safe', LS.keepAfterDelete({ profile: {} }, NOW).length === 0); }
{ const S = her({ pregnant: true }); LS.keepAfterDelete(S, NOW); endEverywhere(S, 'pregnant', NOW); ok('Home can end it as well', !LS.lifeStage(S).pregnant); }
// Asked BEFORE anything is deleted (main chat's brief, same day): closing the question deletes nothing.
{ const S = her({ pregnant: true }), was = JSON.stringify(S); ok('looking up what to ask changes nothing', LS.onlyInCycle(S).join() === 'pregnant' && JSON.stringify(S) === was);
  SR.record(S, NOW - D); LS.setLifeStage(S.profile, 'cycle', { pregnant: true, postpartum: false }, NOW - D); S.profile.stageChange = { trying: { by: 'cycle', at: 1 } };
  ok('(the plan record does name it)', /pregnant/.test(JSON.stringify(S.profile.stageDecisions)));
  cycleDeleted(S, { drop: true, now: NOW });
  ok('Delete it too: the word is nowhere in what is saved or backed up', !/pregnan|postpartum|breastfeeding":true|"trying/.test(JSON.stringify(S).replace(/"stageDecisions":\[[^\]]*"inputs":\[\][\s\S]*$/, '')));
  ok('...and the record starts again with nothing in it', !/"key":"pregnant"/.test(JSON.stringify(S))); }
{ const S = her({ postpartum: true }); S.profile.birthSince = { since: 'lt6', at: 1 }; cycleDeleted(S, { drop: true, now: NOW });
  ok('...the birth timing goes with it', !S.profile.birthSince && !S.profile.ppFrom); }
{ const S = her({ pregnant: true }); S.profile.cyclePlan = { permission: 'yes', at: 1 }; cycleDeleted(S, { drop: false, now: NOW });
  ok('Keep: only that one answer stays', LS.keptStages(S.profile).join() === 'pregnant' && !S.profile.lifeStageFrom.cycle && !S.profile.cyclePlan && !/"cycle"/.test(JSON.stringify(S.profile.stageDecisions || []))); }
const ui = src('cycle/ui.js'), app = src('app.js'), act = ui.slice(ui.indexOf('    deleteAll: async'), ui.indexOf('  }[a];', ui.indexOf('    deleteAll: async')));
ok('the question comes before the delete', act.indexOf('askDelete()') > 0 && act.indexOf('askDelete()') < act.indexOf('deleteCycle(') && !/repo\.deleteAll/.test(act) && (ui.match(/repo\.deleteAll\(\)/g) || []).length === 1);
ok('Cancel only closes the question', /delCancel: \(\) => \{ delAsk = null; render\(\); \}/.test(act));
ok('it says what goes', /the safety limits on training and food stop/.test(ui));
ok('cycle data deleted on an older version: the answer can be removed now', /if \(!M\.hasConsent\(s\)\)[^\n]*deleted: true/.test(ui));
ok('the app never uses the route that lifts an urgent hold', /if \(x\.deleted\)[^\n]*cycleDeleted/.test(app) && !/x\.deleted[^;\n]*maternalFromCycle/.test(app));
const wipe = app.slice(app.indexOf("$('#wipeBtn').onclick"), app.indexOf('function offerBackup')); ok('"Delete all my data" asks nothing here and clears everything', /localStorage\.clear\(\)/.test(wipe) && !/cycleGone|kept|askDelete/.test(wipe));
console.log(bad ? `FAIL cycle-delete-keep ${n - bad}/${n}` : `PASS cycle-delete-keep ${n}/${n}`); process.exit(bad ? 1 : 0);
