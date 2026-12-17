// 13 Dec 2026 review (mind.md M03): Muhammad's voice is adults only on the server too. Run: node tests/review-voice-age.test.mjs
import { voiceAllowed } from '../tools/chat-assistant.mjs';
let fails = 0;
const check = (n, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}`); if (!ok) fails++; };
const db = p => ({ profile: async () => p });
check('age 16 → no voice', !(await voiceAllowed('c', { db: db({ age: 16 }) })));
check('age unknown → no voice', !(await voiceAllowed('c', { db: db({}) })));
check('no profile → no voice', !(await voiceAllowed('c', { db: db(null) })));
check('age 30 → voice allowed', await voiceAllowed('c', { db: db({ age: 30 }) }));
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
