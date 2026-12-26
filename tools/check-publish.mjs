// The launch check for public pages (26 Dec 2026, launch audit A07): node tools/check-publish.mjs [folder]
// Exit 1, with the list, while any page still has an unfilled field. tools/build-web.mjs, tools/build-site.cjs and
// tools/build-native-web.mjs --store run the same check themselves.
import gaps from './lib/policy-gaps.cjs';
import { resolve } from 'node:path';
const root = process.argv[2] ? resolve(process.argv[2]) : new URL('..', import.meta.url).pathname, list = gaps.siteGaps(root);
if (list.length) { console.error(gaps.refusal(list)); process.exit(1); }
console.log('Public pages are complete: nothing left to fill in.');
