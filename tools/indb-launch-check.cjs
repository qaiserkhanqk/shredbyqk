#!/usr/bin/env node
// Launch check: may this build be published with the INDB recipes in it? (launch audit E05; tools/lib/indb-switch.cjs)
// node tools/indb-launch-check.cjs    exit 0: left out, or an approval is recorded. exit 1: neither.
const r = require('./lib/indb-switch.cjs').launchCheck();
console.log(`${r.ok ? 'PASS' : 'FAIL'} INDB recipes: ${r.why}`);
process.exit(r.ok ? 0 : 1);
