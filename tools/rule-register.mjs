// Prints the clinical rule register (js/rehab-guard.js ruleRegister) as markdown.
// Usage: node tools/rule-register.mjs [YYYY-MM-DD] > docs/validation/2026-12-15-movement/clinical-rule-register.md
import { ruleRegister, registerMarkdown } from '../js/rehab-guard.js';
process.stdout.write(registerMarkdown(ruleRegister(), { date: process.argv[2] || '' }));
