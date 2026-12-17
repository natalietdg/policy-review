# Stickiness and friction audit · Policy review · after commit 07acd2b

Generated 2026-11-17 from the repo at /Users/natalieleong/CascadeProjects/policy-review (read only). Inputs: PERSONA-SCENARIOS.md (49 scenarios, six personas), static/panel/src/main.ts (1519 lines), src/index.js (795), src/proposals.js (344), static/panel/src/panel.css, manifest.yml.

## 0. Evidence and confidence

The demo was **not run** in this pass: the run had no shell tool, so no Playwright script could be executed and no screen was measured. Every click count below is derived from the code path, and where the previous persona round measured the same path on the 6.21.0 build (scratchpad/personas3/cfo/out.json, reader/assertions.json), that number is quoted with its source. Tags on every claim:

| Tag | Meaning |
|---|---|
| [code · high] | Read in the file at the line cited; no interpretation needed |
| [code · medium] | Read in the file; depends on layout or runtime state not measured |
| [demo-prev · medium] | Measured by a persona script on build 6.21.0; the code path is unchanged in 07acd2b, so it is expected to hold, unmeasured |
| [not run] | Cannot be settled without running the demo; the check that would settle it is named |

Screen text is quoted exactly as the code builds it. Where a demo string depends on runtime data (dates, counts), the demo seed in main.ts:115-164 is used.

## 1. Already built in 07acd2b · do not propose again

| Section 00 call | Where it lives | Screen text (exact) |
|---|---|---|
| 1 Approver reminders | `remindApprovers` src/index.js:587-602, `REMIND_AFTER_DAYS = 7` :586, weekly re-send :593; manual `remind` :542-548 once a day; report button main.ts:1442 | Comment: `“<title>” on “<page>” is still waiting for your approval · N days` (index.js:554). Report: `Remind` / `reminded <date>`. Toast: `Reminded Lim Wei and Dana Ong · on the page` |
| 2 Role gates | `unschedule` index.js:491; `audience` :290, `reviewDue` :304 via `canEditPage` :86-93; `audienceLog` append :287; register row main.ts:812 | `Only the proposer or an approver can cancel this publish.` · `Only someone who can edit this page changes Must read.` · rail: `Set by whoever can edit this page` (main.ts:743) · `Priya or an approver can cancel it` (:1120) |
| 3 Usual approvers, replace, delegate | `usualKey` index.js:22, written :265, read :212, prefilled main.ts:1173, note :1250; `replaceApprover` index.js:527-539 + `replaceReviewer` proposals.js:114-120 + picker main.ts:1085; `delegate` index.js:514-524 + proposals.js:108-112 + `reviewerFor` :102-107 + UI main.ts:977-983 | `Usual approvers for this page · change them here` · `Replace Lim` · `Delegate to…` / `Take it back` · `Delegated to Farah Lim · they are told on the page · recorded as theirs, for you` · Approvals sub-line `delegated to Farah Lim` (:1081) |
| 4 Answer path | `answer` index.js:501-511; proposals.js:79-99 (`answer`, `questions`, `openQuestions`); carry on reword :72; UI main.ts:491-511; row text :1078-1079 | Button `Answer`; placeholder `Your answer, in one line`; `Send answer`; row `1 question · 1 open` → `1 question · answered`; sentence line `Priya answered 17 Nov 2026: …` |
| 5 Reword says what carries | `rewordNote` main.ts:108; `creditUsedWordings` proposals.js:39-51; demo path now runs real `revise` (main.ts:521, :1013) | `Use Legal’s wording? 2 approvals go back to waiting · ticks on unchanged sentences stay.` · `Reword · 2 approvals back to waiting` · chip `Looks right · their wording was used` (:474) / `Looks right · your wording was used` (:548) |
| 6 Ticked sentence keeps was and why | panel.css:421 (`opacity: 0.7`), verdict chips still hidden :419 | no copy |
| 7 Since you last read | `sinceLastRead` main.ts:334-339; line :322; viewer line :324; `.since` mark :413 + panel.css:504 | `Since you read version 6 · 1 sentence changed · marked on the page` · `You must read version 7 by 1 May 2027` |
| 8 Phone card scroll, 900px targets | main.ts:411 `scrollIntoView` when `innerWidth <= 900`; panel.css:497-501 | no copy |
| 9 Register for an auditor | `REGISTER_HEAD` 19 columns main.ts:779; account ids in `signed` :784; `proposal`/`revision` columns; must read state :809; `must read changed` rows :812; `downloadRegisterAll` :824-832; `approve` guard index.js:408 | `All pages · 2` · CSV state values `read on time` / `read late` / `not read · overdue` |
| 10 Money summary | `moneyChanges` proposals.js:122-135; `approverSummary` main.ts:598-610, placed above the document :680-681 | Demo (code-derived): `RM 40 → RM 60 (+50%) · RM 90 new · RM 50 new · 1 of 3 approved`; last approver: `… · you are the last approver`; delegate: `you approve for Mei Tan` |
| 11 Why travels | comment index.js:273 `· Why: …`; read-back main.ts:1292, preview :1301 | `Why · Meal prices rose; …` |
| 12 Report inputs | `reportMine` main.ts:84, toggle :1421; `Remind` :1442; calendar `publishCalendar` proposals.js:230-234, table main.ts:1454-1467; CSV :1422-1426 | `Mine · 1` / `Everyone` · `Publishes soon · 2` · `Download CSV` → `waiting-on-someone.csv` · `Nothing is waiting on you.` |

Also landed, from the polish list: every date carries its year (main.ts:97, :99); `andList` on the Publish button (:1123) and popup (:1502); the done-line clears on any screen change (:1513); ack says `Read version 7 · recorded 17 Nov 2026` (:329); demo send calls `refreshPageRow` (:1340); the `?mine` clash names `The allowance is RM 40 per day.` (:216); `stateText` is gone. [code · high]

## 2. Core habit per persona · click-to-value

Counted from the board already open, laptop unless stated. "Clicks" exclude typing.

| Persona | Core habit | Clicks now | Path (file:line) | Source |
|---|---|---|---|---|
| Legal / CFO approver | open board → approve | **2** (1 tick + Approve) in the demo state; N unreviewed + 1 in general; keyboard `y` then 1 click | lands on first unreviewed sentence main.ts:253-263; `Looks right` :555; `Approve this wording` :952 | [code · high]; phone 3 taps incl. one optional strip tap, approve visible after the tick without scrolling (approveY 1293 < scrollY 775 + 844) [demo-prev · medium] |
| Approver from the page comment | comment link → approve | **3 to 5**: link, then the board opens on `last` page or `pagesList[0]` and its first open change, not the one in the comment; a second page or change costs 1-2 more | link = `homeUrl()` index.js:273, :354, :554 (no page or change in the URL); landing choice main.ts:242, :247-248 | [code · high] |
| Proposer | draft → send | **5** (Propose your edits, Next, Next, Next, Send) + 2 typed fields (title, why); approvers and message prefilled | ticks prefilled :1173; usual approvers :1173; message :1173; Send :1354 | [code · high] |
| Proposer, hidden pre-steps | editor → board | edit in the editor, close without publishing, switch tab, **reload the browser tab** (the board never re-reads the draft on focus: no `visibilitychange`/`focus` listener in static/panel/src; `draftStatus` only via `loadSideFacts` :182-192 from `reload` :272) | [code · high] |
| Reader | acknowledge the version | **1** from the byline popup (`I’ve read version 7` :1505); 1 on the board laptop; phone: scroll ~1100px then 1 tap (rail sits under the document, panel.css:274) | [code · high]; phone y 1117 [demo-prev · medium] |
| Auditor | pull the register | **2** (Current, Download CSV) or 2 for all pages | :1386, :837 | [code · high] |
| Page owner | chase a late approver | **2** (Waiting on someone, Remind) | :664, :1442 | [code · high] |
| Page owner | second change on a page | **0 extra** for approvers (prefilled) | :1173 | [code · high] |

## 3. Brief A · habit loop, stored value, re-entry, per persona and state

Loop as built: **Trigger** = a page comment that mentions the person (index.js:273, :354, :390, :413, :509, :522, :537, :554, :578, :626, :663) and a Slack line; **Core action** = tick/approve, send, ack, remind; **Variable reward** = the done line (`Approved · Legal still to go`, `… · ready to publish, effective 1 December 2026`, `Reworded with Legal’s wording · …`, `Read version 7 · recorded …`); **Stored value** = receipts (proposals.js:246-266), acks, sentence acks, audience log, usual approvers, the 19-column register, and the receipts copied onto the page as a content property (index.js:115-127) so it survives uninstall. Zero-spam rule holds: weekly auto reminder (:593), once-a-day manual (:544), Must read twice per due date (:570-573). [code · high]

### 3.1 Proposer (Priya)

**Active.** Diagnosis: `authorId === me` on an open change. Lever: Habit. Triggers exist for every event that is her move: objection (:390), question (:663), all approved (:325 `“<title>” is approved · press Publish on the board`). Gap [code · high]: on the live path a reword from the draft leaves `baseVersion` untouched (`revise` resolver index.js:342-359 calls proposals.js:33-37, which copies `baseVersion`; only `propose` :259 and `rebaseClean` :279-283 set it), so a reworded stale change still reads `Behind the page` and offers `Catch up to version 7`, one press she should not need. The demo path already does the right thing (main.ts:1013).
Proposal P7: in the resolver, when `changes` came from `draftChanges`, return `{ ...reworded, baseVersion: page.version }`. Touch index.js:346-348. Cost: one line.

**Power.** Diagnosis: changes on 3+ pages. Lever: Stored value + Expansion. Usual approvers are per page (index.js:22). Natural limit: the second page, where she retypes the same three names. Proposal P16: a space-level fallback `usual:space:<spaceId>` written beside the page key at :265 and read at :212 when the page has none; step 3 note becomes `Usual approvers for this space · change them here`. Cost: ~8 lines across index.js:212, :265 and main.ts:1249-1250; `spaceId` is on the page read (:49-54 does not return it today; add `spaceId: page.spaceId`). [code · medium: the v2 page JSON carries `spaceId`; verify on a live page.]
Second limit: `Mine` on the report filters by pending approver (main.ts:1418), so a proposer's own changes are not "mine". Proposal P11b: `waitingReport` rows carry `authorId` (proposals.js:224) and `waitsOnMe` also matches `r.authorId === me`. Cost: 2 lines.

**Slipping.** Diagnosis: an objection or an answered question sits on her change for 7+ days. The report blames the approver: `object()` deletes the approval (proposals.js:191-195), so the objector is `pending` (:239) and the row reads `Waiting on Legal` while the ball is with Priya; the weekly reminder then nags Legal (:593). [code · high]
Proposal P4: in `waitingReport`, when `objected.length`, the row's `pending` becomes `[{ name: p.author, role: 'proposer', accountId: p.authorId }]` and `remindProposal` mentions the author with `“<title>” · objection from Legal · 10 days · your move`. Touch proposals.js:215-228, index.js:549-557. Cost: ~10 lines.
Re-entry micro-commitment (all personas) P1: every comment link is `homeUrl()`; the board then opens on `last ?? pagesList[0]` (main.ts:242) and its first open change (:247-248). Add `?page=<id>&change=<proposalId>` to the four links (index.js:273, :354, :537, :554; :578 and :626 take `page` only) and read them in `load()` (main.ts:226-234) and `loadBoard()` (:242, :248). Cost: ~15 lines. This is the one change that cuts the approver's re-entry from 3-5 clicks to 2.

### 3.2 Legal approver (Farah)

**Active.** Lever: Habit (per-sentence verdicts, keys j k y n s :1361-1377). Gap [code · high]: her notes list only once every sentence has a verdict (`done && !clean` main.ts:948), so halfway through a long change she cannot see what she has already said. Proposal P13: drop `done &&`. Cost: one token.
Gap [code · high]: with an objection standing, the actions row is `Withdraw my objection` + the approve button, whose label is `Object with my notes` whenever `done && !clean` (:952, :973), so a second press re-posts. Proposal P14: when `myObjection`, append the approve button only if `clean`. Cost: one line.

**Power.** Lever: Stored value (the register row that carries the wording she signed, main.ts:797). Verbatim acceptance now credits her tick (proposals.js:39-51). Remaining gap: the earlier-wording fold shows text, not a diff (main.ts:1088-1092). Proposal P20: render each signed sentence through `readableDiff` (:366) against the current sentence at the same index. Cost: ~5 lines. Medium value; research says lawyers re-run their own compare anyway (section 03, Farah, row 2).

**Slipping.** Diagnosis: approved revision 1, reworded, no re-approval for 7 days. The weekly reminder fires (:593) and says `… is still waiting for your approval · 9 days` (:554), which hides that the backend kept her ticks: she may have one sentence left, not two. Micro-commitment P5: compute `reviewProgress(p, r.accountId).unreviewed` per pending reviewer in `remindProposal` and write `“<title>” · 1 sentence left for you · 9 days`. Touch index.js:549-557 (import `reviewProgress`, already exported). Cost: ~3 lines. The 80% effort cut the brief asks for is real here: `carryVerdicts` already did the work (proposals.js:62-77); the message just does not say so.

### 3.3 CFO on a phone (Marcus)

**Active.** Lever: Habit. The summary line (`RM 40 → RM 60 (+50%) · RM 90 new · RM 50 new · 1 of 3 approved`, main.ts:603-609) sits between the strip and the document (:678-682) [code · high]; whether it is in view after `landOnFirstSentence` centres the first unreviewed sentence (:262) is [not run · check: `getBoundingClientRect` of `.summary-line` at 390×844 after load]. The approve button is in the rail, under the whole document on one column (panel.css:274). On the previous build the button was in view after the last tick without a scroll (approveY 1293, scrollY 775, innerHeight 844) [demo-prev · medium], but that holds only for a two-sentence change; a five-sentence change pushes it off.
Proposal P3: in `set()` after a verdict lands (main.ts:541-543), when `allOk(fresh, mineId)` and `window.innerWidth <= 900`, scroll `.rail-block.review` into view, the same move the record card makes at :411. Cost: one line. Micro-copy: none; the button already says `Approve this wording`.

**Power.** Lever: Stored value + Expansion. `Mine · N` exists (:1421) but defaults to everyone (:84). Proposal P11: `reportMine` starts true when `report.some(waitsOnMe)`. Cost: one line at :1419 or in `loadBoard` :239.
Next best action at the moment of reward: after `Approved · Legal still to go` (:958) nothing points at the other change waiting on him on another page. Proposal P12: if `report.filter(waitsOnMe)` has another row, append a link `Next for you · “Count public holidays in leave”` to the done line. Touch main.ts:957-958 (the done line is a `<p>`; make it accept a node). Cost: ~6 lines. [code · medium: `report` is loaded on the board (:239) but not in the popup.]

**Slipping.** Diagnosis: 10 days silent. Built: day-7 weekly mention (:586-602), owner's `Remind` once a day (:544), reminder goes to the delegate when one is set (:552). Gap [code · high]: delegation is per change (`proposal.delegates`, proposals.js:17, :108-112) and has no end date, so two weeks away with three changes still to arrive cannot be delegated ahead; research row 8 (Stampli) calls open-ended delegation the failure and row 6 (JSDCLOUD-7867, 255 votes) the most-voted ask. Proposal P10: a per-person key `delegate:<accountId>` = `{ accountId, name, until }` consulted by `reviewerFor` (proposals.js:102-107 takes a lookup) and written from the YOUR APPROVAL block with a date; Approvals sub-line `delegated to Farah Lim · until 30 Nov 2026`. Touch proposals.js:102-112, index.js:514-524 (+ a read in `page` :212), main.ts:977-983. Cost: ~40 lines; the register already prints `by <name> for <name>` (:797). Copy stays `Delegate to…` (verb + object) plus a date input labelled `Until`.

### 3.4 Reader (Sam)

**Active.** Lever: Habit, twice a year. The one-click ack from the popup (:1505) is the right micro-commitment. The since-line (:322) and the `.since` marks (:413) are on the board only; the popup, where the ack button is, says `Version 7 · approved by Legal (Lim Wei), CFO (Mei Tan) · effective 1 October 2026` and nothing about what moved since v6 [code · high]. Research (section 03, Sam, rows 1-3) names "sign without knowing what changed" as the top complaint.
Proposal P6: in `popupView`, after `inForce`, `const since = sinceLastRead(); if (since) … el('p', 'small', \`Since version ${since.version} · ${changeCount(since.receipts.length)} changed\`)`. Touch main.ts:1494-1508. Cost: 2 lines. Copy: `Since version 6 · 1 sentence changed` (6 words, label + state).
On the phone board the viewer's line `You must read version 7 by 1 May 2027` (:324) is in the rail under the document. Proposal P22: when `boardMode.kind === 'read'`, also print it in `topBar` right (:1402-1407). Cost: ~3 lines.

**Power.** A reader who asks (`Ask about this sentence`, :650, index.js:671-682). The question is a comment with no answer path on the card; low priority, the proposer's answer path (call 4) is for approvers only. No proposal; say so.

**Slipping.** Diagnosis: on Must read, past the due date. Built: mentions three days before and on the day (:570-578) with `press “I've read version 7” on this page`, which lands on the popup's one click. Gap [code · high]: the `due` stage fires once; after it, silence (research H13/H14 expects escalation). Proposal P8: a third stage `overdue` at `daysLeft <= -7` that mentions the unread and the person who set the date; `review` stores `by` as a display name only (index.js:306), so add `byId: me.accountId` there. Copy: `“Expense policy” · 3 still to read · overdue`. Touch index.js:306, :570-579. Cost: ~6 lines.

### 3.5 Auditor (Grace)

**Active.** Lever: Stored value; the register is the switching cost (19 columns :779, ids :784, `All pages · N` :837). Friction: the toast `Downloaded Expense-policy-audit-register.csv · 23 rows` (:820) says nothing of what kinds of rows. Proposal P18b: count by `type` and say `23 rows · 8 approvals · 4 must read`. Touch main.ts:816-820. Cost: ~3 lines. Low priority.

**Power.** Cross-page exists. No date range [code · high: `exportBlock` :833-839 has two buttons, no inputs]. Proposal P18: two date inputs filtering rows on column 17 (`at`). Cost: ~10 lines.

**Slipping.** Audit is seasonal; nothing should pull her back, and nothing does. No proposal. The owner is the one who re-enters (P8, P9).

### 3.6 Page owner (Dana)

**Active.** Lever: Stored value (Must read list, due date, usual approvers, the append-only audience log :287). Gap [code · high]: the board lists pages from `proposals:` keys only (index.js:192), so a page with a Must read list and no change is not on the board and "who still has to read, across 12 pages" has no screen (persona owner S5, S8). The hourly job already keeps `audiencePages` (:283-284).
Proposal P9: `pages` unions `AUDIENCE_PAGES` into `pagesList` with `open: 0` and a `toRead: notRead.length` computed from acks; the left row prints `3 of 12 still to read · by 1 May 2027`. Touch index.js:191-205, main.ts:658-663. Cost: ~15 lines.

**Power.** Twelve pages. Remind, Mine, calendar, CSV are built. Not built: group add (`Add a person by name` :744; `audience` stores `[{ accountId, name }]` :291) [code · high]. Proposal P17: `Add a group` that expands a Confluence group to members at save time so the per-person record stays. Touch main.ts:744-760, index.js:288-300 (+ one group-members read). Cost: ~30 lines plus the `read:group:confluence` scope check in manifest.yml [not verified].

**Slipping.** Diagnosis: set a due date, then nothing. When the date passes the reminders go to the unread (:578) and the Slack line to the channel (:579); the owner is never mentioned [code · high]. Covered by P8 (the overdue stage mentions `review.byId`).

## 4. Brief B · friction audit per flow

### 4.1 Propose (4 steps)

**Click-to-value:** 5 clicks + 2 typed fields from the board with a draft [code · high]; 9 clicks, two tab switches and one hidden browser reload from a page byline for a first-timer (popup → `Open the board` :1498 → `Edit the page` :1406 → editor → close without publishing → back → reload → `Propose your edits` :1405 → Next ×3 → Send). Target under the brief: 2-3 from the board.
**Cognitive load:** step 1 copy `No unpublished edits yet · Edit the page, Close without publishing, come back` (:1226) is a mechanism explanation (rule breach) and the only place the way in is written. Step 2 placeholder `e.g. backlash: fee capped, self-reported` (:1227) is from another product's example set; a proposer on an expense page will not parse it. The read-back (:1283-1323) is good: one title, one line, conflicts and missing roles said before Send.
**Momentum:** the form survives reload (:1161-1165) and the topbar says `Continue your change · 2 sentences` (:1405). Breaks: (1) no draft re-read on tab focus (grep for `visibilitychange`/`focus`/`pageshow` in static/panel/src: none) [code · high]; (2) after Send on live, `reload()` then `boardMode` = the new change (:1343-1344), fine.
**Seamless fixes:** P2 add `document.addEventListener('visibilitychange', …)` that calls `loadSideFacts()` + `render()` when the board tab becomes visible and `boardMode.kind === 'read'` (main.ts, beside the keydown listener :1361). Cost: ~4 lines. P15 land on step 2 with step 1 folded as `✓ Changes · 2 sentences · Edit` (the fold exists :1330): `step: 2, reached: 2` at :1173 when the draft has changes. Cost: one line; cuts 5 → 4. P19a replace :1226 with `No unpublished edits yet` and a `Edit the page` button (reuse :1406). P19b step 2 Why placeholder → `e.g. meal prices rose`.
**Stickiness multiplier:** usual approvers (built). After Send the done line `Sent to Legal and CFO · they are told on the page` (:1340, :1345) is the reward; nothing more needed.

### 4.2 Review and approve

**Click-to-value:** 2 on laptop in the demo state, N+1 in general; phone 2 taps plus a scroll when the change has more than two sentences [code · high; 390px numbers demo-prev · medium]. From the comment: +1 to +3 (P1).
**Cognitive load:** the summary line carries the money and the "last approver" fact (built). Verdict chips of other approvers are hidden once the viewer ticks (panel.css:419) while `was:`/`Why` stay at 70% (:421), which is the fold asked for. The keyboard hint is a `title` tooltip (:965), invisible on touch; acceptable.
**Momentum:** `Change` clears a tick and, if approved, revokes with `Your approval is taken back · tick every sentence to approve again` (:543). Error recovery gaps: `Object with my notes` stays pressable while an objection stands (:952, :973) [code · high]; no undo on `Approve` other than `Change` on a sentence (acceptable, the toast says so).
**Seamless fixes:** P3 (scroll the review block into view on the last tick, one column), P13 (notes listed as they land, :948), P14 (hide re-object, :973).
**Stickiness multiplier:** P12 `Next for you · “…”` on the done line; P5 the reminder that says how many sentences are left.

### 4.3 Current tab and read receipt

**Click-to-value:** 1 from the popup; 1 on the board laptop; scroll + 1 on the phone [code · high; phone y demo-prev · medium].
**Cognitive load:** for a reader the rail order is receipts, Jira decisions, Must read (full owner list, controls hidden when `canEdit === false` :743), Audit register, Slack pairing (folded :881). The viewer's own lines come first in the receipts box (:321-325): right order. The popup lacks the since-line (P6).
**Momentum:** the ack says `Read version 7 · recorded 17 Nov 2026` (:329) and the Must read block flips the same render (:739). No undo on ack (index.js:319 overwrites); not needed.
**Seamless fixes:** P6 (popup since-line), P22 (phone warn line in the topbar).
**Stickiness multiplier:** the `.since` marks lead to the sentence card and `I’ve read this sentence` (:635), a second micro-commitment that writes a `read sentence` register row (:789). Built; keep.

### 4.4 Report

**Click-to-value:** 1 to open, 1 per Remind, 1 for Mine, 1 for CSV [code · high].
**Cognitive load:** two tables and a footer `Late after seven days without an answer · the app reminds late approvers on the page weekly.` (:1451): 15 words and a mechanism explanation (rule breach). Rows blame the approver when an objection makes it the proposer's turn (P4).
**Momentum:** a row click opens the change on its page (:1428) on live; the demo stays on Expense policy (`if (!demo())`). `Mine` resets on every board load (:84).
**Seamless fixes:** P11 (Mine on by default when rows wait on the viewer), P4, P19c footer → `Late after seven days · reminded weekly` (6 words).
**Stickiness multiplier:** `Publishes soon · N` (built) is the owner's calendar; `Download CSV` includes it (:1424). Nothing more.

### 4.5 First run (empty board, no pages with changes)

**Click-to-value:** from the global board link with no proposals anywhere: the screen is `Pages with changes` · `No changes yet` (:665) and two empty columns (:668). No button, no link, no page. The `seedSample` resolver (index.js:702-712) is never called from the panel (grep: no match) and needs a `spaceId` the global board does not have. [code · high] From a page byline the first run works: popup → `Open the board` → `This page` placeholder row (:241) → `Edit the page`.
**Cognitive load:** zero instruction on the empty board means zero way in, which fails the brief's zero-instruction test from the other side.
**Momentum:** none to lose.
**Seamless fix:** P21 empty state copy `No changes yet · start from a page byline` (8 words; the one line that is an instruction, because the byline is the only entry) at :665, and P2 (draft re-read on focus) so the editor round trip does not need a reload. A seed button would need a space picker; not proposed.
**Stickiness multiplier:** the first Send writes `usual:<pageId>` (:265), so the second change on that page is already cheaper. Built.

## 5. Ranked proposals

Ranked by expected effect on re-entry and depth per line of code. Every item is a proposal; nothing here is done.

| # | Proposal | Touches | Cost | Confidence | Source |
|---|---|---|---|---|---|
| P1 | Comment links carry `?page=&change=`; the board opens on that change | index.js:273, :354, :537, :554, :578, :626; main.ts:226-234, :242, :247-248 | ~15 lines | high | code |
| P2 | Board re-reads the draft when its tab regains focus | main.ts near :1361 (`visibilitychange` → `loadSideFacts`) | ~4 lines | high | code |
| P3 | Last tick scrolls the approve block into view on one column | main.ts:541-543 | 1 line | high | code + demo-prev |
| P4 | Report and reminder attribute an objection wait to the proposer | proposals.js:215-228; index.js:549-557 | ~10 lines | high | code |
| P5 | Reminder says sentences left for that reviewer | index.js:549-557 | ~3 lines | high | code |
| P6 | Popup shows `Since version 6 · 1 sentence changed` | main.ts:1494-1508 | 2 lines | high | code |
| P7 | Live reword from the draft sets `baseVersion` | index.js:346-348 | 1 line | high | code |
| P8 | Must read `overdue` stage mentions the owner; `review.byId` stored | index.js:306, :570-579 | ~6 lines | high | code |
| P9 | Board lists Must read pages with no change, with `N of M still to read` | index.js:191-205; main.ts:658-663 | ~15 lines | high | code |
| P10 | Per-person delegation with `Until` date | proposals.js:102-112; index.js:514-524, :212; main.ts:977-983 | ~40 lines | high on the gap, medium on the shape | code + research |
| P11 | `Mine` on by default when rows wait on the viewer; proposer's own changes count as mine | main.ts:84, :1418-1419; proposals.js:224 | 3 lines | high | code |
| P12 | `Next for you · “…”` on the approve done line | main.ts:957-958 | ~6 lines | medium | code |
| P13 | Approver's notes listed as they land | main.ts:948 | 1 token | high | code |
| P14 | Hide `Object with my notes` while an objection stands | main.ts:973 | 1 line | high | code |
| P15 | Propose lands on step 2 with step 1 folded (5 → 4 clicks) | main.ts:1173 | 1 line | high; a product decision | code |
| P16 | Space-level usual approvers fallback | index.js:49-54, :212, :265; main.ts:1249-1250 | ~8 lines | medium | code |
| P17 | `Add a group` on Must read, expanded to people at save | main.ts:744-760; index.js:288-300; manifest scope | ~30 lines | medium | code + research H13 |
| P18 | Register date range; toast counts by row type | main.ts:816-820, :833-839 | ~13 lines | high | code |
| P19 | Copy-rule breaches (section 6) | listed below | 11 one-line edits | high | code |
| P20 | Earlier-wording fold shows the diff | main.ts:1088-1092 | ~5 lines | high | code |
| P21 | Empty board gets one way-in line | main.ts:665-668 | 2 lines | high | code |
| P22 | Phone: `You must read version 7 by …` in the topbar on Current | main.ts:1402-1407 | ~3 lines | medium | code |

## 6. House copy rules · breaches found in current text and in the proposals

Rules: a block is a label and a state; no mechanism explanations; at most 8 words unless the text is the thing itself; buttons are verb + object; never merge, revision, rebase; "policy" only in the app name; no em dashes.

Breaches in the shipped text [code · high]:

| Where | Text | Breach | Proposed |
|---|---|---|---|
| main.ts:523 | `Reworded with Legal’s wording · revision 3 · Legal’s tick stays · approvers asked again` | "revision"; 12 words | `Reworded with Legal’s wording · their tick stays` |
| main.ts:1015 | `Reworded · revision 3 · approvers asked again · ticks on unchanged sentences stay` | "revision"; 11 words | `Reworded · unchanged ticks stay · approvers asked again` |
| main.ts:1048 | `Dropped the sentence · revision 3 · approvers asked again` | "revision" | `Dropped the sentence · approvers asked again` |
| main.ts:624 | `… · revision 2.` on the sentence card | "revision" | drop the suffix (the register keeps it) |
| main.ts:1090 | `Revision 1 · approved 11 Nov 2026` | "revision" | `Earlier wording · approved 11 Nov 2026` |
| main.ts:779, :797 | CSV header `revision`; why cell `revision 1 (earlier wording)` | "revision" in a literal column; judgment call: the register is the thing itself | header `wording`; cell `wording 1 (earlier)` |
| main.ts:786, :788 | CSV `on merge` | "merge" | `on publish` (matches `longDate` :99) |
| main.ts:1226 | `No unpublished edits yet · Edit the page, Close without publishing, come back` | mechanism; 12 words | `No unpublished edits yet` + button `Edit the page` |
| main.ts:1451 | `Late after seven days without an answer · the app reminds late approvers on the page weekly.` | mechanism; 15 words | `Late after seven days · reminded weekly` |
| main.ts:981 | `Delegated to Farah Lim · they are told on the page · recorded as theirs, for you` | mechanism; 14 words | `Delegated to Farah Lim · told on the page` |
| index.js:522 | `… asks you to approve “<title>” in their place · it is recorded as yours, for them` | mechanism (comment text; the thing itself, borderline) | `… asks you to approve “<title>” in their place` |

No em dashes found in any screen string; "policy" appears only inside `Policy review`. Every micro-copy proposed above is ≤8 words, label + state, buttons verb + object (`Add a group`, `Edit the page`, `Delegate to…`), and uses none of merge, revision, rebase.

## 7. What a demo run would settle

Not run in this pass. The checks that would close the [not run] and [demo-prev] items, in order of value:

1. `?demo` at 390×844: after load, `getBoundingClientRect()` of `.summary-line` and `#change-1` (is the money line in view on landing?).
2. Same viewport: tap `#change-1 .verdict-ok`, then measure `.rail-block.review .button.primary` top vs `scrollY + innerHeight` (does P3 matter on the two-sentence demo, or only on longer changes?).
3. `?demo&report`: text of the `Mine · N` button and the row count after toggling; the `Remind` → `reminded <date>` swap.
4. `?demo&current` and `?demo&view=popup`: confirm the since-line is absent from the popup and present on the board as `Since you read version 6 · 1 sentence changed · marked on the page` (seed: Dana last read v6, main.ts:148; receipt v7 on a sentence still on the page :156).
5. `?demo&propose=1`: the step-1 line at :1226 with a draft present should read `2 unpublished changes · marked on the page`.
