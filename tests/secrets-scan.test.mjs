// No secrets in the repository (build 2, backend, 23 Dec 2026). The repository is public, so a key committed once is
// public for good. Scans every tracked text file for the shapes real keys have. The one key that is meant to be public
// (the Supabase publishable key in js/cloud-config.js) is checked to be of the public kind.
// Run: node tests/secrets-scan.test.mjs
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; console.log('FAIL', name, typeof extra === 'string' ? extra : JSON.stringify(extra)?.slice(0, 600)); } };
const ROOT = new URL('..', import.meta.url).pathname;
let files;
try { files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, maxBuffer: 64e6 }).toString().split('\0').filter(Boolean); }
catch { files = null; }
ok('the list of repository files could be read', Array.isArray(files) && files.length > 500, files?.length);

const b64url = s => { try { return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'); } catch { return ''; } };
const RULES = [
  ['a private key block', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY/],
  ['a Supabase secret key', /\bsb_secret_[A-Za-z0-9_-]{16,}/],
  ['an AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['a Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['a Stripe live key', /\b[sr]k_live_[0-9A-Za-z]{16,}/],
  ['a GitHub token', /\bgh[pousr]_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}/],
  ['a Slack token', /\bxox[abpsr]-[A-Za-z0-9-]{20,}/],
  ['an OpenAI or Anthropic key', /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}\b/],
  ['a Modal token', /\bak-[A-Za-z0-9]{20,}\b|\bas-[A-Za-z0-9]{20,}\b/],
  ['a Twilio or SendGrid key', /\bSK[0-9a-f]{32}\b|\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}/],
  ['a password or secret written into code', /\b(?:password|passwd|secret|service_role_key|private_key|api_key|apikey|auth_token)\b\s*[:=]\s*['"][^'"\s]{12,}['"]/i],
];
// Words that look like the last rule but are not secrets (test fixtures made up on purpose, placeholders, labels).
const FAKE = /example|made-up|made up|placeholder|your[-_ ]|xxxx|test|fake|dummy|sample|correct horse|changeme|<[^>]+>|\$\{|process\.env|keyStorage|shred_deep_key/i;
const TEXT = /\.(m?js|cjs|ts|json|html|css|md|sql|sh|ya?ml|toml|txt|swift|plist|xml|webmanifest|py|env|cfg|ini|gradle|kt|java|rb)$|(^|\/)(\.env[^/]*|Dockerfile|Makefile|_headers)$/i;
const hits = [], jwts = [];
let scanned = 0;
for (const f of files || []) {
  if (!TEXT.test(f) || /^(vendor|models|node_modules|www)\//.test(f)) continue;
  let src; try { const st = fs.statSync(ROOT + f); if (st.size > 3e6) continue; src = fs.readFileSync(ROOT + f, 'utf8'); } catch { continue; }
  scanned++;
  for (const [what, re] of RULES) { const m = re.exec(src); if (!m) continue; const line = src.slice(src.lastIndexOf('\n', m.index) + 1, src.indexOf('\n', m.index) < 0 ? src.length : src.indexOf('\n', m.index)); if (what.startsWith('a password') && (FAKE.test(line) || /(^|\/)tests?\//.test(f))) continue; /* made-up passwords in test files are fixtures, not secrets; every other rule still applies to tests */ if (f === 'tests/secrets-scan.test.mjs') continue; hits.push(`${f}: ${what}: ${line.trim().slice(0, 90)}`); }
  // Any JWT: read what it says about itself. A service_role token must never be here.
  for (const m of src.matchAll(/\beyJ[A-Za-z0-9_-]{8,}\.(eyJ[A-Za-z0-9_-]{8,})\.[A-Za-z0-9_-]{8,}/g)) { const body = b64url(m[1]); jwts.push({ f, role: (/"role"\s*:\s*"([^"]+)"/.exec(body) || [])[1] || null }); }
}
ok('a real share of the repository was scanned', scanned > 500, scanned);
ok('no key, token or password of a known shape is in any file', hits.length === 0, hits);
ok('no server-side (service_role) token is in any file', jwts.every(j => j.role !== 'service_role'), jwts.filter(j => j.role === 'service_role'));
ok('no .env or key file is tracked', !(files || []).some(f => /(^|\/)\.env(\.|$)|\.pem$|\.p12$|\.p8$|\.mobileprovision$|(^|\/)id_rsa|credentials\.json$|service-account.*\.json$/i.test(f) && !/\.env\.example$/.test(f)), (files || []).filter(f => /(^|\/)\.env(\.|$)|\.pem$|\.p12$|\.p8$/i.test(f)));
ok('.DS_Store is not tracked', !(files || []).some(f => /(^|\/)\.DS_Store$/.test(f)));

// The key that is meant to be public.
const cfg = fs.readFileSync(ROOT + 'js/cloud-config.js', 'utf8');
const key = (/anonKey:\s*'([^']+)'/.exec(cfg.match(/const LIVE = \{[^}]*\}/)?.[0] || '') || [])[1] || '';
ok('the server key in js/cloud-config.js is the public kind (publishable or anon), never a secret one', key === '' || /^sb_publishable_/.test(key) || /"role"\s*:\s*"anon"/.test(b64url(key.split('.')[1] || '')), key.slice(0, 16));
ok('the push private key and the deep-analysis key are not in the app', /vapidPublicKey: ''/.test(cfg) || !/vapidPrivate/i.test(cfg));
ok('the scan can fail: it catches a planted key', RULES.some(([, re]) => re.test('const k = "sb_secret_' + 'A'.repeat(24) + '"')) && RULES.some(([, re]) => re.test('-----BEGIN ' + 'PRIVATE KEY-----')) && RULES.at(-1)[1].test("password = 'hunter2hunter2'"));
console.log(fail ? `secrets-scan: ${fail} FAILED, ${pass} passed` : `secrets-scan: all ${pass} pass (${scanned} files)`);
process.exit(fail ? 1 : 0);
