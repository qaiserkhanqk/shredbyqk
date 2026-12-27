// js/bloodsplan.js and js/bloods-report-plan.js exactly as the app runs them with the blood switch OFF
// (js/bloods-switch.js `on: false`). Tests written before 27 Dec 2026 describe that state; they use this file so their
// assertions stay word for word, and so they keep proving that the one edit turns everything off again.
import * as BP from '../../js/bloodsplan.js';
import * as RP from '../../js/bloods-report-plan.js';
import { BLOOD_PLAN_SWITCH } from '../../js/bloods-switch.js';
export const OFF = Object.freeze({ ...BLOOD_PLAN_SWITCH, on: false });
const no = BP.allowedBy(OFF), fn = a => (typeof a === 'function' ? a : no);
export * from '../../js/bloodsplan.js';
export const update = (S, now) => BP.update(S, now, { sw: OFF });
export const preview = (S, o = {}) => BP.preview(S, { approved: fn(o.approved) });
export const applied = (w, a) => BP.applied(w, fn(a));
export const notesOnly = (w, a) => BP.notesOnly(w, fn(a));
export const foodBias = (S, o = {}) => BP.foodBias(S, { ...o, approved: fn(o.approved) });
export const forSession = (i, st, lib, ctx = {}) => BP.forSession(i, st, lib, { ...ctx, approved: fn(ctx.approved) });
export const todayNotes = (st, a) => BP.todayNotes(st, fn(a));
export const RPOFF = Object.freeze({ ...RP, reportPlan: (S, now, o = {}) => RP.reportPlan(S, now, { ...o, sw: OFF }) });
