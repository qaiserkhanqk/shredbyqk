// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// 19 Dec 2026, overnight UX audit: cross-area findings the area helpers left for the integrator.
import fs from 'fs';
const app = fs.readFileSync('js/app.js', 'utf8'), html = fs.readFileSync('index.html', 'utf8'), css = fs.readFileSync('css/styles.css', 'utf8');
let fails = 0; const check = (n, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + n); if (!ok) fails++; };
// ux-food P1: a sign-up "Hide calories" client still saw "2,210 kcal left" on Home (only the settings flag was read).
check('Home food card follows the shared calorie-free rule (sign-up choice or settings)', /hfTitle'\)\.textContent = NOCAL\.on\(S\) \?/.test(app));
check('app.js imports the shared calorie-free module', /import \* as NOCAL from '\.\/nocal\.js'/.test(app));
// ux-journeys: toasts such as "Set 3 undone." were never announced to screen readers.
check('toast is a polite live status region', /id="toast"[^>]*role="status"/.test(html) && /id="toast"[^>]*aria-live="polite"/.test(html));
// ux-specialist: banned word in a vitals failure message.
check('vitals failure message avoids "accurate"', !/too low for an accurate result/.test(app));
// ux-food: the shared sheet Back button measured 348×43.
check('sheet Back button reaches 44 px', /\.sheet-back \{[^}]*min-height: 44px/.test(css));
// ux-coverage UXA-B6206A / 631A0F: emergency call links ran past the screen edge at 200% text (white-space: nowrap).
check('emergency call rows may wrap their label at large text', /\.help-calls \.help-call \{[^}]*white-space: normal/.test(css) && /\.help-calls \.help-call \.num \{[^}]*white-space: nowrap/.test(css));
// ux-coverage: keyboard focus landed under the fixed tab bar on 255 controls (no scroll-padding-bottom).
check('scrolling a focused control into view clears the tab bar', /html \{ scroll-padding-bottom: calc\(/.test(css));
// ux-coverage UXA-11B74B / 783ED3 / 37F982: the Home tab, Talk to Muhammad and the chat button showed no keyboard focus.
check('Home tab, Talk to Muhammad and the chat button show keyboard focus', /\.tabs button:focus-visible, \.talk-btn:focus-visible, \.chat-fab:focus-visible \{[^}]*outline: 2px solid/.test(css));
console.log(fails ? `${fails} FAILED` : 'ux-audit-followups: all pass'); process.exit(fails ? 1 : 0);
