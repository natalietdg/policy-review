# Persona fixes · Policy review

Built from the power-user runs of 2026-11-17: round one with five personas (proposer, Legal approver, CFO, employee reader, compliance auditor), round two with six (page owner added) against the fixed build. Sections 01 and 02 are round one; 04 and 05 are round two. Statuses: `[x]` done and verified · `[~]` partial, gap named · `[ ]` not started · `[n/a]` out of scope.

## 00. Your to-do (human actions)

The things only Natalie can do: the live smoke needs her screen, the merge is her call, and two product questions came out of the runs.

**Smoke and merge:**
- [ ] Say "Go now" so the dev site smoke can run (`SMOKE.md` lines 1-46, about eight minutes).
  _What this is: every Forge deploy is checked on the real site before it counts. → Deploy 6.21.0 (round two) is live but not yet smoked; nothing from either batch is proven in Forge until this runs._
- [ ] Merge PR #1 (`approver-first` → `master`) once the smoke passes.
  _What this is: the branch holding the approver-first work and these fixes. → Open at https://github.com/natalietdg/policy-review/pull/1; merge is her call after the smoke._

**Product calls from the runs:**
- [x] Decide whether a page keeps a default approver list the propose form pre-fills.
  _Built in round three as usual approvers per page, 2026-11-17._
  _What this is: today every change names its approvers from scratch; the CFO and reader personas asked "who decides this, and why these people". → Not built; the Approvals block now says "named by <proposer>", which answers who picked them but not whether they are the right ones._
- [ ] Decide whether a reader's question needs an answer tracked (a thread), or a page comment is enough.
  _What this is: "Ask about this sentence" posts a comment mentioning the proposer and stops there. → Built as a comment; a tracked answer would be a new store._
- [ ] Decide whether a ticked sentence keeps showing the old wording and the other approvers' verdicts, or folds to one line as now.
  _What this is: Legal wanted to re-read what they signed against without un-ticking. → Not changed; the fold was a deliberate earlier call (2026-11-17)._
- [ ] Decide whether a person's role is remembered across changes (Lim is always Legal) or stays per change.
  _What this is: the page owner sent the AI draft "waiting on Lim Wei, Mei Tan" because the roles were blank. → Step 4 warns; nothing is remembered._
- [ ] Decide whether Must read controls (add, remove, date) show to every reader or to owners only.
  _What this is: a sales rep can remove himself from the list today. → Not changed; needs a notion of page owner the app does not have yet._
- [ ] Decide which actions deserve an undo rather than a confirm step.
  _What this is: round two added confirm steps (Drop, Cancel publish) and confirmation lines everywhere. → Undo is not built anywhere._

## 01. Table 1 · what more than one persona found

The shared findings, each mapped to the fix that answers it and how that fix was checked.

- [x] No confirmation after Approve, Send, Reword, Use wording (proposer, Legal, CFO).
  _What this is: every action finished silently, so people pressed twice or left unsure. → Answered by fix 1: a green line at the top of the rail says what just happened. Verified by a headless run: after Approve the line reads "Approved · Legal still to go"._
- [x] Destructive clicks unconfirmed: Reword clears approvals, Use wording resets all (proposer, Legal).
  _What this is: one click wiped other people's approvals with no warning. → Answered by fix 1: both ask once ("Yes, reword" / "Keep as is") and say how many approvals go. Verified by reading the rendered rail (`policy-fix-proposer.png` shows the button; the confirm row opens on press)._
- [x] "EARLIER WORDING" reads as a link and does nothing (CFO, auditor, Legal).
  _What this is: an approver who signed an older revision shows an amber lozenge that invited a click and ignored it. → Answered by fix 7: the lozenge is a button that unfolds the sentences at that revision. Verified in `policy-fix-approver.png` (Revision 1 wording under Lim Wei)._
- [x] Nobody can ask a question without approver rights (reader, proposer).
  _What this is: a reader bound by the page had no way to ask about a sentence short of proposing a change. → Answered by fix 5: "Ask about this sentence" on the record card. Verified in `policy-fix-current.png` (form open); the resolver posts a page comment._
- [x] Per-approver wait days missing on the Approvals block (CFO, proposer).
  _What this is: the report had days, the rail did not. → Answered by fix 7: pending rows read "waiting N days" from sent-or-reworded. Verified in both rail renders ("waiting 4 days")._
- [x] Sentence read count and version read count disagree with no stated link (reader, Legal).
  _What this is: "Read by 2 of 4" on a sentence next to "Read by 1" on the version looked like a bug; they count different things. → Each counter now names what it counts: "Read this wording: 2 of 4" and "Read version 7: 1". Verified in `policy-fix-current.png`._
- [x] Who is Priya / "Legal and CFO decide" unexplained (CFO, reader).
  _What this is: roles without names and a first name without a role. → The proposer's block now reads "Legal (Lim Wei) and CFO (Mei Tan) decide" and the Approvals label says "named by <proposer>". Verified in `policy-fix-proposer.png`._
- [n/a] Directory finds only Lim; identity contradictions on `?mine` (proposer).
  _What this is: the demo's two-person directory and the demo switch that makes the viewer the proposer. → Demo-only; the live `users` resolver searches the real directory. Not a product change._

## 02. Table 2 · the eight fixes

What was built, in rank order, with the file each lives in and the check that proved it. All eight are built; none is smoked on the dev site yet (section 03).

- [x] 1 · Confirm line after every send and approve; one confirm step before Reword and Use wording.
  _What this is: a `said` state keyed to the screen it happened on, drawn as `.done-line` at the top of the rail; Reword and Use wording open a yes/no row like Withdraw already did. → `static/panel/src/main.ts` (`say`, `doneLine`, `rewordConfirm`). Verified headless: "Approved · Legal still to go", "Your approval is taken back · tick every sentence to approve again". Typecheck clean._
- [x] 2 · Phone layout: one column under 720px, left list static, no first-paint overflow.
  _What this is: a media query that drops the three-column grid, un-sticks the list and the rail, and caps every child at the screen width. → `static/panel/src/panel.css` (last block). Verified headless at 390px: `scrollWidth 390 / innerWidth 390`; render `policy-fix-phone.png`._
- [x] 3 · "Change" calls the backend; a verdict change after approving revokes the approval; a question survives a tick.
  _What this is: the Change link used to edit memory only (`main.ts:447`), so a reload brought the tick back. → `review()` in `src/proposals.js` accepts `clear`, carries an earlier question onto the new verdict, and drops the approval when the sentences stop being all ticked; the resolver tells the channel. Verified by 4 new unit tests (58 pass) and the headless run above._
- [x] 4 · "Send to Priya" → "Object with my notes", with the notes shown before the click.
  _What this is: the button filed a formal objection under a label that read like a message. → The notes list as rows above the button; the button says what it does; after, "Sent to Priya · N notes · posted on the page". `main.ts` approvalBlock. Verified by reading the code path; the state needs a no or a suggestion on every sentence, which the demo viewer (HR) does not have, so no render._
- [x] 5 · "Ask about this sentence" for any reader on the record card, posted as a page comment.
  _What this is: a textarea on the record card and a new `askSentence` resolver that mentions the proposer when the receipt names one. → `src/index.js` (`askSentence`), `main.ts` receiptCard. Verified in render (form) and by reading the resolver; the comment itself is a Forge call, smoke line 28._
- [x] 6 · Version receipt at the top of Current, and `version`, `approval`, `objection`, `suggestion` rows in the CSV.
  _What this is: the in-force box now carries the change, the approvers with roles and dates (and "from Slack"), and the effective date; the register exports every approval with its origin, every objection and every suggested wording. → `main.ts` readReceipts, downloadRegister; `receiptsFor` and `inForce` in `proposals.js` carry `via`. Verified in `policy-fix-current.png` and by a unit test on `via`._
- [x] 7 · Wait days per pending approver; "EARLIER WORDING" opens the wording they signed.
  _What this is: `revise()` now keeps a `history` of each revision's sentences, `wordingAt()` reads it back, `waitingDays()` counts from sent-or-reworded. → `proposals.js`, `main.ts` approvalsBlock. Verified by unit tests and `policy-fix-approver.png`. Changes reworded before this build have no history; the fold then says "That wording was not kept."_
- [x] 8 · "No approval on record" → "Written before tracking · version N"; conflict and missing role shown at step 4 before Send.
  _What this is: the read-back now runs `clashesFor` on the ticked sentences against open changes and lists approvers without a role, with a way back to step 3. → `main.ts` receiptCard, reviewStep. Verified in `policy-fix-propose-4.png` (the demo draft conflicts with the open change on the allowance sentence)._

## 04. Round two · what six personas found on the fixed build

Every round-one fix was re-verified on screen; these are the new findings, each mapped to the round-two fix that answers it.

- [x] AI draft listed under Past as "withdrawn" while also shown as a live draft (reader, auditor, proposer).
  _What this is: the Past fold took everything not open, which included held drafts, and labelled anything unmerged "withdrawn". → Fix 1. Verified headless: zero Past folds on the demo, one AI DRAFT row._
- [x] No confirmation for catch up, keep, drop, withdraw, cancel publish, Must read edits, CSV (proposer, owner).
  _What this is: half the actions said nothing. → Fix 2. Verified headless: lines read after cancel ("Publish cancelled · approvals stand · press Publish when ready"), publish, Must read add, CSV ("Downloaded … · 24 rows")._
- [x] Confirmation line lands above the fold when the rail is tall (proposer).
  _What this is: the line sat at the top of a tall rail. → Fix 3: a fixed toast. Verified headless: viewport y 10 after a reword with the page scrolled 400px._
- [x] Phone: strip stops sticking under 720px; 720 to 900 band keeps the list sticky; tap targets under 24px (CFO).
  _What this is: `overflow-x: hidden` made body the sticky container; the 900px rule only collapsed columns and a later sticky rule won. → Fix 4. Verified headless: strip top 0 while scrolled at 390, list static at 844x390, targets 32px._
- [x] A suggested wording with a semicolon splits into two notes (Legal).
  _What this is: the rail split the objection string on "; ". → Fix 5: notes carried as a list. Unit test and headless: one SENTENCE 2 row for "Receipt needed; card line is not enough."._
- [x] Left-list counts and the report go stale after every action (owner).
  _What this is: the list loaded once at board load. → Fix 6: recomputed from the page after each action; scheduled changes no longer count as open (backend aligned). Verified headless: "2 open · 1 queued" after cancelling a publish._
- [x] "Written before tracking" on a proposed sentence and on headings; ask form follows you (reader, auditor).
  _What this is: the record card fell through to the no-receipt label whatever the tab. → Fix 7. Verified headless: "Proposed in … · not in force · effective December 1 if approved"; 3 headings not clickable; ask form closes on pick._
- [x] "waiting 0 days" on a fresh send and on a withdrawn change; counts from the reword, not the send (auditor, proposer, CFO).
  _What this is: one number from the wrong anchor. → Fix 8. Verified headless: "waiting 6 days · reworded 4 days ago"; no line on closed or scheduled changes._
- [x] Versions published outside the process, withdrawn changes, sentence reads and the version's publisher missing from the CSV (auditor).
  _What this is: the register had no state and no outside rows. → Fix 9: 17 columns with `at` and `state`, `outside`, `withdrawn`, `read sentence` rows, publisher on the version row, signed wording on approval rows. Verified: 24 rows on the demo; outside and withdrawn rows need live data (smoke 43)._
- [x] No year on dates; a past effective date accepted silently (auditor, proposer).
  _What this is: `when()` and `longDate()` printed day and month only. → Fix 10. Verified headless: "February 1, 2027"; "January 1, 2020 is past · it publishes as soon as everyone approves" at step 3._
- [x] A question drops off the Approvals row once you approve (Legal).
  _→ Fix 11. Verified headless: "Nov 17 · 1 question open" on the approved row._
- [x] The propose form is lost on reload (proposer).
  _What this is: compose state lived in memory. → Fix 12: saved to sessionStorage per page on every edit; Current shows "Continue your change". Verified headless: title restored after a navigation away and back._
- [x] Objection with an empty reason goes through in the demo (Legal, proposer).
  _What this is: the backend refused it, the panel did not. → Object button disabled until a reason is typed; the local path refuses with the backend's words; "Not this" and "Ask" Send buttons likewise. Verified headless: disabled true._
- [x] Approving silently withdraws your own objection (Legal).
  _→ Part of fix 2: the line reads "Approved · your objection is withdrawn · …". Code path read; demo viewer has no objection on load._

## 05. Round two · the thirteen fixes, where they live

- [x] 1 Past fold · `main.ts` topBar, `past = merged || withdrawn`.
- [x] 2 Confirmation lines and confirm steps · `main.ts` changeBlock, conflictBlock, merge block, audienceBlock, downloadRegister.
- [x] 3 Toast · `panel.css` `.done-line { position: fixed }`, `main.ts` doneLine with click-to-dismiss.
- [x] 4 Phone · `panel.css` 900px and 720px blocks, `overflow-x: clip`, 32px targets, title wraps.
- [x] 5 Notes list · `proposals.js` `objectionNotes`, `main.ts` approvalBlock.
- [x] 6 List refresh · `main.ts` `refreshPageRow()` after every reload and demo action; `index.js` pages open count excludes queued.
- [x] 7 Record card · `main.ts` receiptCard (proposed), docView (headings, askOpen reset).
- [x] 8 Wait line · `main.ts` approvalsBlock `daysSince(createdAt)` and `revisedAt`.
- [x] 9 CSV · `main.ts` downloadRegister.
- [x] 10 Dates · `main.ts` `yearOf`, whenWhoStep `checkDate`, reviewStep.
- [x] 11 Questions on approved row · `main.ts` approvalsBlock sub.
- [x] 12 Form survives reload · `main.ts` `savedCompose`, `saveCompose`, `forgetCompose`.
- [x] 13 Empty objection refused · `main.ts` approvalBlock object form, sentenceReview send button.

## 06. Round three · what six personas found after research, and the twelve calls built

Each persona researched its own kind of user on the web, re-tested 6.21.0 and wrote scenarios (PERSONA-SCENARIOS.md). Every prior fix held. These are the twelve calls Natalie chose to build, all in commit 07acd2b, deployed as 6.22.0, not yet smoked (SMOKE.md 47 to 60).

- [x] 1 Late approvers reminded (proposer, CFO, owner).
  _What this is: the hourly job reminded Must read lists only. → `remindApprovers()` in `src/index.js` mentions the pending approvers on the page after seven days, once a week; a "Remind" link on the report does it by hand, once a day. Verified headless: toast "Reminded Lim Wei and Dana Ong · on the page", row "reminded Nov 17, 2026". Live comment: smoke 47, 48._
- [x] 2 Cancel publish and Must read gated, with a log (reader, proposer, auditor, owner).
  _What this is: any viewer could cancel a publish or edit Must read, untraced. → `unschedule` needs the proposer or an approver; `audience` and `reviewDue` need page edit rights (Confluence's own operations check); every edit is appended to `audienceLog:` and exported as "must read changed" rows; a cancel is kept on the change as "publish cancelled". Verified headless: 2 log rows in the CSV; cancel offered to an approver. Non-editor view: smoke 49, 50._
- [x] 3 Usual approvers, replace, delegate (owner, CFO).
  _What this is: approvers were typed from scratch, a departed one could not be swapped, nobody could stand in. → the last change's approvers are stored per page and prefill step 3; "Replace <name>" on a pending row (proposer or page editor); "Delegate to…" in YOUR APPROVAL, the delegate reviews under the reviewer's slot and the approval reads "by X for Y". Verified headless: "Usual approvers for this page · change them here"; "Farah Lim replaces Lim Wei as Legal · told on the page · other approvals stand"; "Delegated to Farah Lim · …"; row "delegated to Farah Lim". Smoke 51 to 53._
- [x] 4 Answer path for a question; question survives a reword (proposer, legal, reader).
  _→ `answer` resolver and "Answer" on the sentence for the proposer; "<role> asks: …" shown to everyone; Approvals row "1 question · 1 open" then "1 question · answered"; `carryVerdicts` keeps an ask on a reworded sentence. Verified headless and by unit test. Smoke 54._
- [x] 5 A reword says what it keeps; a used wording counts as the tick (proposer, legal).
  _→ copy "N approvals back to waiting · ticks on unchanged sentences stay"; the demo path now runs the real `revise`; `creditUsedWordings` turns a verbatim-accepted suggestion into that reviewer's tick marked "their wording was used". Verified headless and by unit test. Smoke 55._
- [x] 6 A ticked sentence keeps was and why (legal).
  _→ `panel.css` hides only the verdict chips on `.mine-ok`. Verified headless: was-line visible. Smoke 56._
- [x] 7 Since you last read, and a personal Must read line (reader).
  _→ `sinceLastRead()` joins the viewer's receipt with the sentence receipts; the changed sentences carry a left mark; "You must read version N by <date>" when listed and unread; the ack says "Read version N · recorded <date>". Verified headless. Smoke 57._
- [x] 8 Phone card scrolls into view; landscape targets (CFO, reader).
  _→ sentence tap scrolls `#receipt-card` under 900px; the 32px rule now covers up to 900px. Verified headless: card top 0 at 390; min link height 32 at 844. Smoke 58._
- [x] 9 Register for an auditor (auditor).
  _→ 19 columns (`proposal`, `revision`), account ids on approval and read rows, publisher id, "must read" state read on time / late / not read, "publish cancelled" and "answer" rows, "All pages · N" download; `approve` refused after publish. Verified headless: 19 columns, 27 rows. Smoke 59._
- [x] 10 Money noticed (CFO).
  _→ `moneyChanges()` and the summary line under the strip: "RM 40 → RM 60 (+50%) · RM 90 new · RM 50 new · 1 of 3 approved" or "you are the last approver". Verified headless and by unit test. Smoke 60._
- [x] 11 The why travels with the change (proposer).
  _→ step 4 read-back "Why · …" and the propose comment ends "Why: …". Verified headless. Smoke 51._
- [x] 12 The report has inputs (owner, CFO, auditor).
  _→ "Mine · N", "Remind" per row, "Publishes soon" calendar across pages, "Download CSV". Verified headless: mine 2 rows, calendar 2 rows. Smoke 47._
- [x] Polish · every date carries its year; "and" lists on the publish button and the popup; the popup lists one change per line; the done line is dropped when the screen changes; the ack says so; demo send refreshes the left list; the demo clash names a sentence the change edits; `stateText` removed.

## 07. Stickiness audit · the 22 proposals, all built

From STICKINESS-AUDIT.md (the two role briefs Natalie pasted, run by the ux agent against 6.22.0). Natalie chose all 22 on 2026-11-17. Built in one batch; smoke 61 to 70.

- [x] P1 Comment and Slack links carry the page and the change; the board opens there · `src/index.js` `boardLink`, `main.ts` `hostLinkTarget`. Verified headless on `?demo&page=1&change=1-5`; live link needs smoke 61.
- [x] P2 Board re-reads the draft and side facts on tab focus · `main.ts` visibilitychange listener. Live only (smoke 62).
- [x] P3 Last tick scrolls the approve block into view on one column · verified headless: block at y 331 of 844.
- [x] P4 An objection moves the report row and the reminder to the proposer · `proposals.js` `waitingReport`, `index.js` `remindProposal`. Unit test; smoke 64.
- [x] P5 Reminder says "N sentences left for you" per approver · `index.js` `remindProposal`. Smoke 64.
- [x] P6 Popup since-line · verified headless "Since version 6 · 1 sentence changed".
- [x] P7 Live reword from the draft sets the base version · `index.js` revise. Smoke 66.
- [x] P8 Overdue stage mentions whoever set the date; `review.byId` stored · smoke 67.
- [x] P9 Must read pages with no change are on the board with "N of M still to read" · verified headless on the demo's Travel policy row.
- [x] P10 Delegation per person with an Until date, replacing the per-change delegate · `delegate:<accountId>` keys, `reviewerFor(p, id, standing)`. Verified headless: "Delegated to Farah Lim · until November 30, 2026 · told on the page". Unit test.
- [x] P11 Mine on by default when rows wait on the viewer; the proposer's own rows count · verified headless (button reads "Everyone").
- [x] P12 "Next for you · “…”" on the approve done line · verified headless.
- [x] P13 Notes listed as they land · verified headless.
- [x] P14 "Object with my notes" hidden while an objection stands · verified headless.
- [x] P15 Propose lands on step 2 with step 1 folded · verified headless "Step 2 of 4", "2 sentences".
- [x] P16 Space-level usual approvers fallback · `usual:space:<spaceId>`; note reads "for this space". Live only (smoke 70).
- [x] P17 "Add a group by name" on Must read, expanded to people · `groups`, `groupMembers` resolvers, manifest scope `read:group:confluence`. Verified headless on the demo group; live needs the install upgrade (smoke 68).
- [x] P18 Register date range and typed toast · verified headless "29 rows · 8 approval · 6 must read · 4 receipt".
- [x] P19 Eleven copy edits: no "revision" or "merge" on screen or in the CSV, step 1 and the report footer under eight words, the delegate toast shortened · verified headless.
- [x] P20 Earlier-wording fold shows the changed words struck · verified headless (3 marks).
- [x] P21 Empty board: "No changes yet · start from a page byline" · code only (the demo always has pages).
- [x] P22 Phone: "You must read version 7 by …" in the top bar on Current · verified headless.

## 03. Live verification (Forge-only behaviour)

What the headless demo cannot prove: comments, storage, reload. Each line is a `SMOKE.md` item; ticked only after it ran on the dev site.

- [ ] Smoke 23 · the Approved line shows after a real approve and goes on tab switch.
- [ ] Smoke 24 · Change after approving clears the tick on reload and the Approvals row goes back to Waiting.
- [ ] Smoke 25 · a question survives a tick and still counts in the Approvals row.
- [ ] Smoke 26 · "Object with my notes" posts the objection and confirms.
- [ ] Smoke 27 · Reword and Use wording ask once, then confirm the new revision.
- [ ] Smoke 28 · "Ask about this sentence" lands as a page comment mentioning the proposer.
- [ ] Smoke 29 · the version receipt on Current and "Written before tracking" on an untracked sentence.
- [ ] Smoke 30 · the CSV carries version, approval, objection and suggestion rows.
- [ ] Smoke 31 · wait days and the earlier-wording fold on a real reworded change.
- [ ] Smoke 32 · conflict and missing-role lines at step 4 on a real draft.
- [ ] Smoke 33 · 390px width on the live board inside Confluence's mobile wrapper.
- [ ] Smoke 34 to 46 · the round-two lines (Past fold, toast, every confirmation, disabled Object, semicolon note, list refresh, proposed card, wait line, CSV columns and outside rows, years, form after reload, phone strip).
- [ ] `forge logs -e development --since 30m` shows no `error` lines.

## Appendix A · test evidence

- `npx vitest run` → 4 files, 59 tests pass (52 before round one; 6 added under "persona fixes", 1 under "objection notes").
- Round two headless run (`render-fixes2.cjs`): every fix's screen text quoted and matched; CSV 24 rows with `version`, `approval` x8, `suggestion`, `read sentence` x2 on the demo.
- `cd static/panel && npx tsc --noEmit` → clean.
- `npm run build` → `dist/assets/index-*.js` 66.7 kB.
- Headless Playwright (Node 22, viewport 1280x900 and 390x844, scale 2): no horizontal overflow at either width; done lines read as expected after Approve and after Change.
- Gotcha: Playwright resolves from the script's folder; run with `NODE_PATH=~/CascadeProjects/codegeist-demo-site/video/node_modules`.

## Appendix B · commands

```
cd ~/CascadeProjects/policy-review && npx vitest run
cd static/panel && npx tsc --noEmit && npm run build
cd dist && python3 -m http.server 4190
# screens: ?demo (approver)  ?demo&mine (proposer)  ?demo&current&sentence  ?demo&propose=4  ?demo&report
source ~/.nvm/nvm.sh && nvm use 22 && script -q /dev/null forge deploy -e development
forge logs -e development --since 30m
```

## Appendix C · renders (demo data)

- `~/Desktop/codegeist-previews/policy-fix-approver.png`
- `~/Desktop/codegeist-previews/policy-fix-approved-line.png`
- `~/Desktop/codegeist-previews/policy-fix-proposer.png`
- `~/Desktop/codegeist-previews/policy-fix-current.png`
- `~/Desktop/codegeist-previews/policy-fix-propose-4.png`
- `~/Desktop/codegeist-previews/policy-fix-phone.png`
- `~/Desktop/codegeist-previews/policy-fix2-toast.png`
- `~/Desktop/codegeist-previews/policy-fix2-proposer.png`
- `~/Desktop/codegeist-previews/policy-fix2-notes.png`
- `~/Desktop/codegeist-previews/policy-fix2-owner.png`
- `~/Desktop/codegeist-previews/policy-fix2-phone.png`
- `~/Desktop/codegeist-previews/policy-fix2-register.csv`
- Round two persona screenshots: `~/Desktop/codegeist-previews/personas2/` (157 files)
