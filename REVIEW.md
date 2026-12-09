# REVIEW — Concept B "Atlas" (independent)

- **Reviewer**: independent design/QA reviewer agent (did not build the concept). **Date**: 2026-12-10.
- **Engine**: `vendor/ey-engine.js` v2027.1.1 (unmodified). Site workarounds were re-checked against it (see `ENGINE-ISSUES.md`, re-check section).
- **Scripts** (own headless Playwright, `tools/`): `rv-atlas-shots.js` (states x widths), `rv-atlas-journeys.js` (3 journeys + edge cases), `rv-atlas-kbd.js` (keyboard-only + accessible names), `rv-atlas-legib.js` (rendered on-screen text size on the surface), `rv-atlas-probe.js` (hit-testing, J2 skip), `rv-atlas-mmap.js` (mobile map + sheet), `rv-atlas-dbg*.js` (focus tracing). All screenshots were opened and judged.
- **Skills applied**: `design-review`, `break-ui`, `accesslint:accessibility-inspect` (+ accesslint MCP `audit_live`), `web-interface-guidelines`, `impeccable` (critique mode). Rows appended to `skill-usage.md`.

## What was inspected
| State | 1440×900 | 390×844 | 360×740 |
|---|---|---|---|
| 1 First viewport | rv-d-1-first | rv-m-1-first | rv2-n-1-first |
| 2 One viewport down / first move (4× ArrowDown; mobile scroll) + "전체" fit | rv-d-2-down, rv-d-2b-overview | rv-m-2-down | rv2-n-2-down |
| 3 Mid-conversation (J1 after first answer) | rv-d-3-mid → rv2-d-3-mid | rv-m-3-mid → rv2-m-3-mid | rv2-n-3-mid |
| 4 Completed itinerary | rv-d-4-itinerary → rv2-d-4-itinerary | rv-m-4-itinerary(-full), rv-m-map → rv2-m-map | rv2-n-4-itinerary |
| 5 Handover (choose → sent) | rv-d-5-handover, rv2-d-5b-sent | rv-m-5-handover, rv-before-functional → rv-after-functional, rv2-m-5b-sent | rv2-n-5b-sent (after) |
| Portal task | rv-d-6-portal | rv2-m-6-portal | rv2-n-6-portal |
| Print preview | rv-d-7-print, rv2-d-7-print(-top) | – | – |

Also: reduced motion (rv-d-reduced), keyboard-only (rv-kbd-initial, rv-kbd-sat-focus), 200% as 720×450 CSS px (rv-z200-first, rv-z200-mid → rv2-z200-mid), 360 overflow (scrollWidth 360), long Korean question 231 chars (rv-d-long), empty input, rapid repeat sends, refresh in portal, J2 "아직 고민 중" (rv-probe-j2-undecided), mobile bottom sheet (rv-m-sheet → rv2-m-sheet).

## Findings
| Sev | Finding | Evidence | Status |
|---|---|---|---|
| **High** | **Mobile handover could not be completed.** The docked composer (`.mdock`, z 25) sat over the bottom of the handover sheet (`.panel`, z 22) and the node sheet (`.insp`, z 20). At 390 and 360 the "상담 요청 보내기 (데모)" button and the demo notice stayed under the dock even at maximum scroll (hit-test: top element = `#qInput`); the composer's own "보내기" sat where the send button should be. | rv-before-functional.png (390; same result at 360 in probe log) | **Fixed** |
| **High** | **Surface text illegible at the camera's own framings.** Measured on-screen size: completed itinerary at 56%: 37 of 52 visible texts < 11px, 19 < 9px. The labels that carry the meaning were 8.4px: "먼저 볼 길", "2026.07 · 지남", "2027.03 · 빠듯함", "이 시기라면 덜 빠듯해요". Mid-conversation: 32 of 55 < 11px. The mobile map opened at 25%, so every label was 3-6px. | rv-before-visual.png, rv-before-visual-mobile.png, rv-atlas-legib.js output | **Fixed** |
| Medium | J2: choosing "아직 고민 중" (accompany) re-asked the same question with "정한 게 없으면 하나씩 같이 골라요". Engine 1.1.1 added `isSkipOption`, but `optionToText` still returns '아직 고민', and Atlas only treated an empty string as a skip. | rv-probe-j2-undecided.png (before log) | **Fixed** (skip + draw route + camera to route) |
| Medium | Keyboard: answering a satellite with Enter, or typing the answer that completes the plan, dropped focus to `<body>`. The satellite is removed and the card body becomes `display:none` when it collapses to the "질문으로" pill. | rv-atlas-dbg.js trace: in:qInput → out after 180ms | **Fixed** (focus moves to the chosen route lane; if the card collapses, to the pill) |
| Medium | Long question (231 chars, IT professional): the engine read "모르겠**고 2**028년" as 고2. The plan became "중·고등학교" with a "고등학교 2학년" child. | rv-d-long.png, ENGINE-ISSUES #10 | **Fixed** (input normalised before `respond`) |
| Low | At 200% (720×450, mobile layout) the 3:2 map preview filled the screen above the dock after asking. | rv-z200-mid → rv2-z200-mid | Partly fixed (preview capped at 32vh). The reply still starts below the fold at 450px tall. |
| Low | The "전체" fit on a completed itinerary (25%) shows all 108 texts at 3-6px. The far LOD hides only descriptions, so nodes do not collapse to titles or dots at far zoom. | rv-atlas-legib.js (itinerary-fit) | Open |
| Low | First viewport 1440: the 분야 and 과정 종류 titles are cut by the ruler and the left edge, and the city sublabels (PERTH · G5) are about 7.5px. The concept intends "edge of legibility", but the clipping reads as accidental. | rv-d-1-first.png | Open |
| Low | Once a plan exists the surface has 55 Tab stops before the regions. Mitigated by the skip link, "/" and the list view. | rv-atlas-kbd.js | Open (by design, documented) |
| Low | Print's "내 질문" block shows only the last exchange ("IELTS 6.5"), not the original question. | rv2-d-7-print-top.png | Open |
| Low | accesslint `audit_live`: there are 2 `main` landmarks (`#list` is a second `main`, though hidden), and `#mdock`'s demo line sits outside any landmark. | audit_live output | Open |
| Low | On the mobile map the plan-change toast covers the zoom controls for several seconds. | rv2-m-map.png | Open |
| Low | Skipped answers go to `S.skipped` instead of `E.skip()`, so the plan's 확인 필요 list doesn't say e.g. "거주 방식 미정". | code | Open |
| Pass | Engine 1.1.1 interplay: the IELTS one-decimal label is not double-formatted, "카카오톡으로" is not corrupted by `fixJosa`, the tight-timing warning appears once and is removed at 2027-07, and parent detection works for J2. | rv-journeys.json | OK |

## The two consequential fixes
1. **Functional: mobile handover reachable** (`css/atlas.css`, mobile block). Inside the mobile media query the sheets now stack above the dock: `.insp` z 26, `.panel` z 27. A sheet now covers the composer while it is open, as a bottom sheet should.
   Before: send button hit-test = `#qInput`, so the journey stops at handover on phones (`rv-before-functional.png`). After: hit-test = the send button at 390 and 360. Send → portal → task completes at both widths (`rv-after-functional.png`, rv2-m-5b-sent, rv2-m-6-portal).
2. **Visual: surface labels legible at the framings the camera chooses** (`css/atlas.css` node micro-labels; `js/atlas.js` `focusRoute`, `mobileBack`).
   - The kicker/meta labels (`cond__k`, `cond__new`, `ask__k`, `note__k`, `gap__k`, `ms__m`, `pt__m`, `lane__fit`, `alt__k`, `life__k`, `task__k`, `unc__lab`, `axis-lab`, `pastzone__lab`) went from 13-15px to 19px world, with line-height 1.3 and tighter mono tracking.
   - The note body went to 18px, region captions to 22px and city sublabels to 15px.
   - The route framing now has a minimum scale of 0.58 (it was 0.45, and the fit landed at 0.56).
   - The mobile map opens at 55% on the open question, or on the route start, not a 25% overview. "전체" still gives the whole map.
   - After: the itinerary has 5 of 52 texts < 11px and none < 9px (was 37 and 19). Mid-conversation has 9 of 56 < 11px, none < 9px (was 32). Node layout is unchanged, with no overlaps (`rv-after-visual.png`, `rv-after-visual-mobile.png`).
   - Character kept: same ink surface, mono kickers, magenta route, square frames.

Other cheap fixes: the J2 skip loop, keyboard focus after answers, the long-question misparse, and the 200% map-preview cap (all above).

## Journey results (after fixes; `review/rv-journeys.json`)
| Journey / case | Result |
|---|---|
| J1 accounting · Melbourne · March. It asks about English and shows the tight warning plus alternative starts. The plan offers master / grad dip / pathway. English 7.0 removes the pathway; 2027-07 removes the tight warning. Handover preview carries 대학 졸업자 · 회계 · 멜버른 · 2027년 7월 · IELTS 7.0. The portal shows graduate documents and "영어 성적표(IELTS 7.0)". Refresh in the portal keeps the mode and the plan. | PASS |
| J2 parent · Gold Coast · 중2. It asks timing, then accompany. The plan offers state / independent / homestay. The handover carries 학부모 · 중학교 2학년 · 골드코스트 · 2027년 7월. The portal shows school documents. "아직 고민 중" no longer loops. | PASS (after fix) |
| J3 nursing · Brisbane · IELTS 6.0. It asks the start. "영어 먼저" ranks first; IELTS 7.0 flips to "바로 입학". | PASS |
| Mobile 390 / 360 full journey to portal (tap) | PASS after fix (was FAIL at handover send) |
| Vague opener asks the field; "아직 모르겠어요" moves on to the city | PASS |
| Visa/work question routed (route note, `qfa` = 1); "사람이랑 바로" rings the adviser control | PASS |
| Empty input shows an inline error; 3 rapid identical sends count once | PASS |
| Long question (231 chars) | PASS after fix (was misparsed as a high-school plan) |
| 200% (720×450) has no horizontal overflow; 360 scrollWidth = 360; reduced motion keeps the plan drawn with 0 running animations | PASS |
| Keyboard-only: skip link → view toggle → adviser → question → nodes. Visible white focus on every stop. The panel opens with focus on its title, and Esc returns focus to the adviser button. | PASS after the focus fix (focus was lost after answering) |
| Builder's own suite `atlas-journeys.js` re-run (prefix `rvreg-`, log `review/rvreg-log.txt`) | 36/36 PASS up to `M.tap node -> bottom sheet`, which then times out. That step taps `cond:city` right after opening the mobile map and assumed the old 25% overview; with the new 55% route framing the node is off-screen until you pan or press 전체. Intended trade-off: the sheet itself works (`rv2-m-sheet.png`, lane tap). The builder should update that step. The remaining builder checks (360, 200%, reduced motion) are covered by rv-journeys. |

## Character check
- **Does the premise survive first visit → portal?** Yes.
  - The question sits at the world origin. Answers bloom as satellites.
  - The itinerary is a magenta route across a time axis, with the overdue months hatched to the left of "지금".
  - The handover is chosen on the same surface (lasso or ticks, nothing pre-checked).
  - The portal lights today's tasks on the same surface.
  - The list view carries the same content linearly, and on mobile it is the primary path.
- **Weak point:** before the fix, the surface only half-worked as a reading surface. The route was drawable but its labels were not readable at the framings the camera itself chose. On mobile the map was a decorative thumbnail. After the fix, the route and the open question read at about 11px+ on desktop and at 55% on mobile.
- **AI and human discoverable in the first viewport?** Yes, at all three widths.
  - Desktop: the question card is the centre of the screen ("호주 유학, 어떤 점이 궁금해요?" plus a field and 물어보기), the header carries "데모 · 실제 AI가 아닌 예시 응답이에요", and the magenta "상담사와 이야기하기 · 무료" sits top right.
  - Mobile: "상담사와 이야기하기" is in the header, with the question heading and a docked composer labelled "데모 · 실제 AI가 아닌 예시 응답".
