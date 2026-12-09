# DESIGN-NOTES — EduYoung 2027 · Concept B "Atlas"

URL: `http://127.0.0.1:8820/sites/atlas/` · Files: `index.html`, `css/atlas.css`, `js/atlas.js`, `vendor/ey-engine.js` (unmodified).
Lead: Concept B lead (this agent). Subagents: one QA reviewer (visual + accessibility) and one Korean copy reviewer. Both reported findings only; the lead made every edit.

## Premise
For a student who has not decided yet, studying in Australia is a field of options: cities, study types, fields and time. Atlas puts that field on **one surface you can see all at once**. The first screen is the surface itself: the question card sits at the centre (the world origin), with four faint regions at the edges. **분야** (fields) is at the top, **과정 종류** (study types) on the left, **도시** (cities on a drawn Australia) on the right and **시간** (a time axis from "지금") at the bottom. Asking turns the surface into the student's own map. The question becomes the central node. Understood facts are placed as a row of conditions, the missing fact as a dashed question with its quick replies as nodes to pick, and the options as lanes on the time axis. The itinerary is the **drawn route** through the chosen nodes.

Design read (taste-skill): an exploratory service tool for undecided Korean students, in a cartographic, instrument-like language, built with native DOM/SVG, a custom spring camera and mono coordinates. Dials: variance 8, motion 5, density 5.

## Reference and reinterpretation (Griflan Labs)
Taken: overview first, detail on zoom; the corner coordinate readout; a framed header grid.
Changed:
- WebGPU globe → DOM/SVG/CSS transforms on one `.world` layer.
- Unlabelled tiles → semantic zoom. Region titles read at any scale, node details appear on approach (LOD far/mid/near).
- Lat/long readout → a street-atlas grid (A-L × 1-12). Rulers show it, the dock shows the current cell, and every node and list item carries its cell (F5 is the question). The grid is a reference system the list view also uses, not decoration.
- No way back → a fixed "질문으로" control, a mini-map, "전체", keyboard pan/zoom and an always-available **list view** with the same content in order.
- The portfolio became the student's option space. The route is not a project gallery.

## Signature decisions
- **Signature visual decision.** The ink surface carries one signal: chart magenta. Aeronautical charts draw the planned course in magenta, and here the student's route is magenta too. It also marks the active state and the one primary action. Everything else is ink, lines and white (`visual-style-presets` matte-accent rule: three roles only). Time that has already passed is **hatched**. When a March start is too close, the preparation steps that should have happened already sit left of "지금" in a hatched past zone. Tight timing becomes visible space, not only a warning sentence.
- **Signature interaction.** The question card is **pinned to the world origin but stays screen-size**. When the camera pans away, the card clamps to the edge as a "질문으로" pill whose arrow points home (one click flies back). Answers are picked as **satellite nodes** on the surface. The understood city is a **magenta pin you can drag** onto another city. Releasing re-routes the plan, and the drop target is wherever the pointer lands.
- **Editorial decision.** *The surface speaks, the card points.* The reply in the card never repeats what the surface already shows. "이해한 5가지를 위에 놓았어요. 아래 질문 하나만 답해 주세요." points to the nodes instead of listing them. The full sentence stays in the list view and is announced to screen readers. Uncertainties are "?" marks **on the edge they belong to**: visa on the visa step, intake on the start node, cost on the lanes. They are not a disclaimer paragraph.

## IA and wireframe (information-architecture, wireframe)
See `review/wireframe-atlas.txt`. Three layout options were scored: a safe chat-plus-map (2/5), the centre node (5/5, chosen) and a split list/surface (3/5). The split option became the list view and the mobile default. There is one document; states go explore, consult, route, `#share`, `#portal` and print. Hash routing makes Back close the handover or portal.
Task sequence: first visit (card plus edges) → ask → clarify (satellites) → itinerary (route) → change input (condition inspector, alternative start node, city-pin drag, list selects) → save/print (no contact needed) → choose what to share (lasso or checkboxes, none pre-checked) → demo send → portal (today's tasks lit on the route).

## Tokens (design-tokens, design-systems:tokenize, ui-design:color-palette, ui-design:type-system)
- Surface ladder: `--ink-0 #0b0e10` → `--ink-1 #11161a` → `--ink-2 #182026` → `--ink-3 #212b32` (blue-green tint, each step lighter).
- Lines: `--line-1/2/3` = 9 / 20 / 42% white-blue.
- Text: `--fg-1 #e8eef1` (16.5:1), `--fg-2 #a9b6bc` (9.3:1), `--fg-3 #8a979d` (6.4:1 on ink-0, 5.5:1 on ink-2).
- Signal: `--signal #ff4d9d` (6.3:1 on ink-0; `--signal-ink #16070e` text on it, 6.4:1). `--focus #f4f8fa`: focus is white, never pink.
- `--hatch` (135° 2/8px) = time already gone or tight.
- Type: SUIT Variable (subset, KS X 1001) for Korean. Martian Mono (87.5% width) for coordinates, months and units, with tracking 0 when it falls back to Hangul.
- Screen scale: 12 / 13 / 15 / 16 / 17 / 22 / 28px. World scale on nodes: 15-25px, so text is about 12px at the 50% overview.
- Motion: `--ease-out` (0.23, 1, 0.32, 1), `--ease-drawer`, 120 / 200 / 340 / 420ms. Camera springs: damping 1, response 0.42s (fly), 0.26s (arrow keys), 0.55s (flick).
- Tiers: global (ink, line, fg), semantic (signal, focus, hatch), component (node world sizes in `.cond`, `.lane`, `.ms` and so on). Corners are square everywhere (shape lock).

## Character components (design-systems:create-component)
1. **Question card (`.qcard`)**. Parts: grid ref, h1 (visually hidden after the first question, still the page h1), quote (2-line clamp, "전체 보기"), pointer line, composer.
   - States: explore, asked, compact (zoom below 34%), away (origin off-screen: a pill with a rotated arrow).
   - A11y: a section labelled by the h1, the textarea labelled, an inline error with `role=alert`, "/" focuses it.
2. **Condition node (`.cond`)**. Parts: label, value, "방금 이해함" badge, grid ref (near LOD).
   - States: new, normal, shared (share mode), plus a dashed gap variant for missing facts.
   - Opens an inspector with a native `<select>`.
3. **Lane (`.lane` + SVG segments)**. Parts: fit label (먼저 볼 길 / 가능한 길 / 조건 확인 후 가능한 길 / 다른 길), name, duration band.
   - The SVG shows solid to the minimum duration and dashed to the maximum, at the same scale for every lane.
   - States: chosen (magenta), alternative (grey). Choosing redraws the route with a 900ms draw-on, which is instant under reduced motion.

## Localisation (design-systems:localization-design)
- `word-break: keep-all`, with `overflow-wrap: break-word`. `anywhere` broke "지도" into "지/도" at 360px, so it was changed (before-m360-toggle → after-m360-toggle).
- Body line-height is 1.6 for Hangul and headings 1.25-1.3. Tracking: -0.025em on headings, 0 on body and on Hangul inside mono labels.
- Dates: "2027년 3월" in sentences, "2027.03" in mono axis labels. Polite 해요체 throughout; no 당신/여러분.
- Josa: a custom `josa()` treats final ㄹ as taking 로 (7월로). It replaced the visible "을(를)" and "(으)로" patterns the copy review found.

## Motion (animate, apple-design, gestures)
Gate (animate): keyboard arrows get a short 0.26s spring for orientation, with no other UI animation on frequent actions. Purposes:
- Bloom: nodes come out from their source with an 8% scale, 28px offset and a 22ms stagger capped at 360ms. Purpose: spatial consistency.
- Route draw-on: explanation.
- Inspector and sheet: enter and exit on the same path.

Apple-design physics:
- Drag tracks 1:1, and pointer capture starts only after a 6px threshold, so node clicks still work (a bug found and fixed).
- Grabbing mid-flight starts from the presentation value.
- On release, the velocity is handed to the spring, with momentum projection (`v/1000 · d/(1-d)`, d = 0.996).
- Rubber-banding at the bounds; independent x, y and log-scale springs.
- Wheel and pinch zoom anchor at the pointer.

Gestures: the mobile sheet grip tracks 1:1 and dismisses past 120px or 650px/s.

Reduced motion: the camera jumps, and bloom and draw-on are disabled; tested in `d-reduced.png`.

Effect evaluations:
- `liquid-glass`: **rejected**. It is a SwiftUI material for native controls, and one material system (framed ink) is the rule here.
- `progressive-blur`: **rejected**. Stacked `backdrop-filter` over a constantly transforming layer costs repaints and blurs small Hangul. Semantic zoom plus a light vignette carries "far away" better. The vignette was later capped at 35% after QA measured edge text at 2.6:1.
- `staggered-word-reveal`: **rejected**. It narrates text, and the card's job is to be read immediately.
- `reveal-hover-effect`: **rejected**. It needs paired photos, and Atlas has none.
- `taste-skill:brutalist-skill`: **adopted in part** for the labelling system: mono micro-type for coordinates, visible compartments in the frame, 90° corners, a crosshair at each grid intersection that organises real references. **Rejected**: CRT scanlines, glow, halftone, uppercase macro type and hazard red.

## Critique passes (impeccable)
**Pass 1, on the first renders.** Found three weak decisions.
1. Node bodies collapsed, because spans were inline (`before-nodes-collapsed` → `after-nodes-collapsed`).
2. The constant-size card covered the ask node and the conditions row. The layout is now computed from the card's world size at a 0.55 reference scale, the card condenses after the first question, and the reply became a pointer line (`before-midchat-card` → `after-midchat-card`).
3. Route type was unreadable at the fit scale. World sizes were raised 15-25%, and the camera frames the route start, not the whole route (`before-itinerary-type` → `after-itinerary-type`).

**Pass 2, on the rendered result (Nielsen heuristics 0-4).**
- Scores: visibility 3, match 3, control 3, consistency 3, error prevention 3, recognition 2 → 3, flexibility 4, minimalism 3, error recovery 3, help 3.
- The recognition fix: "?" marks now carry a "학교 확인 / 이민 담당 상담사" label on approach.
- Share mode now frames the shareable items at 50% or more instead of 32% (`before-handover-zoom` → `after-handover-zoom`).
- Focus moved from pink to white so a focused field no longer looks like an error (`before-focus-ring` → `after-focus-ring`).
- Design-specificity verdict: the composition is only possible for this product (Australia map, time axis from "지금", option lanes). It does not read as a generic dashboard.
- Not run: impeccable's live detector/injection server. The project has no PRODUCT.md, and five teams share the machine.

## First visit and conversion (landing-page, landing-page-optimizer, page-cro, service-booking-flow)
- First viewport answers what it is ("호주 유학, 어떤 점이 궁금해요?" plus the surrounding option regions), why it matters (the whole option space is visible) and what to do next (one field, "물어보기").
- The human route sits in the same fixed place on every screen: "상담사와 이야기하기 · 무료". There is only one primary CTA per state.
- Contact details are never needed to see, change, save or print the itinerary. The handover is reached only by choice, nothing is pre-checked, and contact fields are optional and marked as not sent.
- From service-booking-flow, the booking continues in the same visual language: the portal is the same surface with lit task nodes and a slot picker. It also brought confirm-then-next-step clarity (what happens next is listed before sending, and "실제 서비스라면" frames it).
- Not used from that skill: imagery-led lookbook (no photography in this concept).

## Lived experience
`plan.life` appears as a "생활 장면 예시" cluster below the route, starting at the course start (city line plus first week, first assignment, end of first semester). It is labelled as an example, never as a claim.

## Limitations
- Text on the surface is small at overview scales by design; the list view is the readable linear alternative and the screen-reader path.
- The 768-1100px band was checked in CSS only.
- The engine's tight-timing rule shows one overdue step even for a July start (Dec today); that is correct engine output, drawn honestly.
- Surface tab order passes through about 40-60 nodes. A skip link to the list view and the "/" shortcut mitigate this.
- The SUIT subset (523 KB) is the heaviest asset. Rare syllables outside KS X 1001 fall back to the system font.
