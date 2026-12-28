// 13 Dec 2026 review (mind.md M03): Muhammad's voice is adults only on the server too. Run: node tests/review-voice-age.test.mjs
import { voiceAllowed } from '../tools/chat-assistant.mjs';
let fails = 0;
const check = (n, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}`); if (!ok) fails++; };
const db = p => ({ profile: async () => p });
check('age 16 → no voice', !(await voiceAllowed('c', { db: db({ age: 16 }) })));
check('age unknown → no voice', !(await voiceAllowed('c', { db: db({}) })));
check('no profile → no voice', !(await voiceAllowed('c', { db: db(null) })));
// Deliberate change, 25 Dec 2026 (Brief 01 2B): voice also needs the recorded yes to AI replies, not age alone.
check('age 30 with a recorded yes → voice allowed', await voiceAllowed('c', { db: db({ age: 30, ai_chat_ok: true }) }));
check('age 30 with no recorded yes → no voice', !(await voiceAllowed('c', { db: db({ age: 30 }) })));
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
