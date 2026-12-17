# Five design directions (16 December 2026)

Prototypes only. Nothing in the real app was changed.

- Working prototypes: `prototype/design-options/` (open `index.html` through a local web server from the project root, e.g. `python3 -m http.server 8093`, then http://localhost:8093/prototype/design-options/).
- Comparison page: `docs/design-options/compare.html` (published as a claude.ai artifact; its prototype links work only there or when the page sits at the project root).
- Screenshots: `docs/design-options/screens/` — `<design>-<screen>.jpg` is the first phone screen; `-390`/`-320` are full-page checks at those widths.

| # | Direction | Palette | Type |
|---|---|---|---|
| 1 | Science and longevity | Helix Lab | IBM Plex Sans + Mono |
| 2 | Wellness (light) | Porcelain | Instrument Serif + Figtree |
| 3 | Gen Z | Soft Candy | Bricolage Grotesque + Figtree |
| 4 | Fully 3D / 4D | Ink & Brass | Archivo + Figtree |
| 5 | Clean and simple | Graphite & Sage | Figtree + IBM Plex Mono |

Every text colour passes WCAG AA on every surface (lowest 4.56:1, Wellness muted text).

Recommendation: 4 · Fully 3D, keeping lists (meals, leaderboard) flat as in 5 · Clean. Runner-up: 5 · Clean.

Notes for whoever implements the chosen one:
- The app has no Three.js. The prototypes use a small WebGL2 engine (`engine.js`) that loads the app's own `js/skeleton3d.js` (GLB reader and pose solver) only when a skeleton is shown.
- Weak-phone fallback is built in: no WebGL2 → flat `.fallback` cards; reduced motion via the system setting or the "Motion" switch.
- The DNA helix in design 1 shows the app's own measures and is labelled "not genetic data".
- The Figma file "Shred · five design directions" was created on the Starter plan but is empty: the plan's MCP call limit was reached (and it allows only one variable mode per collection).

## 17 December: QK picked 1 · Science and also likes 4 · Fully 3D

Both are now more interactive (shared code in `ui.js`, `parts.js`, `heroes.js`):
- Science: the helix turns under a drag or flick and settles on one measure; tapping a step (or the Readiness/Progress cards) opens a sheet with the number and a small trend.
- Fully 3D: tapping a pillar opens that day, food item or person.
- Both: pull Home down to refresh, swipe between days on Training, pinch or +/− on the skeleton (also on Home in Science), macro and leaderboard rows that open on tap, spring presses, light haptics (native app and Android only), and everything calm under reduced motion.
- Trend histories, per-meal splits and leaderboard days are sample data and say so on screen.
The comparison page shows the two side by side at the top. Waiting for QK's go-ahead before the real app is restyled.
