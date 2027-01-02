// Home's leaderboard (QK, 1 Jan 2027: "homepage only has the leaderboard, so people are more motivated"). Pure: the facts come
// from js/appboard.js standing() (the member's own points, and a rank only when the whole-app board gave one this week to this
// account) and, when the board has just answered, its rows. Never a made-up rank.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ranked = st => (!st || st.hidden || st.state !== 'joined' || !st.week?.rank ? null : st.week);

/** The top three and the member, in board order. rows: the server's own rows (chosen names only). */
export function topRows(rows) {
  const ok = (rows || []).filter(r => r && Number.isFinite(+r.rank) && Number.isFinite(+r.score)), top = ok.slice().sort((a, b) => a.rank - b.rank).slice(0, 3), me = ok.find(r => r.me);
  return me && !top.includes(me) ? [...top, me] : top;
}
/** The card. Returns '' when the member hid competition. */
export function boardCard(st, rows = null) {
  if (!st || st.hidden) return '';
  const pts = Number.isFinite(+st.week?.points) && st.week.points != null ? Math.max(0, Math.min(100, Math.round(+st.week.points))) : null, w = ranked(st);
  const list = w ? topRows(rows) : [];
  const ask = st.state === 'joined' ? null : ['join', 'Join the leaderboard'];
  const note = w ? w.gap || (w.stale ? `As of ${w.asOf}` : '') : st.state === 'joined' ? 'Your rank is on its way.' : '';
  return `<section class="st-card hb" aria-label="Leaderboard, this week"><button type="button" class="hb-open" data-hb="open">
      <span class="hb-top"><span class="st-eyebrow">Leaderboard · this week</span>${w ? `<b class="hb-rank">#${w.rank}${w.players ? ` <small>of ${w.players}</small>` : ''}</b>` : ''}</span>
      <span class="hb-pts"><b>${pts ?? '–'}</b> points</span><span class="hb-bar" aria-hidden="true"><i style="width:${pts ?? 0}%"></i></span></button>
    ${list.length ? `<ol class="hb-rows">${list.map(r => `<li${r.me ? ' class="me"' : ''}><span>${+r.rank}</span><span>${esc(r.name)}${r.me ? ' (you)' : ''}</span><b>${+r.score}</b></li>`).join('')}</ol>` : ''}
    ${note ? `<p class="st-note">${esc(note)}</p>` : ''}${ask ? `<button type="button" class="st-ghost hb-join" data-hb="${ask[0]}">${ask[1]}</button>` : ''}</section>`;
}
