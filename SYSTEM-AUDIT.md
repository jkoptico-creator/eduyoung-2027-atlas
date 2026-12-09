# System audit: Concept B "Atlas"

Method: `design-systems:audit-system` (inventory → consistency → completeness → accessibility → token coverage → theming → report). Evidence: `tools/dsaudit-scan.js ../sites/atlas/css/atlas.css` (static) and `tools/dsaudit-render.js http://127.0.0.1:8820/sites/atlas/ 1440` / `390` (rendered font sizes, Hangul line-height, `keep-all` coverage, Tab walk). Audited 2026-12-10.

## Executive summary

Atlas has a tight colour system (one surface ladder, one signal, a white focus colour, a hatch pattern) and a complete motion vocabulary. Its gap was typography: the file had **no type-scale tokens at all**. 61 UI font sizes were rem literals, 1 of them off-scale (`0.9rem`). Spacing has no tokens either. I added a 10-step `--fs-*` scale matching the sizes already in use and moved every UI rem literal onto it. Map-node sizes remain px on purpose (the canvas scales them with a transform).

| Severity | Count |
|---|---|
| High | 0 |
| Medium | 3 (1 fixed) |
| Low | 5 (2 fixed) |

## Inventory

| Category | Tokens | Notes |
|---|---|---|
| Colour | Surface `--ink-0…3`, lines `--line-1…3`, text `--fg-1…3`, signal `--signal`, `--signal-hi`, `--signal-ink`, `--signal-wash`, `--signal-line`, `--focus`, `--hatch` | Dark only (`color-scheme: dark`), by design. Print block uses raw greys. |
| Type | `--font-ko` (SUIT subset), `--font-mono` (Martian Mono). **Added:** `--fs-11 … --fs-28` (11, 12, 13, 14, 15, 16, 17, 18, 22, 28 px-equivalent) | Rendered at 1440: 10, 11, 12, 13, 14, 15, 16, 19, 22, 24, 25, 28, 76 + 17.6 and 25.6 (icon glyphs). |
| Spacing | None (layout sizes only: `--frame-h`, `--ruler`, `--insp-w`, `--panel-w`) | 190+ px literals; most fall on 2/4/6/8/10/12/14/16/18/20/24/28. |
| Radius | None needed: shape lock, `border-radius: 0` everywhere | Consistent. |
| Motion | `--ease-out`, `--ease-in-out`, `--ease-drawer`, `--t-press/ui/bloom/sheet` | Every transition uses them (a few use the keyword `ease` for opacity). |
| Focus | `--focus #f4f8fa` with a global `:focus { outline: none }` + `:focus-visible` 2px | See finding 4. |

Unused: `--ink-3`.

## Drift findings

| # | Sev | Finding | Where | Status |
|---|---|---|---|---|
| 1 | Medium | No type-scale tokens: 61 UI `font-size` rem literals across 10 distinct values, plus `0.9rem` (14.4px) on `.callout`, off the scale between 14 and 15 | whole file, e.g. `css/atlas.css:390` | **Fixed** (scale added at `:59–68`; all literals replaced; `0.9rem` snapped to `--fs-14`) |
| 2 | Low | Vignette hard-codes `rgba(11, 14, 16, …)`, the `--ink-0` value, so a surface change would leave a mismatched edge | `css/atlas.css:155` | **Fixed** (`color-mix(in srgb, var(--ink-0) …)`) |
| 3 | Medium | No spacing tokens; padding values like `12px 14px 14px`, `10px 12px 12px`, `18px 56px 14px 20px` repeat across cards and panels | `.qcard`, `.insp`, `.panel`, `.cond`, `.l-*` | Open (would add `--sp-*`; large mechanical change) |
| 4 | Medium | Three focus-ring geometries: global 2px / offset 2px; fields and composer 2px / offset 0; map nodes `.nbtn` 3px / offset 4px. Colour is consistent (white). The node ring is a deliberate canvas exception, but the field offset-0 ring sits flush on the 1px border | `css/atlas.css:87, 114, 175, 335` | Open (document the canvas exception; consider offset 2px on fields) |
| 5 | Low | Icon glyph sizes off the scale: `1.1rem` arrows/zoom buttons, `1.6rem` close, `1.5rem` mobile lead | `css/atlas.css:326, 358, 374, 510` | Open (icon sizes; could become `--fs-18`/`--fs-24`) |
| 6 | Low | `.lasso` fill `rgba(255, 77, 157, 0.08)` and the minimap view `rgba(232, 238, 241, 0.06)` are signal/fg tints outside tokens | `css/atlas.css:304, 356` | Open |
| 7 | Low | `.insp` and `.panel` repeat the same long box-shadow literal | `css/atlas.css:368, 395` | Open (`--shadow-float`) |
| 8 | Low | Map node text in px (10, 11, 15, 19, 22, 24, 25, 76) is outside any scale | `.ruler`, `.n-ref`, `.cond__k`, `.ask__k` | Accepted: world units, scaled by camera |

Korean typography: `word-break: keep-all` with `overflow-wrap: break-word` on `body` (DESIGN-NOTES §52 explains why not `anywhere`). Rendered probe: **0** Hangul nodes without `keep-all`, **0** wrapping Hangul blocks under line-height 1.4 at 1440 and 390.

Consistency of controls: `.chip`, `.seg__btn`, `.btn` and `.radio` share border, signal-wash and press-scale treatments. No control is restyled two different ways.

## What I fixed

| File:line | Change | Visual effect |
|---|---|---|
| `css/atlas.css:59–68` | Added `--fs-11` … `--fs-28` | None |
| `css/atlas.css` (61 declarations) | `font-size: <n>rem` → `var(--fs-*)` | None, except `.callout` (`:390`) 14.4px → 14px |
| `css/atlas.css:155` | Vignette `rgba(11,14,16,.22/.35)` → `color-mix(in srgb, var(--ink-0) 22%/35%, transparent)` | None |

Test suite after the change: `node tools/atlas-journeys.js` → **42/42 passed**.

## Remediation roadmap

1. Add a spacing scale (`--sp-2 … --sp-28`) and move the card/panel paddings onto it.
2. Write the focus rule down: white 2px offset 2 for UI, 3px offset 4 for map nodes; give fields offset 2.
3. Move icon glyph sizes onto the new scale and tokenise the float shadow.
