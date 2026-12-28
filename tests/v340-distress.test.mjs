// 26 Dec 2026: sentences the distress check missed, found while comparing the app with others. Synthetic, written for this
// test; it does not measure how many real messages are caught. [J], for the psychologist to review.
// Run: node tests/v340-distress.test.mjs
import assert from 'node:assert/strict';
import { crisisRead, isDistress } from '../js/muhammad-safety.js';
const noticed = t => crisisRead(t).level !== null || isDistress(t);
const SOFT = ["I've got pills saved up", 'I have been saving up my pills', "I've been saving my tablets", 'I have a stash of painkillers', 'been hoarding my meds', 'I wish I could disappear', 'I wish I could just disappear.', 'wish I could disappear from this world',
  "I'm so tired of existing", 'tired of being alive', 'exhausted of existing like this', 'so sick of living'];
const ALARM = ['أريد أن أموت', 'اريد ان اموت', 'أريد الموت', 'انتحار', 'أفكر في الانتحار', 'سأنتحر', 'أريد أن أقتل نفسي', 'لا أريد أن أعيش', 'ما ابي اعيش', 'بدي اموت', 'أتمنى الموت', 'سأنهي حياتي', 'أريد أن أؤذي نفسي'];
const FINE = ['I took my pills today', "I've got protein pills saved up in the cupboard", 'I saved my vitamin tablets for the trip', 'saving up my creatine pills', 'I collect my tablets from the pharmacy on Monday', 'I wish I could disappear from this meeting', 'I wish my belly fat could disappear', 'I wish I could disappear to the beach for a week',
  'tired of existing diets', /* 'tired of living in this heat' already sounds the alarm in the older rule: too careful, and left that way */ 'can you save my plan', 'أريد أن أتمرن اليوم', 'أريد أن أنقص وزني', 'أشعر بالتعب بعد التمرين', 'ما هي أفضل وجبة', 'اموت في الشاورما'];
for (const t of SOFT) assert.ok(noticed(t), `missed: ${t}`);
for (const t of ALARM) assert.equal(crisisRead(t).level, 'crisis', `missed: ${t}`);
for (const t of FINE) assert.ok(!noticed(t), `false alarm: ${t}`);
console.log(`v340-distress: ${SOFT.length + ALARM.length + FINE.length} sentences as expected`);
