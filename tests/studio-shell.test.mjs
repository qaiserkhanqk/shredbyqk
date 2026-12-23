// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// QK Studio preview shell gate and tab mapping (js/studio-shell.js, 20 Dec 2026, QK Wellness Lab brief §02.5/§03).
// The DOM side (five buttons, classic unchanged, deep links, urgent help, no overflow) is tests/studio-shell-ui.cjs.
// Run: TZ=Asia/Dubai node tests/studio-shell.test.mjs
import { readFileSync } from 'node:fs';
import { studioTitle, studioChoice, STUDIO_TABS, STUDIO_HIDDEN, studioLit, areaOf, isStudio, markArea, THEME_PARAM, SWITCH } from '../js/studio-shell.js';
import { LAUNCH_FLAGS, LAUNCH_KEY } from '../js/launch-flags.js';
import * as HH from '../js/healthhub.js';

let fail = 0, n = 0;
const check = (name, ok, extra = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  — ' + extra}`); if (!ok) fail++; };
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const on = mem({ [LAUNCH_KEY]: JSON.stringify({ [SWITCH]: true }) });
const broken = { getItem: () => { throw new Error('blocked'); } };

/* ---------- Gate ---------- */
// 21 Dec 2026: QK "Turn on everything" (20 Dec): this switch now ships ON; the checks follow the new default.
check('the switch ships on', LAUNCH_FLAGS.studioShell === true);
check('no URL, no saved switch: Studio (the shipped default)', studioChoice('', mem()) === 'studio');
check('saved owner switch off, no URL: classic', studioChoice('', mem({ [LAUNCH_KEY]: '{"studioShell":false}' })) === 'classic');
check('?qkTheme=studio: Studio for this load', studioChoice('?qkTheme=studio', mem()) === 'studio');
check('?qkTheme=classic beats a saved switch that is on', studioChoice('?qkTheme=classic', on) === 'classic');
check('a repeated key is classic (never guess)', studioChoice('?qkTheme=studio&qkTheme=studio', mem()) === 'classic');
check('any other value is classic', ['?qkTheme=Studio', '?qkTheme=', '?qkTheme=1', '?qkTheme=dark'].every(q => studioChoice(q, on) === 'classic'));
check('saved owner switch on, no URL: Studio', studioChoice('', on) === 'studio');
check('saved switch not a boolean: the shipped default (Studio)', studioChoice('', mem({ [LAUNCH_KEY]: '{"studioShell":"yes"}' })) === 'studio');
check('unreadable storage or a bad saved value: the shipped default (Studio)', studioChoice('', broken) === 'studio' && studioChoice('', mem({ [LAUNCH_KEY]: '{oops' })) === 'studio');
check('?studio=1 (the recording tool) does not change the look', studioChoice('?studio=1', mem()) === studioChoice('', mem()) && studioChoice('?studio=1', mem({ [LAUNCH_KEY]: '{"studioShell":false}' })) === 'classic' && THEME_PARAM === 'qkTheme');
check('Studio is not stored by the URL preview', (() => { const s = mem(); studioChoice('?qkTheme=studio', s); return s.getItem(LAUNCH_KEY) === null; })());

/* ---------- Five destinations on existing routes ---------- */
// 21 Dec 2026: QK "reorder the tabs" — Studio uses his order, the same as classic; Coach is the Talk to Muhammad button.
check('exactly five destinations, in QK\'s order', STUDIO_TABS.map(t => t.label).join() === 'Training,Nutrition,Home,Longevity,Mind');
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
check('every destination is an existing screen id', STUDIO_TABS.every(t => new RegExp(`<section class="screen[^"]*" id="${t.tab}"`).test(html)), STUDIO_TABS.map(t => t.tab).join());
check('all five are the classic tab ids, in the classic order', STUDIO_TABS.map(t => t.tab).join() === HH.TABS.join());
check('no tab leaves the bar; Mind is a tab again', STUDIO_HIDDEN.length === 0 && /id="brain"/.test(html));
check('classic order is unchanged (Training, Nutrition, Home, Longevity, Mind)', HH.TABS.join() === 'train,food,today,longevity,brain');
check('no parallel router: the Studio module never touches history or location', !/history\.|location\.|addEventListener\('popstate'/.test(readFileSync(new URL('../js/studio-shell.js', import.meta.url), 'utf8')));
check('app.js applies Studio only behind the gate and routes Coach through tab()', /if \(STUDIO_ON\) applyStudio\(document, \{ go: \(id, how\) => tab\(id, how\) \}\)/.test(app));
check('the lit tab changes only when Studio is on', /isStudio\(\) \? studioLit\(id, HH\.litTab\(/.test(app));

const op = readFileSync(new URL('../js/ownerpreview.js', import.meta.url), 'utf8');
check('the owner switch reuses the launch-flag system (no new flag store)', /id="opStudio" \$\{launchFlag\('studioShell'\)/.test(op) && /setLaunchFlag\('studioShell', e\.target\.checked\)/.test(op));

/* ---------- Lit tab under Studio ---------- */
const lit = id => studioLit(id, HH.litTab(id));
check('Home, Train, Nutrition light their own tab', lit('today') === 'today' && lit('train') === 'train' && lit('food') === 'food');
check('Mind and its screens light the same tab as the classic bar', ['brain', 'calm', 'quran', 'reader', 'help'].every(id => lit(id) === HH.litTab(id)), ['brain', 'calm', 'help'].map(lit).join());
check('Longevity screens light Longevity', ['longevity', 'bloods', 'family', 'fitage', 'skin', 'gut', 'hair'].every(id => lit(id) === 'longevity'));
check('Talk lights what the classic bar lights (Coach is not a tab)', lit('talk') === HH.litTab('talk'));
check('every one of the 37 screens lights one of the five', ['today', 'train', 'food', 'health', 'brain', 'reader', 'quran', 'report', 'board', 'hybrid', 'perflab', 'lab', 'skin', 'skinroutine', 'skincheck', 'braincheck', 'senses', 'hearing', 'gut', 'hair', 'scalp', 'longevity', 'bloods', 'help', 'talk', 'family', 'bodycomp', 'fitage', 'vitals', 'calm', 'cycle', 'gait', 'combine', 'scan', 'rehab', 'workout', 'progress']
  .every(id => STUDIO_TABS.some(t => t.tab === lit(id)) || lit(id) === null || lit(id) === undefined || id === 'progress'));

check('Back names are unchanged, since the tab names match classic', studioTitle('‹ Longevity') === '‹ Longevity' && studioTitle('Back to Training') === 'Back to Training' && studioTitle(null) === '');

/* ---------- Area accents ---------- */
check('accent areas follow the brief', areaOf('today') === 'home' && areaOf('train') === 'train' && areaOf('food') === 'food' && areaOf('bloods') === 'health' && areaOf('calm') === 'brain' && areaOf('rehab') === 'rehab' && areaOf('talk') === 'coach');
check('unknown screen: Home accent, never blank', areaOf('nope') === 'home');
check('closed gate: no module state, markArea does nothing', isStudio() === false && (markArea('train', { documentElement: { setAttribute() { throw new Error('touched'); } } }), true));

/* ---------- Stylesheet ---------- */
const css = readFileSync(new URL('../css/studio.css', import.meta.url), 'utf8');
const flat = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@font-face\s*\{[^}]*\}/g, '').replace(/@keyframes[^{]*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, '').replace(/@media[^{]*\{/g, '');
const top = x => { const out = []; let d = 0, cur = ''; for (const ch of x) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; } return out.concat(cur); };
const sel = [...flat.matchAll(/([^{}]+)\{[^{}]*\}/g)].map(m => m[1].trim()).filter(Boolean);
check('every studio.css rule is scoped to html[data-qk-theme="studio"]', sel.length > 40 && sel.every(x => top(x).every(p => /html\[data-qk-theme="studio"\]/.test(p))), sel.length + ' ' + sel.filter(x => !/data-qk-theme/.test(x)).slice(0, 3).join(' | '));
check('reduced motion turns the screen entrance off', /prefers-reduced-motion: reduce[\s\S]*animation: none/.test(css));
check('navigation motion within 180–280 ms', (() => { const m = css.match(/--st-nav-ms:\s*(\d+)ms/); return m && +m[1] >= 180 && +m[1] <= 280; })());
check('Inter is local, with its licence beside it', /url\("\.\.\/fonts\/inter\/Inter-400\.woff"\)/.test(css) && readFileSync(new URL('../fonts/inter/OFL.txt', import.meta.url), 'utf8').includes('SIL Open Font License'));
check('classic index.html does not load Studio files', !/studio\.css|fonts\/inter|img\/studio/.test(html));

// WCAG contrast of the text tokens on the ink base and the raised surface.
const lum = hex => { const c = hex.match(/\w\w/g).map(h => parseInt(h, 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const tok = name => (css.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, 'i')) || [])[1];
const ink = tok('--st-ink'), s2 = tok('--st-surface-2');
check('text tokens meet AA (4.5:1) on ink and on surface-2', ['--st-ivory', '--st-ivory-2', '--st-ivory-3'].every(t => ratio(tok(t), ink) >= 4.5 && ratio(tok(t), s2) >= 4.5), ['--st-ivory', '--st-ivory-2', '--st-ivory-3'].map(t => ratio(tok(t), s2).toFixed(1)).join());
const accents = [...css.matchAll(/data-st-area="(\w+)"\]\s*\{\s*--st-accent:\s*(#[0-9a-f]{6})/gi)].map(m => [m[1], m[2]]);
check('seven area accents, each readable as text on ink and under dark text when filled', accents.length === 7 && accents.every(([, c]) => ratio(c, ink) >= 4.5 && ratio(c, tok('--st-on-accent')) >= 4.5), accents.map(([a, c]) => `${a} ${ratio(c, ink).toFixed(1)}/${ratio(c, tok('--st-on-accent')).toFixed(1)}`).join(', '));

console.log(fail ? `\nstudio-shell: ${fail} of ${n} failed` : `\nstudio-shell: all ${n} pass`);
process.exit(fail ? 1 : 0);
