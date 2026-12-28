# QK Studio: notes for page helpers (20 Dec 2026)

The foundation helper put the Studio shell in place. Your job is the pages. Read `routes.md` first (every route, its
Studio tab, back target and status). Then read this file.

## Turn it on

- One load: open `/?qkTheme=studio` (add `&tab=train` etc. for a screen). `?qkTheme=classic` forces classic.
- On one phone: Me → Settings → App health & diagnostics → tap "App version" 7 times → Owner preview →
  "QK Studio look and five tabs". It is the launch switch `studioShell` (`js/launch-flags.js`, ships **off**,
  stored in `shred_launch_flags_v1`, never synced). The app reloads.
- `?studio=1` is the recording tool. It has nothing to do with this.

With the gate closed, nothing Studio runs: no attribute, no stylesheet, no font, no DOM change, no request.

## Files

| File | What |
|---|---|
| `js/studio-shell.js` | gate (`studioChoice`), `isStudio()`, five destinations (`STUDIO_TABS`), `studioLit`, `areaOf`, `markArea`, `studioTitle`, `applyStudio` |
| `css/studio.css` | tokens and primitives; loaded by `applyStudio` only. Every rule is scoped to `html[data-qk-theme="studio"]` (a unit test enforces it) |
| `css/styles.css` (end) | kit patch 02 card/hero tints per screen (`--qs-*`), same scope; follows the Studio area accent |
| `fonts/inter/` | Inter 400 and 700 (WOFF) with `OFL.txt` |
| `img/studio/` | five compressed concept stills + `CREDITS.md` (read it before using one) |
| `tests/studio-shell.test.mjs` | unit (in `test:unit`) |
| `tests/studio-shell-ui.cjs` | browser, run through the lock |

## How a page opts into the Studio look

Do not fork a page. Keep the classic markup working and add Studio parts only when `isStudio()` is true:

```js
import { isStudio } from './studio-shell.js';
// in your render():
if (isStudio()) box.innerHTML = studioMarkup(data); else box.innerHTML = classicMarkup(data);
```

- Existing screens already pick up the base (ink, ivory text, thin edges, Inter, area accent) through the token bridge:
  `--ink`, `--surface*`, `--text*`, `--muted`, `--accent*`, `--z1..3`, `--cta`, `--zone`, `--f-body` are remapped under Studio.
  Many pages need little more than layout.
- Style new parts with the `st-` primitives and tokens below. Put page-specific rules in `css/studio.css` (or a
  page file loaded the same lazy way), always under `html[data-qk-theme="studio"]`.
- Heavy media (anatomy bundles, textures, video, images) load **on request** inside your page, never in the shell.
  `applyStudio` loads only `css/studio.css` and, through it, Inter.
- Navigation: use `data-go="<id>"` buttons or `tab(id)`; never `history.pushState`, never a new router. Back buttons
  are `> .back[data-back="<static parent>"]` and are named automatically (Studio renames Longevity → My Health,
  Training → Train).

## Tokens (`html[data-qk-theme="studio"]`)

| Token | Value | Use |
|---|---|---|
| `--st-ink` / `--st-ink-rgb` | `#060b0f` | page base |
| `--st-surface`, `-2`, `-3` | `#0d161c`, `#132028`, `#1b2a33` | card, raised (chips, inputs), pressed |
| `--st-ivory`, `-2`, `-3` | `#f3efe6`, `#cbcdc6`, `#9ea8a8` | text: primary, secondary, labels (all ≥ 4.5:1 on ink and surface-2) |
| `--st-edge`, `--st-edge-strong` | ivory at 11 % / 20 % | thin edges, dividers that must read |
| `--st-accent`, `--st-accent-rgb` | per area (below) | the one main action, the open tab, a selected day |
| `--st-on-accent` | `#07130f` | text on a filled accent (≥ 12:1 for every accent) |
| `--st-gutter` | 18–24 px (`clamp`) | page side padding |
| `--st-title` | 32–38 px | page title |
| `--st-value` | 48–64 px | one headline value per page |
| `--st-radius`, `--st-radius-sm` | 22 px, 14 px | cards, small controls |
| `--st-tap` | 44 px | minimum control size |
| `--st-nav-ms`, `--st-ease` | 220 ms | navigation motion (none with reduced motion) |
| `--st-font` | Inter, then Figtree, system | all Studio text (Urdu/Arabic keep their fonts) |

Area accents, set on `<html data-st-area>` by `tab()` → `markArea(id)` (mapping in `areaOf`):
home mint `#90f5d6` · train amber `#ffca82` · food olive `#cfdc96` · health blue-green `#8fe3dc` · brain steel `#b4c6da` ·
rehab copper `#eaae82` · coach lilac `#d3c9ff`. Accents are never clinical colours: `--good`, `--warn`, `--bad` keep
their meaning and are not re-tinted.

## Primitives (`css/studio.css`)

`.st-page` (column, 16 px gap) · `.st-eyebrow` · `.st-title` · `.st-sub` · `.st-note` · `.st-value` + `.st-unit` ·
`.st-card` · `.st-row` · `.st-grid` (2 columns, 1 under 340 px) · `.st-cta` (the one primary action) · `.st-ghost` ·
`.st-chip` · `.st-hero` + `.st-hero-copy` + `.st-tag` (photo with text beside it, never in it; concept art needs the
tag "Example image") · `.st-week` / `.st-day[data-state=done|upcoming|rest|moved|missed]` (state in words via `.sr`
and as a shape, never colour alone; `aria-pressed` for the selected day, `aria-current="date"` for today) ·
`.st-shortcuts` · `.sr` (visually hidden).

## Rules that still apply on every Studio page

Missing data is never zero; unknown is never healthy; no invented numbers, dates, coach messages or demo people (the
kit's are reference only); new thresholds need a citation or a [J] label; app text never says accurate, validated,
diagnose, treat, cure, unlock, elevate, revolutionise, game-changer; Urdu uses aap. Every exit stops a camera. Help now
stays one tap from Mind, My Health and Coach. Test at 320, 375, 390, 402 and 430 px, with reduced motion, and in
classic (which must not change).
