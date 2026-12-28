// Launch fixes, Team B, 26 Dec 2026: audit A07. Nothing public is built for publishing while a page has an unfilled
// field, and the app calls the policy a draft until then. This test does not fail because facts are missing: the
// launch check does (node tools/check-publish.mjs). It proves the check refuses, and that a finished policy passes.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, cpSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import gaps from '../tools/lib/policy-gaps.cjs';
let n = 0; const ok = (name, c, info) => { assert.ok(c, `${name} ${JSON.stringify(info ?? '')}`); n++; };
const ROOT = new URL('..', import.meta.url).pathname, tmp = mkdtempSync(join(tmpdir(), 'lf-policy-')), run = (cwd, ...a) => spawnSync(process.execPath, a, { cwd, encoding: 'utf8' });
try {
  /* finding a gap */
  ok('a field, a two-line field and an unclosed one are all found', gaps.gapsIn('Email [CONTACT EMAIL], [LEGAL BASIS FOR HEALTH\nDATA: to be confirmed] and [oops', { strict: true }).length === 3);
  ok('comments, scripts and finished text are not', gaps.gapsIn('<!-- [NOTE] --><script>a[B]</script><p>Done.</p>', { strict: true }).length === 0);
  ok('code on other pages is not mistaken for a field, a real one is', gaps.gapsIn('<a data-x="[ID]">x</a> [aria] [1]').length === 0 && gaps.gapsIn('<p>[COMPANY/LEGAL NAME]</p>').length === 1);
  /* a small copy of the site, run through the real tools */
  const site = join(tmp, 'site'); for (const d of ['tools/lib', 'docs', 'js']) mkdirSync(join(site, d), { recursive: true });
  for (const f of ['tools/build-privacy.mjs', 'tools/check-publish.mjs', 'tools/lib/policy-gaps.cjs', 'tools/lib/strip-js.mjs', 'tools/lib/indb-switch.cjs', 'tools/indb.json', 'tools/build-web.mjs', 'tools/build-native-web.mjs', 'tools/build-site.cjs', 'index.html', 'coach.html', 'sw.js', 'js/build.js', 'js/asset-registry.js']) if (existsSync(ROOT + f)) cpSync(ROOT + f, join(site, f));
  const doc = t => { writeFileSync(join(site, 'docs/PRIVACY-POLICY.md'), `<!-- PUBLIC-START -->\n\n## What\n\n${t}\n\n<!-- PUBLIC-END -->\nInternal: [NOT PUBLIC]`); return run(site, 'tools/build-privacy.mjs'); }, page = f => readFileSync(join(site, f), 'utf8');
  let r = doc('Kept by [COMPANY/LEGAL NAME].');
  ok('building a draft names what is missing', r.status === 0 && /DRAFT/.test(r.stdout) && /COMPANY\/LEGAL NAME/.test(r.stdout) && !/NOT PUBLIC/.test(r.stdout), r.stderr);
  ok('the page says it is a draft', /id="policyDraft"/.test(page('privacy.html')) && /content="draft"/.test(page('privacy.html')));
  // 27 Dec 2026, layout changed on purpose: a fourth link, Me's own shortcut at the top.
  ok('all four links in the app say so', (page('index.html').match(/data-privacy/g) || []).length === 4 && (page('index.html').match(/<span data-policy-draft> \(draft\)<\/span>/g) || []).length === 4);
  r = run(site, 'tools/check-publish.mjs'); ok('the launch check refuses and says where to fill it in', r.status === 1 && /NOT PUBLISHED/.test(r.stderr) && /docs\/PRIVACY-POLICY\.md/.test(r.stderr));
  r = run(site, 'tools/build-web.mjs', join(tmp, 'web')); ok('the web build refuses before writing anything', r.status === 1 && /NOT PUBLISHED/.test(r.stderr) && !existsSync(join(tmp, 'web')), r.stderr);
  r = run(site, 'tools/build-native-web.mjs', '--store'); ok('the store build refuses too', r.status === 1 && !existsSync(join(site, 'www')), r.stderr);
  r = run(site, 'tools/build-native-web.mjs'); ok('the owner\'s own phone build still works, and is marked not for publishing', r.status === 0 && existsSync(join(site, 'www/privacy.html')) && JSON.parse(readFileSync(join(site, 'www/build.json'), 'utf8')).publish === false && /your own phone only/.test(r.stderr), r.stderr);
  ok('the published-site build runs the same check before it writes', /siteGaps[\s\S]{0,400}process\.exit\(1\)[\s\S]*const sum = build\(/.test(page('tools/build-site.cjs')));
  /* filled in */
  r = doc('Kept by Synthetic Example Company.'); r = run(site, 'tools/check-publish.mjs');
  ok('a finished policy passes, and the draft words go by themselves', r.status === 0 && !/policyDraft/.test(page('privacy.html')) && (page('index.html').match(/data-policy-draft hidden/g) || []).length === 4, r.stderr);
  r = run(site, 'tools/build-native-web.mjs', '--store'); ok('…and the store build goes through', r.status === 0 && !('publish' in JSON.parse(readFileSync(join(site, 'www/build.json'), 'utf8'))), r.stderr);
  rmSync(join(site, 'privacy.html')); ok('a missing policy page is refused', run(site, 'tools/check-publish.mjs').status === 1);
  /* this repository: the page, the document and the app's links agree */
  const md = readFileSync(ROOT + 'docs/PRIVACY-POLICY.md', 'utf8'), open = gaps.gapsIn(md.slice(md.indexOf('<!-- PUBLIC-START -->'), md.indexOf('<!-- PUBLIC-END -->')), { strict: true });
  ok('here, "draft" is shown exactly while the document has gaps', (open.length > 0) === /content="draft"/.test(readFileSync(ROOT + 'privacy.html', 'utf8')) && (open.length > 0) === /<span data-policy-draft>/.test(readFileSync(ROOT + 'index.html', 'utf8')));
  // 26 Dec 2026: a rebuild once dropped two true statements that had only been typed into the page, and showed an editor's note.
  const live = readFileSync(ROOT + 'privacy.html', 'utf8');
  ok('the page still says Deep analysis uploads a video, and only after the agreement box', /Deep analysis in Performance Lab, which uploads a video only after you tick its agreement box/.test(live));
  ok('the page still says how blood results are shared with a coach, and how to stop', /Share my blood results with my coach/.test(live) && /Ferritin is not sent/.test(live) && /switch it off at any time/.test(live));
  ok('no editor note reaches the page', !/&lt;!--|compliance-checker/.test(live));
  // 27 Dec 2026: the document said a run stops recording when the phone is locked, the page and the iPhone app say it carries on.
  cpSync(ROOT + 'docs/PRIVACY-POLICY.md', join(site, 'docs/PRIVACY-POLICY.md')); cpSync(ROOT + 'index.html', join(site, 'index.html')); r = run(site, 'tools/build-privacy.mjs');
  ok('a fresh build of the document is exactly the page members read', r.status === 0 && readFileSync(join(site, 'privacy.html'), 'utf8') === live, r.stderr);
  console.log(`lf-privacy-policy: ${n} checks passed. Still to be filled in by the owner: ${open.length}${open.length ? ' (the launch check refuses until then)' : ''}`);
} finally { rmSync(tmp, { recursive: true, force: true }); }
