# Persona round three · research, re-test, scenarios

Six power users, each researched their own kind of user on the web, re-tested the 6.21.0 demo build headlessly, then wrote scenarios. Generated 2026-11-17 from the six persona reports; untracked, like PERSONA-FIXES.md. Screenshots: `~/Desktop/codegeist-previews/personas3/` (demo data). Reddit, G2 and Capterra refused automated fetches for every persona, so research leans on Atlassian Community, Jira Cloud tickets, HN, Marketplace reviews and practitioner blogs; each persona says so in section 03.

## 00. Product calls (Natalie)

Every item below is a proposal until approved. Ranked by how many personas hit it and whether their peers ask for it.

1. **Remind late approvers.** The hourly job reminds Must read lists only (`src/index.js:459`). Proposal: one page mention of the pending approvers on day seven, once per change per week.
2. **Who may cancel a scheduled publish and edit Must read.** `unschedule` (`src/index.js:445`) and `audience`/`reviewDue` (`src/index.js:270,272`) have no role check; any viewer can do both and nothing records it. Proposal: proposer or named approver cancels; page owner edits Must read; an append-only `must read changed` row in the register.
3. **Usual approvers per page or space, replace a departed approver, delegate.** Reviewers are typed at step 3 and written once (`src/index.js:239,247`). The owner persona calls this the blocker for buying; the CFO persona calls delegation the thing that would lose him. Already in PERSONA-FIXES 00 as "default approver list"; now three personas deep.
4. **A reply path for an approver's question.** The question posts as a page comment (`src/index.js:536`); the panel never learns of an answer, and the question is dropped when its sentence is reworded (`carryVerdicts`, `src/proposals.js:44`). Proposal: a one-line answer on the sentence, posted as a comment reply, that turns "1 question open" into "answered".
5. **Say what a reword keeps.** The product pins approvals to the old revision and carries ticks on unchanged sentences (`src/proposals.js:30-54`), but the confirm reads "Clears 2 approvals" and the demo path empties approvals (`main.ts:458,887`). Proposal: "Ticks on unchanged sentences stay · each approver presses Approve once more", and count a verbatim-accepted suggestion as the suggester's tick.
6. **A ticked sentence hides its was-line and why** (`panel.css:419`); re-reading costs the tick and the approval. Proposal: fold, not hide.
7. **"Since you last read version N" on Current.** The viewer's last version and the receipts are both held and never joined (`main.ts:284-303`). Proposal: one line under the version receipt, plus "You must read version 7 by May 1, 2027" when the viewer is on the list.
8. **Phone: a tapped sentence opens its card off screen** (`main.ts:375`, no scroll); landscape 844 is outside the 720px query so links are 16px (`panel.css:479`). Proposal: scroll the card into view on tap; widen the tap-target rule to 900px.
9. **Register for an auditor.** Approval rows carry name and role, no account ID; `version` means two things; one page at a time; Must read rows cannot say read on time (`main.ts:694-707`). The `approve` resolver has no published guard (`src/index.js:362`) where `object` has one. Proposal: account IDs, `proposal` and `revision` columns, a cross-page download, the one guard line.
10. **Notice money.** A limit rising RM 40 to RM 60 gets no delta, no flag, no "you are the last approver" (CFO, research-expected). Proposal: a one-line landing summary on the approver's screen.
11. **The why travels with the change.** Step 4 read-back and the approver comment carry title, count and message but not the reason typed at step 2 (`main.ts:1149`, `src/index.js:258`).
12. **The report has no inputs.** No filter to me, no remind, no export, scheduled changes absent (owner, CFO, auditor).

Polish, no decision needed: current-year dates drop the year (four personas; fix 10 chose this); "Waiting on Legal and HR and CFO" at `main.ts:987` and `:1303` where `andList` exists; ack and tab return leave a stale toast; `stateText` at `main.ts:799` is unused. Demo only: send skips `refreshPageRow` (`main.ts:1199`); the `?mine` clash names a sentence the change does not edit (`main.ts:196`); demo reword does not set `revisedAt`.

## 01. What held, and what every persona called smart

Every round-one and round-two fix each persona re-checked holds; no regression in six runs. Smart, said by more than one persona: the approver lands on the first unread sentence with the old line struck; approvals pinned to the revision; EARLIER WORDING with the signed text; the conflict said before Send; Catch up keeping approvals; "approvals stand" after a cancelled publish; a past date caught at step 3; the sentence card on Current. Not smart, said by more than one: silence toward a late approver; a question nobody can answer in the app; anyone cancelling a publish; the app not noticing money.

*Table 1. Who found what.*

| Finding | Personas | Backed by their peers |
|---|---|---|
| No reminder to a late approver | proposer, CFO, owner | yes |
| Cancel publish and Must read edits open to anyone, untraced | reader, proposer, auditor, owner | auditor yes |
| No default approvers, replace, delegate | owner, CFO | yes |
| Question has no answer path, lost on reword | proposer, legal, reader | legal yes |
| Reword says it clears what the product keeps | proposer, legal | legal yes |
| Ticked sentence hides was and why | legal | yes |
| Since-you-last-read line missing | reader | yes |
| Phone card off screen, landscape targets | CFO, reader | no |
| Register gaps for evidence | auditor | yes |
| Money not noticed | CFO | yes |
| Why missing from the approver comment | proposer | yes |
| Report has no inputs | owner, CFO, auditor | owner yes |


## 02. Scenarios, by persona

Each block: who, need, steps with screen text, the feature that resolves it, what it lacks ([research] = their peers ask for it, [test] = hit on screen, [both]), intuitive, smart.


### Priya Nair · HR ops, proposer

#### Proposer · S1. First change ever
- **Who and when:** Priya has edited the expense page in the Confluence editor for the first time with the app installed and closed the editor without publishing.
- **What they need:** "Get Legal and Finance to sign this before anyone sees it, without an email thread."
- **What they do in the app:**
  1. Open the board. The top bar reads "EXPENSE POLICY · VERSION 7 IN FORCE" and the right shows "Propose your edits · 2 sentences".
  2. Step 1: "Step 1 of 4", "Which sentences change?", "2 unpublished changes · marked on the page". Both sentences carry a tick on the page: "Breakfast is not claimable when the hotel includes it." "new sentence" and "The allowance is RM 60 per day, or RM 90 in Singapore." "was: The allowance is RM 40 per day."
  3. Step 2: "What is this change, and why?" Title and Why fields.
  4. Step 3: "From when, and who signs it off?" "Effective from", "Approvers" with "Lim Wei ·" and "Mei Tan ·" chips and a role box, "Also notify" with "PAY-512", "Message to approvers".
  5. Step 4: "Does this read right?", then "Ready to send", "Send for approval" → "✓ Sent to Legal and CFO · they are told on the page".
- **Feature that resolves it:** the four-step propose form on the board rail, from the page's unpublished draft.
- **What the feature is lacking:**
  - The way in starts in the Confluence editor; with no edits the bar shows "Edit the page" and step 1 says "No unpublished edits yet · Edit the page, Close without publishing, come back". A first-timer has to learn that "close without publishing" is the move. [test]
  - The why is not in the comment approvers get. [both]
  - Approvers are typed from scratch on every change; no page default (open product call in PERSONA-FIXES 00). [research]
- **Intuitive:** partly. The steps read well; the editor-first entry is the thing nobody tells you.
- **Smart:** yes. The draft is diffed for you, the conflict is said before Send, a past date is caught at step 3.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-01-propose-step1.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-04-propose-step3-when-who.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-06-propose-step4-readback.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-07-after-send-proposer-rail.png

#### Proposer · S2. Four approvers, one objects
- **Who and when:** Leave policy change sent to Legal, Finance, the HR director and the COO. The COO objects to one sentence.
- **What they need:** "Tell me which sentence, in whose words, and let me fix just that."
- **What they do in the app:**
  1. The rail lozenge reads "OBJECTION" (demo shows the Legal case as "LEGAL Suggests “Any single claim above RM 50 needs an itemised receipt; a card statement line is not accepted as a receipt.”" on sentence 2 and "CFO Looks right").
  2. The Approvals block lists each approver with "APPROVED", "WAITING" or "EARLIER WORDING", and the sub line "1 suggestion · waiting 6 days · reworded 4 days ago".
  3. On the sentence: "Use Legal’s wording" → "Use Legal’s wording? Clears 2 approvals." → "Yes, reword" → "✓ Reworded with Legal’s wording · revision 3 · approvers asked again".
- **Feature that resolves it:** per-sentence verdicts on the page and "Use <role>’s wording" for the proposer; Approvals block on the rail.
- **What the feature is lacking:**
  - The confirm says "Clears 2 approvals" and not that the other three approvers' ticks on untouched sentences stay (backend carryVerdicts). [both]
  - In the demo every verdict chip disappears after the reword, which contradicts the backend. [test]
  - No reminder goes to the approver who has not answered. [both]
- **Intuitive:** yes. The objection sits on the sentence it is about; the fix is one button.
- **Smart:** partly. Carrying ticks is smart; hiding it is not.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-08-mine-stale-rail.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-11-mine-use-legal-wording-confirm.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-12-mine-after-use-wording.png

#### Proposer · S3. Typo after two approvals
- **Who and when:** Legal and the CFO have signed; Priya spots "recipt" in a sentence.
- **What they need:** "Fix one letter without sending everyone back to the start."
- **What they do in the app:**
  1. Edit the page in the editor, close without publishing, back to the board.
  2. "Reword · clears 2 approvals" → "Reword from your unpublished edits? Clears 2 approvals; approvers are asked again." → "Yes, reword" → "✓ Reworded · revision 3 · approvers asked again".
  3. Approvals block: "APPROVALS · 0 OF 3"; the earlier sign-offs show as "EARLIER WORDING" with the fold "Revision 1 · approved Nov 11".
- **Feature that resolves it:** Reword with a confirm step; approvals pinned to a revision; earlier-wording fold.
- **What the feature is lacking:**
  - No "trivial change" path; every reword restarts the count, which research names as the second-worst failure after approvals that never expire. [both]
  - The approver's re-approve is one click in the backend (ticks carried) but the proposer is told the opposite. [test]
  - The reworded stale change still says "Behind the page" and asks for "Catch up to version 7". [test]
- **Intuitive:** yes. The cost is stated before the click.
- **Smart:** partly. Pinning approvals to the wording is right; not telling the proposer what carries is a missed step.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-13-mine-after-reword.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-09-mine-earlier-wording-fold.png

#### Proposer · S4. Urgent change in force tomorrow
- **Who and when:** A regulator notice at 4pm; the remote-work page must change by tomorrow.
- **What they need:** "Everyone signs tonight and it goes live at midnight, and they know it is urgent."
- **What they do in the app:**
  1. Step 3: "Effective from" set to tomorrow; no warning line (a past date shows "January 1, 2020 is past · it publishes as soon as everyone approves").
  2. "Message to approvers" free text; the comment preview shows it first.
  3. After the last approval, the Publish block offers "Publish on November 18" (observed on the queued change: "Publish on January 1, 2027" → "✓ Publishes January 1, 2027 · approvals stand until then"; "Publishes as version 8 on January 1, 2027.").
- **Feature that resolves it:** effective date at step 3; scheduled publish with the hourly trigger; Slack line with the effective date.
- **What the feature is lacking:**
  - No urgency on the approver's side beyond the free-text message; the report counts "Late after seven days" only. [both]
  - Nothing nudges an approver tonight; reminders exist for Must read only. [both]
  - The publish is hourly, so "midnight" is "within the hour after". Not stated on screen. [test]
- **Intuitive:** yes. Date, message, publish; nothing extra to learn.
- **Smart:** partly. The scheduled write is smart; the silence toward slow approvers is not.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-05-propose-step3-self-and-others-blocked.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-16-scheduled-republished.png

#### Proposer · S5. Someone else published first
- **Who and when:** Priya's expense change waits on Legal; Sam's disputed-claims change publishes as version 7 meanwhile.
- **What they need:** "Tell me I am behind, carry my change onto the new page, keep what was already signed."
- **What they do in the app:**
  1. Rail lozenge "BEHIND THE PAGE", row "PAGE now version 7", no Publish block.
  2. "Catch up to version 7" → "✓ Caught up to version 7 · approvals kept"; the Publish block appears with "Waiting on Legal and HR".
  3. If the same sentence was edited: "CONFLICT same sentence" with "Drop my sentence" / "Keep mine".
- **Feature that resolves it:** stale detection, Catch up (clean rebase), Conflict block.
- **What the feature is lacking:**
  - A dirty catch-up answers with "N sentence(s) changed under this change; edit them, then reword from your edits." (`src/index.js:572`), which clears approvals; no three-way merge. [test]
  - The demo conflict names a sentence the change does not touch. [test]
- **Intuitive:** yes. One button, one line, approvals said to be kept.
- **Smart:** yes. The clean case is handled for you and the cost of the dirty case is said.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-08-mine-stale-rail.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-10-mine-after-catch-up.png

#### Proposer · S6. Director wants a reword
- **Who and when:** The HR director reads the change on the board and suggests a tighter sentence.
- **What they need:** "Take her words, do not retype them, and tell the others."
- **What they do in the app:**
  1. On the sentence: "LEGAL Suggests “…”" (the demo's suggester is Legal).
  2. "Use Legal’s wording" → confirm → "✓ Reworded with Legal’s wording · revision 3 · approvers asked again".
  3. The rail now shows "APPROVALS · 0 OF 3 · NAMED BY DANA ONG", each approver "WAITING".
- **Feature that resolves it:** Suggest wording (approver) and Use wording (proposer) on the sentence.
- **What the feature is lacking:**
  - The suggester's own tick is not implied; she must come back and tick her own words. [test]
  - The confirm copy does not say which other ticks stay. [test]
- **Intuitive:** yes. The suggestion and the button sit on the sentence.
- **Smart:** yes. The wording lands without retyping and every approver is told on the page (`src/index.js:314`).
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-11-mine-use-legal-wording-confirm.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-12-mine-after-use-wording.png

#### Proposer · S7. Withdrawing a change
- **Who and when:** Finance says the allowance rise is off the table this quarter.
- **What they need:** "Pull it, tell the approvers, keep the record."
- **What they do in the app:**
  1. "Withdraw" → "Withdraw it?" "Yes, withdraw" / "Keep it".
  2. "✓ Withdrawn · approvers are told on the page"; lozenge "WITHDRAWN"; the tab moves under "Past 1" as "“Raise the meal allowance and require itemi…” · withdrawn".
  3. The CSV carries a "withdrawn" row (`main.ts:701`).
- **Feature that resolves it:** Withdraw with confirm; Past fold; register row.
- **What the feature is lacking:**
  - No reason field; the comment says "withdrew “…”." and nothing of why (`src/index.js:334`). An auditor and the approvers will ask. [research]
  - The page draft in the editor still holds the withdrawn edits; nothing says "discard your draft" (that line appears only after a publish, `main.ts:1005`). [test]
- **Intuitive:** yes.
- **Smart:** partly. Telling approvers is done for you; the why is not asked.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-14-mine-after-withdraw.png

#### Proposer · S8. Answering an approver's question
- **Who and when:** The CFO asks on sentence 2 "Does RM 50 include GST?" before she will tick it.
- **What they need:** "Answer where she asked and have the row show it is answered."
- **What they do in the app:**
  1. As the approver: "Ask Priya" → "Ask" → "? Asks: Does RM 50 include GST?" and the Approvals row "1 question · waiting 6 days · reworded 4 days ago".
  2. As Priya: the question is a page comment mentioning her (`src/index.js:538`). The board shows the chip "HR Asks: …" on the sentence and no reply control.
  3. She answers in Confluence comments. The row keeps "1 question" until the approver changes her verdict.
- **Feature that resolves it:** None for the answer. The question itself is recorded on the sentence and counted on the row.
- **What the feature is lacking:**
  - No reply on the sentence; no "answered" state; the open count never clears from the proposer's side. [test]
  - Changing the wording in reply means a reword that clears approvals, even for a clarification. [both]
- **Intuitive:** partly. The question is easy to see; the answer has no home.
- **Smart:** no. The app knows there is a question and does nothing with the answer.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-17-approver-view-with-question.png

#### Proposer · S9. Where do all my changes stand
- **Who and when:** Monday morning, five changes across three pages in flight.
- **What they need:** "One list of who I am waiting on and for how long."
- **What they do in the app:**
  1. Left list: "Expense policy 1 open · 2 queued", "Leave policy none open 1 late", "Waiting on someone · 2".
  2. Report: "PAGE CHANGE WAITING ON DAYS", "Leave policy “Count public holidays in leave” · Priya Legal (Lim Wei), HR (Dana Ong) 23 late", "Expense policy “Raise the meal allowance and require itemised receipts” · Priya Legal (Lim Wei), HR (Dana Ong) 4", "Late after seven days without an answer."
- **Feature that resolves it:** the "Waiting on someone" report and the left list counts.
- **What the feature is lacking:**
  - No "mine" filter; the report is every open change on every page. [research]
  - No action from the row: no nudge, no copy of a reminder line. [both]
  - Queued (scheduled) changes are not in the report, only in the left count. [test]
- **Intuitive:** yes. Sorted longest wait first, "late" marked.
- **Smart:** partly. It knows who is late and tells only the proposer.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-18-report-waiting-on-someone.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/proposer-19-phone-mine.png


### Farah Lim · in-house counsel, approver

#### Legal · S1. First review of a change
- **Who and when:** Farah gets a page comment that Priya's change to the expense policy needs Legal. She opens the board between two contract calls.
- **What they need:** "Show me exactly which sentences change, old against new, and let me deal with each one."
- **What they do in the app:**
  1. The board lands on the first sentence to review. The strip reads "1 of 2 sentences". Sentence 1 shows "The allowance is RM 60 per day, or RM 90 in Singapore." with "was: The allowance is RM 40 per day." and "Why · Meal prices rose; card lines were being claimed without receipts."
  2. Below it the other approvers' verdicts: "LEGAL | Looks right | CFO | Looks right".
  3. Four moves on each sentence: "Looks right | Not this | Suggest wording | Ask Priya". The rail reads "YOUR APPROVAL | HR | 1 sentence to go | Approve · 1 of 2 | Object" with a hover hint "Keys: j k next and previous · y looks right · n not this · s suggest wording".
- **Feature that resolves it:** per-sentence review on the Under review tab (docView + sentenceReview).
- **What the feature is lacking:**
  - A ticked sentence hides "was:" and "Why"; re-reading costs the tick. [test]
  - The diff marks "day," as changed next to "day." because of the comma. [both]
  - No count of changes by kind ("2 sentences changed, 0 added, 0 removed") before starting. [research]
- **Intuitive:** yes. The sentence, its old wording and the four moves sit together; nothing to configure.
- **Smart:** partly. It lands me on the first unreviewed sentence and keeps the keyboard, but it does not say how big the change is.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-01-landing.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-02-looks-right.png

#### Legal · S2. A sentence must change before signing
- **Who and when:** Sentence 1 adds "or RM 90 in Singapore" with no source. Farah will not sign a rate that no circular supports.
- **What they need:** "Say no to this one sentence, with my reason, and give the exact wording I would sign."
- **What they do in the app:**
  1. "Not this" opens a box with placeholder "Why not, in one line". "Send" is disabled until text is typed.
  2. After sending: "✗ Not this: No source for the Singapore rate; cite the HR circular or drop it. Change". The rail turns into "SENTENCE 2 | Not this: No source for the Singapore rate; cite the HR circular or drop it. | Object with my notes | Object".
  3. "Change", then "Suggest wording": the box is prefilled with the proposed text. Farah types "Any single claim above RM 50 needs an itemised receipt; a card statement line alone is not accepted." and presses "Send wording". The rail shows it as one row: "SENTENCE 2 | suggested “…; …”".
  4. "Object with my notes" posts it: "✓ Sent to Priya · 1 note · posted on the page". The change block flips to "OBJECTION | Priya · Nov 10".
- **Feature that resolves it:** "Not this" and "Suggest wording" on the sentence; "Object with my notes" in YOUR APPROVAL.
- **What the feature is lacking:**
  - Notes are not listed in the rail until every sentence has a verdict. [test]
  - The objection says "sentence 1:" rather than quoting the sentence; in the CSV its sentence column is empty. [both]
  - "Object with my notes" stays pressable after objecting and re-posts. [test]
- **Intuitive:** yes. The no, the reason and the exact wording are one gesture each, and the button says what it will do.
- **Smart:** yes. It assembles the objection from my notes and will not let me send an empty reason.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-03-not-this.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-04-suggest-semicolon.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-09-objected.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-10-empty-guard.png

#### Legal · S3. Author accepts my wording verbatim
- **Who and when:** Priya presses "Use Legal's wording" on sentence 2 the next morning.
- **What they need:** "If my wording went in unchanged, that sentence is done for me; I should not have to re-tick my own words."
- **What they do in the app:**
  1. Priya sees "Use Legal’s wording" and the confirm "Use Legal’s wording? Clears 2 approvals." then "Yes, reword". Her screen says "Reworded with Legal’s wording · revision 3 · approvers asked again".
  2. Farah returns. The sentence now reads her wording, but her verdict on it is gone: progress is 0 of 1 (pure-function check on `revise` + `reviewProgress`).
  3. She ticks it again and approves.
- **Feature that resolves it:** "Use Legal’s wording" for the proposer; verdict carry on reword (`carryVerdicts`).
- **What the feature is lacking:**
  - A verbatim acceptance is not carried as the suggester's tick; nothing says "Your wording was used". [both]
  - No notice to the suggester distinct from "please approve again". [research]
- **Intuitive:** partly. The proposer's side is one click; the suggester's side looks like any other reword.
- **Smart:** no. The app knows the new text equals my suggestion and still asks me to tick it.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-04-suggest-semicolon.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-16-proposer-reword.png

#### Legal · S4. Author alters my wording
- **Who and when:** Priya likes the sense of Farah's wording but drops "alone" and rewords from her draft instead.
- **What they need:** "Show me what she changed against what I asked for, not against the original."
- **What they do in the app:**
  1. Farah's rail row goes from "1 suggestion" to "WAITING"; the sentence shows the new text with "was:" the page's text.
  2. Her earlier suggestion is visible only in the CSV "suggestion" row and the page comment ("Legal (Lim Wei) on sentence 2 … suggests “…”").
  3. She re-reads and ticks or suggests again.
- **Feature that resolves it:** reword with verdict carry; "suggestion" rows in the audit register.
- **What the feature is lacking:**
  - No diff of the new sentence against my suggested wording. [research]
  - My superseded suggestion is not shown on the sentence after the reword. [test]
- **Intuitive:** partly. The sentence is clearly new; what happened to my wording is not on screen.
- **Smart:** no. The three texts (original, mine, hers) exist and only two are compared.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-16-proposer-reword.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-17-csv-downloaded.png

#### Legal · S5. A question the author never answers
- **Who and when:** Farah asks whether RM 50 includes tax and service charge. Priya is on leave for a week.
- **What they need:** "My question must stay on the record, and nobody should treat my silence as a yes."
- **What they do in the app:**
  1. "Ask Priya" opens "One question for Priya". After "Ask": "? Asks: Does RM 50 include tax and service charge? Change", with the four moves still available.
  2. The rail row reads "Dana Ong | WAITING | HR | 1 question · waiting 6 days · reworded 4 days ago". The report lists the change under "Waiting on someone".
  3. She ticks the sentence anyway: "✓ Looks right · asked: Does RM 50 include tax and service charge?". After "Approve this wording" the row reads "APPROVED | HR | Nov 17 · 1 question open".
- **Feature that resolves it:** "Ask" verdict carried onto the tick; question count on the Approvals block; page comment to the author.
- **What the feature is lacking:**
  - No answer field in the app; the answer is a page comment the rail never shows. [both]
  - A reword of the asked sentence drops the question from the rail. [test]
  - No way to make a question blocking ("do not publish until answered"). [research]
- **Intuitive:** yes. Asking is one line and does not count as a verdict.
- **Smart:** partly. It keeps the question on the record through my tick and my approval, but cannot show the answer or hold the publish for it.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-05-ask-question.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-06-approved.png

#### Legal · S6. Approve, then the author rewords
- **Who and when:** Farah approved revision 1 on Nov 11. Priya reworded on Nov 12 and the CFO approved revision 2.
- **What they need:** "My approval must not float onto wording I never read; show me what I signed and only the sentences that moved."
- **What they do in the app:**
  1. Approvals block: "Lim Wei | EARLIER WORDING | 2 of 2 | Legal | 1 suggestion · waiting 6 days · reworded 4 days ago". Publish reads "Waiting on Legal".
  2. Pressing "EARLIER WORDING" unfolds "Revision 1 · approved Nov 11 | The allowance is RM 55 per day. | Any claim above RM 50 needs an itemised receipt."
  3. Pure-function check: after a reword of one sentence, the approval stays pinned to revision 1, the untouched sentence keeps its tick, and only the reworded sentence is unreviewed (1 of 2).
- **Feature that resolves it:** approvals pinned to a revision; "EARLIER WORDING" fold; verdict carry.
- **What the feature is lacking:**
  - The fold shows the old sentences but not a diff of old revision against current. [research]
  - The demo clears approvals on reword, so a viewer of the demo does not see the pinning. [test, demo only]
- **Intuitive:** yes. The amber lozenge says the approval is for something else and opens what that was.
- **Smart:** yes. Re-approval is asked only for text that changed, which is exactly what the Open Beta commenters asked Atlassian for.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-08-earlier-wording.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-07-revoked.png

#### Legal · S7. Asked to sign wording changed after approval
- **Who and when:** Farah approved; then she spots the Singapore rate and wants her approval withdrawn before publish.
- **What they need:** "Changing my mind on one sentence must take my signature back at once, and say so."
- **What they do in the app:**
  1. On the approved change she presses "Change" on sentence 1. The toast reads "✓ Your approval is taken back · tick every sentence to approve again". The Approvals block drops to "1 OF 3" with "Dana Ong | WAITING | 1 of 2".
  2. She records "Not this: RM 90 for Singapore needs a source." and "Object with my notes".
- **Feature that resolves it:** approval revoked on any verdict change (`proposals.js:70-72`); "Object with my notes".
- **What the feature is lacking:**
  - Taking the approval back is a side effect of "Change"; there is no "Withdraw my approval" button for the case where I only want to re-read. [test]
- **Intuitive:** partly. The outcome is right and said out loud, but the trigger is a "Change" link, not a withdrawal.
- **Smart:** yes. The approval cannot outlive my ticks.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-07-revoked.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-09-objected.png

#### Legal · S8. Proving later what exactly I signed
- **Who and when:** An auditor in March asks what Legal approved on the travel clause and when.
- **What they need:** "A dated record of the exact sentence, who approved it, and a file I can hand over."
- **What they do in the app:**
  1. Current tab, click the sentence: "THIS SENTENCE | Economy class applies to flights under six hours. | Six-hour flights in economy | Version 7, published Sep 30 by Sam Lee, effective October 1. | … Approved by Lim Wei (Legal, Sep 27), Mei Tan (CFO, Sep 28). | Replaced: “Economy class applies to flights under four hours.” | Read this wording: 2 of 4 · Lim Wei, Sam Lee".
  2. A sentence older than tracking says "Written before tracking · version 7" and offers "Ask about this sentence".
  3. "Download CSV": "✓ Downloaded Expense-policy-audit-register.csv · 23 rows". The approval row carries the signed wording: `"approval",…,"revision 1 (earlier wording)","The allowance is RM 55 per day. | Any claim above RM 50 needs an itemised receipt.",…,"Lim Wei (Legal)",…,"2026-11-11T10:00:00.000Z","open"`.
- **Feature that resolves it:** record card on Current; audit register CSV with approval rows and `wordingAt`.
- **What the feature is lacking:**
  - No per-approver, per-version signed copy as a document (PDF or print of what Legal approved). "Print for approvers outside Confluence" prints the rail, not a signed copy. [research]
  - "Written before tracking" gives no page version history link for the auditor to follow. [test]
- **Intuitive:** yes. Click a sentence, read who approved it.
- **Smart:** yes. The register writes the wording each approval was for, not just a date.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-11-record-card.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-12-before-tracking.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-17-csv-downloaded.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/legal-register.csv


### Marcus Tan · CFO, approver on a phone

#### Cfo · S1. Approving from a phone in a taxi
- **Who and when:** Marcus, Tuesday, 20 minutes between meetings, on his phone. A Confluence comment mentioned him on "Raise the meal allowance and require itemised receipts".
- **What they need:** "Show me what changed and let me sign it in two thumbs."
- **What they do in the app:**
  1. Opens the board. It lands on the first unreviewed sentence: "The allowance is RM 60 per day, or RM 90 in Singapore." with "60" and "day, or RM 90 in Singapore." marked, under the strip "1 of 2 sentences". Above it, out of view, the list "PAGES WITH CHANGES" and five tabs.
  2. Taps segment 2 of the strip. Sees "Any single claim above RM 50 needs an itemised receipt. A card statement line is not a receipt." and "was: A card statement line is accepted as proof of payment.", "Why · Meal prices rose; card lines were being claimed without receipts.", "LEGAL Suggests “…”", "CFO Looks right".
  3. Taps "Looks right". Strip reads "2 of 2 sentences"; the rail block below reads "YOUR APPROVAL HR Approve this wording Object", on screen without a scroll.
  4. Taps "Approve this wording". Toast at the top: "✓ Approved · Legal still to go". The "YOUR APPROVAL" block is gone; "PUBLISH Waiting on Legal".
- **Feature that resolves it:** the progress strip and the per-sentence "Looks right", with the "Approve this wording" button in the rail (Under review tab).
- **What the feature is lacking:**
  - 3 taps and one 400px scroll to reach the approve button on landing; the approve block sits at y 1497 under the document. [test]
  - Nothing above the fold says who else has signed; "APPROVALS · 1 OF 3" is at y 1944 of 2335. [both]
  - Strip segments are 12px tall; "Looks right" is 28px. [test]
  - In landscape (844 wide) every link is 16px tall. [test]
- **Intuitive:** partly. The strip and the marked words are clear; the approve button and the other approvers live below everything.
- **Smart:** yes. The board lands on the sentence still to be read, the button fills as ticks land, and the Slack button refuses a stale revision.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-01-phone-landing-fold.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-03-phone-after-strip-tap.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-04-phone-after-tick.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-06-phone-after-approve-toast.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-09-land-landing-fold.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-21-land-after-approve.png

#### Cfo · S2. Last of the approvers
- **Who and when:** Marcus is the last name left on a change the others signed a week ago. The proposer is waiting on him.
- **What they need:** "Tell me I am the one holding it up, and what happens when I press."
- **What they do in the app:**
  1. Rail: "APPROVALS · 2 OF 3 · NAMED BY PRIYA", rows "Lim Wei EARLIER WORDING 2 of 2 Legal", "Dana Ong APPROVED HR Nov 17", "Mei Tan APPROVED CFO Nov 12". Change block: "WAITING ON Legal".
  2. Approves. In the demo the toast reads "✓ Approved · Legal still to go"; when the last approver presses, the code says "Approved · ready to publish, effective December 1" (`main.ts:841`) and posts a page comment mentioning the proposer (`src/index.js:369-371`).
  3. "PUBLISH" block reads "Waiting on Legal" until then. Publishing is the proposer's press, not the approver's.
- **Feature that resolves it:** Approvals block and the toast (Under review tab).
- **What the feature is lacking:**
  - Nothing tells the approver on landing that he is the last; "WAITING ON Legal" is in the rail below the document on a phone. [both]
  - The report "Waiting on someone" lists everyone pending, not "waiting on me". [research]
- **Intuitive:** yes. Rows with a lozenge per person read at a glance once reached.
- **Smart:** partly. It knows he is last and says so after the press; it does not say so before.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-07-phone-earlier-wording-fold.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-12-laptop-after-approve.png

#### Cfo · S3. It changed since I signed
- **Who and when:** Marcus signed on Monday; Priya reworded on Wednesday after Legal suggested wording. He is asked again.
- **What they need:** "Show me only what moved since my signature."
- **What they do in the app:**
  1. His row reads "EARLIER WORDING" (in the demo this is Lim Wei: "Lim Wei EARLIER WORDING 2 of 2 Legal · 1 suggestion · waiting 6 days · reworded 4 days ago").
  2. Taps "EARLIER WORDING". Fold: "Revision 1 · approved Nov 11", "The allowance is RM 55 per day.", "Any claim above RM 50 needs an itemised receipt."
  3. Reads the current sentence above: "The allowance is RM 60 per day, or RM 90 in Singapore." and compares by eye.
  4. If he presses the Slack button from the old post, the app answers "The wording changed since this was posted. Read the current wording on the board before approving." (`src/index.js:627-630`).
- **Feature that resolves it:** EARLIER WORDING fold on the Approvals block; revision-bound Slack button.
- **What the feature is lacking:**
  - The fold shows the old text, not a diff against the current wording; the reader does the comparison. [both]
  - The "YOUR APPROVAL" block says "You approved the earlier wording" (`main.ts:826`) and then asks for every sentence again, including the ones that did not move. [research]
- **Intuitive:** yes. An amber lozenge that opens what you signed is clear.
- **Smart:** partly. It keeps the history and refuses a stale press; it does not point at the changed words.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-07-phone-earlier-wording-fold.png

#### Cfo · S4. Delegate to the finance director
- **Who and when:** Marcus is away for two weeks. Three policy changes will land. He wants Farah, finance director, to sign for him.
- **What they need:** "Let Farah approve in my place until the 30th, and show that she did."
- **What they do in the app:**
  1. Opens "YOUR APPROVAL HR". Buttons: "Approve · 1 of 2", "Object". Nothing else.
  2. Looks in "Channels" on the Current rail: Slack pairing only.
  3. Asks Priya by comment to add Farah as an approver. Farah's row then appears as a fourth name; Marcus stays "WAITING".
- **Feature that resolves it:** None.
- **What the feature is lacking:**
  - No delegation at all; no end date, no record "for Mei Tan". [both]
  - The absent approver stays "WAITING" and keeps the change from "Ready to publish". [research]
- **Intuitive:** no. There is nothing to find.
- **Smart:** no.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-05-phone-approve-button.png

#### Cfo · S5. Ten days of silence
- **Who and when:** Marcus did not open the request. Day ten. Nobody chased him; the proposer is grumbling.
- **What they need:** "One nudge that says it is on me, then stop."
- **What they do in the app:**
  1. Nothing reaches him. `remindAudiences` (`src/index.js:456-476`) reminds Must read lists, not approvers.
  2. Whoever opens the board sees "Leave policy none open 1 late" and the report "Waiting on someone": "Leave policy “Count public holidays in leave” · Priya Legal (Lim Wei), HR (Dana Ong) 23 late", footnote "Late after seven days without an answer."
  3. The approver's own row reads "waiting 6 days · reworded 4 days ago".
- **Feature that resolves it:** the "Waiting on someone" report and the per-row wait text (board and Under review tab).
- **What the feature is lacking:**
  - No reminder or escalation to the pending approver. [both]
  - The report is not filtered to me and has no "approve" action; a row tap opens the change. [research]
- **Intuitive:** partly. "late" in red is plain; it is only seen by people who open the board.
- **Smart:** partly. It counts the wait from the right anchor; it does nothing with the count.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-16-phone-report.png

#### Cfo · S6. A spend limit goes up
- **Who and when:** The meal allowance moves from RM 40 to RM 60, with a new RM 90 rate for Singapore. This is the one Marcus reads.
- **What they need:** "Tell me the number moved, by how much, and why, before I read the sentence."
- **What they do in the app:**
  1. Sentence: "The allowance is RM 60 per day, or RM 90 in Singapore." with "60" marked; "was: The allowance is RM 40 per day." struck.
  2. Rail, below the document: "WAITING ON Legal, HR", "WHY Meal prices rose; card lines were being claimed without receipts.", "EFFECTIVE December 1", "SENTENCES Show 2 sentences".
  3. Rail, further down: "Mei Tan APPROVED CFO Nov 12".
- **Feature that resolves it:** the in-place word diff and "was:" line (Under review tab); the Why row.
- **What the feature is lacking:**
  - No amount row, no delta, no flag; a 50% rise reads like a comma fix. [both]
  - No link from the Why to evidence (a Jira decision exists: "Decided: retries use the payout budget; meal claims over RM 60 need a receipt" is on the Current rail, not on the change). [research]
- **Intuitive:** yes. The marked number and the struck old line answer "what changed" in one glance.
- **Smart:** no. It does not notice money.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-11-laptop-landing.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-17-phone-top-of-page.png

#### Cfo · S7. What did I sign, months later
- **Who and when:** An auditor asks Marcus in March which travel wording he approved and when.
- **What they need:** "Show me the sentence, my name, the date."
- **What they do in the app:**
  1. Current tab on the phone. Fold: list, "EXPENSE POLICY · VERSION 7 IN FORCE", tabs, "Propose your edits · 2 sentences", "Click a sentence to see who approved it", the document.
  2. Taps "Economy class applies to flights under six hours." Card: "Version 7, published Sep 30 by Sam Lee, effective October 1.", "Why: The four-hour rule put most regional flights in business class.", "Proposed by Sam Lee. Approved by Lim Wei (Legal, Sep 27), Mei Tan (CFO, Sep 28).", "Replaced: “Economy class applies to flights under four hours.”"
  3. Scrolls to the rail: "VERSION 7 IS IN FORCE", "CHANGE “Six-hour flights in economy”", "APPROVED BY Legal (Lim Wei) · Sep 27, CFO (Mei Tan) · Sep 28", "EFFECTIVE October 1".
  4. For the full list, the CSV from the Current rail ("Download the register").
- **Feature that resolves it:** the sentence card and the version receipt (Current tab); the CSV register.
- **What the feature is lacking:**
  - On a phone the card opens 900px below a sentence near the top; nothing visible happens on the tap. [test]
  - The version receipt is under the whole document on a phone (y 1117). [test]
  - No "everything Mei signed" view short of the CSV. [research]
- **Intuitive:** partly. "Click a sentence to see who approved it" is the right promise; on a phone it looks broken.
- **Smart:** yes. The receipt carries role, date, why, and the replaced wording.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-13-phone-current-fold.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-15-phone-current-sentence-card.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-18-phone-top-sentence-tapped-nothing-visible.png

#### Cfo · S8. Too many at once
- **Who and when:** Month end. Six policy changes across four pages plus forty other approvals elsewhere.
- **What they need:** "My queue, worst first, and the routine ones out of my way."
- **What they do in the app:**
  1. Left list: "Expense policy 1 open · 2 queued", "Leave policy none open 1 late", "Waiting on someone · 2".
  2. Report: rows for every pending approver, longest wait first, "23 late" then "4".
  3. Taps a row; the change opens on its page.
- **Feature that resolves it:** the "Waiting on someone" report (board).
- **What the feature is lacking:**
  - Not filtered to the viewer; no "mine" or role filter. [research]
  - No risk or amount column; a comma fix and a limit rise rank by wait days only. [research]
  - No "approve all" (which the research calls a trap, so this is right); no "approve from the row". [research]
- **Intuitive:** yes. One table, one sort.
- **Smart:** partly. Sorting by wait is the proposer's view of smart, not the approver's.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-16-phone-report.png


### Sam Ng · employee, reader

#### Reader · S1. Claiming a meal, checking the limit
- **Who and when:** Sam is filing a claim for a RM 52 dinner from a client trip last week and wants the number before he types it.
- **What they need:** "What is the meal limit today, and do I need the receipt?"
- **What they do in the app:**
  1. Open the board; the left list reads "Expense policy · 1 open · 2 queued". The top bar reads "EXPENSE POLICY · VERSION 7 IN FORCE" with "Current" selected.
  2. Read under "Meals": "The allowance is RM 40 per day." Under "Receipts": "A card statement line is accepted as proof of payment."
  3. Click the allowance sentence. The card reads "THIS SENTENCE · The allowance is RM 40 per day. · Written before tracking · version 7".
  4. Notice the tab "“Raise the meal allowance and require itemi…” · waiting on Legal, HR" and, in the rail, "PAY-512 DECIDED · meal claims over RM 60 need a receipt".
- **Feature that resolves it:** Current tab with "Version 7 is in force" box and the sentence record card, board screen.
- **What the feature is lacking:**
  - The sentence that answers the question has no date and no owner: "Written before tracking · version 7" says nothing about when RM 40 started or who to ask. [both]
  - A raise to RM 60 is under review but the Current page gives no hint on the sentence itself; only the tab title, cut to "Raise the meal allowance and require itemi…", carries it. [test]
  - The Jira decision in the rail says RM 60 needs a receipt while the page says a card line is proof; nothing says which one binds today. [test]
  - No search; Sam has to scroll to find "allowance". [research]
- **Intuitive:** partly. The page reads as a page and "Click a sentence to see who approved it" is clear, but the answer for a pre-tracking sentence is a dead end.
- **Smart:** partly. The receipt per sentence does the thinking for tracked wording; for untracked wording and open changes the reader has to join the dots.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-01-current-laptop.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-03-sentence-no-receipt.png

#### Reader · S2. HR says read and acknowledge
- **Who and when:** A page comment mentions Sam: version 7 is in force, press "I've read version 7". He has four minutes between meetings.
- **What they need:** "Let me acknowledge the thing without reading forty pages again."
- **What they do in the app:**
  1. On the page, the byline popup reads "Version 7 · approved by Legal (Lim Wei), CFO (Mei Tan) · effective October 1" and a link "I’ve read version 7".
  2. On the board, the rail box reads "VERSION 7 IS IN FORCE · CHANGE “Six-hour flights in economy” · APPROVED BY Legal (Lim Wei) · Sep 27, CFO (Mei Tan) · Sep 28 · EFFECTIVE October 1".
  3. Press "I’ve read version 7". The box changes to "✓ You read version 7 on Nov 17" and "Read version 7: 2".
  4. The Must read block now reads "2 read version 7: Lim Wei, Dana Ong".
- **Feature that resolves it:** Read receipt ("I’ve read version N") in the version box on Current and in the byline popup.
- **What the feature is lacking:**
  - No toast; worse, the previous toast "✓ Asked · posted on the page as a comment" stays on screen after the press. [test]
  - Nothing tells him what he is acknowledging beyond one change title; a reader who last read v6 wants the changed sentences listed before he presses. [both]
  - The popup line runs three open changes together with no breaks. [test]
- **Intuitive:** yes. One button, named by version, with a dated tick afterwards.
- **Smart:** yes. The receipt is per version, so the owner's "who last read an older one" needs no form, and nothing is inferred from page views.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-11-popup-byline.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-06-acked-version.png

#### Reader · S3. The rule changed last month, show me what
- **Who and when:** Sam last read version 6 in August. A colleague says travel rules changed. He wants the diff, not the page.
- **What they need:** "What changed since I last read this?"
- **What they do in the app:**
  1. Open Current. The version box reads "Read version 7: 1 · older version: Sam Lee (v6)".
  2. Look for a change list. The tabs show open and queued changes only; there is no "Past" fold on this page because nothing is in the merged list.
  3. Click "Economy class applies to flights under six hours." The card reads "Six-hour flights in economy · Version 7, published Sep 30 by Sam Lee, effective October 1. · Why: The four-hour rule put most regional flights in business class. · Replaced: “Economy class applies to flights under four hours.”"
  4. Click the other six sentences one by one to find out nothing else changed.
- **Feature that resolves it:** Sentence record card ("Replaced: …") on Current; the Past fold when merged changes exist (code only, not in the demo).
- **What the feature is lacking:**
  - No "since you read v6" summary; the app knows his last version and the receipts for v7 but never joins them. [both]
  - Past fold not visible on the demo, so the one place that lists published changes could not be checked by a reader. [test]
  - The receipt dates drop the year ("Sep 30", "October 1"). [test]
- **Intuitive:** partly. The per-sentence receipt is excellent once found; finding what changed is a scavenger hunt.
- **Smart:** no, for this job. The data is there; the thinking (diff since my last read) is left to the reader.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-02-current-sentence-card.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-07-sentence-read.png

#### Reader · S4. Manager says the limit is different
- **Who and when:** Sam's manager says "meals are RM 60 now, Priya raised it". The page still says RM 40.
- **What they need:** "Which of us is right, and from when?"
- **What they do in the app:**
  1. Click the tab "“Raise the meal allowance and require itemi…” · waiting on Legal, HR". The page shows the changed sentence "The allowance is RM 60 per day, or RM 90 in Singapore." with "was: The allowance is RM 40 per day." under it.
  2. Click that sentence. The card reads "Proposed in “Raise the meal allowance and require itemised receipts” · not in force · effective December 1 if approved".
  3. The rail reads "APPROVALS · 1 OF 3 · NAMED BY PRIYA".
  4. Back on Current, RM 40 still stands; the manager is early.
- **Feature that resolves it:** Change tab with in-place diff and the "Proposed in … · not in force" card.
- **What the feature is lacking:**
  - On Current the RM 40 sentence does not say "a change to this sentence is under review"; the reader must guess from a truncated tab title. [test]
  - The "waiting on Legal, HR" state names roles; a reader wants "expected December 1 if approved" on the tab too. [research]
  - A non-approver cannot be simulated in the demo; the rail I saw was Dana's with "YOUR APPROVAL". [test]
- **Intuitive:** yes. "not in force" and "was: …" settle the argument in two clicks.
- **Smart:** yes. The app keeps proposed wording off the Current page and labels it, so a half-approved rule cannot be mistaken for the rule.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-08-under-review-as-dana.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-09-proposed-sentence-card.png

#### Reader · S5. A sentence I do not understand
- **Who and when:** "The allowance is RM 40 per day." Per meal or per day? Does it include drinks? Sam does not want to email HR.
- **What they need:** "Ask whoever wrote this, from the sentence itself."
- **What they do in the app:**
  1. Click the sentence, press "Ask about this sentence". A box with placeholder "One question about this sentence" opens with buttons "Ask", "Cancel", "Close".
  2. Press "Ask" with nothing typed: "Type the question first."
  3. Type the question, press "Ask". Toast: "✓ Asked · posted on the page as a comment".
- **Feature that resolves it:** "Ask about this sentence" on the record card (round-one fix 5), posts a page comment mentioning the proposer.
- **What the feature is lacking:**
  - For a pre-tracking sentence there is no proposer to mention, so the question lands on the page with nobody named; the toast does not say so. [test]
  - No way to see the answer from the card later; Sam has to watch page comments. [both]
  - No short answer from the policy itself even when the Why text already holds it. Research gives no first-hand employee view on an AI "can I claim this?" answer; the only related voice is "Sometimes it picks the old one", so any answer would have to quote the in-force sentence and its date. Low confidence. [research]
- **Intuitive:** yes. The form lives on the sentence and refuses an empty send.
- **Smart:** partly. Routing to the proposer is the right default; silence when there is no proposer is not.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-04-ask-form.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-05-ask-sent.png

#### Reader · S6. New joiner wants the owner
- **Who and when:** First week. Sam's onboarding checklist says "read the expense policy". He wants to know who owns it before he trusts it.
- **What they need:** "Who owns this policy and when was it last signed off?"
- **What they do in the app:**
  1. Open Current. The version box reads "APPROVED BY Legal (Lim Wei) · Sep 27, CFO (Mei Tan) · Sep 28 · EFFECTIVE October 1".
  2. Click the travel sentence: "Proposed by Sam Lee. Approved by Lim Wei (Legal, Sep 27), Mei Tan (CFO, Sep 28)."
  3. Look for an owner line. The Must read block says "BY MAY 1, 2027" but not who set it.
- **Feature that resolves it:** Version box on Current, record card per sentence.
- **What the feature is lacking:**
  - No "Owner" or "Ask HR" line; approvers of the last change stand in for the owner, and `review.by` (the person who set the due date) is stored but not shown. [both]
  - The intro sentence "This policy covers expenses claimed by staff…" and every Meals and Receipts sentence are "Written before tracking", so most of the page has no sign-off for a new joiner. [test]
- **Intuitive:** partly. Roles with names ("Legal (Lim Wei)") read well; the absence of an owner is noticed.
- **Smart:** partly. Inferring an owner from the last approval is honest, but the app could say "last signed by" instead of leaving it implied.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-01-current-laptop.png

#### Reader · S7. Prove I read it
- **Who and when:** Six months on, a disputed claim. Finance asks whether Sam had read the version in force at the time.
- **What they need:** "Show that I read version 7, and when."
- **What they do in the app:**
  1. Open Current. The box reads "✓ You read version 7 on Nov 17".
  2. Click the travel sentence: "Read this wording: 3 of 4 · Lim Wei, Sam Lee, Dana Ong" and "✓ You read it Nov 17".
  3. The rail offers "AUDIT REGISTER · Download CSV" which carries "read version" and "read at" rows.
- **Feature that resolves it:** Read receipts per version and per sentence; the CSV register.
- **What the feature is lacking:**
  - The receipt shows only the latest read; once version 8 lands the box will say he read 7 under "older version", with no history of each version he acknowledged. [both]
  - The CSV is the auditor's tool, not a personal receipt; a reader wants one line he can paste. [research]
- **Intuitive:** yes. The dated tick is where he pressed it.
- **Smart:** yes. Reads bind to a version and to a wording, which is exactly what a dispute asks for.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-06-acked-version.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-07-sentence-read.png

#### Reader · S8. On the Must read list with a due date
- **Who and when:** Dana put Sam on the list with a May 1, 2027 date. He opens the page in April after the reminder comment.
- **What they need:** "Tell me I am on the list, by when, and let me tick it."
- **What they do in the app:**
  1. Open Current. The rail block reads "MUST READ · 4 · BY MAY 1, 2027 · 1 read version 7: Lim Wei · 3 have not: Sam Lee (last read v6), Dana Ong, Priya".
  2. Find his own name in the "have not" list.
  3. See "Add a person by name", a "×" on every chip including his own, and "Change date". Press "×" on his own chip: "✓ Removed Dana Ong from Must read" (the demo viewer), list drops to 3.
  4. Press "I’ve read version 7" in the version box above.
- **Feature that resolves it:** Must read block (audienceBlock) and the version read receipt, Current tab.
- **What the feature is lacking:**
  - No line addressed to the viewer ("You must read version 7 by May 1, 2027"). [both]
  - A listed reader can remove himself and move the date; no role gate in the panel or in `audience` / `reviewDue`. [test]
  - The tick lives in a different block from the list, so the list says "have not" until he scrolls up. [test]
- **Intuitive:** no. The block is the owner's dashboard, shown unchanged to the person it is about.
- **Smart:** partly. Reminders three days before and on the day are built in; the thinking stops at who the viewer is.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-16-mustread-self-removed.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-12-phone-current-sentence.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/reader-18-phone-allowance-tap-viewport.png


### Grace Ho · internal audit

#### Auditor · S1. Every policy change in twelve months
- **Who and when:** Grace, two weeks before the ISO 27001 surveillance audit. The auditor's request list says "all changes to information security policies in the period, with approvals".
- **What they need:** "One file per policy, every version, who approved, when, and whether anything was changed outside the process."
- **What they do in the app:**
  1. Open the board, pick "Expense policy" under "PAGES WITH CHANGES".
  2. Press "Current", read "VERSION 7 IS IN FORCE".
  3. Under "AUDIT REGISTER" press "Download CSV"; toast "✓ Downloaded Expense-policy-audit-register.csv · 23 rows".
  4. Open the CSV: a `version` row, four `receipt` rows (v4, v5, v5, v7), approval rows with `state` "open" or "scheduled", `read`, `must read`, `review due` rows.
  5. Repeat for "Leave policy" and every other page.
- **Feature that resolves it:** Audit register CSV, on the Current rail.
- **What the feature is lacking:**
  - One page per download; no cross-page register. [test]
  - No proposal id, page id or revision column; `version` means two things. [test]
  - No account ID on approval rows or on the publisher. [both]
  - No date range; the auditor asked for twelve months, the file is all time. [test]
- **Intuitive:** partly. The button is where the receipt is, but "23 rows" says nothing about what kinds of rows.
- **Smart:** yes. The register already joins approvals, reads and the audience; nobody has to screenshot history.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/auditor-02-current.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/auditor-03-csv-toast.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/auditor-register-expense-policy.csv

#### Auditor · S2. Prove Legal approved this exact sentence
- **Who and when:** The finance auditor reads "Economy class applies to flights under six hours." on the live page and asks whether Legal signed that wording before it went live.
- **What they need:** "Show me the approval for this sentence, dated before publish, by Legal, on this wording."
- **What they do in the app:**
  1. Press "Current", "Click a sentence to see who approved it", click the sentence.
  2. The rail reads "THIS SENTENCE", "Version 7, published 30 Sept by Sam Lee, effective 1 October.", "Proposed by Sam Lee. Approved by Lim Wei (Legal, 27 Sept), Mei Tan (CFO, 28 Sept).", "Replaced: “Economy class applies to flights under four hours.”"
  3. Match the CSV `receipt` row: "Lim Wei (Legal, 2026-09-27T09:00:00.000Z)", `published at` "2026-09-30T09:00:00.000Z".
- **Feature that resolves it:** the sentence record card on Current and the `receipt` row in the register.
- **What the feature is lacking:**
  - Approval date on screen has no year and no time; the auditor compares against a publish date. [both]
  - No account ID beside "Lim Wei"; a name is not identity. [both]
  - The card does not say the approval was bound to revision N of the change; the Approvals block does, the receipt does not. [test]
- **Intuitive:** yes. Click the sentence, the answer is one card.
- **Smart:** yes. "Replaced:" and the ticked-by line give before, after and who, without a diff tool.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/auditor-04-sentence-record.png

#### Auditor · S3. A version published outside the process
- **Who and when:** During fieldwork the auditor finds version 8 in Confluence history with no approval. Grace has to explain it.
- **What they need:** "List every page version the app did not produce, who wrote it and when, so I can file it as an exception."
- **What they do in the app:**
  1. On a live site the Current rail shows "Published without approval" with "Version N · date · name" lines and an "Audit register" link (`main.ts:628-635`).
  2. The CSV carries `outside` rows: `why` "published without approval", `state` "in history" (`main.ts:695`).
  3. On the demo: no banner, "current.past-fold-count" 0; the `integrity` call is skipped in demo mode (`main.ts:164`).
- **Feature that resolves it:** the integrity banner and `outside` rows (`src/proposals.js:245-249`, `src/index.js:217-224`).
- **What the feature is lacking:**
  - Not visible on the demo, so unproven here; smoke item 43 is still open in PERSONA-FIXES 03. [test]
  - An outside version stays in force with no "re-approve" prompt; the ISMS owner's expectation is re-approval on edit. [research]
  - No diff of what the outside edit changed. [research]
- **Intuitive:** partly. The banner is clear; the register row's `title` column holds the version message, which is not a title.
- **Smart:** yes. The exception is computed from history, not declared by anyone.
- **Screenshots:** none on the demo (no outside versions); code cited above.

#### Auditor · S4. A withdrawn change
- **Who and when:** The auditor sees an approval comment on the page for a change that never appeared. Grace must show it was withdrawn, by whom, and that nothing published.
- **What they need:** "The record of the withdrawn change: what it asked, who had approved, who pulled it."
- **What they do in the app:**
  1. Open the "Past" fold on the tab strip; a withdrawn change reads "“title” · withdrawn" (`main.ts:1257`).
  2. The rail head reads "Withdrawn by name · date" (`main.ts:800`).
  3. The CSV carries a `withdrawn` row with `person` and `at`, plus its `approval` rows with `state` "withdrawn" (`main.ts:701-702`).
- **Feature that resolves it:** the Past fold and the `withdrawn` row.
- **What the feature is lacking:**
  - Not on the demo: no merged or withdrawn proposal in the demo list, so the Past fold never renders. [test]
  - No reason for the withdrawal is recorded (`src/proposals.js:25` stores at, by, byId only). [research]
- **Intuitive:** partly. "Past" hides withdrawn changes next to published ones; the auditor wants exceptions apart.
- **Smart:** partly. The record is kept, but nothing says why.
- **Screenshots:** none on the demo; code cited above.

#### Auditor · S5. Who did not read by the due date
- **Who and when:** SOC 2 evidence week. The auditor samples the Must read list for the expense policy and asks who read version 7 by the due date.
- **What they need:** "Names, the version they read, the timestamp, and the due date, in one row each."
- **What they do in the app:**
  1. Current rail: "MUST READ · 4 · BY 1 MAY 2027", "1 read version 7: Lim Wei", "3 have not: Sam Lee (last read v6), Dana Ong, Priya".
  2. Change the date to 2026-11-01: "Overdue since 1 November · 3 still to read".
  3. CSV: four `must read` rows, `effective` "2027-05-01", `read version` "7", "6", "never", "never"; two `read` rows with `read at`.
- **Feature that resolves it:** the Must read block and the `must read` and `read` rows.
- **What the feature is lacking:**
  - No on-time or late verdict per person; Grace joins `read` to `must read` by hand. [both]
  - The due date and list are editable by any viewer with no history; the overdue state vanishes if someone moves the date. [both]
  - A re-ack overwrites the earlier ack (`src/index.js:280`), so "read v6 on 14 Aug" is lost once Sam reads v7. [research]
  - The ack takes the version from the client (`src/index.js:277`), not from the page. [test]
- **Intuitive:** yes. "3 have not:" with last-read versions is the sentence the auditor wants.
- **Smart:** partly. Reminders run three days before and on the day, but the evidence of lateness is not written down.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/auditor-10-mustread-overdue.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/auditor-11-mustread-after-remove.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/auditor-register-after-edits.csv

#### Auditor · S6. Approver changes mind after publish
- **Who and when:** The CFO emails that she "never agreed to RM 90 in Singapore" after version 8 is live. The auditor asks what the record shows.
- **What they need:** "Prove the approval was given on this revision before publish and that nothing could have altered it since."
- **What they do in the app:**
  1. Approvals block on the change: "Mei Tan APPROVED CFO 12 Nov"; Lim Wei "EARLIER WORDING" opens "Revision 1 · approved 11 Nov" with the two sentences he signed.
  2. CSV `approval` rows: `why` "revision 2", `sentence` with the signed wording, `at` "2026-11-12T08:30:00.000Z".
  3. After publish: `object` is refused ("This change is already published, scheduled or withdrawn.", `src/index.js:349`) and `review` is refused ("This change is not under review.", `:531`).
- **Feature that resolves it:** revision-bound approvals, the earlier-wording fold and the frozen receipt (`src/proposals.js:157-177`).
- **What the feature is lacking:**
  - `approve` is not refused after publish (`src/index.js:362-367`); a direct call rewrites the live `at`. [test]
  - The version receipt and the CSV `version` row read the live proposal, not the receipt (`main.ts:296`, `:694`). [test]
  - No way to record a post-publish dissent as an event; it would live only in email. [research]
- **Intuitive:** yes. "EARLIER WORDING" plus the fold shows exactly what was signed.
- **Smart:** yes. Approval bound to a revision is the thing Confluence approvals get wrong in the research.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/auditor-05-approver-rail.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/auditor-06-earlier-wording.png

#### Auditor · S7. The author approving their own change
- **Who and when:** Segregation-of-duties test. The auditor picks a change and asks whether the proposer could have approved it.
- **What they need:** "Show me the rule, and show me a case where the author was also an approver."
- **What they do in the app:**
  1. `?demo&mine`: Dana is author and HR approver. Rail reads "YOUR APPROVAL you proposed this", "Legal (Lim Wei) and CFO (Mei Tan) decide"; no "Approve" button, no "Looks right" button.
  2. "APPROVALS · 1 OF 3 · NAMED BY DANA ONG" still lists "Dana Ong WAITING HR".
  3. Backend: "You proposed this change; the other approvers decide." (`src/index.js:366`, `:628`); propose refuses an author in a list of two or more (`:244`).
- **Feature that resolves it:** `selfApprovalBlocked` (`src/proposals.js:121`) and the "you proposed this" block.
- **What the feature is lacking:**
  - A sole approver who is the author may self-approve (`reviewers.length > 1` test); the register does not mark it. [both]
  - "NAMED BY DANA ONG" says the author picked the approvers; nothing says a page owner agreed to that list (open item in PERSONA-FIXES 00). [research]
  - The Approvals block counts Dana as "WAITING" on a change she cannot approve; "1 OF 3" can never reach 3 of 3 unless the rule counts her out. [test]
- **Intuitive:** yes. The rule is on screen in one line.
- **Smart:** partly. It blocks the shortcut, but the one-person exception leaves a hole the auditor must find by reading code.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/auditor-07-proposer-mine.png

#### Auditor · S8. Export evidence for one control
- **Who and when:** Vanta's control "Policies are reviewed and approved annually" needs one file per policy. Grace has fifteen minutes.
- **What they need:** "One file that shows the in-force version, its approvers, the review due date, and that the queued changes are approved."
- **What they do in the app:**
  1. Current, "Download CSV". The `version` row reads `state` "in force", approvers with ISO timestamps, `published by` "Sam Lee".
  2. The `review due` row: `effective` "2027-05-01", `person` "Dana Ong".
  3. Scheduled change "Answer disputed claims within 10 days": "APPROVALS · 3 OF 3 · NAMED BY SAM LEE", "PUBLISH Publishes as version 8 on 1 January 2027."; its CSV rows carry `state` "scheduled".
  4. "Cancel the 1 January 2027 publish", "Yes, cancel": toast "✓ Publish cancelled · approvals stand · press Publish when ready"; tab now reads "ready to publish".
- **Feature that resolves it:** the register, the version receipt, the scheduled-change rail.
- **What the feature is lacking:**
  - No filter by row type; the control needs `version`, `review due` and `approval` rows only. [test]
  - The cancelled publish leaves no row; the register after cancel looks like it was never scheduled. [test]
  - No hash or page-body checksum on the version row, so "unchanged since approval" rests on the outside-version check alone. [research]
- **Intuitive:** yes. The scheduled rail says the version number and date in one sentence.
- **Smart:** yes. "approvals stand" after cancel is the right call and it says so.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/auditor-08-scheduled-change.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/auditor-09-cancel-publish.png · /Users/natalieleong/Desktop/codegeist-previews/personas3/auditor-01-report.png


### Dana Ong · HR director, space owner

#### Owner · S1. Setting up twelve pages on Monday
- **Who and when:** Dana, the week the app is installed. Twelve policy pages, the same three approvers on most of them.
- **What they need:** "Tell it once who approves HR policies and stop asking me per page."
- **What they do in the app:**
  1. Open the board. Left list reads "PAGES WITH CHANGES" with "Expense policy / 1 open · 2 queued" and "Leave policy / none open / 1 late". Ten other pages are not there (no changes yet).
  2. Open a page, press "Propose your edits · 2 sentences", reach "Step 3 of 4 / WHEN AND WHO / From when, and who signs it off?" and type each approver into "Add an approver by name", then a role into "Approves as (Legal, HR, CFO)".
  3. Repeat per change, per page.
- **Feature that resolves it:** None. Approvers live on the change (step 3 of propose), not on the page or the space.
- **What the feature is lacking:**
  - No per-page or per-space default approvers [both] (`src/index.js:239`, `:247`; `main.ts:1098-1108`).
  - Roles are free text per change; "Legal" is retyped each time [test]. Open call in section 00.
  - Pages with no change are invisible on the board, so there is no "set up all twelve" place [test] (`src/index.js:180`).
- **Intuitive:** partly. Step 3 is clear for one change; it does not scale to a space.
- **Smart:** no. It remembers nothing between changes.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-01-board-approver.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-10-propose-3-past-date.png

#### Owner · S2. A new policy page with no approvers yet
- **Who and when:** A Rovo draft lands on the Expense policy. Dana opens the board on Tuesday.
- **What they need:** "Pick the approvers for this draft and send it."
- **What they do in the app:**
  1. Tab strip shows "AI DRAFT “Align travel class with the new budget” · pick approvers".
  2. Click it. The propose flow opens at "Step 2 of 4" with "✓ CHANGES / 1 sentence" already filled and "WHY / What is this change, and why?" empty.
  3. Fill Why, go to step 3, add approvers, send.
- **Feature that resolves it:** The AI draft row, which adopts the draft into the propose flow (`src/index.js:245-247`, `adoptId`).
- **What the feature is lacking:**
  - The draft carries no approvers and no suggestion of who usually approves this page [both].
  - "pick approvers" lands on step 2 (Why), not step 3 (Who); the label promises the wrong step [test].
  - Step 3 lets you add yourself alongside others; the refusal "Approvers: only you, or only other people" comes on Next, not at the add [test] (`main.ts:1108`, `stepMissing`).
- **Intuitive:** partly. The row label and the landing step disagree.
- **Smart:** partly. Adopting the draft keeps its id and origin; it does not suggest approvers.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-18-ai-draft-pick-approvers.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-21-propose-3-self-refused.png

#### Owner · S3. Everything open, Monday morning
- **Who and when:** Dana, 9am Monday, coffee, twelve pages.
- **What they need:** "One screen with every change still waiting, who it waits on, and how long."
- **What they do in the app:**
  1. Left list: "Waiting on someone · 2". Click.
  2. Table "Waiting on someone" with columns "PAGE / CHANGE / WAITING ON / DAYS": "Leave policy / “Count public holidays in leave” · Priya / Legal (Lim Wei), HR (Dana Ong) / 23 late" and "Expense policy / “Raise the meal allowance and require itemised receipts” · Priya / Legal (Lim Wei), HR (Dana Ong) / 4".
  3. Footer "Late after seven days without an answer."
  4. Click the late row to open that change.
- **Feature that resolves it:** The report view ("Waiting on someone"), `main.ts:1271-1289`, fed by `waitingReport` in `src/index.js:191`.
- **What the feature is lacking:**
  - No filter by approver ("show me what waits on Lim") and no sort control [both].
  - No "remind" from the row; chasing still means a message by hand [research]. The hourly job reminds Must read lists only (`src/index.js:459-478`), never approvers.
  - Seven days is fixed; no per-space setting [test] (footer text).
  - Queued and scheduled changes do not appear, so "what publishes this month" is not on this screen [test] (`isQueued` excluded at `src/index.js:186`).
  - Demo only: the row click stays on Expense policy because `if (!demo()) await reload()` (`main.ts:1281`).
- **Intuitive:** yes. Four columns, late in red, one click to the change.
- **Smart:** partly. Late is computed and ordered oldest first; nothing is actionable from the row.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-02-report.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-03-report-row-click.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-20-phone-report.png

#### Owner · S4. An approver who left the company
- **Who and when:** Lim Wei resigned. Two changes wait on "Legal (Lim Wei)", one for 23 days.
- **What they need:** "Swap Lim for the new counsel without losing Mei's approval."
- **What they do in the app:**
  1. Open the change. Approvals block: "APPROVALS · 1 OF 3 · NAMED BY PRIYA", row "Lim Wei / EARLIER WORDING / Legal / 1 suggestion · waiting 6 days · reworded 4 days ago".
  2. Look for a way to change the approver. None on the block; the only link is "Print for approvers outside Confluence".
  3. Ask Priya to withdraw and re-propose with the new approver.
- **Feature that resolves it:** None. Reviewers are fixed at propose (`src/index.js:247`); `revise()` and every other resolver keep them (`src/proposals.js:8`).
- **What the feature is lacking:**
  - No replace or delegate action on an approver [both] (research H10, H11, H12).
  - A deactivated account is never detected; the row keeps "waiting N days" for ever [research].
  - Re-proposing resets the other approvals; nothing carries them [test] (new proposal id, empty `approvals`).
- **Intuitive:** no. There is no affordance where the user looks.
- **Smart:** no.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-01-board-approver.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-14-queued-change.png

#### Owner · S5. Whole sales team on Must read with a due date
- **Who and when:** New expense rules in force. Dana must have the sales team read them by the end of the month.
- **What they need:** "Add Sales, set a date, and let it nag them, not me."
- **What they do in the app:**
  1. Current tab, rail block "MUST READ · 4 · BY MAY 1, 2027", lines "1 read version 7: Lim Wei" and "3 have not: Sam Lee (last read v6), Dana Ong, Priya".
  2. Type into "Add a person by name", click "Mei Tan". Toast "✓ Added Mei Tan to Must read · by May 1, 2027"; label "MUST READ · 5 · BY MAY 1, 2027".
  3. Type "Lim", click "Lim Wei": "Lim Wei is already on the list".
  4. Pick a date, press "Change date": "✓ Must read by December 1 · reminders three days before and on the day".
  5. Clear the date, "Change date": "✓ Due date cleared · no reminders". Button reverts to "Set a date".
- **Feature that resolves it:** Must read block on the Current tab (`main.ts:650-684`), reminders in `remindAudiences` (`src/index.js:459-478`): three days before and on the day, only to people who have not read, once per stage, stops when everyone has read.
- **What the feature is lacking:**
  - No group or team add; one name at a time [both] (`src/index.js:265-266`).
  - New joiners are not picked up; the list is static [research] (H13).
  - Reminder cadence is fixed at two sends; no escalation to a manager after the date [research].
  - No "who has read" view across all twelve pages; the count lives per page only [test] (board lists pages with changes only, `src/index.js:180`).
  - Year dropped on current-year dates: "BY DECEMBER 1" [test] (`yearOf`).
  - Any viewer can add or remove people [test] (`src/index.js:270`, no owner check).
  - Remove has no confirm or undo [test].
- **Intuitive:** yes. Add, chips, date, overdue line "Overdue since November 1 · 4 still to read" all read right.
- **Smart:** yes. Reminders go only to the unread and stop on completion, which is the thing research says vendors get wrong (H13, H19).
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-04-current-mustread.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-05-mustread-added.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-06-mustread-duplicate.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-07-mustread-date.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-08-mustread-overdue.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-09-mustread-cleared.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-19-phone-current-mustread.png

#### Owner · S6. A change that must publish on the first
- **Who and when:** Finance wants the disputed-claims deadline in force on 1 January. Approvals are done in November.
- **What they need:** "Approve now, publish on the first, and let me pull it if something changes."
- **What they do in the app:**
  1. Tab "“Answer disputed claims within 10 days” · effective January 1, 2027". Rail: "Publishes as version 8 on January 1, 2027." and "APPROVALS · 3 OF 3 · NAMED BY SAM LEE".
  2. Press "Cancel the January 1, 2027 publish". Row "Cancel the January 1, 2027 publish? Approvals stay." with "Yes, cancel" and "Keep it".
  3. "Yes, cancel": toast "✓ Publish cancelled · approvals stand · press Publish when ready". Left list "Expense policy / 2 open · 1 queued". Tab now reads "· ready to publish". Button "Publish on January 1, 2027".
  4. Press it: toast "✓ Publishes January 1, 2027 · approvals stand until then". Left list back to "1 open · 2 queued".
  5. At step 3 of a new change, a past date shows "January 1, 2020 is past · it publishes as soon as everyone approves".
- **Feature that resolves it:** Scheduled publish and cancel (`merge` and `unschedule`, `src/index.js:425-452`), the hourly trigger `publishDue` (`src/index.js:480-508`, manifest `interval: hour`), the version number counting the queue ahead (`main.ts:981`).
- **What the feature is lacking:**
  - The time of day is "some hour on the date" in the scheduler's timezone; nothing on screen says when on the first it lands [test] (`today(tzOffsetMinutes)` at `src/index.js:494`).
  - Scheduled changes are missing from "Waiting on someone", so the month's publish calendar has no screen [test].
  - If the page moves before the date the publish stops with "Scheduled publish stopped: …" on the change; the owner is told by a page comment, not on the report [test] (`src/index.js:499-504`).
- **Intuitive:** yes. Every line says what stands and what happens next.
- **Smart:** yes. The version number accounts for the queue; cancel keeps the approvals; a past date is explained, not rejected.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-14-queued-change.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-15-publish-cancelled.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-16-publish-scheduled.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-10-propose-3-past-date.png

#### Owner · S7. "Is the new limit in force?"
- **Who and when:** A sales manager pings Dana: is RM 60 the meal limit now?
- **What they need:** "Answer in one line with who signed it and since when."
- **What they do in the app:**
  1. Current tab header "EXPENSE POLICY · VERSION 7 IN FORCE". Rail "VERSION 7 IS IN FORCE / CHANGE “Six-hour flights in economy” / APPROVED BY Legal (Lim Wei) · Sep 27, CFO (Mei Tan) · Sep 28 / EFFECTIVE October 1".
  2. Page text still says "The allowance is RM 40 per day." The RM 60 wording is on the tab "“Raise the meal allowance and require itemi…” · waiting on Legal, HR".
  3. Reply: no, RM 40 is in force; RM 60 waits on Legal and HR.
- **Feature that resolves it:** Current tab plus the version receipt (round one fix 6), and the sentence record card on "?demo&current&sentence".
- **What the feature is lacking:**
  - The receipt names the last change only; the question "which change set RM 40" needs the sentence card click [test].
  - No per-sentence "will change on <date>" marker on Current for queued changes [test].
  - Year missing on "EFFECTIVE October 1" [test].
- **Intuitive:** yes. "VERSION 7 IS IN FORCE" with approvers and the effective date is the answer managers ask for (research H4, H7).
- **Smart:** partly. It knows what is in force; it does not say what is about to change a sentence.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-04-current-mustread.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-13-propose-4.png

#### Owner · S8. Buy this or Comala
- **Who and when:** Dana, budget season, with the IT admin who installs apps.
- **What they need:** "Will this replace a workflow app for twelve pages without a per-page setup, and what does it cost us in admin time?"
- **What they do in the app:**
  1. Count the setup: approvers per change (step 3), Must read per page (rail), due date per page. No space settings screen beyond "Channels are set by a Confluence admin under Settings → Policy review." (`src/index.js:166`).
  2. Download the register: "Download CSV" under "AUDIT REGISTER" (24 rows on the demo).
  3. Weigh it against the open gaps in S1, S4 and S5.
- **Feature that resolves it:** The register CSV and the sentence-level receipts are the differentiator; the approval model is the weak side.
- **What the feature is lacking:**
  - No space defaults, no groups, no delegate: the three things a space owner compares first [both].
  - No space-wide read dashboard for auditors sampling staff (H6) [research].
  - Forge storage keys per page with a 50-page list cap (`src/index.js:180`) [test].
  - Every change on a page, with its revision history, sits in one stored value (`storage.set(proposalsKey(pageId), list)`, `src/index.js:251`); Forge caps a value at 240 KiB (C17), so a busy policy page has a ceiling nothing on screen warns about [both].
- **Intuitive:** partly. Everything on a page is clear; nothing at space level exists.
- **Smart:** partly. Per-sentence receipts, reminders that stop, scheduled publish are smart; approvals are manual every time.
- **Screenshots:** /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-01-board-approver.png, /Users/natalieleong/Desktop/codegeist-previews/personas3/owner-22-landscape-report.png


## 03. What their peers say (research digest)


### Priya Nair · HR ops, proposer

Sources: 14 Atlassian Community / Microsoft Q&A / HN threads read in full, 4 Atlassian Marketplace review feeds (93 reviews), 2 AWS Marketplace review feeds (Vanta, Drata), 1 practitioner blog. Reddit, G2, Capterra, GetApp, TrustRadius all refused (403). No readable PolicyTech, ConvergePoint or DocuSign-for-policy review text was found; those are gaps, not "no complaints". Four quotes were re-fetched and matched verbatim.

| Claim | What users say (quote + URL) | Sources | Confidence |
|---|---|---|---|
| Native Confluence has no approval gate; teams stitch statuses, comments, Jira and automation | "there's no approval workflow out of the box" https://community.atlassian.com/forums/Confluence-questions/Document-approval-process-in-Confluence/qaq-p/1108576 | 7 | high |
| DIY workarounds are heavy and hollow | "a glorified label that doesn't really do anything" https://community.atlassian.com/forums/Confluence-questions/Content-review-similar-to-Git-pull-requests/qaa-p/2632504 | 4 | high |
| An approval must bind to the exact version; a later edit must invalidate it | "the page still shows as "Approved" even though the content has changed" https://community.atlassian.com/forums/Confluence-questions/Approvals-for-Document-Changes/qaq-p/3173202 | 4 | medium |
| The opposite failure also hurts: any trivial edit wipes every reviewer and the chain restarts | "any change (checkboxes / updating the page / whatever) will remove all the reviewers" https://marketplace.atlassian.com/rest/2/addons/com.comalatech.workflow.approvals/reviews?hosting=cloud&limit=50 | 2 | high |
| Edits must stay invisible to readers until approved | "anyone viewing the page would not be able to see the recent changes" https://community.atlassian.com/forums/Confluence-questions/Is-there-a-way-of-having-page-admins-approve-a-change-to-the/qaq-p/2465418 | 4 | high |
| The audit record (who, when, which version) must live on the document | "have that approval documented within the document being approved" https://community.atlassian.com/forums/Confluence-questions/Approvals-for-Document-Changes/qaq-p/3173202 | 3 | high |
| "What changed" means a version compare with highlights | "compare versions and highlight changes made as part of the version" https://community.atlassian.com/forums/Confluence-questions/approval-workflow-and-version-changes/qaa-p/3242435 | 2 | medium |
| Notifications must repeat until the approver acts; silent non-delivery is a real failure | "notification should be triggered until page owner mark his confirmation" https://community.atlassian.com/t5/Confluence-questions/Document-Review-Reminder/qaq-p/2906433 · "Have yet to receive a single notification." https://marketplace.atlassian.com/rest/2/addons/net.customware.confluence.plugin.pageapproval/reviews?hosting=cloud&limit=50 | 6 | high |
| One at-a-glance view of every page's review status | "at-a-glance, we can monitor the status of our full library" https://community.atlassian.com/t5/Confluence-questions/Establishing-a-workflow-driven-review-cycle-for-a-client-facing/qaq-p/2739321 | 3 | medium |
| Finding the previously approved version is confusing | "Clicking on revision history does not show this" https://community.atlassian.com/forums/Confluence-questions/Comala-Document-Management-Cannot-see-approved-version/qaq-p/1949175 | 2 | medium |
| The mental model is a Git pull request; HN pushback says a PR gate on a wiki is friction when a plain edit was expected | "something similar to a Git pull request" (same PR thread) · "a request for approval (pull request) instead of an actual edit" https://news.ycombinator.com/item?id=32150688 | 3 | medium |
| Approved pages should be locked against editing | "you should block rights to update a approved page!" (same page-approval review feed) | 3 | high |
| Anyone with edit rights can alter the workflow itself | "everyone with edit-rights can change an approval-workflow." (same page-approval review feed) | 1 | medium |
| Setup split across JSON and a visual editor; learning curve | "some of the features are available only in JSON" https://marketplace.atlassian.com/rest/2/addons/com.comalatech.workflow/reviews?hosting=cloud&limit=50 | 5 | high |
| Reminders with a controllable cadence, auto reset, group approval are the asks | "ability to auto reset the approval flow" (same page-approval review feed) | 3 | medium |
| Auditors ask who approved which wording and when | "when did this policy language change and who approved it?" https://amitkoth.com/grc-platforms-less-useful-ai/ | 1 | medium |
| A reminder that a review is due is the low bar, not value | "The platform reminded you that a policy review was due." https://amitkoth.com/grc-platforms-less-useful-ai/ | 1 | medium |
| UI redesigns that add clicks lose credit | "it's now a few clicks away rather than just one click" https://aws.amazon.com/marketplace/reviews/reviews-list/B09ZK1BZZP?page=1 | 2 | medium |
| Only one user mentions AI, as a change summary for the approval ticket; nobody asks for AI rewrites or auto-approval | "a Rovo agent that generates a summary and keywords" https://community.atlassian.com/forums/Confluence-questions/Approvals-for-Document-Changes/qaq-p/3173202 | 1 | low |

Not found in any source read: approvers editing instead of commenting, re-approval after a typo raised by a user (vendors address it), scheduled effective dates, per-line comments. Those stay unverified for this persona.

**Frictions**
- No gate at all in native Confluence; the stitched-together versions are "a glorified label".
- Approvals that survive edits, and approvals that die on any edit. Both are complained about.
- Approvers not told, or told once and never again.
- No way to see which version was approved, or the diff between the approved one and now.
- Anyone with edit rights can change the workflow or the approved page.

**Expectations**
- Approval bound to the exact wording; a later edit invalidates it.
- A highlighted compare of what changed, next to the approval.
- Reminders that repeat until the approver acts.
- One view of every page's status.
- The record (who, when, which version) on the document itself, exportable for auditors.
- Readers do not see the change until it is approved.

**Intuitive vs confusing**
- Intuitive: pick the approver, the status flips, the comment posts itself; fits Confluence versioning.
- Confusing: switching apps to start a review; JSON for some settings; page history not showing the approved version; a redesign that adds clicks.

**Smart vs not smart**
- Smart: auto reset of the approval when the page changes; reminders with a cadence; an AI summary of what changed (one mention, low confidence).
- Not smart: "automated evidence collection" read as marketing; alert volume that overwhelms; a reminder as the only value.


### Farah Lim · in-house counsel, approver

Eleven sources read in full (Atlassian Community x3, Atlassian Marketplace reviews of Comala x50, HN comments by lawyers x8, ACC Docket, Draftable x2, Juro, Vaquill, PeerSpot). Reddit and G2 blocked automated reads (403); their claims below come from search snippets only and are marked low.

| Claim | What users say (quote + URL) | Sources | Confidence |
|---|---|---|---|
| An approval must bind to the exact version; a page that stays editable after approval makes the approval worthless | "Resetting approvals for a page, if it's edited" (Koloman Pfeffer); "bypass an approval by turning a page into a live document" (Jimi Wikman) https://community.atlassian.com/forums/Confluence-Cloud-Admins-articles/Approvals-in-Confluence-now-on-Open-Beta/ba-p/3260508 · "bind the approval to the page" (Flowdence) https://community.atlassian.com/forums/Confluence-questions/Approvals-for-Document-Changes/qaa-p/3173360 · "restrict editing based on workflow status" (Comala review, 2025) https://marketplace.atlassian.com/apps/142/comala-document-management/reviews | 3 threads, 5 voices | high |
| Lawyers do not trust the other side's redline; they re-run their own comparison every round | "does not truly reflect all changes" (Green) https://corporatecounselnow.com/node/3881 · "verify all changes by running your own comparisons" https://www.draftable.com/draftable-legal-blog/how-to-track-changes-in-contracts-during-negotiations · "I never trust the received file's track changes" (beagle3) https://hn.algolia.com/api/v1/search?query=lawyers%20track%20changes%20redline&tags=comment | 3 | high |
| Track Changes is unreadable after a few rounds; what they want is per-fragment provenance | "after three redlines it's basically incomprehensible" (mark212); "know in which version a particular fragment of language was inserted" (FrobeniusTwist) https://hn.algolia.com/api/v1/search?query=lawyers%20track%20changes%20redline&tags=comment | 2 lawyers, 4 comments | high |
| Signing is the risk point: the signed copy must be proven equal to the reviewed copy | "cannot rely on the PDF version to be the same" https://www.draftable.com/draftable-legal-blog/how-to-ensure-a-contract-hasnt-been-changed-before-signing · "link the executed copy back to the version that received approval" https://www.vaquill.ai/blog/platforms-version-changes-legal-documents | 2 (vendor blogs) | medium |
| Comments get detached and scattered; working out which suggestion was accepted is manual | "piece together comments from different locations" (Fouty) https://corporatecounselnow.com/node/3881 · "tedious work" to check whether each redline was accepted; history "hard to locate and understand" https://juro.com/learn/redline-google-docs | 2 | medium |
| The record has to be exportable for audit | "how logs are kept, managed, and how they can be exported" (Jimi Wikman) https://community.atlassian.com/forums/Confluence-Cloud-Admins-articles/Approvals-in-Confluence-now-on-Open-Beta/ba-p/3260508 · "Cannot use the cloud version for CFR part 11 compliance." (Comala review, 2021) https://marketplace.atlassian.com/apps/142/comala-document-management/reviews | 2 | high |
| Native Confluence approval is a label, not a review; people want a pull-request shape | "a glorified label that doesn't really do anything" (Kristian Klima); "great to see even a simple approval workflow" (Gareth Budge) https://community.atlassian.com/forums/Confluence-questions/Content-review-similar-to-Git-pull-requests/qaa-p/2632504 · "Confluence's built-in options are quite limited here" (Yvonne Sims) https://community.atlassian.com/forums/Confluence-questions/Approvals-for-Document-Changes/qaa-p/3173360 | 2 threads, 3 voices | high |
| Most redline marks are formatting noise | "80% of the changes that showed up as redline changes weren't real changes" (gamblor956) https://hn.algolia.com/api/v1/search?query=lawyers%20track%20changes%20redline&tags=comment | 1 | low |
| Dedicated CLM redlining is weak during negotiation | "The redline function isn't sufficiently robust." https://www.peerspot.com/products/docusign-clm-pros-and-cons · Ironclad G2 con "Ineffective AI" (snippet only) | 1 read + 1 snippet | low |
| Smart means a count and summary of what changed, and a view across many versions, not AI prose | "summary of the number and type of changes" https://www.draftable.com/draftable-legal-blog/how-to-ensure-a-contract-hasnt-been-changed-before-signing · "compare up to 10 versions of a document" https://www.vaquill.ai/blog/platforms-version-changes-legal-documents | 2 (vendor) | medium |

Frictions
- Approval survives an edit it never covered (Open Beta comments, Approvals thread, Comala review).
- Redline from the other side hides accepted changes; the lawyer re-reads everything (ACC Docket, Draftable, HN).
- Multi-round Track Changes becomes a mess; nobody can say which round inserted a clause (HN).
- Comments live apart from the text; which suggestion was taken is reconstructed by hand (ACC, Juro).
- Export of the record is missing or JSON-only (Open Beta comment, Comala reviews #22, #39).

Expectations
- A precise diff of final text, not of markup state (Draftable, HN).
- Suggested wording accepted or rejected as written, with the outcome visible (Juro, ACC).
- A locked copy of what each person approved, dated (Open Beta comments, Vaquill).
- Re-approval asked only for text that changed (Open Beta: "requires approvals on all edited pages", Koloman "Resetting approvals").
- Questions answered where the sentence is (ACC "margin comments", Juro threads).

Intuitive vs confusing
- Intuitive: one status per page that means something; a diff view next to the text; approver and date on the page (Yvonne Sims list).
- Confusing: statuses that are labels only (Klima); version history sidebars (Juro); workflow configured in JSON (Comala #22, #39).

Smart vs not smart
- Smart: a count and type of changes before signing (Draftable); provenance per fragment (HN); clause by version matrix (Vaquill).
- Not smart: AI that rewrites or auto-accepts (Ironclad "Ineffective AI" snippet, low); approval that resets on a comma edit as much as on a clause edit (SharePoint noise, Vaquill); "approve all" that hides what was approved.


### Marcus Tan · CFO, approver on a phone

Two research passes, 60+ pages read in full: Atlassian Community and jira.atlassian.com tickets, ServiceNow Community, DocuSign Community, App Store review text (Now Mobile, DocuSign, Jira Cloud), Marketplace reviews (Approvals for Confluence, Comala), Hacker News threads, practitioner and finance-ops blogs. **Blocked:** reddit.com (every route: direct, old.reddit, proxies, pullpush), G2, Capterra, TrustRadius, GetApp (403 on fetch; snippets only, marked). No first-person CFO quote was found anywhere; the voices are finance-ops practitioners writing about managers, JSM admins speaking for their executives, identity-governance reviewers and developers. Mechanism claims are consistent across them; the "CFO on a phone, forty a week" framing is my persona, not a quote.

| # | Claim | What users say (quote + URL) | Sources | Confidence |
|---|---|---|---|---|
| 1 | The approval request arrives with no context; the approver has to click through | "they get this email with no information included" · https://community.atlassian.com/forums/Jira-Service-Management/How-can-I-have-more-information-included-in-the-approval-email/qaa-p/2211457 (JSDCLOUD-4642, 1,297 votes) | 6 | high |
| 2 | Approve from the email or notification, no sign-in, is what senior people actually use | "Senior Leadership, who might rarely sign into Jira" · https://community.atlassian.com/forums/Jira-Service-Management-articles/JSM-Approvals-by-Email-with-a-work-around/bc-p/3161908 | 4 | high |
| 3 | Approvers act from the email and never open the tool | "The approvers are mostly just looking at the approval email" · https://community.atlassian.com/forums/Jira-Service-Management/Is-there-a-way-to-show-that-a-ticket-is-already-approved/qaq-p/3234508 | 2 | high |
| 4 | Nobody tells you who else has signed until everyone has | "will not receive any notification until all approvers have approved" · https://jira.atlassian.com/browse/JSDSERVER-4664 | 2 | medium |
| 5 | A stale click on something already decided gives an unexplained error | "gives them an error they dont understand" · https://community.atlassian.com/forums/Jira-Service-Management/Is-there-a-way-to-show-that-a-ticket-is-already-approved/qaq-p/3234508 | 2 | medium |
| 6 | No way to delegate while away; heavily voted | "there's no way for them to delegate their rights" · https://jira.atlassian.com/browse/JSDCLOUD-7867 (255 votes; JSDSERVER-5121 116 votes) | 5 | high |
| 7 | Delegation workarounds overwrite the approver list | "the automation overrides everything and replaces all the existing names" · https://community.atlassian.com/forums/Jira-Service-Management/Delegation-of-approval-rights-for-JSM-Users-Customer-Agent/qaq-p/3205369 | 1 | medium |
| 8 | Delegation must be time-boxed, limit-bound, and reviewed on return | "open-ended, invisible delegation is where this goes wrong" · https://www.stampli.com/resources/approval-delegation-turnover/ | 5 | high |
| 9 | Approvers want the change since the last approved version, not the whole page | "see the "changes" between versions as the approver" · https://marketplace.atlassian.com/apps/1216387/approvals-for-confluence?tab=reviews | 3 | medium-high |
| 10 | Re-approving the same thing when nothing changed breeds fatigue | "Certifying the same access for the same users every quarter, when nothing has changed" · https://startwithidentity.com/articles/access-review-certification-best-practices.md | 4 | medium-high |
| 11 | Approval takes seconds; a familiar name and a plausible amount gets waved through | "A manager sees a familiar face, a plausible amount, a receipt attached" · https://www.timeteccloud.com/blog/?p=5153 | 4 | high |
| 12 | Approving is cheap, questioning is expensive, so the default is yes | "Approving is one click. Questioning is a meeting." · https://www.idenhq.com/en/field-notes/rubber-stamp-reviews | 4 | high |
| 13 | The approver has no limit or history in front of them | "The approver often has no policy limit in front of them" · https://www.timeteccloud.com/blog/?p=5153 | 5 | high |
| 14 | Volume turns review into pattern-matching; approval rate drifts to 100% | "users start rubber-stamping everything within a week" · https://news.ycombinator.com/item?id=49054579 | 6 | high (2 are AI-agent context) |
| 15 | Approving without reading is the steady state | "you start clicking Approve on autopilot" · https://news.ycombinator.com/item?id=48830674 | 3 | high (AI-agent context) |
| 16 | Mobile approval is missing or half-working | "the mobile application does not yet have the ability to process Service Desk approvals" · https://community.atlassian.com/forums/Jira-Service-Management/I-am-not-able-to-approve-issues-with-Jira-mobile/qaq-p/800177 | 4 | high (historic) |
| 17 | Tapping the notification does not land on the item | "clicking the iOS notification doesn't bring you to the ticket" · https://apps.apple.com/sg/app/now-mobile/id1469616608 | 2 | medium |
| 18 | Falling back to a laptop means several logins | "time-consuming due to the multiple layers I have to log into" · https://apps.apple.com/us/app/now-mobile/id1469616608 | 2 | medium |
| 19 | Group approvals spray email at everyone; one notified, all able to act | "everyone in this group receives an email" · https://community.atlassian.com/forums/Jira-Service-Management/Don-t-notify-everyone-in-approvers-group/qaq-p/2991535 | 3 | high |
| 20 | Reminders cannot be stopped by the recipient | "there's no way to stop the automatic reminders from coming" · https://community.docusign.com/esignature-171/how-to-stop-receiving-reminders-to-sign-document-26127 | 3 | high |
| 21 | More reminders do not fix a request that carries no information | "More deadline reminders alone won't supply the information they're missing." · https://jumpcloud.com/?p=158908 | 3 | medium |
| 22 | Clicks between the notification and the action | "now I have to click through THREE links to start an envelope" · https://community.docusign.com/general-discussion-145/how-does-everyone-deal-with-docusign-frustrations-does-anyone-at-docusign-actually-use-the-product-25301 | 2 | medium |
| 23 | Only exceptions should reach the approver; routine items by rule or threshold | "the few claims that fall outside the rules are the only ones" · https://www.timeteccloud.com/blog/?p=5153 | 7 | high |
| 24 | Unusual or high-impact items flagged and first | "Put unusual or higher-impact items at the top" · https://www.fullstack.com/blog/gate-fatigue-when-human-approval-stops-meaning-anything | 4 | high |
| 25 | One bundled review beats many atomic requests | "One review per optimization cycle is more useful than 25 separate requests." · https://www.fullstack.com/blog/gate-fatigue-when-human-approval-stops-meaning-anything | 3 | medium |
| 26 | "Approve all" is the main enabler of rubber-stamping | "without meaningful scrutiny" · https://nhimg.org/community/non-human-identity-management-general-discussions/the-real-reason-managers-rubberstamp-access-reviews | 2 | medium |
| 27 | A real approval is one you can explain afterwards | "Reviewers should be able to explain why a higher-impact request was approved" · https://www.fullstack.com/blog/gate-fatigue-when-human-approval-stops-meaning-anything | 3 | medium |
| 28 | Native tools cannot force a note at approve time | "we cannot force the approver to fill a mandatory comment" · https://community.atlassian.com/forums/Jira-Service-Management/How-can-we-require-mandatory-approver-comments-while-still-using/qaq-p/3252129 | 1 | medium |
| 29 | Any page edit wipes the reviewer list (Comala) | "any change (checkboxes / updating the page / whatever) will remove all the reviewers" · https://marketplace.atlassian.com/apps/1219822/comala-document-approval?tab=reviews | 1 | medium |
| 30 | Too-large diffs guarantee a stamp | "Add a diff too large to genuinely evaluate" · https://dev.to/pyor/lgtm-culture-when-code-review-becomes-theatre-28k | 2 | medium |
| 31 | A hollow approval layer is theatre, worse than none | "then the whole layer is theater" · https://news.ycombinator.com/item?id=49054579 | 3 | high |
| 32 | AI summary, risk flags, auto-approve: no approver-voiced reaction found | none found; vendor claims only (procuredesk "Approvers stop reading low-dollar requests", snippet) | 0 primary | low |

**Frictions**
- No context in the request: the email or card carries nothing, the approver opens three things to decide (#1, #13, #22).
- Blind to the others: no word on who else signed; a stale press gives an unexplained error (#4, #5).
- Volume: dozens of same-looking items cleared in batches between meetings; yes is the default because no costs a meeting (#11, #12, #14).
- Re-approving what did not change; no diff against the last signed version (#9, #10).
- No delegation, or delegation that replaces the list (#6, #7, #8).
- Mobile is a dead end: no approve button, notification lands on Home, laptop means logins (#16, #17, #18).
- Reminders that repeat, spray the group, and cannot be stopped (#19, #20, #21).

**Expectations**
- Decide from the notification, two buttons, no sign-in (#2, #3).
- Key facts inside the request: what changed, amount, who asked, who else approved (#1, #4, #13).
- The delta since my last signature, not the document (#9, #10).
- Time-boxed delegate that is added, not substituted; pending items follow (#6, #8).
- Reminders that stop once decided and escalate when ignored (#20, #21).
- Exceptions and high-impact items first; routine by rule (#23, #24).
- Enough on the record to say later why I approved (#27, #28).

**Intuitive vs confusing**
- Intuitive: a two-button email with no login ("worked an absolute treat"); seeing the whole record on the approval; explicit states (In review / Approved) with an activity log; a highlighted change between versions.
- Confusing: "We couldn't record your selection" on an already-decided request; "wondering if I already approved it or not"; approve hidden on mobile when a comment is required; every item at the same priority in one inbox; delegation that drops other approvers.

**Smart vs not smart**
- Smart: a superseding "decision recorded, no further action" line that stops stale clicks; risk or threshold gating with sampling after; a stand-in approver added with an audit note; the delta shown instead of the whole thing; a justification only on high-impact items.
- Not smart: "approve all" as a convenience (#26); more reminders as the fix (#21); gating everything, which manufactures the inattention (#14, #31); AI summaries and auto-approve have no approver-voiced support in what was read (#32), so treat the appetite as unverified. What people call smart is context and change-tracking, not automation of the decision.


### Sam Ng · employee, reader

Two research passes, 27 pages read in full (16 Atlassian Community, NN/g, PeerSpot, Ask a Manager, practitioner blogs; 11 HN threads and comments, 2 Reddit threads via the pullpush archive, 5 practitioner posts). Reddit itself and G2 / Capterra / TrustRadius blocked fetches, so Reddit is thin (two threads read, five seen as snippets) and vendor-review evidence is PeerSpot plus snippets. Atlassian Community voices are mostly admins asking on behalf of readers; first-person employee voices are HN, r/Teachers, r/antiwork and the Ask a Manager commenters.

| Claim | What users say (quote + URL) | Sources | Confidence |
|---|---|---|---|
| Annual re-sign of a long handbook with no note of what changed | "we aren't mentioning what's changed" · https://news.ycombinator.com/item?id=37076141 | 2 employees + 1 vendor | high |
| Change notices say a page changed, not what; readers expect a diff | "I would assume I should be able to see what changed." · https://community.atlassian.com/forums/Confluence-questions/Confluence-quot-Here-s-what-changed-quot-email-notifications-How/qaq-p/887972 | 3 threads | high |
| Readers want a summary of recent changes at the top of the policy | "They felt disappointed when the list of recent changes wasn't shown" · https://www.nngroup.com/articles/privacy-policies-terms-use-pages/ | 1 study (web policies) | high for web, medium internal |
| Readers look for one rule, not the whole document | "most users were looking for specific pieces of information" · same NN/g URL | 1 study | high |
| Signing something nobody can realistically read | "sign my name on something that I couldn't realistically read" · https://news.ycombinator.com/item?id=25283256 | 3 employees | high |
| Click-to-sign proves attendance, not understanding; completion is for HR's record | "They're playing the videos for HR." · https://www.reddit.com/r/Teachers/comments/cgwmc7/annual_compliance_training_tx/ | 3 (r/Teachers, Fortuna, Palmer) + 3 vendor/practitioner | high |
| Want a valid-as-of date and a named owner on every page | "documentation that has a clear date on it of when it was valid" · https://news.ycombinator.com/item?id=39370226 ; "Every important page has a real person behind it, not just "Team X."" · https://community.atlassian.com/forums/Confluence-Cloud-Admins-articles/Advent-Calendar-Day-2-Last-updated-3-years-ago-Welcome-to-the/ba-p/3156191 | 4 HN + 4 Community | high |
| Stale and current pages look identical; one stale page poisons trust in all of them | "If one page is outdated, people start doubting all documentation." · same advent URL | 3 Community + 3 HN ("out-of-date, confusing, or just wrong", https://news.ycombinator.com/item?id=44507780) | high |
| The problem is finding the current rule, not the writing | "The main problem is not a lack of documentation, but being able to find it." · https://news.ycombinator.com/item?id=44507780 | 3 | high |
| Acknowledgement must be tied to the version and reset on change | "reset" the "I've read it" status · https://community.atlassian.com/t5/Confluence-questions/In-Confluence-Cloud-allow-user-to-confirm-they-have-reviewed-a/qaq-p/2178236 | 2 | high |
| Read receipts are wanted as audit proof, plus a channel to question the owner | "These receipts are valuable to us for audit and compliance reasons." · https://community.atlassian.com/forums/Confluence-questions/Policies-read-receipts/qaq-p/1437747 | 3 threads | high |
| Comment-based "I have read it" breaks at scale | "these comment chains are getting rather long" · https://community.atlassian.com/forums/Confluence-questions/Tracking-staff-acceptance-of-policy-training-attendance/qaq-p/2363374 | 2 | high |
| Nag emails from attestation tools draw complaints; the attest flow is not intuitive to end users | "We get a huge amount of complaints from users about the email system." ; "it's not really intuitive to the end user how to use this process" · https://www.peerspot.com/products/navex-global/archived_reviews | 2 reviewers | medium |
| Want a person to ask when the written rule is silent; otherwise the manager decides by mood | "There should always be a person available, not (just) an employee handbook." ; "may depend on their mood day to day" · https://news.ycombinator.com/item?id=4791492 | 2 comments | medium |
| AI answers inherit staleness; readers want "last verified" shown with the answer | "Sometimes it picks the old one." · https://community.atlassian.com/forums/Atlassian-AI-Rovo-discussions/Do-you-archive-delete-old-Confluence-pages-or-keep-everything/m-p/3256780 | 2 | high |
| Engineers speed-run or automate forced training | "turn these over-produced mandatory training exercises into speed-runs" · https://news.ycombinator.com/item?id=24211020 | 2 | high |

Not found: a verbatim "policy says X, manager says Y" complaint (nearest is the "mood" quote), a "forced re-acknowledge every quarter" or "pop-up fatigue" quote (annual is the cadence people complain about), and any first-hand employee opinion on an AI "can I claim this?" answer (only press context: the Air Canada chatbot that invented a bereavement policy). Treat those three as untested with this audience.

**Frictions**
- Re-sign a 50-page handbook "mostly identical to last year's version" with no changelog.
- Change emails show the page, raw macros and faint highlights; digests only say "changed".
- Stale and current pages look the same; duplicates with no "replaced by" pointer; search "impressively useless".
- Page history once labelled the wrong version CURRENT (CONFCLOUD-73629).
- Acknowledgement by page comment: long chains, nobody can report who has not read, no reset on change.
- Daily reminder emails with no way to manage them; locked video players; retry-until-pass quizzes.
- HR holds policies "not suitable for reading by employees"; forms assert receipt of documents never given.

**Expectations**
- "What changed since I last signed", at the top, as a diff against the version I last confirmed.
- A valid-as-of date, a named owner (a person), and a status badge (current / draft / retired) visible at the top.
- One-click "I have read this", tied to the page version, with a report of who has not.
- Search and AI answers that return the current rule and show its verified date.
- Only the rule for my role or location; a person to ask when the page is silent.
- A short acknowledge step; the length is the complaint, not the signature.

**Intuitive vs confusing**
- Intuitive: a dated page with an owner; a freshness banner that answers "is this current?" at a glance; a one-screen "what's new"; a "Mark as reviewed" button; a notice that spares opening the system.
- Confusing: page history ordering and the CURRENT label; diff emails full of macro markup; several versions with no date; a PDF re-issued yearly with the change buried in a clause; the "read, understood and agree" wording that makes people hesitate.

**Smart vs not smart**
- Smart: owner, last-verified and superseded signals fed into search; a validity trigger (the system changed) instead of a calendar; continuous read-attest through the year; role-specific content; timestamps people can judge for themselves.
- Not smart: AI answering from stale or deleted pages; age-based stale alerts; daily nag emails; annual bulk re-sign of everything; signature as the finish line ("Nobody fails. A flag turns green somewhere in a spreadsheet."); free-text reflection boxes that accept "I have reflected."


### Grace Ho · internal audit

Coverage note: Reddit (reddit.com, old.reddit.com, three mirrors) returned 403/429, so no Reddit page was read. G2 and Capterra blocked; G2 review text was read through AWS Marketplace's syndicated copies. Evidence weights to Atlassian Community, Hacker News (Algolia API), Advisera's forum, Atlassian Marketplace reviews and practitioner blogs. 29 pages read.

| Claim | What users say (quote + URL) | Sources | Confidence |
|---|---|---|---|
| Confluence restrictions and page history are not an approval record | "you don't know who removed the restriction/or "approved" the page" · https://community.atlassian.com/t5/Confluence-questions/Approval-of-Confluence-pages-to-comply-with-ISO/qaq-p/603008 | 3 | high |
| Approval sticks to the page, not the version; an edited page still reads Approved | "bind the approval to the page— not to a specific version" · https://community.atlassian.com/forums/Confluence-questions/Approvals-for-Document-Changes/qaa-p/3174152 | 3 (two vendor-written) | medium |
| The auditor's question is "who approved this version, when, and were they the right person" | "Can you show this was approved by the right person?" · https://community.atlassian.com/forums/App-Central-articles/Turning-Confluence-into-ISO-27001-evidence-how-teams-actually-do/ba-p/3247228 | 4 | high on the ask, medium on independence |
| Native export cannot carry version history; teams fall back to PDF or screen share | "only the current version of the pages are included in the export" · https://jira.atlassian.com/browse/CONFSERVER-99339 | 3 | high |
| Approval must show on the page or in the PDF, not only inside an app | "it is not displayed on the page." · https://softcomply.com/change-history-on-confluence-pages/ | 2 | medium |
| Practitioners lock the approved copy: read-only PDF or a published space | "The attached PDF is read-only and serves as the approved, published version" · https://www.servicenow.com/community/grc-articles/policy-authoring-and-redlining-with-office-365-and-google-drive/ta-p/3575587 | 4 | high |
| An auditor asked for a justification comment on every published version | "every newly published version should have a comment" · https://community.atlassian.com/forums/Confluence-questions/How-to-Confluence-as-ISMS-for-ISO-27001/qaq-p/2777744 | 1 | low |
| Approver authority matters; one auditor objected to a consultant as author | "raised an objection for having an external consultant as the author" · https://community.advisera.com/topic/policy-author/ | 2 | medium |
| Author must not approve (segregation of duties) | nearest fetched text: "approved by personnel with the proper competencies" · https://community.advisera.com/topic/policy-author/ | 1 fetched | low; no fetched thread says it in those words |
| "Approved but not acknowledged" is the common finding | "Policies approved but not acknowledged by all employees." · https://blog.getagency.com/articles/soc-2-evidence-collection-guide-what-auditors-actually-want | 4 | high |
| Acknowledgement is tied to the version read; re-ack on a new version | "it's automatically version-kept." · https://aws.amazon.com/marketplace/reviews/reviews-list/prodview-3xw4sjqv2pb22?page=3 | 2 (1 vendor) | low to medium |
| Screenshots are weak evidence: no chain of custody, no proof of earlier state | "There's no chain of custody, authentication, anything." · https://www.readmargins.com/p/the-soc2-kabuki-theater | 4 | high |
| Smart = automate the collection; human sign-offs stay manual and are the bottleneck | "cannot force your VP of Engineering to sign an attestation letter" · https://www.amitkoth.com/soc-2-evidence-collection-busywork/ | 4 | high |
| Not smart: template or AI policies never edited; auditors notice | "Generic templates rarely meet all requirements without tailoring." · https://hightable.io/5-surprising-truths-about-iso-27001-policies/ | 4 | medium to high |
| Compliance as theatre: paperwork filed, never read | "non-stop clerical paperwork that nobody will ever read" · https://hn.algolia.com/api/v1/items/32018066 | 3 | high |
| Policy editors in GRC tools and Comala confuse people | "The policy builder has been confusing to use at times." · https://aws.amazon.com/marketplace/reviews/reviews-list/prodview-5ophamrbfxt44?page=15 | 4 | high |
| Audit-log retention is short; upgrades are not retroactive | "doesn't recover events from before you upgraded." · https://community.developer.atlassian.com/t/audit-log-retention-in-jira-confluence-does-the-built-in-window-actually-cause-problems/102003.json | 1 | medium |

**Frictions**
- Approval status survives later edits; nothing ties it to the exact version (qaa-p/3174152).
- No UI export of version history; PDF carries the current version only (CONFSERVER-99339).
- Approval evidence lives in an app and not on the page or in the PDF (softcomply.com).
- Chasing human sign-offs is the real cost, not collection (amitkoth.com).
- Comala Cloud lost DC-era approval reporting; a bank reviewer gave one star (marketplace reviews).

**Expectations**
- Record approver, date and exact version, and lock that version (qaq-p/2777744).
- Re-approval on edit and a review or expiry cycle (td-p/3090727).
- A read-only published copy separate from the editable draft (servicenow.com).
- A dated trail with identifiers and collection time, not a cropped screenshot (oneuptime.com).
- Per-policy acknowledgement status, who has not signed, old acks kept per version (Drata reviews; getagency.com).
- The owner controls what the auditor sees; no guest access (td-p/3090727).

**Intuitive vs confusing**
- Intuitive: one place to "check, approve, and validate submitted tasks" (Secureframe reviews).
- Intuitive: "sign in and acknowledge policies" (Drata reviews).
- Confusing: settings split across a JSON editor and a visual editor (Comala reviews).
- Confusing: "not always clear what some of the evidence being asked for actually is" (Drata reviews).
- Confusing: people not assigned a policy cannot view the published policy (Drata reviews).

**Smart vs not smart**
- Smart: continuous checks replacing screenshots (HN 32018066; Vanta reviews).
- Smart: a mandatory justification comment on each approval transition (qaq-p/2777744).
- Not smart: template or AI policies submitted unedited; a $150 bundle passed unchanged (HN 25811868).
- Not smart: a signature or calendar invite taken as proof the content was reviewed (oneuptime.com).
- Not smart: a checkbox ack with no version, timestamp or wording (search snippets only).


### Dana Ong · HR director, space owner

Two research sweeps. Reddit blocked the crawler on both; Capterra and most Atlassian Community threads returned 403 or title only. Voice below comes from Hacker News, Atlassian Community pages that did load, Microsoft and ServiceNow community threads, G2 reviews mirrored on AWS Marketplace, PeerSpot, an ISO 27001 lead-auditor checklist and a few vendor blogs (marked vendor). Page counts and confidence are per claim.

| # | Claim | What users say (quote + URL) | Sources | Confidence |
|---|---|---|---|---|
| C1 | Apps are licensed for the whole instance, never a department | "you'd need to license all users in the Confluence instance, not just your department" (Appfire rep) https://community.atlassian.com/forums/Confluence-questions/Document-Control-Which-product/qaq-p/2802890 | 3 | high |
| C2 | Cost alone blocks adoption for small orgs | "the costing is not allowing us to go for it" https://community.atlassian.com/forums/Confluence-questions/cost-optimize-for-comala/qaq-p/1426407 | 2 | high |
| C3 | No native approval gate in Confluence; edits cannot be held until approved | "The quick answer is unfortunately no, not as part of the standard functionality." https://community.atlassian.com/forums/Confluence-questions/Is-there-a-way-of-having-page-admins-approve-a-change-to-the/qaa-p/2465474 | 3 | high |
| C4 | No native read-and-acknowledge | "there is no native out of the box read & acknowledge feature" https://community.atlassian.com/forums/Confluence-questions/How-to-create-quot-Read-amp-Acknowledge-quot-function-on-a-page/qaq-p/2369262 | 4 | high |
| C5 | Comment-based sign-off is the status quo and does not scale | "clunky and doesn't scale well" https://community.atlassian.com/forums/Confluence-questions/How-to-get-staff-to-sign-off-a-SOP-page/qaq-p/1026648 | 2 | high |
| C6 | Read-ack is tens to hundreds of readers, a different scale from approval | "we could have 10s - 100s of people that have to accept documents" same URL as C5 | 2 | high |
| C7 | Read requests must be issued per page; admins want bulk | "go to each page and save the same thing over and over again for each page" https://marketplace.atlassian.com/apps/1222969/comala-read-confirmations?tab=reviews&hosting=cloud | 1 | medium |
| C8 | Any page edit wipes the reviewer list in Comala Document Approval | "any change (checkboxes / updating the page / whatever) will remove all the reviewers" https://marketplace.atlassian.com/apps/1219822/comala-document-approval?tab=reviews&hosting=cloud | 1 | medium |
| C9 | Cheaper Comala tier is fixed-workflow; customising means an upsell | "does the job but the workflow is not customizable" same URL as C8 | 3 | high |
| C10 | Cloud Comala is "quite different" from DC: no global workflows, weak approved-version view | "quite different" (OP, ISO 27001, 2,000 pages, 63 spaces) https://community.atlassian.com/forums/Confluence-questions/ISO-in-Confluence-Cloud-which-App/qaq-p/2928290 | 2 | medium |
| C11 | Workflows do not survive Server to Cloud migration; pages get stuck | "This has only occurred after migrating from server based to cloud based" https://community.atlassian.com/forums/Confluence-questions/Removing-a-comala-workflow-from-a-page-after-it-has-been/qaq-p/2659545 | 3 | high |
| C12 | Per-space approvers are done as one global workflow plus per-space permissions | "I use a global workflow but set custom permissions in each space for who has access." https://community.atlassian.com/forums/Confluence-questions/Allow-Specific-Users-to-Approve-Pages-for-Each-Space/qaq-p/2175658 | 1 | medium |
| C13 | Custom email triggers are fragile; the vendor answer is a ticket | "the email is not being sent at all" https://community.atlassian.com/forums/Confluence-questions/Comala-Workflow-email-notification-trigger-not-working-when/qaq-p/3152643 | 1 | medium |
| C14 | Unapproved content is not hidden from readers | "does not hide unapproved content from other users" https://community.atlassian.com/forums/Confluence-questions/Wikipedia-like-approvals/qaq-p/867829 | 2 | medium |
| C15 | Onboarding is confusing even for admins | "Extremely unclear activation instructions." same URL as C8 | 2 | medium |
| C16 | Every complaint is redirected to the vendor support portal | "I recommend opening a ticket in our support portal" (Appfire) same URL as C11 | 4 | high |
| C17 | Forge limits: 240 KiB per KVS value, 500 KB UI payload, 5 scheduled triggers (1 at five minutes) | "why does Forge have such limited support for data processing and storage?" https://community.developer.atlassian.com/t/can-we-talk-about-forge-platform-quotas-and-limits/96571 and https://developer.atlassian.com/platform/forge/limits-kvs-ce/ | 4 | high |
| C18 | Admin trust: read scope covers the whole instance; residency not guaranteed on Forge (2022) | "With Forge apps, there currently is no guaranteed data residency" https://community.atlassian.com/forums/Jira-questions/Marketplace-applications-permissions-data-integrity-and-security/qaq-p/2069240 | 2 | medium |
| C19 | Cross-space pending view is not built in; single-space report plus CSV | "limited to a single space at a time" https://appfire.atlassian.net/wiki/spaces/CDMC/pages/2193033420 (snippet only) | 2 | low |
| C20 | LMS or document-manager apps are overkill for a read-ack | "the 'document manager' is certainly oversized" same URL as C1 | 2 | medium |
| H1 | Policy acknowledgement is still tracked in a spreadsheet | "Policy compliance is 'tracked' with a spreadsheet on an ad-hoc basis." https://news.ycombinator.com/item?id=32018066 | 3 | high |
| H2 | Spreadsheets break once two versions circulate | "Once you have two versions of a policy in circulation, the spreadsheet breaks down." https://acknowledger-marketing.pages.dev/what-breaks-when-policy-acknowledgments-stop-scaling/ (vendor) | 2 | medium |
| H3 | HR prints, signs and scans acknowledgement pages | "print out the acknowledgement page and have it signed and scanned" https://hrnet.forumbee.com/t/q57rq3/employee-handbooks | 2 | high |
| H4 | Nobody knows which version is current; auditors cannot tell what was in force | "unsure which version is current and auditors unable to confirm what was in force" https://www.servicenow.com/community/grc-articles/policy-lifecycle-management-in-irm-one-governed-workflow/ta-p/3566226 | 3 | high |
| H5 | Auditors want proof of acceptance of a version, not an email sent | "distribution is not acceptance, and there was no record that any of the three had seen it." https://www.securityscientist.net/blog/iso-27001-isms-document-acceptance-statement-template/ | 3 | high |
| H6 | Auditors sample random staff and ask for each person's record | "the auditor picked three names from the staff list at random and asked for evidence" same URL as H5 | 2 | high |
| H7 | The audit question is "which version had this person accepted at the time" | "which version of the acceptable use policy had this person accepted at the time of the incident?" same URL as H5 | 2 | high |
| H8 | Review evidenced within 12 months, version numbers that match | "having a review evidenced in the last 12 months" https://hightable.io/iso-27001-annex-a/ | 2 | medium |
| H9 | SharePoint approval status flips to Draft on any new version | "As soon a newer version of the document is created, the column approval status changes to draft." https://techcommunity.microsoft.com/discussions/sharepoint_general/show-list-of-approved-approved-documents-despite-of-newer-drafts-being-present-i/3767351 | 1 | high |
| H10 | Approver away with no delegate means the admin approves by hand | "This is very annoying, and I was thinking that surely there must be a better way" https://www.servicenow.com/community/virtual-agent-forum/how-do-you-handle-approvals-when-the-approver-is-not-available/m-p/2966913 | 2 | high |
| H11 | Approver who left: items route to a deactivated user and stall | "invoices keep routing to a deactivated user and stall silently" https://www.stampli.com/resources/approval-delegation-turnover/ (vendor, finance) | 1 | medium |
| H12 | Delegated approvals must be recorded under the delegate's name | "Recording it under the absent approver's name is evidence falsification, however convenient." same URL as H11 | 1 | medium |
| H13 | Over-sending acknowledgements breeds fatigue; send only to the relevant group | "Over-sending creates fatigue and reduces the likelihood of employees actually reading the content." https://lowerplane-docs.pages.dev/policies/acknowledgments (vendor docs) | 3 | high |
| H14 | Annual re-acknowledgement of key policies is expected by auditors; 7 to 14 day deadline typical | "This demonstrates ongoing awareness and is expected by most auditors." same URL as H13 | 2 | medium |
| H15 | Most edits do not need a re-sign; over-communicating minor updates breeds apathy | "over-communicating minor updates can lead to email fatigue and policy apathy." https://blissbook.com/blog/when-should-employees-re-sign-the-handbook/ (vendor) | 2 | medium |
| H16 | The HR job after a new policy is weeks of chasing | "spend the next few weeks chasing signatures, sending reminders" https://blissbook.com/blog/how-smart-hr-teams-approach-100-signature-compliance-without-nagging-employees/ (vendor) | 2 | medium |
| H17 | Drata policy management lacks change tracking and assignment flows | "Policy management needs additional ways to track changes and assignment flows." https://aws.amazon.com/marketplace/reviews/reviews-list/B09ZK1BZZP?page=38 | 1 | medium |
| H18 | Vanta keeps no running revision history | "It's not that it keeps a running history of each of the different revisions." https://www.peerspot.com/questions/what-needs-improvement-with-vanta | 2 | medium |
| H19 | Vanta reminder emails keep going to people who already accepted | "I don't like all the emails I receive from Vanta because it clogs up my inbox" AWS Marketplace Vanta reviews (snippet only) | 1 | low |
| H20 | Compliance platforms cost 10k+ a year; Drive plus spreadsheets is the stated alternative | "You could even use google drive with set of spreadsheets and screenshot." https://news.ycombinator.com/item?id=44362165 | 3 | high |
| H21 | Confluence has no native read or acknowledge button | thread title "Add a 'Read' or 'Acknowledged' button in addition to or in place of 'Like'" https://community.atlassian.com/t5/Confluence-questions/Add-a-quot-Read-quot-or-quot-Acknowledged-quot-button-in/qaq-p/181953 (title only) | 2 | medium |

**Frictions**
- Chasing: weeks of reminders after each policy; spreadsheets go stale and do not record which version was signed (H1, H2, H16).
- Version ambiguity: copies in SharePoint, email and drives; approval status resets on every edit (H4, H9).
- Approver absent or gone: the workflow stalls; an admin overrides by hand, which is itself an audit problem (H10, H11, H12).
- Reminder noise: mails to people who already accepted, blanket sends to everyone (H13, H19).
- Paid GRC tools still miss revision history and assignment flows (H17, H18).
- Cost: 10k to 14k a year against free spreadsheets, so small firms stay on Drive and email (H20).
- Whole-tier licensing for a 30-person department on a 1,000-seat site (C1, C2).
- Server to Cloud: workflows rebuilt, pages stuck with workflows nobody can remove (C10, C11).
- Setup per page: read requests re-issued page by page; reviewers wiped on every edit (C7, C8).
- Opaque product family (Approval, Workflows Lite, Document Management); support means a ticket (C9, C16).

**Expectations**
- A per-person record of person, document, version, date, retrievable for a random auditor sample (H5, H6, H7).
- Approval evidence: who, their authority, when; a review inside the last 12 months; version numbers that match (H8).
- One current version; drafts never displace it until approved (H4, H9).
- A deadline of 7 to 14 days, reminders only to the incomplete, and an annual re-ack for key policies (H13, H14).
- Assignment by group or role, with new joiners picked up automatically (H13).
- Delegation that is time-boxed and recorded under the delegate's own name (H12).
- Apply once per space, auto-attach to new pages, approvers by group per space, not named per page (C12, C1).
- Keep the approved version visible while a draft is pending; hide unapproved content (C3, C14, C10).
- One report across spaces of everything pending (C19).
- Who has and has not read, with due date, for hundreds of staff, without comment threads (C5, C6).

**Intuitive vs confusing**
- Intuitive: sign in and acknowledge; a dashboard of who signed; automatic follow-up with non-signers only.
- Intuitive: one effective version per policy with draft, approval, effective, retired stages.
- Confusing: SharePoint drafts visible to all with no "approved only" view (H9).
- Confusing: who can see a policy tied to who must acknowledge it (Drata, H17 page).
- Confusing: a policy editor with no revision history (H18).
- Intuitive: "a simple button" to confirm read and agree; three states draft, approved, published; state shown on the page (C5).
- Confusing: activation and uninstall of Marketplace apps; JSON workflow editors for Cloud migration (C15, C10).

**Smart vs not smart**
- Smart: reminders that stop on completion; escalation after the due date; auto-reassign to a delegate inside a date range (H10, H13).
- Smart: re-ack only on material change; batch minor edits into a periodic release (H13, H15).
- Smart: version-stamped records exportable for sampling (H7).
- Not smart: approving or recording on behalf of an absent approver (H12); admins approving by hand to unstick (H10).
- Not smart: blanket sends, reminders to people already done, mail floods (H13, H19).
- Thin: no practitioner source discussed AI picking approvers; only vendor "human in the loop" blogs. Treat that feature as unproven demand.
- Smart: version-bound approvals marked outdated after an edit; bulk read requests with one who-has-not-confirmed report; data that stays in the tenant (C10, C7, C18).
- Gimmick or overkill: LMS and document-manager apps for a read-ack; publishing apps that need a restructured space (C20, C10).
- Forge note: scheduled triggers exist (5 per app, one at five minutes); the brief's "no scheduled jobs" is wrong. The pinch is 240 KiB per stored value (C17), which matters for a page's proposals list.


## 04. Re-test findings, per persona (ranked by them)


### Priya Nair · HR ops, proposer

Ranked. Prior fixes re-checked for this persona: fix 12 (form survives reload) holds, see assertions 4 to 7; fix 8 (wait line) holds, "waiting 6 days · reworded 4 days ago" on `?mine`, "sent today" on a fresh send; round-one fix 1 (confirm before Reword, Use wording) holds. No regression found.

1. **friction** · The comment approvers get carries the message, the title and the sentence count but not the why. Read-back at step 4 shows "Breakfast and the meal allowance", "2 sentences · effective December 1", "Approvers: Legal (Lim Wei), CFO (Mei Tan)", "Also notified: PAY-512", and the folded comment "A change to Expense policy needs your review. Approvers: @Lim Wei @Mei Tan “Breakfast and the meal allowance” · 2 sentences · board link". The why typed at step 2 is on the board rail and under each sentence, but not in the read-back and not in the comment. Where: `static/panel/src/main.ts:1149-1163` (reviewStep) and `src/index.js:258` (propose comment). Proposal: one "Why · …" line in the read-back and in the comment, so "what changed and why" is answered where the approver first meets it.
2. **friction** · A typo fix after two approvals clears both. "Reword · clears 2 approvals" → "Reworded · revision 3 · approvers asked again"; "Use Legal’s wording? Clears 2 approvals." The backend keeps each approver's ticks on sentences that read the same (`src/proposals.js` carryVerdicts, called from revise), so a re-approve is one click for an approver whose sentences did not change, but the screen never says so. Where: `main.ts:886` and `main.ts:458` (confirm copy). Proposal: say "ticks on unchanged sentences stay; each approver presses Approve once more", and in the demo run carryVerdicts in the local path (`main.ts:460`, `main.ts:887` set `p.approvals = {}` and leave verdicts at the old revision, so every chip vanishes on screen).
3. **friction** · Nobody is reminded. The "Waiting on someone" report says "Late after seven days without an answer." and the left list shows "1 late", but no comment, Slack line or email goes out to a late approver; the only scheduled reminder is Must read (`src/index.js:456-481` remindAudiences). Research puts repeat reminders at the top of the ask list. Proposal: on the seventh day, one page comment mentioning the pending approvers, once per change per week, from the same hourly trigger.
4. **friction** · An approver's question has no answer path. After "Ask Priya" the sentence reads "? Asks: Does RM 50 include GST?" and the Approvals row "1 question · waiting 6 days · reworded 4 days ago". The question posts as a page comment to the proposer (`src/index.js:536-539`); the proposer answers in Confluence comments and the panel never learns it; "1 question" stays until the approver changes their verdict. Proposal: a one-line reply on the sentence for the proposer, posted as a comment reply, that flips the row to "answered".
5. **friction** · Anyone can cancel a scheduled publish. As Dana (not the author) on "Answer disputed claims within 10 days": "Cancel the January 1, 2027 publish" → "Cancel the January 1, 2027 publish? Approvals stay." → "Publish cancelled · approvals stand · press Publish when ready", then "Publish on January 1, 2027" is offered to the same non-author. Where: `main.ts:984` shows the button to everyone; `src/index.js:445-452` unschedule has no author or approver check (withdraw and revise do, `index.js:305`, `index.js:325`). Proposal: the proposer, or a named approver, cancels; anyone else sees who can.
6. **friction** · After "Reword from your edits" on a stale change, the change still says "Behind the page" and offers "Catch up to version 7", though the reword was already diffed against version 7 (`src/index.js:63-66` draftChanges reads the live page; `index.js:303-320` revise leaves baseVersion alone). Proposal: a reword from the page draft sets baseVersion to the page version it was diffed against.
7. **polish** · "Waiting on Legal and HR and CFO" on the Publish button after a reword. `main.ts:987` joins with ' and ' where `andList` exists (`main.ts:94`). Same join at `main.ts:1303` (popup). Proposal: use andList.
8. **polish** · Dates this year carry no year: "effective December 1" at step 4, "EFFECTIVE December 1" on the rail; the queued changes read "effective January 1, 2027". By design (`main.ts:82` yearOf), but a policy sent in November for December with no year sits next to January 2027 with one. Proposal: always print the year on effective dates; they outlive the year.
9. **polish, demo only** · After "Send for approval" the left list still reads "1 open · 2 queued" with two open changes on the page; the demo path at `main.ts:1199` renders without `refreshPageRow()`. The live path reloads (`main.ts:1202`, `main.ts:255`). Proposal: call refreshPageRow in the demo branch.
10. **polish, demo only** · On `?mine` the Conflict names "Claims are submitted in the expenses tool within 30 days." which the change does not edit (`main.ts:196` sets the clash by hand). "Drop my sentence" would drop nothing and still clear 2 approvals. Proposal: point the demo clash at "The allowance is RM 40 per day." or at a sentence the change really touches.
11. **polish, demo only** · After Reword and Use wording the wait line still reads "waiting 6 days · reworded 4 days ago"; the local paths at `main.ts:460` and `main.ts:887` do not set revisedAt. Live revise does (`src/proposals.js` revise).
12. **polish** · `stateText` at `main.ts:799-805` is computed and never used.
13. **n/a, already noted** · On `?mine` Dana is author and HR approver: "WAITING ON Legal, HR", "Legal (Lim Wei) and CFO (Mei Tan) decide", and the Publish button "Waiting on Legal and HR" wait on a person who cannot approve. Demo identity, section 01 of PERSONA-FIXES.md.

Held up well: the step 4 conflict line before Send; "Nobody found by that name"; "Approvers: only you, or only other people" blocking Next; "January 1, 2020 is past · it publishes as soon as everyone approves"; the "Earlier wording" fold showing "Revision 1 · approved Nov 11" with the two old sentences; "Caught up to version 7 · approvals kept"; "Withdrawn · approvers are told on the page" and the Past fold; phone at 390 with no overflow and no tap target under 24px.


### Farah Lim · in-house counsel, approver

Fixes re-checked that matter most to me. Both hold:
- Round-two fix 5 (semicolon note stays one note): "SENTENCE 2 | suggested “Any single claim above RM 50 needs an itemised receipt; a card statement line alone is not accepted.”" renders as one row (count 1).
- Round-two fix 13 (empty reason refused): "Send" disabled with empty and whitespace reason; "Object" disabled with empty reason. Also round-one fix 3 and round-two fix 11 hold: "✓ Your approval is taken back · tick every sentence to approve again" and "Dana Ong | APPROVED | HR | Nov 17 · 1 question open".

Ranked:
1. friction · Ticking a sentence hides its old wording and the proposer's why. "The allowance is RM 60 per day, or RM 90 in Singapore. | ✓ Looks right Change" has no "was:" line; it comes back only after "Change", which clears the tick and, once approved, revokes the approval. Where: `static/panel/src/panel.css:419` (`.changed.mine-ok .was, .changed.mine-ok .why, .changed.mine-ok .verdicts { display: none; }`) with `main.ts:484-489`. Proposal: keep "was:" visible but muted on a ticked sentence, or open it on click without clearing.
2. friction · A suggestion the author accepts verbatim does not count as my tick. Pure-function check: after `revise` with newText equal to my suggested wording, `reviewProgress` is `reviewed 0 of 1`, `allOk false`. Where: `src/proposals.js:41-54` (carry keys on old+new text; a `wording` verdict on the old text never matches). Proposal: when the new text equals a reviewer's wording, carry it as `ok` and say "Your wording was used".
3. friction · A question on a sentence disappears from the rail when that sentence is reworded. Pure-function check: `verdicts` becomes `{}` after `revise` of the asked sentence. The question survives only as a page comment (`src/index.js:536-539`). Where: `src/proposals.js:44-54`. Proposal: carry open questions across rewords by sentence index when the sentence is replaced, and show "asked on the earlier wording".
4. friction · My notes only appear in "YOUR APPROVAL" once every sentence has a verdict. With one of two done the rail reads "1 sentence to go | Approve · 1 of 2 | Object" and my "Not this" is not listed there. Where: `main.ts:831` (`notes = done && !clean ? objectionNotes(...) : []`). Proposal: list notes as they land, with the count still to go.
5. polish · After "Object with my notes" the rail offers "Withdraw my objection | Object with my notes" side by side; a second press re-posts "✓ Sent to Priya · 1 note · posted on the page". Where: `main.ts:856`. Proposal: hide the object button while an objection stands.
6. polish · The word diff marks unchanged words next to a comma: "60" and "day, or RM 90 in Singapore." are highlighted, with "day." struck below, because tokens split on whitespace only. Where: `main.ts:317`. Proposal: split punctuation from words before diffing.
7. polish · The formal objection records sentence numbers, not sentences: "You objected · Nov 17 · “sentence 1: RM 90 for Singapore needs a source.”", and its CSV row leaves the sentence column empty (`main.ts:704`). The per-verdict "objection" row does carry the sentence. Proposal: carry the sentence text in the formal objection row.
8. demo only · On `?demo&mine`, "Yes, reword" clears every approval to "WAITING" ("APPROVALS · 0 OF 3"), while the product keeps approvals pinned to the earlier revision (`src/proposals.js:33`, verified: approval revision 1 kept, pending). Where: `main.ts:887` (`p.approvals = {}`). Not a product bug; the demo shows a harsher reword than the product does.

No regressions found.


### Marcus Tan · CFO, approver on a phone

Taps to approve on a phone: **3** (strip segment 2 → "Looks right" → "Approve this wording"). Without the strip, one scroll and 2 taps. Time to find what changed: none; the board lands on the first unreviewed sentence (`scrollY` 705 on load) with "60" and "day, or RM 90 in Singapore." marked and "was: A card statement line is accepted as proof of payment." struck.

Prior fixes re-checked for this persona:
- Round one fix 7 (EARLIER WORDING opens the signed wording; wait days per approver): **holds**. Tapping "EARLIER WORDING" on Lim Wei unfolds "Revision 1 · approved Nov 11" with "The allowance is RM 55 per day." and "Any claim above RM 50 needs an itemised receipt."; the row reads "1 suggestion · waiting 6 days · reworded 4 days ago".
- Round two fix 4 (phone: strip sticks, 32px targets): **holds at 390 wide**, strip top 0 while scrolled, "‹" and "›" 28x32. It does not reach 844x390 (finding 2 below) and skips `.button`, `.row-link` and the strip segments (finding 8).
- Round one fix 1 / round two fix 3 (toast): **holds**. "✓ Approved · Legal still to go" fixed at viewport top 10 on all three viewports.

Ranked:

1. **friction** · On a phone, tapping a sentence high on the page shows nothing. Tap "This policy covers expenses claimed by staff while working away from their usual place of work." (y 625) and the "THIS SENTENCE" card is drawn at y 1544, 919px below, off screen; scroll stays at 18. The only visible change is the blue highlight on the sentence. Where: `main.ts:375` sets `picked` and re-renders; the card is appended to `.rail` (`main.ts:610-611`), and under 900px the rail flows under the whole document (`panel.css:274`, `:496`). Proposal: on one-column layouts, scroll the card into view after the tap, or draw it directly under the tapped sentence.
2. **friction** · Phone landscape (844x390) gets laptop tap targets. `matchMedia('(max-width: 720px)')` is false at 844, so "Not this" is 45x16, "Suggest wording" 98x16, "Ask Priya" 54x16, "Change" 44x16, "Object" 38x16, "EARLIER WORDING" 118x16, "‹" 19x16. Where: `panel.css:479-484` (the 32px rule lives inside the 720px query only). Proposal: hang the target rule on `(pointer: coarse)` or on the 900px query the one-column layout already uses.
3. **friction** · "Who else has signed" is the last thing on a phone. On landing the page sits at scroll 705; the "APPROVALS · 1 OF 3 · NAMED BY PRIYA" block starts at y 1944 of 2335 and "Approve · 1 of 2" at y 1497. The strip says "1 of 2 sentences" and nothing about the other approvers. Where: `boardView` order `main.ts:597-621`; `progressStrip` `main.ts:515-535`. Proposal: one line in the strip or under the topbar: "Approved: CFO · Legal signed earlier wording · you".
4. **friction** · No amount, no delta, no flag on a spend change. The change takes "The allowance is RM 40 per day." to "The allowance is RM 60 per day, or RM 90 in Singapore." (+50%, plus a new rate). The rail rows are "WAITING ON", "WHY", "EFFECTIVE", "SENTENCES"; nothing says a limit went up or by how much. Where: `changeBlock` rows `main.ts:871-879`. Proposal: when old and new text both carry a currency amount, add a row "Amount · RM 40 → RM 60 per day (+50%)". Not a bug; a gap the research expects.
5. **friction** · "Waiting on someone" is everyone's queue, not mine. Rows read "Legal (Lim Wei), HR (Dana Ong)" with "23" "late" and "4"; there is no "waiting on me" filter and no sort by my name. Where: `waitingReport` `src/proposals.js:132-144` takes no viewer; `reportView` `main.ts:1271-1289`. Proposal: rows where the viewer is pending first, with a "Mine" toggle.
6. **friction** · The approver who sits on it is never nudged. After seven days the report marks "late" and the left list shows "1 late", both for whoever opens the board. `remindAudiences` (`src/index.js:456-476`) reminds Must read lists only; nothing mentions a pending approver. Proposal: one page comment at day 7 mentioning the pending approvers, then stop.
7. **friction** · No delegation. No code path hands an approval to someone else (`grep delegat src/` is empty); the only way is the proposer naming a new approver, which clears nothing but adds a row. Proposal: "Hand this to…" on the "YOUR APPROVAL" block, recorded on the approval row and in the CSV as "for Mei Tan".
8. **polish** · Portrait targets still under 32px: strip segments 88x12 and 88x18, "Looks right" 89x28, "Show 2 sentences" 110x18, "Current" tab 358x30. Where: `panel.css:484-485` lists `.link` and `.lozenge-button` only. Proposal: add `.button`, `.row-link`, `.tab`; give `.seg` a 32px hit area with the 12px bar inside it.
9. **polish** · A stale toast comes back. After Approve, tap "Current" (toast gone), tap the change tab again: "✓ Approved · Legal still to go" is back. Where: `main.ts:92-93`, `said` is keyed per screen and never cleared on a switch. Proposal: clear `said` on any boardMode change.
10. **polish** · The EARLIER WORDING fold shows the old text, not the difference. "The allowance is RM 55 per day." sits under a row whose current wording says RM 60; the reader compares by eye. Where: `approvalsBlock` `main.ts:953-959`. Proposal: run `readableDiff` (`main.ts:332`) between the signed and current sentence and mark the changed words.
11. **polish** · The keyboard hint "Keys: j k next and previous · y looks right · n not this · s suggest wording" is a `title` tooltip on "1 sentence to go" (`main.ts:848`), invisible on touch. Fine for a laptop; nothing lost on a phone.
12. **polish** · The Slack "Approve this wording" button goes to a channel webhook, not to the approver (`notify` `src/channels.js:97-103`, `response_type: 'in_channel'` `src/index.js:616`). First press from an unlinked Slack user gets a pairing code to type on the board. Proposal: none for Forge; note that the "approve from the notification" path exists and is revision-bound.

No regression found: every round-one and round-two fix I touched still holds.


### Sam Ng · employee, reader

Demo limits first, so the findings are read right: the demo viewer is always Dana Ong, an HR approver (`static/panel/src/main.ts:105`). There is no reader-only switch, so "what a non-approver sees on Under review" is read from code, not screen: `approvalBlock` returns null when the viewer is not a reviewer (`main.ts:813`), so a reader gets the state line, Why, Effective, Sentences, Approvals and the Publish block. The Past fold never renders on the demo because no demo proposal is merged or withdrawn (`main.ts:1253`, `past = merged || withdrawn`), so it was not tested on screen.

Two prior fixes re-checked for my persona, both hold:
- Fix 5, "Ask about this sentence": the form opens on the record card, an empty question returns "Type the question first.", a typed one returns the toast "✓ Asked · posted on the page as a comment". Holds.
- Round-two fix 7, record card on a proposed sentence and headings not clickable: the card reads "Proposed in “Raise the meal allowance and require itemised receipts” · not in force · effective December 1 if approved"; a click on the "Meals" heading left the picked count at 1. Holds. Fix 6 counters also hold: "Read this wording: 2 of 4 · Lim Wei, Sam Lee" on the sentence, "Read version 7: 1 · older version: Sam Lee (v6)" on the version.

Ranked:

1. **friction** · No "what changed since I last read". The version box says "Read version 7: 1 · older version: Sam Lee (v6)", which is the owner's view of me. As Sam there is no line that says what changed between v6 and v7; the only way is to click every sentence and look for "Replaced: …". A search of the whole Current screen for "since" or "changed" returned nothing. Where: `main.ts:284-303` readReceipts has the per-person version but never compares it to the receipts. Proposal: under "Version 7 is in force", one line for the viewer: "Since you read version 6: 1 sentence changed · “Six-hour flights in economy”", each title opening that sentence's card.
2. **friction** · A reader can edit the Must read list and its due date. The block shows "Add a person by name", a "×" on every chip and "Change date" to every viewer; pressing "×" on my own chip returned "✓ Removed Dana Ong from Must read" and the block dropped to "MUST READ · 3 · BY MAY 1, 2027". The backend has no role check either: `src/index.js:270` (`audience`) and `:272` (`reviewDue`) write storage for whoever calls. Proposal: owner-only controls (page edit permission or the person who set the list); everyone else sees the list read-only.
3. **friction** · No personal Must read line. I am on the list with a date, and the only way to know is to find my name inside "3 have not: Sam Lee (last read v6), Dana Ong, Priya". Where: `main.ts:650-662` audienceBlock has no viewer branch. Proposal: first line of the rail for a listed viewer: "You must read version 7 by May 1, 2027", turning into "✓ You read version 7 on Nov 17" after the press.
4. **friction** · "Cancel the January 1, 2027 publish" is shown to any viewer on a scheduled change, and the confirm row "Cancel the January 1, 2027 publish? Approvals stay. / Yes, cancel / Keep it" opens. `src/index.js:445-452` `unschedule` has no author or approver check, so a reader can stop a publish. Proposal: show the control to the proposer and approvers only; the resolver refuses everyone else.
5. **friction** · Phone: tapping a sentence shows nothing. At 390x844 on Current, a tap on "The allowance is RM 40 per day." marked the sentence, but the card landed at viewport y 1117 on an 844 px screen with scrollY still 0. The click handler sets `picked` and renders, nothing scrolls (`main.ts:361`). The last sentence on the page happens to work because the rail starts right under it. Proposal: under 720px, scroll the card into view after a pick, or draw the card under the sentence.
6. **polish** · Stale toast on acknowledge. After "Ask" the toast reads "✓ Asked · posted on the page as a comment"; pressing "I’ve read version 7" afterwards changes the box to "✓ You read version 7 on Nov 17" but the toast still says "✓ Asked · posted on the page as a comment". The ack path (`main.ts:300`) and the sentence ack (`main.ts:559`) never call `say`, so the previous toast outlives them. Proposal: `say('You read version 7 · counted on the Must read list')` on both.
7. **polish** · The byline popup runs the open changes together on one line: "“Raise the meal allowance and require itemised receipts” · Priya · waiting on Legal and HR “Answer disputed claims within 10 days” · Sam Lee · effective January 1, 2027 “Allow premium economy…". `main.ts:1303` joins with `\n` inside a `<p>` and `panel.css` has no `white-space: pre-line` for it. Proposal: one element per change.
8. **polish** · The Jira decision contradicts the page with no word on it. On Current the rail shows "PAY-512 DECIDED · retries use the payout budget; meal claims over RM 60 need a receipt" next to the page's "A card statement line is accepted as proof of payment." and an open change at RM 50. Three thresholds, no line saying which is the rule. `main.ts:638-649` decisionsBlock shows the decision as is. Proposal: one line per decision: "Not in the policy yet" or "Covered by “Raise the meal allowance…” · under review".
9. **polish** · Current-year dates drop the year: "EFFECTIVE October 1", "Sep 27", "published Sep 30". `main.ts:82` `yearOf` omits the year when it matches this year. For a reader checking in January, "effective October 1" reads as a coming date. Proposal: always print the year on effective and published dates; keep the short form for "waiting N days".
10. **polish** · Approver noise on a reader's screen: "Waiting on someone · 2", "1 late", "Propose your edits · 2 sentences", "Audit register · Download CSV", "Slack pairing". None is wrong, but nothing on Current is addressed to the person who only reads. Proposal: the three reader things first (in force, since you last read, your Must read status), the rest folded.

No regressions found against the round-one and round-two fixes I re-checked.


### Grace Ho · internal audit

Rechecked fixes: round-two fix 9 (17-column CSV with `at` and `state`, signed wording on approval rows) holds: 17 columns, 23 rows, "revision 1 (earlier wording)" with "The allowance is RM 55 per day. | Any claim above RM 50 needs an itemised receipt." on Lim Wei's row. Round-one fix 6 (version receipt on Current) holds: "VERSION 7 IS IN FORCE", "APPROVED BY Legal (Lim Wei) · 27 Sept, CFO (Mei Tan) · 28 Sept", "EFFECTIVE 1 October". No regression seen.

1. **friction** · Approval rows carry no account ID; read rows do. CSV `approved by` and `person` read "Lim Wei (Legal)", while a read row reads "Lim Wei (lim)". Receipts store approver name and role only (`src/proposals.js:169`); `mergedById` is stored (`src/proposals.js:172`) and never exported (`static/panel/src/main.ts:694,696`). Proposal: add the account ID to `approvedBy` in `receiptsFor` and a `published by id` value to the version and receipt rows.
2. **friction** · The register is one page at a time and has no page id, proposal id or revision column. `version` means the base version on an approval row (`main.ts:702`) and the produced version on a receipt row (`main.ts:696`); both read "7" on the demo. Proposal: `proposal` and `revision` columns, and one register across every page on the board.
3. **friction** · Must read rows cannot answer "read by the due date". The due date sits in `effective`, and `read at`, `at` and `state` are empty (`main.ts:707`): "must read … effective=2027-05-01 … read version=never … at='' state=''". Proposal: `at` = when the person was added, `state` = "read on time", "read late" or "not read".
4. **friction** · Edits to the Must read list and due date leave no trace. Removing Lim Wei dropped his row (23 rows to 22); changing the date from 2027-05-01 to 2026-11-01 replaced it. Backend writes replace the value (`src/index.js:270`, `:272`), and any viewer can do it (open item in PERSONA-FIXES 00). Proposal: an append-only `must read changed` row with who, when, old and new.
5. **friction** · The `approve` resolver has no published, scheduled or withdrawn guard (`src/index.js:362-367`), where `object` (`:349`) and `approveFromSlack` (`:629`) have one. The panel hides the block after publish (`main.ts:814`), so this is reachable by a direct invoke only. A press after publish rewrites the approval `at` on the live proposal; `inForce` (`src/proposals.js:240`) and the CSV `version` row (`main.ts:694`) read the live proposal, the receipt rows read the frozen copy (`main.ts:696`), so the two would disagree. Proposal: copy the one guard line into `approve`.
6. **friction** · Self-approval is allowed when the author is the sole approver (`src/proposals.js:121`; `src/index.js:244`). A deliberate call, but the register does not flag it. Proposal: `why` reads "self-approved · sole approver" on that approval row.
7. **polish** · Screen dates inside the current year carry no year and never a time: "Legal (Lim Wei) · 27 Sept", "EFFECTIVE 1 October", toast "Must read by 1 November" (`main.ts:82-85`). The CSV has full ISO timestamps. Proposal: full date on the version receipt and Approvals block; time in the register only.
8. **polish** · The receipt copy on the page is a content property written as the user (`src/index.js:105`); anyone with page edit rights can rewrite it through the REST API. The app reads the Forge storage copy, which no resolver edits after merge (`:413-415`). Proposal: the register says which copy it came from.
9. **polish** · `read` rows have an empty `state`; `read sentence` rows say "published" (`main.ts:697` vs `:706`). Proposal: one rule for both.
10. **polish** · "Waiting on someone" has no export and no date filter; it is open changes only. Proposal: a Download CSV on that view.
11. **not testable on the demo** · The Past fold ("current.past-fold-count" 0), `withdrawn` rows (`main.ts:701`) and `outside` rows (`main.ts:695`) need live data; the demo has no merged or withdrawn proposal in its list. Code read, not seen.


### Dana Ong · HR director, space owner

Two prior fixes that matter most to a space owner, re-checked:
- Round two fix 6 (left list and report recompute after every action): holds for cancel publish and publish. "Expense policy / 2 open · 1 queued" after cancel, "1 open · 2 queued" after publish, "Waiting on someone · 2" unchanged. One gap, item 4 below.
- Round two fix 2 (confirmation after Must read edits and cancel publish): holds. "✓ Added Mei Tan to Must read · by May 1, 2027", "✓ Removed Lim Wei from Must read", "✓ Publish cancelled · approvals stand · press Publish when ready".

Ranked:

1. **blocker (for buying)** · No default approvers per page or per space. Every change names its approvers from scratch; the only control at step 3 is "Add an approver by name" with a free-text "Approves as (Legal, HR, CFO)" box. Where: approvers are whatever the proposer typed, `static/panel/src/main.ts:1098-1108`, posted as `payload.reviewers` in `src/index.js:239` and stored as given at `src/index.js:247`. The only space-level reference in the backend is `spaceId` in `seedSample`, `src/index.js:578`. Already an open product call in PERSONA-FIXES.md section 00. Proposal: a per-page "Usual approvers" list the owner sets once, pre-filled at step 3 and editable per change; the Approvals block then says "named by Priya · from the page's usual approvers".

2. **friction** · An approver who left the company cannot be replaced. `reviewers` is written once at propose (`src/index.js:247`) and no resolver changes it afterwards; `revise()` keeps the same list (`src/proposals.js:8`, `:149-151`). The report shows the row "waiting on … 23 late" forever. Proposal: an owner action "Replace approver" on the Approvals block that records "Lim Wei replaced by X · by Dana Ong" and keeps the other approvals (matches research H12: never record under the absent person's name).

3. **friction** · Must read is per person only, no group or team. Placeholder reads "Add a person by name"; the backend stores `[{ accountId, name }]` and the code comment says "nothing is inferred from groups or views" (`src/index.js:265-266`, `:270`). Putting the sales team on a list means typing each name. Research H13 expects assignment by group. Proposal: "Add a group" using Confluence groups, expanded to people at save time so the per-person record stays.

4. **polish (demo only)** · After "Send for approval" the left list stays at "1 open · 2 queued" while the tab strip shows the new change "“Breakfast and the meal allowance” · waiting". The demo send path at `static/panel/src/main.ts:1199` calls `render()` without `refreshPageRow()`; the live path reloads (`:1202`, `:255`) and does recompute. Marked as a demo gap in fix 6, not a regression of the live behaviour.

5. **friction** · The board lists only pages that have changes. `pages` reads keys that start with `proposals:` (`src/index.js:180`), capped at 50. A page with a Must read list but no change yet is not on the board, so "which pages still have people to read" has no answer across the space. Proposal: list pages with a Must read list too, with "3 of 12 still to read · by May 1".

6. **friction** · The report cannot be filtered or acted on. "Waiting on someone" has four columns and a footer "Late after seven days without an answer." No filter by approver, no "remind" action, no export. Checked: zero inputs inside `.report` (`static/panel/src/main.ts:1271-1289`). Proposal: a "Remind" link per row that posts the same mention comment the hourly job would, and a CSV link for the whole report.

7. **polish** · Must read controls show to every viewer. `audience` and `reviewDue` resolvers have no owner check (`src/index.js:270`, `:272`). Already listed in PERSONA-FIXES.md section 00; still open. Proposal: restrict to space admins via `isAdminSurface` or a page-owner list.

8. **polish** · The Must read label drops the year for the current year: "MUST READ · 5 · BY DECEMBER 1" and "Overdue since November 1 · 4 still to read". Round two fix 10 added years to `longDate` only when the year is not the current one. On a policy page that lives for years a bare "December 1" will read wrong in January. Proposal: always print the year on due dates.

9. **polish (demo data)** · After "Yes, cancel" on the queued change, the sentence card shows "0 of 1 sentence" with "Looks right / Not this / Suggest wording / Ask Sam" although the rail says "Dana Ong APPROVED". Demo seed has approvals without verdicts; live approvals require every sentence ticked first, so this should not occur on real data. Noted, not a bug claim.

10. **polish** · Removing a person from Must read has no confirm step; a mis-click on "×" is gone with only the toast "✓ Removed Lim Wei from Must read". Fits the undo question already open in section 00.


## 05. Verdicts


### Priya Nair · HR ops, proposer

Adopt: yes, on the day it replaces the email thread; the diff on the page, approvals bound to wording and the register are what my peers ask for in the threads and reviews.
The one thing that would make them: approvers told again until they act (a weekly page mention from the hourly job), with the why in the first comment.
The one thing that would make them leave: a typo clearing every sign-off with no softer path, when the backend already carries the untouched ticks and the screen hides it.
Smart: the draft diffed for me, the conflict said before Send, Catch up keeping approvals, Use wording without retyping, a past date caught at step 3.
Not smart: no reminder to a late approver, a question with no answer path, and anyone cancelling a scheduled publish.


### Farah Lim · in-house counsel, approver

Adopt: yes, for internal policies in Confluence; it does the three things the Community threads begged for (approval bound to a revision, re-approval only on changed text, an exportable record with the signed wording).
The one thing that would make me: a verbatim-accepted suggestion counted as my tick, with "Your wording was used" on the sentence.
The one thing that would make me leave: having to clear my tick, and lose my approval, just to re-read the old wording of a sentence.
Smart: approvals pinned to a revision with the signed sentences one click away; the objection assembled from my own notes; the CSV row that names the wording I approved.
Not smart: it knows my wording went in unchanged and asks me again; it drops my open question when the sentence is reworded; the word diff marks "day," as a change.


### Marcus Tan · CFO, approver on a phone

- Would adopt: yes, for the three or four policy pages he is named on. Three taps on a phone, the changed words marked in place, the old line struck, and a receipt with role and date afterwards is better than Jira's approval email and far better than a Confluence page with "please review" on top.
- What would make him: the ten-second strip. One line on landing that says "RM 40 → RM 60 · CFO signed · Legal signed earlier wording · you are last", on the phone, before the document.
- What would make him leave: two weeks away with no delegate and no nudge, a change stuck on his name, and the proposer adding a fourth approver as the workaround. Research claim #6 is the most-voted complaint found and the app has nothing for it.
- Smart: the board lands on the sentence he has not read; the button fills as ticks land; a reword keeps the signed wording and asks again; the Slack button refuses a stale revision instead of recording a blind press.
- Not smart: it does not notice money. A 50% limit rise and a comma fix look the same in the rail, the queue sorts by wait days only, and the "what changed since I signed" fold hands him two sentences to compare by eye.


### Sam Ng · employee, reader

Would adopt: yes, as long as HR keeps the page in it; the per-sentence receipt and the one-click "I’ve read version 7" beat every PDF-and-attest tool in the research.
The one thing that would make them: a "since you read version 6" line that lists the changed sentences, so the twice-a-year visit takes one minute.
The one thing that would make them leave: an owner's dashboard where their own name sits in a "have not" list with a "×" they can press, and a Current page that answers "RM 40" with "Written before tracking".
Smart: proposed wording is kept off Current and labelled "not in force"; reads bind to a version and a wording; questions route to the proposer from the sentence.
Not smart: the app holds the reader's last version and the receipts but never joins them; it shows owner, approver and proposer controls to the reader; the phone tap gives no visible reply.


### Grace Ho · internal audit

Grace would adopt it for the pages it covers: revision-bound approvals, a frozen receipt per sentence and a CSV with ISO timestamps beat the Confluence-history screenshots her peers describe.
The one thing that would make her: account IDs on every approval and publisher row, plus a cross-page register with a proposal id, so the file stands on its own.
The one thing that would make her leave: Must read evidence that any viewer can edit with no trace, and a due date that can be moved after the fact.
What is smart: the sentence card, "EARLIER WORDING" with the signed text, outside versions computed from history, "approvals stand" after a cancel.
What is not: dates with no year on screen, `version` meaning two things in one column, and a one-approver change that may approve itself with no flag.


### Dana Ong · HR director, space owner

- Adopt: yes for a small space, not yet for twelve pages across HR, Legal and Finance; the admin cost sits in re-naming approvers on every change.
- The one thing that would make them: a page-level "Usual approvers" list that pre-fills step 3, plus group add on Must read.
- The one thing that would make them leave: an approver who leaves the company and a change that then waits for ever with no replace action.
- Smart: scheduled publish that keeps approvals and counts the queue; Must read reminders that go only to the unread and stop; per-sentence receipts and the CSV register.
- Not smart: approvers and roles retyped per change; a report you can read but not act from; Must read controls open to any viewer.


## Appendix A · assertions each persona ran


### Priya Nair · HR ops, proposer

Script: /private/tmp/claude-501/-Users-natalieleong/ab19c0bf-7f77-4587-b3d9-e7eef8b348fe/scratchpad/personas3/proposer/run.cjs · log: …/proposer/run.log. 52 checks; the 8 marked FAIL below are case-only misses (the rail renders lozenges and labels in uppercase) and were confirmed by reading the printed rail text, except the one marked real.

```
PASS step1 says Step 1 of 4
PASS step1 counts unpublished changes · "2 unpublished changes · marked on the page"
PASS 2 ticks on the page
PASS compose saved to sessionStorage on typing · {"step":2,...,"title":"Breakfast and the meal allowance"
PASS Current shows "Continue your change · 2 sentences"
PASS Continue lands on Step 2 of 4 with the title restored
PASS Cancel forgets the saved form · "Propose your edits · 2 sentences"
PASS past date warned at step 3 · "January 1, 2020 is past · it publishes as soon as everyone approves"
PASS tomorrow date accepted silently
PASS unknown approver name · "Nobody found by that name"
PASS role inputs pre-filled · Legal,CFO,(blank for Dana)
PASS self plus others blocked at Next · "Approvers: only you, or only other people"
FAIL(case/expectation) readback year · rail prints "effective December 1" (this year, no year by design)
PASS readback conflict before Send · "Conflict · “Raise the meal allowance…” also changes “The allowance is RM 40 per day.” · whichever publishes second stops"
PASS readback "Ready to send"
PASS comment preview folded behind one disclosure
PASS send confirms · "✓ Sent to Legal and CFO · they are told on the page"
PASS new change shows "sent today"
FAIL(case) who decides · rail prints no "decide" line on a change with others only (expected; the self-blocked line is for author-and-reviewer)
FAIL(real, demo only) left list after send · "1 open · 2 queued" with 2 open (main.ts:1199)
FAIL(case) mine lozenge · rail prints "BEHIND THE PAGE"
PASS mine "now version 7"
FAIL(case) mine conflict · rail prints "CONFLICT" + "“Answer disputed claims within 10 days”"
PASS mine wait line · "waiting 6 days · reworded 4 days ago"
PASS mine "Reword · clears 2 approvals"
PASS mine no Publish block while stale
PASS mine "Use Legal’s wording" button present
PASS earlier wording fold · "Revision 1 · approved Nov 11 | The allowance is RM 55 per day. | Any claim above RM 50 needs an itemised receipt."
PASS catch up confirms · "✓ Caught up to version 7 · approvals kept"
FAIL(case) publish block after catch up · rail prints "PUBLISH" + "Waiting on Legal and HR"
PASS publish button disabled while waiting
PASS Use wording asks once · "Use Legal’s wording? Clears 2 approvals."
PASS Use wording confirms · "✓ Reworded with Legal’s wording · revision 3 · approvers asked again"
FAIL(case) approvals after reword · rail prints "APPROVALS · 0 OF 3 · NAMED BY DANA ONG"
PASS wait line unchanged after local reword (demo only) · "waiting 6 days · reworded 4 days ago"
PASS reword confirms · "✓ Reworded · revision 3 · approvers asked again"
PASS withdraw confirms · "✓ Withdrawn · approvers are told on the page"
FAIL(case) withdrawn state · lozenge prints "WITHDRAWN"
PASS withdrawn change moves to Past · "Past 1 | “Raise the meal allowance and require itemi…” · withdrawn"
PASS scheduled · "Publishes as version 8 on January 1, 2027."
PASS non-author sees "Cancel the January 1, 2027 publish" (main.ts:984, index.js:445)
PASS cancel asks once · "Cancel the January 1, 2027 publish? Approvals stay."
PASS cancel confirms · "✓ Publish cancelled · approvals stand · press Publish when ready"
PASS publish button · "Publish on January 1, 2027"
PASS publish confirms · "✓ Publishes January 1, 2027 · approvals stand until then"
FAIL(case) approver Why/named-by · rail prints "WHY" and "NAMED BY PRIYA"
PASS approver sees "Ask Priya"
PASS question recorded · "? Asks: Does RM 50 include GST?"
PASS approvals row counts it · "1 question · waiting 6 days · reworded 4 days ago"
PASS report lists the change with days · "… 23 late" and "… 4"
PASS phone 390: scrollWidth 390 / innerWidth 390
PASS phone: rail stacks under the page (doc top -56, rail top 1147)
PASS phone: no tap target under 24px
PASS landscape 844: scrollWidth 844 / innerWidth 844
```
No page errors and no console errors were printed during the run.


### Farah Lim · in-house counsel, approver

Scripts: /private/tmp/claude-501/-Users-natalieleong/ab19c0bf-7f77-4587-b3d9-e7eef8b348fe/scratchpad/personas3/legal/run.cjs and run2.cjs (logs run.log, run2.log in the same folder). Laptop 1280x900, phone 390x844, landscape 844x390, deviceScaleFactor 2, dialogs accepted.

- `?demo` landing: `#change-0` innerText "The allowance is RM 60 per day, or RM 90 in Singapore. | ✓ Looks right Change" (no "was:"); after "Change": "… | was: The allowance is RM 40 per day. | Why · …". Review block "YOUR APPROVAL | HR | 1 sentence to go | Approve · 1 of 2 | Object"; hint title "Keys: j k next and previous · y looks right · n not this · s suggest wording".
- "Not this" placeholder "Why not, in one line"; after send `.my-verdict` "✗ Not this: No source for the Singapore rate; cite the HR circular or drop it. Change"; rail "SENTENCE 2 | Not this: … | Object with my notes | Object".
- "Suggest wording" prefilled with the proposed text; semicolon wording sent; `.row:has-text("Sentence 2")` count 1.
- "Ask Priya" placeholder "One question for Priya"; after ask the four moves remain; Approvals row "Dana Ong | WAITING | HR | 1 question · waiting 6 days · reworded 4 days ago".
- Tick after ask: "✓ Looks right · asked: Does RM 50 include tax and service charge?"; "Approve this wording" → toast "✓ Approved · Legal still to go"; review block count 0; row "Dana Ong | APPROVED | HR | Nov 17 · 1 question open"; Publish "Waiting on Legal".
- "Change" after approving → toast "✓ Your approval is taken back · tick every sentence to approve again"; Approvals "1 OF 3", "Dana Ong | WAITING | 1 of 2".
- `.lozenge-button` click → `.signed` "Revision 1 · approved Nov 11 | The allowance is RM 55 per day. | Any claim above RM 50 needs an itemised receipt."
- "Object with my notes" → toast "✓ Sent to Priya · 1 note · posted on the page"; rail "You objected · Nov 17 · “sentence 1: RM 90 for Singapore needs a source.”"; buttons "Withdraw my objection | Object with my notes"; change head "OBJECTION | Priya · Nov 10"; second press re-posts the same toast.
- Empty guard: "Send" disabled true (empty and whitespace); "Object" disabled true, placeholder "Why not, in one line".
- `?demo&current&sentence`: record card text as quoted in S8; first sentence click → "Written before tracking · version 7"; ask → toast "✓ Asked · posted on the page as a comment".
- `?demo&current` "Download CSV" → toast "✓ Downloaded Expense-policy-audit-register.csv · 23 rows"; header 17 columns; approval rows carry wording and "revision 1 (earlier wording)"; `?demo` and `?demo&report` have no CSV button (count 0).
- Phone 390: scrollWidth 390 / innerWidth 390; "Not this" flow works; "Object with my notes" button 163x32 at y 771. Landscape 844: scrollWidth 844 / innerWidth 844.
- `?demo&mine` reword: confirm "Reword from your unpublished edits? Clears 2 approvals; approvers are asked again."; after: "✓ Reworded · revision 3 · approvers asked again", Approvals "0 OF 3", all "WAITING".
- Pure functions (`node --input-type=module` against src/proposals.js): approve then revise one sentence → revision 2, approval pinned to revision 1, pending Lim Wei, progress reviewed 1 of 2, `wordingAt(1)` returns the two revision-1 sentences; verbatim acceptance of a `wording` verdict → reviewed 0 of 1, allOk false; question kept on tick (`{"verdict":"ok","question":"why?"}`); question dropped after revise of that sentence (`{}`).


### Marcus Tan · CFO, approver on a phone

Scripts: `/private/tmp/claude-501/-Users-natalieleong/ab19c0bf-7f77-4587-b3d9-e7eef8b348fe/scratchpad/personas3/cfo/run.cjs` and `run2.cjs`; output in `out.json` beside them. Headless Chromium, deviceScaleFactor 2, touch on under 900px, dialogs accepted.

| Check | Viewport | Returned |
|---|---|---|
| No horizontal overflow | 390, 844, 1280 | `innerWidth == scrollWidth` at all three (390/390, 844/844, 1280/1280) |
| Landing scroll | 390x844 `?demo` | `scrollY` 705; `#change-0` visible, approve button not (`y` 1497) |
| Diff marks on first change | all | 2 `mark` ("60", "day, or RM 90 in Singapore."), 2 `s` |
| Strip text | 390 | "1 of 2 sentences" → "2 of 2 sentences" after tick |
| Approval block text | 390 | "YOUR APPROVAL HR 1 sentence to go Approve · 1 of 2 Object" → "YOUR APPROVAL HR Approve this wording Object" |
| Taps to approve | 390 | 3 (`.seg` nth 1, `#change-1 .verdict-ok`, `.rail-block.review .button.primary`) |
| Approve button visible after tick, no scroll | 390 | true (`y` 1293, `scrollY` 775) |
| Toast after approve | 390, 844, 1280 | "✓ Approved · Legal still to go"; `.done-line` top 10, fixed; survives scroll to 0 |
| Toast on tab switch | 390 | gone on "Current"; back on return to the change tab |
| Approvals block after approve | 390 | "APPROVALS · 2 OF 3 · NAMED BY PRIYA … Dana Ong APPROVED HR Nov 17 … Mei Tan APPROVED CFO Nov 12" |
| Publish block | 390 | "PUBLISH Waiting on Legal and HR" → "PUBLISH Waiting on Legal" |
| Wait text | 390 | "1 suggestion · waiting 6 days · reworded 4 days ago", "waiting 6 days · reworded 4 days ago", "Nov 12" |
| EARLIER WORDING fold | 390 | 1 `.lozenge-button`; fold "Revision 1 · approved Nov 11 / The allowance is RM 55 per day. / Any claim above RM 50 needs an itemised receipt."; fold box top 553, bottom 652 (in view) |
| Change after approve | 390 | toast "✓ Your approval is taken back · tick every sentence to approve again"; Approvals back to "1 OF 3", row "Dana Ong WAITING 1 of 2" |
| Sentence card, sentence near the end | 390 | sentence `y` 1197, card `y` 1292, visible after tap |
| Sentence card, first sentence | 390 | sentence `y` 625, card `y` 1544, distance 919, not visible, `scrollY` 18; card text "THIS SENTENCE … Written before tracking · version 7 … Ask about this sentence Close" |
| Tap targets under 32px | 390 | 7: "Current" 358x30, seg 88x12, seg 88x18, "‹" 28x32 (width), "›" 28x32, "Looks right" 89x28, "Show 2 sentences" 110x18 |
| Tap targets under 32px | 844x390 | 18, incl. "Not this" 45x16, "Suggest wording" 98x16, "Ask Priya" 54x16, "Change" 44x16, "Object" 38x16, "EARLIER WORDING" 118x16, "‹" 19x16 |
| Media query at 844 | 844x390 | `(max-width: 720px)` false, `(max-width: 900px)` true |
| Strip sticks | 844x390 | strip top 0 at `scrollY` 625 |
| Landscape approve | 844x390 | approve visible after tick; toast "✓ Approved · Legal still to go" top 10 |
| Current tab receipt | 390 `?demo&current` | "VERSION 7 IS IN FORCE / CHANGE “Six-hour flights in economy” / APPROVED BY Legal (Lim Wei) · Sep 27, CFO (Mei Tan) · Sep 28 / EFFECTIVE October 1 / Read version 7: 1 · older version: Sam Lee (v6) / I’ve read version 7"; `y` 1117, not visible on load |
| Current sentence card | 390 `?demo&current&sentence` | "Version 7, published Sep 30 by Sam Lee, effective October 1. … Approved by Lim Wei (Legal, Sep 27), Mei Tan (CFO, Sep 28). Replaced: “Economy class applies to flights under four hours.” Read this wording: 2 of 4 · Lim Wei, Sam Lee" |
| Report | 390 `?demo&report` | rows ["Leave policy", "“Count public holidays in leave” · Priya", "Legal (Lim Wei), HR (Dana Ong)", "23late"], ["Expense policy", "“Raise the meal allowance and require itemised receipts” · Priya", "Legal (Lim Wei), HR (Dana Ong)", "4"]; `.late` x1; footnote "Late after seven days without an answer."; table 358 wide, no overflow; row link opens the change |
| Keyboard hint | 390 | `title` "Keys: j k next and previous · y looks right · n not this · s suggest wording" on "1 sentence to go" |

Screenshots (21): `/Users/natalieleong/Desktop/codegeist-previews/personas3/cfo-01-phone-landing-fold.png` through `cfo-21-land-after-approve.png`, listed per scenario above; also `cfo-02-phone-landing-full.png`, `cfo-08-phone-sentence-card.png`, `cfo-10-land-scrolled-strip.png`, `cfo-14-phone-current-full.png`, `cfo-19-phone-after-change-revoked.png`, `cfo-20-land-sentence-2.png`.


### Sam Ng · employee, reader

Scripts: /private/tmp/claude-501/-Users-natalieleong/ab19c0bf-7f77-4587-b3d9-e7eef8b348fe/scratchpad/personas3/reader/run.cjs, run2.cjs, run3.cjs. Results in assertions.json and assertions2.json in the same folder. Headless Chromium, 1280x900 and 390x844 and 844x390, deviceScaleFactor 2.

| Check | Returned |
|---|---|
| Top bar on `?demo&current` | "EXPENSE POLICY · VERSION 7 IN FORCE" |
| Tabs | "Current", "“Raise the meal allowance and require itemi…” · waiting on Legal, HR", "“Answer disputed claims within 10 days” · effective January 1, 2027", "“Allow premium economy beyond eight hours” · effective February 1, 2027", "AI DRAFT “Align travel class with the new budget” · pick approvers" |
| `details.past` present on demo | false |
| Version box | "VERSION 7 IS IN FORCE … Read version 7: 1 · older version: Sam Lee (v6) … I’ve read version 7" |
| Doc note | "Click a sentence to see who approved it" |
| Must read block | "MUST READ · 4 · BY MAY 1, 2027 · 1 read version 7: Lim Wei · 3 have not: Sam Lee (last read v6), Dana Ong, Priya" plus chips with "×" and "Change date" |
| Rail labels on Current | VERSION 7 IS IN FORCE, JIRA DECISIONS · 1, MUST READ · 4 · BY MAY 1, 2027, AUDIT REGISTER, SLACK PAIRING |
| Sentence card (`&sentence`) | "Six-hour flights in economy · Version 7, published Sep 30 by Sam Lee, effective October 1. … Replaced: “Economy class applies to flights under four hours.” · Read this wording: 2 of 4 · Lim Wei, Sam Lee" |
| Allowance sentence card | "Written before tracking · version 7" |
| Heading click | picked count stayed 1 (heading not pickable) |
| Ask form buttons | Ask, Cancel, Close |
| Empty Ask | "Type the question first." |
| Ask with text | toast "✓ Asked · posted on the page as a comment" |
| After "I’ve read version 7" | box "✓ You read version 7 on Nov 17", "Read version 7: 2"; toast still "✓ Asked · posted on the page as a comment"; Must read "2 read version 7: Lim Wei, Dana Ong" |
| After "I’ve read this sentence" | "Read this wording: 3 of 4 · Lim Wei, Sam Lee, Dana Ong · ✓ You read it Nov 17" |
| `?demo` rail labels | YOUR APPROVAL, WAITING, APPROVALS · 1 OF 3 · NAMED BY PRIYA, EARLIER WORDING, WAITING, APPROVED, PUBLISH |
| Proposed sentence card | "Proposed in “Raise the meal allowance and require itemised receipts” · not in force · effective December 1 if approved" |
| Scheduled change rail | "PUBLISHES JANUARY 1, 2027 … Publishes as version 8 on January 1, 2027. · Cancel the January 1, 2027 publish" |
| Cancel control visible to viewer, confirm row | true; "Cancel the January 1, 2027 publish? Approvals stay. / Yes, cancel / Keep it" |
| Remove own chip from Must read | "✓ Removed Dana Ong from Must read"; block "MUST READ · 3 …" |
| Popup text | "Version 7 · approved by Legal (Lim Wei), CFO (Mei Tan) · effective October 1 … Open the board · 3 open … I’ve read version 7"; three changes in one paragraph |
| "since" / "changed" on Current | null |
| Inputs on board | "Add a person by name", date, "Pairing code from Slack, or your member ID" (no search) |
| Phone 390: scrollWidth / innerWidth | 390 / 390 |
| Phone block order (top y) | board-nav 32, doc-wrap 234, rail 1117 |
| Phone tap on last sentence | card viewportTop 464 (visible) |
| Phone tap on allowance sentence | card viewportTop 1117, innerHeight 844, scrollY 0, visible false |
| Phone "I’ve read version 7" size | 144 x 32 |
| Landscape 844: scrollWidth / innerWidth | 844 / 844 |
| Page errors | none |


### Grace Ho · internal audit

Scripts: /private/tmp/claude-501/-Users-natalieleong/ab19c0bf-7f77-4587-b3d9-e7eef8b348fe/scratchpad/personas3/auditor/run.cjs and run2.cjs (Playwright, Node 22, 1280x900, scale 2, full page, dialogs accepted).
- `?demo&report`: h1 "Waiting on someone"; table 2 data rows; "Leave policy … 23late", "Expense policy … 4"; note "Late after seven days without an answer."
- `?demo&current`: `section.acks` reads "VERSION 7 IS IN FORCE … APPROVED BY Legal (Lim Wei) · 27 Sept, CFO (Mei Tan) · 28 Sept … EFFECTIVE 1 October … Read version 7: 1 · older version: Sam Lee (v6)"; `details.past` count 0; 5 tabs.
- Download CSV: suggested name "Expense-policy-audit-register.csv"; toast "✓ Downloaded Expense-policy-audit-register.csv · 23 rows"; parsed 23 rows, every row 17 columns; row types: version 1, receipt 4, read sentence 2, approval 8, suggestion 1, read 2, must read 4, review due 1; `at` filled on version, receipt, read, approval, suggestion rows, empty on must read and review due; `state` values in force, published, open, scheduled, empty.
- `?demo&current&sentence`: card "THIS SENTENCE … Version 7, published 30 Sept by Sam Lee, effective 1 October. … Approved by Lim Wei (Legal, 27 Sept), Mei Tan (CFO, 28 Sept). … Read this wording: 2 of 4 · Lim Wei, Sam Lee"; button "I’ve read this sentence" present.
- `?demo`: "APPROVALS · 1 OF 3 · NAMED BY PRIYA"; one `.lozenge-button`; click opens "Revision 1 · approved 11 Nov" with "The allowance is RM 55 per day." and "Any claim above RM 50 needs an itemised receipt."; "Mei Tan APPROVED CFO 12 Nov".
- `?demo&mine`: "YOUR APPROVAL you proposed this · Legal (Lim Wei) and CFO (Mei Tan) decide"; Approve buttons 0; "Looks right" buttons 0; "APPROVALS · 1 OF 3 · NAMED BY DANA ONG".
- Scheduled change: "Cancel the 1 January 2027 publish" count 1; "Yes, cancel" present; toast "✓ Publish cancelled · approvals stand · press Publish when ready"; approvals still "3 OF 3"; tab "ready to publish".
- Must read: date set to 2026-11-01 gives "MUST READ · 4 · BY 1 NOVEMBER" and "Overdue since 1 November · 3 still to read"; removing the first chip gives "MUST READ · 3 · BY 1 NOVEMBER", "0 read version 7", toast "✓ Removed Lim Wei from Must read"; second CSV 22 rows, no row for the removal, `effective` now "2026-11-01" on all must read rows.
- Overflow at 1280: scrollWidth 1280, innerWidth 1280.
- Code checks: `grep` for guards in `src/index.js` (`object` :349, `approve` :362-367 no guard, `approveFromSlack` :629, `review` :531); `selfApprovalBlocked` at `src/proposals.js:121`; `propose` rule at `src/index.js:244`; no resolver rewrites `receipts:` after `writeMerge` (:413-415).


### Dana Ong · HR director, space owner

Scripts: /private/tmp/claude-501/-Users-natalieleong/ab19c0bf-7f77-4587-b3d9-e7eef8b348fe/scratchpad/personas3/owner/run.cjs, run2.cjs, run3.cjs, dump.cjs (Playwright, Node 22, scale 2).

```
PASS · left list row Expense · "Expense policy\n1 open · 2 queued"
PASS · left list row Leave · "Leave policy\nnone open\n1 late"
PASS · report nav row · "Waiting on someone · 2"
PASS · approvals named by · "APPROVALS · 1 OF 3 · NAMED BY PRIYA"
PASS · wait days line · "waiting 6 days · reworded 4 days ago"
PASS · report late row · "Leave policy\t“Count public holidays in leave” · Priya\tLegal (Lim Wei), HR (Dana Ong)\t23late"
PASS · report footer · "Late after seven days without an answer."
PASS · report has no filter inputs · 0
FAIL · report row click shows Leave policy change · false (demo keeps Expense policy, main.ts:1281)
PASS · must read label · "MUST READ · 4 · BY MAY 1, 2027"
PASS · must read lines · "1 read version 7: Lim Wei" / "3 have not: Sam Lee (last read v6), Dana Ong, Priya"
PASS · no group picker · 1 input "Add a person by name"
PASS · add person toast · "✓ Added Mei Tan to Must read · by May 1, 2027"
PASS · count after add · "MUST READ · 5 · BY MAY 1, 2027"
PASS · duplicate add · "Lim Wei is already on the list"
PASS · due date toast · "✓ Must read by December 1 · reminders three days before and on the day"
PASS · label after date · "MUST READ · 5 · BY DECEMBER 1"
PASS · overdue line · "Overdue since November 1 · 4 still to read"
PASS · clear date toast · "✓ Due date cleared · no reminders"
PASS · label after clear · "MUST READ · 5"
PASS · button after clear · "Set a date"
PASS · remove toast · "✓ Removed Lim Wei from Must read" (no confirm step)
PASS · step 3 heading · "WHEN AND WHO\n\nFrom when, and who signs it off?"
PASS · step 3 role inputs · 2, values ["Legal","CFO"]
PASS · no default-approver control at step 3 · 0 buttons matching default/space/usual
PASS · past date note · "January 1, 2020 is past · it publishes as soon as everyone approves"
PASS · self + others refused on Next · "Approvers: only you, or only other people", stays "Step 3 of 4"
PASS · step 4 blank role · "No role for Lim Wei · approves as themselves ·" and "Approvers: Lim Wei, CFO (Mei Tan)"
PASS · send toast · "✓ Sent to Lim Wei and CFO · they are told on the page"
FAIL · left list after send · still "1 open · 2 queued" (demo path main.ts:1199 skips refreshPageRow)
PASS · step 4 conflict line · "Conflict · “Raise the meal allowance and require itemised receipts” also changes “The allowance is RM 40 per day.” · whichever publishes second stops"
PASS · queued rail · "Publishes as version 8 on January 1, 2027."
PASS · rail buttons on queued change · ["Print for approvers outside Confluence","Cancel the January 1, 2027 publish","Yes, cancel","Keep it"]
PASS · cancel confirm row · "Cancel the January 1, 2027 publish? Approvals stay."
PASS · cancel toast · "✓ Publish cancelled · approvals stand · press Publish when ready"
PASS · left list after cancel · "Expense policy\n2 open · 1 queued"
PASS · publish button after cancel · "Publish on January 1, 2027"
PASS · publish toast · "✓ Publishes January 1, 2027 · approvals stand until then"
PASS · left list after publish · "Expense policy\n1 open · 2 queued"
PASS · rail after publish · "Publishes as version 8 on January 1, 2027."
PASS · phone 390 no overflow (current) · "390/390"
PASS · phone 390 no overflow (report) · "390/390"; table "358/358"
PASS · phone landscape 844 no overflow (report) · "844/844"
```
