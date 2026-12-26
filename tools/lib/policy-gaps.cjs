// Is any public page still a draft? (26 Dec 2026, launch audit A07.)
// The privacy page was linked from sign-up with 30 unfilled [BRACKETS] in it. Nothing may be published like that. The
// one place to fill them in is docs/PRIVACY-POLICY.md (between PUBLIC-START and PUBLIC-END); then run
// node tools/build-privacy.mjs. This file only finds what is missing; it never supplies a fact.
const fs = require('fs'), path = require('path');
const PAGES = ['index.html', 'coach.html', 'privacy.html'];
const oneLine = s => s.replace(/\s+/g, ' ').trim();
/** Unfilled fields in a text: [each, once]. strict: any square bracket at all (the policy uses none once it is done);
 *  otherwise only the capital-letter kind, [LIKE THIS], since other pages carry code. */
function gapsIn(text, { strict = false } = {}) {
  const seen = text.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '').replace(/<[^>]*>/g, ' ');
  const found = [];
  if (strict) { for (const m of seen.matchAll(/\[[^\[\]]*\]?/g)) found.push(oneLine(m[0])); if (/\]/.test(seen) && !found.length) found.push(']'); }
  else for (const m of seen.matchAll(/\[[A-Z][A-Z][A-Z \/&,'-]*(?::[^\]]*)?\]/g)) found.push(oneLine(m[0]));
  return [...new Set(found)];
}
/** Every page of a site folder that cannot be published: [{ page, gaps }]. A missing policy page counts. */
function siteGaps(root) {
  const out = [];
  for (const page of PAGES) {
    const f = path.join(root, page);
    if (!fs.existsSync(f)) { if (page === 'privacy.html') out.push({ page, gaps: ['the page is missing'] }); continue; }
    const text = fs.readFileSync(f, 'utf8'), gaps = gapsIn(text, { strict: page === 'privacy.html' });
    if (page === 'privacy.html' && !gaps.length && /name="policy-state" content="draft"/.test(text)) gaps.push('still marked as a draft: run node tools/build-privacy.mjs');
    if (page === 'index.html' && !gaps.length && /data-policy-draft(?![^>]*hidden)/.test(text)) gaps.push('its links still call the policy a draft: run node tools/build-privacy.mjs');
    if (gaps.length) out.push({ page, gaps });
  }
  return out;
}
const refusal = list => `NOT PUBLISHED: ${list.length === 1 ? 'a page is' : 'pages are'} not finished.\n${list.map(x => `${x.page}:\n${x.gaps.map(g => `  - ${g}`).join('\n')}`).join('\n')}\nFill these in docs/PRIVACY-POLICY.md with facts the owner and a reviewer have confirmed, then run node tools/build-privacy.mjs.`;
module.exports = { PAGES, gapsIn, siteGaps, refusal };
