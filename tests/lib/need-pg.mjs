// What a database test does when its tool (PGlite, an in-memory Postgres) is missing (audit N3, 26 Dec 2026).
// A quiet exit 0 looked like a pass. With REQUIRE_PGLITE=1 (CI and full runs) the test FAILS; otherwise it says NOT RUN,
// which is not a pass. Install the tool once in a scratch folder and point PGLITE_DIR at it (tests/lib/club-pg.mjs).
export const REQUIRED = () => /^(1|true|yes)$/i.test(process.env.REQUIRE_PGLITE || '');
export function notRun(name) {
  const must = REQUIRED();
  console.log(`${name}: NOT RUN (PGlite not installed; see tests/lib/club-pg.mjs). The server side is not checked in this run.${must ? ' FAIL: REQUIRE_PGLITE is set, so this test must run.' : ''}`);
  process.exit(must ? 1 : 0);
}
