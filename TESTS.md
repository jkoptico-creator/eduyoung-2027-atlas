# TESTS — Concept B "Atlas"

Run through the real UI with headless Playwright (Chromium), own browser instances:
`node tools/atlas-journeys.js` (helpers in `tools/atlas-lib.js`). Result file: `review/test-results.json`.
Last run: 2026-12-10, **42 / 42 PASS**. Engine "today" = the real date (Dec 2026), so "3월" resolves to March 2027 (about 3 months away, which the engine flags as tight).

Evidence column = screenshot in `review/` (or the PDF). "Observed" is copied from the script's own assertions.

| # | Check | Result | Evidence | Observed |
|---|---|---|---|---|
| 1 | J1.1 parse + asks English | PASS | d-midchat.png | profile={"city":"melbourne","field":"accounting","applicant":"graduate","start":{"year":2027,"month":3},"priorDegree":"business"} satellites=IELTS 5.5/IELTS 6.0/IELTS 6.5/IELTS 7.0 이상/점수 없음 |
| 2 | J1.2 tight-timing warning | PASS | d-midchat.png | tight=true alternatives=2027년 7월, 2028년 2월 warnNodes=1 |
| 3 | J1.3 draft plan: master / grad dip / pathway | PASS | d-midchat.png | pathway:recommended / master:possible / gradcert:alternative |
| 4 | J1.4 answer via satellite node re-routes | PASS | board-d-itinerary.png | top=master:recommended lanes=3 |
| 5 | J1.5 English 7.0 changes the result | PASS | d-j1-english7.png | before=master:recommended / pathway:possible / gradcert:alternative after=master:recommended / gradcert:alternative |
| 6 | J1.6 start 2027-07 removes tight timing | PASS | d-j1-july.png | start=2027년 7월 tight=false overdue prep nodes 4 -> 1, warning note removed |
| 7 | J1.7 drag city pin Melbourne -> Sydney re-routes | PASS | d-j1-citydrag.png | 시드니에서 회계 공부 · 2027년 7월 시작 희망 |
| 8 | J1.8 list view carries the same itinerary | PASS | d-list-j1.png | list sections present |
| 9 | J1.9 save/print before contact details | PASS | print-j1.pdf, d-print-preview.png | print stylesheet rendered with no contact info entered |
| 10 | J1.10 handover: nothing pre-shared | PASS | d-handover.png | 9 items, 0 checked |
| 11 | J1.11 lasso selects nodes to share; preview shows exactly that | PASS | d-handover.png | checked after lasso=5 preview=현재 상황 / 대학 졸업자 / 분야 / 회계 / 도시 / 멜버른 / 시작 희망 시기 / 2027년 7월 / 영어 / IELTS 7 / 여정표(선택지·비교·일정) / 2개 선택지 / 그려진 경로 / 회계 석사(전문회계 석사 계열) |
| 12 | J1.12 demo send: notice + what happens next, nothing transmitted | PASS | d-handover-sent.png | notice shown |
| 13 | J1.13 portal: tasks lit on the surface; one task done | PASS | d-portal.png | lit before=3 after=1 decided=master |
| 14 | J1.14 city/field/applicant/timing carry through to handover and portal | PASS | d-portal.png | portal docs follow applicant=graduate; preview has city+start |
| 15 | E.back/refresh mid-flow keeps the plan | PASS | n/a | mode after back=share, after reload goal=멜버른에서 회계 공부 · 2027년 7월 시작 희망 |
| 16 | E.keyboard pan/zoom/focus order | PASS | n/a | cam {"x":136,"y":239.1818181818182,"s":0.5} -> {"x":416,"y":239.1818181818182,"s":0.675} focus after Tab: cond:applicant |
| 17 | E.no console errors (J1 desktop) | PASS | n/a | none |
| 18 | J2.1 parent parse + asks start timing | PASS | d-j2-1.png | 더 알려 주세요 · F5 자녀가 언제쯤 학교를 시작하면 좋을까요? 호주 학년은 보통 1월 말~2월 초에 시작해요(학교 확인 필요). |
| 19 | J2.2 then asks accompany/homestay | PASS | d-j2-2.png | 더 알려 주세요 · F5 자녀 혼자 지내나요, 부모 한 분이 함께 지내나요? |
| 20 | J2.3 plan: state / independent / living option | PASS | d-j2-plan.png | 공립학교 국제학생 프로그램 / 사립학교(독립·가톨릭 계열) / 홈스테이(학교·기관 배정) |
| 21 | J2.4 accompany edit swaps living option | PASS | d-j2-accompany.png | 공립학교 국제학생 프로그램 / 사립학교(독립·가톨릭 계열) / 부모 동반 거주 |
| 22 | E.no console errors (J2) | PASS | n/a | none |
| 23 | J3.1 asks start | PASS | d-j3-1.png | 더 알려 주세요 · F5 언제쯤 시작하고 싶어요? 대략적인 시기만 알려 주면 그때부터 거꾸로 준비 일정을 잡아 볼게요. |
| 24 | J3.2 plan ranks 영어 먼저 first | PASS | d-j3-plan.png | pathway:recommended / direct:possible / diploma:alternative |
| 25 | J3.3 IELTS 7.0 flips to 바로 입학 (announced) | PASS | d-j3-flip.png | direct:recommended / pathway:possible / diploma:alternative toast=먼저 볼 길이 ‘영어 먼저’에서 ‘바로 입학’으로 바뀌었어요. |
| 26 | E.no console errors (J3) | PASS | n/a | none |
| 27 | E.vague opener asks field with options | PASS | d-vague.png | 하나씩 같이 골라요. 아래 질문 하나만 답해 주세요. |
| 28 | E.undecided answer does not loop | PASS | n/a | 분야는 천천히 정해도 돼요. 위쪽 분야를 둘러보다가 하나를 눌러 보세요. / next ask: 더 알려 주세요 · F5 마음에 둔 도시가 있어요? 없으면 오른쪽 도시들을 둘러보고 골라도 돼요. |
| 29 | E.localStorage cleared -> clean first screen | PASS | n/a | explore state |
| 30 | E.visa/work question routed, never answered | PASS | d-visa.png | route notes=2 qfa=["졸업하고 비자 받을 수 있나요? 알바도 가능해요?"] |
| 31 | E."I want a person now" highlights the fixed adviser control | PASS | d-human.png | adviser control ringed + human note |
| 32 | E.empty input shows inline error | PASS | d-empty.png | 질문을 적거나 주변의 도시·분야를 골라 주세요. |
| 33 | E.rapid repeat sends counted once | PASS | n/a | messages added=2 |
| 34 | E.long Korean question (208 chars) | PASS | d-long.png | profile={"cityCandidates":["melbourne","sydney"],"field":"it","applicant":"professional","start":{"year":2028,"month":2},"budgetConcern":true} ask=더 알려 주세요 · F5 멜버른과 시드니 중에 고민 중이군요. 어느 도시로 먼저 여정표를 만들까요? 나중에 바꿔서 비교할 수 있어요. |
| 35 | E.no console errors (edge) | PASS | n/a | none |
| 36 | M.390 itinerary list-first, no horizontal overflow | PASS | board-m-itinerary.png | scrollWidth=390 |
| 37 | M.tap node -> bottom sheet | PASS | m-sheet.png | sheet visible=true |
| 38 | E.no console errors (mobile) | PASS | n/a | none |
| 39 | M.keyboard-safe composer at 390x500 | PASS | m-chat-keyboard.png | input bottom=490 |
| 40 | M.360 no horizontal overflow | PASS | m360-itinerary.png | scrollWidth=360 |
| 41 | E.200% zoom (720x450 CSS px): map controls + list usable | PASS | d-zoom200-map.png, d-zoom200-list.png | scrollWidth=720 |
| 42 | E.prefers-reduced-motion: same content, no bloom/draw | PASS | d-reduced.png | animating elements=0 |

## Notes on method
- **"One viewport down" on desktop**: Atlas does not scroll. `board-d-scroll.png` shows the equivalent first move: four ArrowDown presses (keyboard pan, about one viewport height at 50%), which brings the time axis region ("시간", NOW to START) to the centre. Mobile `board-m-scroll.png` is a real `scrollBy(innerHeight)` in the list view.
- **Answers via the surface**: J1 English, J2 timing and accompany, J3 timing were answered by clicking the quick-reply **satellite nodes** on the surface, not by typing.
- **Changing inputs**: J1 used the condition node's inspector (English 7.0), the alternative-start node drawn on the axis (2027년 7월), and a mouse drag of the city pin from Melbourne onto Sydney. J3 used the English condition node.
- **Keyboard**: nodes are opened by focusing them (the camera follows focus) and pressing Enter. Arrow keys pan, +/- zoom, 0 fits all.
- **200% zoom** is simulated as a 720x450 CSS-pixel viewport (what a 1440x900 screen shows at 200%).
- **Mobile keyboard**: simulated with a 390x500 viewport; the composer is docked and follows `visualViewport` (`--kb`).
- **Automated a11y pass** (QA subagent, `tools/atlas-a11y-review.js`): no unnamed controls, no duplicate ids, no missing alt, no heading skips, visible focus on every Tab stop. Five material findings were then fixed (see skill-usage.md, accesslint / better-accessibility rows).

## Known limits (not failures)
- The 768-1100px tablet band was only checked by CSS reasoning, not screenshots.
- The bottom-sheet drag-to-dismiss on mobile was implemented (grip, 1:1, velocity) but only exercised manually in code review, not by the script.
