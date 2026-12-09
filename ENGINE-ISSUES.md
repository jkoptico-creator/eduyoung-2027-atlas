# ENGINE-ISSUES — Concept B "Atlas"

`vendor/ey-engine.js` (v2027.1.0) is used unmodified. Issues found while building, each worked around in `js/atlas.js` only.

| # | Where | Issue | Effect if unhandled | Atlas workaround |
|---|---|---|---|---|
| 1 | `higherEdOptions` nursing `pathway.duration.months = [30, 44]` | The lower bound (30) is shorter than direct entry `[36, 36]`, although the pathway is English **plus** the same bachelor. | A spatial comparison (length = duration) would draw "영어 먼저" shorter than "바로 입학", which is false. | `laneSegments()` draws the English part separately (3 to 7 months, from the engine's own "10~30주" wording, dashed = uncertain) followed by the 36-month bachelor. The label says "영어 과정 + 학사 약 36개월 · 학교 확인 필요". |
| 2 | `whatHappensNext(channel)` | Appends `'으로'` to every channel name. | Users see "전화으로", "이메일으로". | `fixJosa()` rewrites to 전화로 / 이메일로 before display. |
| 3 | `josa(word, '으로', '로')` | Treats a final ㄹ as a batchim. | "2027년 7월으로" instead of "7월로". | Own `josa()` wrapper returns 로 when the final consonant is none or ㄹ. |
| 4 | `optionToText('아직 미정' / '아직 모르겠어요')` returns `''` | Sending `''` to `respond()` re-asks the same question. | Endless loop for undecided students (the concept's main audience). | Atlas records the key as skipped (`S.skipped`), answers in its own words ("분야는 천천히 정해도 돼요…") and moves to the next missing item. |
| 5 | Lead text, `cons`, `uncertainties`, `timeline.note` | Contain em dashes (`—`). | Conflicts with the concept's type rules. | `clean()` turns separator dashes into `: ` for display; facts and caveats are unchanged. |
| 6 | `portal().documents[].why` for status `review` = "상담사가 검토 중이에요" | Implies a document was received by an adviser. | Claims-policy risk in a demo. | Displayed as "검토 예정 · 등록 후 상담사가 검토해요". |
| 7 | `portal().messages[0]` = "공유해 주신 여정표 잘 봤어요…" | Implies an adviser read the plan. | Claims-policy risk. | Replaced by "상담사 메시지 예시 (데모) · 실제 서비스에서는 상담사가 여기에 첫 메시지를 남겨요." |
| 8 | `edit(profile, 'english', '7.0')` stores `score: 7` | Integer score. | "IELTS 7" in condition labels. | Conditions format IELTS scores with one decimal. The portal document label still comes from the engine ("영어 성적표(IELTS 7)"); left as is. |
| 9 | `comparison.rows[].earliest = '—'` when no start | Placeholder dash. | Dash in table. | Shown as "해당 없음". |

## Re-check against engine v2027.1.1 (independent reviewer, 2026-12-10)

| # | Status with 2027.1.1 | Note |
|---|---|---|
| 2 | Fixed in engine | `whatHappensNext` now uses `roJosa` (카카오톡으로 / 전화로). Atlas `fixJosa()` is now a harmless no-op; verified 카카오톡으로 is not turned into 카카오톡로. |
| 3 | Fixed in engine (`api.roJosa`) | Atlas's own `josa()` wrapper still used; same output. |
| 4 | Partly fixed | Engine added `skip()` / `isSkipOption()`, but `optionToText('accompany', '아직 고민 중')` still returns `'아직 고민'`. Atlas only caught empty strings, so J2 "아직 고민 중" re-asked the same question forever. **Fixed in `atlas.js` `answer()`** by also checking `E.isSkipOption(opt)`. Atlas still keeps its own `S.skipped` rather than `E.skip()` (skipped keys are not listed in `plan.uncertainties`; acceptable for now). |
| 8 | Fixed in engine | `engLabel` gives "IELTS 7.0"; portal label is now "영어 성적표(IELTS 7.0)". Atlas's own one-decimal formatter does not double-format. |
| tight note | OK | Atlas ignores engine `warn` notes and draws its own from `plan.timeline`; still exactly one warning node, removed when start moves to 2027-07. |

| # | Where | Issue | Effect if unhandled | Atlas workaround |
|---|---|---|---|---|
| 10 | `parseChild` regex `(초|중|고)\s*([1-6])` | Matches the verb ending "…모르겠**고 2**028년" as 고2. | A 231-char question from an IT professional became a secondary-school plan for a "고등학교 2학년" child. | `submitText()` inserts ", " between 초/중/고 and a following 3+ digit number before calling `respond()` (display text unchanged). |
