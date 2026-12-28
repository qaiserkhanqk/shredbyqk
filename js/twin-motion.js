// How the twin on Home turns. Pure: no DOM, and the caller passes the time, so late frames can be tested.
// 27 Dec 2026, the older twin stopped part of the way round when a slow phone drew late. Here the angle comes from the clock,
// not from counting frames, and whatever stops the movement also puts the twin back to the front.
export const MOVE_S = 5; // movement that starts by itself ends within 5 seconds (WCAG 2.2, 2.2.2), which also saves battery
const LATE = 140, VERY_LATE = 600, PATIENCE = 8; // [J] milliseconds between drawings; after 8 late ones the twin stands still
const ease = x => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
/** The angle s seconds after it woke. back: an injured place is behind, so it turns round, waits, and comes home. */
export function turnAt(s, back = false) { if (!(s > 0) || s >= MOVE_S) return 0; return back ? (ease(s / 1.4) - ease((s - 3.4) / 1.4)) * 2.75 : Math.sin(s / MOVE_S * 2 * Math.PI) * 0.42; }
export function createMotion({ calm = false } = {}) {
  let yaw = 0, near = 0, want = 0, began = -1e9, last = null, late = 0, still = calm, held = null, drag = null, home = false, back = false;
  const settle = () => { still = true; near = want; if (!drag && held == null) yaw = 0; home = false; };
  return {
    get yaw() { return yaw; }, get near() { return near; }, get still() { return still; },
    /** Seen, opened or changed. A movement already running goes on; one that ended starts again. */
    wake(t) { last = null; if (!still && !home && t - began >= MOVE_S * 1000) began = t; },
    /** One drawing at time t (ms). → true while another is needed. */
    step(t) {
      const d = last == null ? 0 : t - last; last = t; late = d > LATE ? late + (d > VERY_LATE ? 4 : 1) : Math.max(0, late - 1); if (!still && late >= PATIENCE) settle();
      if (drag) { /* the finger decides */ } else if (held != null) yaw = held; else if (!still) { if (home) { yaw *= Math.exp(-d / 260); if (Math.abs(yaw) < 0.03) { yaw = 0; home = false; began = -1e9; } } else yaw = turnAt((t - began) / 1000, back); }
      if (near !== want) near = still ? want : want > near ? Math.min(want, near + d / 700) : Math.max(want, near - d / 700);
      return !!drag || near !== want || (!still && (home || (held == null && t - began < MOVE_S * 1000)));
    },
    /** Time spent drawing one picture: a phone that needs this long is not asked for a moving one. */
    cost(ms) { if (ms > 45) { late += ms > 200 ? 4 : 2; if (!still && late >= PATIENCE) settle(); } },
    settle, back(v) { back = v; }, hold(a) { held = yaw = a; }, close(on, now) { want = on ? 1 : 0; if (now || still) near = want; },
    grab(x) { drag = { x, yaw }; }, pull(x) { if (drag) yaw = drag.yaw + (x - drag.x) / 90; }, drop() { if (!drag) return; drag = null; if (held != null) held = yaw; else if (!still) home = true; }, get dragging() { return !!drag; },
  };
}
