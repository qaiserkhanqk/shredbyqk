#!/usr/bin/env node
// The copy of the app that is published (25 Dec 2026, "make the first open faster").
//
// Why: a first-ever open has nothing saved on the phone, so every app file comes over the network before the first tap
// works. The app's own code is 485 files; about a third of their weight is comments and spacing that only people read.
// This tool writes a copy of the committed files with comments and spacing taken out of js/ and css/. Measured on this
// commit: the files a first open needs go from 3.06 MB to 2.08 MB as the website sends them (gzip).
//
// What it changes: comments, blank space and line breaks. Nothing else. No names are shortened, no code is rewritten,
// no files are joined or renamed, so every address in sw.js, every import and every worker stays as it is.
// What it never touches: sw.js (js/build.js reads the build number out of its text), index.html, vendor/, anything
// outside js/ and css/, and any file ending .min.js or .min.css.
// If a file cannot be read as code it is copied as committed and named in the summary: the site is then correct and
// that one file is simply not smaller.
//
// The source in the repository stays the truth: tests, reviews and the iPhone app all use it unchanged. The published
// copy is made from the commit by this tool and nothing else, and the release smoke test runs on that copy.
//
// Usage: node tools/build-site.cjs --out _site [--root <checkout>] [--files-from-disk] [--quiet]
const fs = require('fs'), path = require('path'), cp = require('child_process');
const { applyIndb, FILE: INDB_FILE } = require('./lib/indb-switch.cjs'); // tools/indb.json: the INDB recipes in or out

/** Files this tool shrinks: the app's own code and styles. Everything else is copied byte for byte. */
function shrinks(rel) {
  if (!/^(js|css)\//.test(rel)) return null;
  if (/\.min\.(js|css)$/.test(rel)) return null;
  if (/\.js$/.test(rel)) return 'js';
  if (/\.css$/.test(rel)) return 'css';
  return null;
}

/** Comments and spacing out; the code as written. Throws when the text is not valid code. */
function shrink(esbuild, text, kind) {
  return esbuild.transformSync(text, { loader: kind, minifyWhitespace: true, charset: 'utf8', logLevel: 'silent' }).code;
}

/** The committed files (what the site has always published), or every file on disk for a folder that is not a checkout. */
function listFiles(root, fromDisk) {
  if (!fromDisk) {
    const out = cp.execFileSync('git', ['ls-files', '-z'], { cwd: root, maxBuffer: 256 * 1024 * 1024 }).toString('utf8');
    return out.split('\0').filter(Boolean);
  }
  const all = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDirectory()) walk(rel); else if (e.isFile()) all.push(rel);
    }
  })('');
  return all;
}

function build({ root, out, fromDisk = false, esbuild }) {
  root = path.resolve(root); out = path.resolve(out);
  if (out === root) throw new Error('--out must not be the checkout itself');
  fs.rmSync(out, { recursive: true, force: true });
  const sum = { files: 0, shrunk: 0, before: 0, after: 0, keptAsCommitted: [] };
  const outRel = path.relative(root, out).split(path.sep).join('/');
  for (const rel of listFiles(root, fromDisk)) {
    if (outRel && !outRel.startsWith('..') && (rel === outRel || rel.startsWith(outRel + '/'))) continue; // never copy the copy
    const from = path.join(root, rel), to = path.join(out, rel);
    let st; try { st = fs.lstatSync(from); } catch { continue; } // listed but deleted in the working folder
    if (!st.isFile()) continue; // links are not published
    fs.mkdirSync(path.dirname(to), { recursive: true });
    sum.files++;
    const kind = shrinks(rel);
    if (kind) {
      const text = fs.readFileSync(from, 'utf8');
      try {
        const small = shrink(esbuild, text, kind);
        fs.writeFileSync(to, small);
        sum.shrunk++; sum.before += Buffer.byteLength(text); sum.after += Buffer.byteLength(small);
        continue;
      } catch (e) { sum.keptAsCommitted.push(`${rel}: ${String(e.message).split('\n')[1]?.trim() || e.message}`); }
    }
    fs.copyFileSync(from, to, fs.constants.COPYFILE_FICLONE);
  }
  if (fs.existsSync(path.join(out, INDB_FILE))) sum.indb = applyIndb(out); // a folder without the app's own files has nothing to switch
  return sum;
}

module.exports = { shrinks, shrink, build };

if (require.main === module) {
  const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
  let esbuild;
  try { esbuild = require('esbuild'); } catch (e) {
    console.error('esbuild is not installed here. It is a pinned devDependency (package.json): run  npm ci'); process.exit(1);
  }
  const out = arg('--out', null);
  // 26 Dec 2026 (launch audit A07): no public page goes out with an unfilled field. --preview is for testing only.
  const policy = require('./lib/policy-gaps.cjs'), unfinished = policy.siteGaps(path.resolve(arg('--root', path.resolve(__dirname, '..'))));
  if (unfinished.length) { console.error(policy.refusal(unfinished)); if (!process.argv.includes('--preview')) process.exit(1); console.error('--preview: for testing on this computer only. Do not publish this folder.'); }
  if (!out) { console.error('Usage: node tools/build-site.cjs --out _site [--root <checkout>] [--files-from-disk]'); process.exit(1); }
  const sum = build({ root: arg('--root', path.resolve(__dirname, '..')), out, fromDisk: process.argv.includes('--files-from-disk'), esbuild });
  if (!process.argv.includes('--quiet')) {
    const mb = n => (n / 1048576).toFixed(2) + ' MB';
    console.log(`Published copy written to ${out}: ${sum.files} files, ${sum.shrunk} made smaller (${mb(sum.before)} to ${mb(sum.after)} before the website compresses them).`);
    for (const k of sum.keptAsCommitted) console.log(`  kept as committed: ${k}`);
  }
  // A shrunk file count of zero means the tool did nothing: fail, so a release never goes out believing it was built.
  if (!sum.shrunk) { console.error('No file was made smaller: wrong folder?'); process.exit(1); }
}
