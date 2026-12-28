// Builds privacy.html from docs/PRIVACY-POLICY.md (the text between PUBLIC-START and PUBLIC-END), so the page in the
// app and the document never drift apart. Run after editing the policy: node tools/build-privacy.mjs
// Handles only what the policy uses: ## and ### headings, paragraphs, - and 1. lists (with wrapped lines), **bold**.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import policyGaps from './lib/policy-gaps.cjs'; // 26 Dec 2026 (launch audit A07)
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const md = fs.readFileSync(path.join(ROOT, 'docs/PRIVACY-POLICY.md'), 'utf8');
const body = md.slice(md.indexOf('<!-- PUBLIC-START -->') + 21, md.indexOf('<!-- PUBLIC-END -->')).replace(/<!--[\s\S]*?-->[ \t]*\n?/g, '').trim(); // 26 Dec 2026: an editor's note inside the text never reaches the page
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
export function toHtml(text) {
  const out = []; let list = null, para = [], item = null;
  const flushItem = () => { if (item != null) { list.items.push(item); item = null; } };
  const flushList = () => { flushItem(); if (list) { out.push(`<${list.tag}>${list.items.map(i => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`); list = null; } };
  const flushPara = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd(), m = line.match(/^(-|\d+\.) (.*)$/);
    if (!line.trim()) { flushPara(); flushList(); continue; }
    if (/^###? /.test(line)) { flushPara(); flushList(); const h = line.startsWith('### ') ? 'h3' : 'h2'; out.push(`<${h}>${inline(line.replace(/^###? /, ''))}</${h}>`); continue; }
    if (m) { flushPara(); const tag = m[1] === '-' ? 'ul' : 'ol'; if (list && list.tag !== tag) flushList(); list ||= { tag, items: [] }; flushItem(); item = m[2]; continue; }
    if (item != null && /^\s+/.test(raw)) { item += ' ' + line.trim(); continue; }
    flushList(); para.push(line.trim());
  }
  flushPara(); flushList();
  return out.join('\n');
}
// While a field is unfilled the page says it is a draft, and so do the app's links to it. Both go by themselves once the
// document has no [BRACKETS] left.
export const gaps = policyGaps.gapsIn(body, { strict: true }), draft = gaps.length > 0;
const DRAFT_NOTE = '<p class="note" id="policyDraft" role="note"><b>This is a draft, not the final policy.</b> Details shown in square brackets are not filled in yet.</p>\n';
/** index.html with its "(draft)" words shown or hidden. */
export const markLinks = (page, isDraft) => page.replace(/<span data-policy-draft( hidden)?>/g, isDraft ? '<span data-policy-draft>' : '<span data-policy-draft hidden>');
const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#060708">
  <title>Privacy policy</title>
  <meta name="policy-state" content="${draft ? 'draft' : 'final'}">
  <link rel="icon" href="icons/icon.svg" type="image/svg+xml">
  <!-- Built by tools/build-privacy.mjs from docs/PRIVACY-POLICY.md. Edit the document, not this file.
       No web fonts or scripts from other sites: the page works offline (sw.js SHELL) and sends nothing anywhere. -->
  <link rel="stylesheet" href="css/styles.css">
  <style>
    .policy h1 { margin: 6px 0 4px; } .policy h2 { font: 650 1.15rem/1.2 var(--f-display); margin: 26px 0 8px; }
    .policy h3 { font: 650 1rem/1.25 var(--f-body); margin: 18px 0 6px; color: var(--z1); }
    .policy p, .policy li { color: var(--text-2); } .policy b { color: var(--text); }
    .policy ul, .policy ol { padding-left: 20px; } .policy li { margin: 4px 0; }
    .policy .back { display: inline-block; margin: 6px 0 4px; } .in-app .policy .back { display: none; }
  </style>
</head>
<body>
<div class="app policy" style="padding-bottom:40px">
  <a class="linkbtn back" href="./" id="privacyBack">‹ Back to the app</a>
  <span class="eyebrow">Privacy</span>
  <h1 class="display h1">Privacy policy</h1>
${draft ? DRAFT_NOTE : ''}${toHtml(body)}
</div>
<script>if (location.hash === '#in-app') document.documentElement.classList.add('in-app');</script>
</body>
</html>
`;
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  fs.writeFileSync(path.join(ROOT, 'privacy.html'), html);
  const index = path.join(ROOT, 'index.html'), was = fs.readFileSync(index, 'utf8'), now = markLinks(was, draft); if (now !== was) fs.writeFileSync(index, now);
  console.log(draft ? `privacy.html written as a DRAFT. Not filled in yet:\n${gaps.map(g => `  - ${g}`).join('\n')}` : 'privacy.html written');
}
