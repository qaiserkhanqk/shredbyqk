// Some screens show "this month". In the first days of a month nothing has happened in it yet, so tests that log last week
// and look for it on this month's page failed on 1 January 2027 with nothing wrong in the app (version 351 fails the same).
// In the first two weeks of a month these tests run 14 days earlier, in Node and in the page: same weekday, same checks.
const DAY = 864e5, SHIFT = new Date().getDate() <= 14 ? -14 * DAY : 0;
function patch(shift) {
  const Real = Date;
  globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } };
}
/** Call once, straight after launch. Every page opened from this browser gets the same clock. */
exports.midMonth = browser => {
  if (!SHIFT) return browser;
  patch(SHIFT);
  const open = browser.newContext.bind(browser);
  browser.newContext = async o => { const c = await open(o); await c.addInitScript(patch, SHIFT); return c; };
  return browser;
};
