# Smoke list · run on the dev site after every deploy

Three minutes. Each line is pass or fail with a screenshot. Then `forge logs -e development --since 30m` must show no errors.

1. Open the board (`/wiki/apps/<appId>/<envId>/board`). The page list loads; the rail shows "Version N in force".
2. Switch to Read. Click a sentence with a receipt. The card opens with proposer, approver and role, version, effective date, why.
3. Open a page with a proposal. The Status block, Sign-offs and Queue blocks render; no line explains a mechanism.
4. Press "Show next change". The page scrolls to a marked change; after the last one the Approve button reads "Approve this wording".
5. Open the byline popup on a page. The in-force line shows; "Open the board" opens the board, not a not-found page.
6. On a page with queued proposals, the Queue block lists titles and dates in order.
7. Propose a change on a draft: the form opens, the covered KAN chips show, "Send for review" posts the comment with a board link (check the page comments).
8. KAN-11 in Jira: the Page changed card shows the latest flag with the right state and a spoken date.
9. Open a change as an approver (not its proposer). "Your approval" is the first block under the head; Approve unlocks after "Show next sentence" has shown every sentence.
10. Open a change you proposed with others named. "You proposed this · … decide" shows in place of the Approve button; the approve resolver refuses too (try it from Slack).
11. A Rovo draft shows as a row under "Under review" with "AI draft · pick approvers"; clicking it opens the form on step 2 with its sentences and title; sending keeps its id.
12. Click a published sentence in Current. The record shows "Read by N of M" and "I’ve read this sentence"; pressing it adds you and survives a reload.
13. Left list: "Waiting on someone · N" opens the report; rows open the change on its page; a change older than seven days is marked late.
14. On a change with a conflict, as its proposer: "Drop my sentence" removes that sentence (approvals cleared, revision up); "Keep mine" records "Kept · date".
15. As an approver, open a change: the board lands on the first unreviewed sentence; the strip reads "0 of N sentences"; the rail head is gone and the top bar shows the page, the chips and no propose control.
16. Press "Looks right" on a sentence: it folds, the strip and the Approve button count up; reload: the tick is still there (storage, not memory).
17. "Not this" with a reason and "Suggest wording": the page gets a footer comment mentioning the proposer; the card shows your verdict; the Approve button reads "Send to <proposer>" once every sentence has a verdict.
18. Keys: j / k move the focus ring, y ticks, n and s open the forms, Esc closes.
19. As the proposer, a suggested wording shows "Use <role>'s wording"; pressing it rewords the change and keeps the ticks on the other sentences.
20. Current view with unpublished edits: the top bar shows "Propose your edits · N sentences"; with none, "Edit the page" opens the editor.
21. Approve from Slack (one press): the Approvals list says "approved … from Slack".
22. `forge logs`: no `error`, no `discardDraft` warning after a publish, and one `publishDue:` line per hour.
23. Approve: a green line at the top of the rail reads "Approved · … still to go" (or "ready to publish"); it goes when you switch tab.
24. As an approver who already approved, press Change on a ticked sentence: the tick clears on reload, the line says the approval is taken back, the Approvals row goes back to Waiting.
25. Ask on a sentence, then tick it: the sentence shows "Looks right · asked: …" and the Approvals row still counts the question.
26. With a "Not this" or a suggestion on every sentence: the notes list above the button, the button reads "Object with my notes", pressing it posts the objection and says "Sent to <proposer> · N notes".
27. Reword and "Use <role>'s wording" each ask once ("Yes, reword") before clearing approvals; after, the line says the revision and that approvers are asked again.
28. Current: click a published sentence, press "Ask about this sentence", send a question: a page comment mentions the proposer and the line says "Asked".
29. Current: the "Version N is in force" box lists the change, the approvers with roles and dates, and the effective date; a sentence with no receipt reads "Written before tracking · version N".
30. Download CSV: a `version` row, one `approval` row per approval ("from Slack" when it was), and `objection` / `suggestion` rows.
31. Approvals block: pending rows say "waiting N days"; "EARLIER WORDING" is a button that unfolds the sentences that approver signed.
32. Propose, step 4: a sentence another open change also edits shows a Conflict line, and an approver with no role shows "No role for …" with a way back to step 3, before Send.
33. Phone width (390px): one column, the left list and the rail scroll with the page, nothing wider than the screen.
34. Past fold: only published and withdrawn changes; an AI draft shows once, in the live row.
35. The green line is a toast at the top of the viewport after any action, wherever the page is scrolled; it goes on tab switch and on click.
36. Catch up, Keep mine, Drop (after "Yes, drop"), Withdraw, Cancel publish (after "Yes, cancel"), Publish, Must read add/remove/date, Download CSV each say what they did.
37. The Object link's button stays disabled until a reason is typed; a "Not this" or "Ask" form's Send likewise.
38. Approving while you have an objection says "your objection is withdrawn"; an approved row keeps "N questions open".
39. A suggested wording with a semicolon is one note, counted once.
40. The left list's counts and "Waiting on someone" update after an action on the page (cancel a publish: open up, queued down).
41. Clicking a proposed sentence on a change tab says "Proposed in … · not in force"; headings do not open a card; picking a sentence closes the ask form.
42. Approvals block: "sent today" on a fresh send, "waiting N days · reworded M days ago" after a reword, nothing on a withdrawn or scheduled change.
43. CSV: 17 columns with `at` and `state`; `outside` rows on a page with versions published around the app; a `withdrawn` row; `read sentence` rows; the version row carries its publisher.
44. A date outside this year shows its year; a past effective date warns at step 3 and in the read-back.
45. Type a title at step 2, reload, Current shows "Continue your change"; opening it restores the title.
46. Phone 390px: the strip stays at the top while scrolling; links and lozenge buttons are 32px tall. Rotated 844x390: the left list scrolls with the page.
47. Report: "Mine · N" filters to changes waiting on you; "Remind" posts one page comment mentioning the pending approvers and the row reads "reminded <date>"; a second press the same day is refused with "Reminded today already."; "Publishes soon" lists every scheduled change across pages; "Download CSV" saves waiting-on-someone.csv.
48. Hourly job: a change waiting seven days with no answer gets one page comment mentioning its pending approvers (`forge logs`), and nothing again for a week.
49. As a viewer who is neither proposer nor approver, a scheduled change shows "<Proposer> or an approver can cancel it" and no Cancel button; a direct invoke of unschedule is refused.
50. As a viewer who cannot edit the page, the Must read block reads "Set by whoever can edit this page" with no inputs; as an editor, every add, remove and date change appears as a "must read changed" row in the CSV with your name.
51. Propose step 3 starts with the page's usual approvers (the last change's) and the line "Usual approvers for this page · change them here"; the propose comment ends with "Why: …".
52. Approvals block (as proposer): "Replace <name>" on a pending approver opens a name search; picking one says "X replaces Y as <role> · told on the page · other approvals stand", the other approvals stay, and a page comment mentions the new approver.
53. YOUR APPROVAL: "Delegate to…" picks a person; the row reads "delegated to X"; signed in as X, the block reads "<role> · for <name>", a tick and Approve work, and the approval row reads "by X for <name>"; "Take it back" ends it.
54. A reviewer's "Ask" shows "<role> asks: …" under the sentence for everyone; the proposer sees "Answer", sends one, the sentence reads "<first name> answered <date>: …", the Approvals row reads "1 question · answered", and a page comment mentions the asker. Reword the asked sentence: the question stays.
55. Reword with two approvals: the button reads "Reword · 2 approvals back to waiting", the confirm says "ticks on unchanged sentences stay", the approvers' rows read "Earlier wording", and a reviewer's tick on an unchanged sentence is still shown. "Use <role>'s wording" then shows that reviewer's chip as "Looks right · their wording was used".
56. A ticked sentence still shows its "was:" line and "Why", quieter.
57. Current, signed in as someone who read an older version: "Since you read version N · M sentences changed · marked on the page" and the changed sentences carry a left mark; on the Must read list and unread: "You must read version N by <date>"; pressing "I've read version N" says "Read version N · recorded <date>".
58. Phone 390: tapping a sentence near the top scrolls the record card into view. Rotated 844x390: links are 32px tall.
59. CSV: 19 columns with `proposal` and `revision`; approval rows carry the account id "(Legal, <id>)" and "by X for Y" when delegated; "must read" rows read "read on time", "read late", "not read" or "not read · overdue"; "publish cancelled" and "answer" rows; "All pages · N" downloads audit-register-all-pages.csv with every page's rows.
60. Approver landing: a line under the strip like "RM 40 → RM 60 (+50%) · RM 90 new · you are the last approver" (or "N of M approved"); dates everywhere carry the year.
61. A page comment's "Open the change" link opens the board on that page and that change (link carries ?page= and ?change=); the Slack post's board link does the same.
62. Propose: open the editor from "Edit the page", close without publishing, switch back to the board tab: the draft count updates with no browser reload; the form lands on "Step 2 of 4" with step 1 folded as "N sentences · Edit".
63. YOUR APPROVAL: "Delegate to…" with an Until date; signed in as the delegate on another change naming the same approver, the slot is theirs too; after the date it is not; the row reads "delegated to X · until <date>".
64. Report: "Mine" is on by default when a row waits on you (button reads "Everyone"); a change with an objection standing lists the proposer under Waiting on with "objection from <role>"; the weekly reminder mentions the proposer ("your move") and otherwise each approver with "N sentences left for you".
65. Approve with another change waiting on you: the done line ends "Next for you · “<title>”" and the link opens it.
66. Live reword from the draft on a change that was behind the page: no "Catch up" afterwards.
67. Must read a week past its date: one more page comment, "N still to read · overdue", mentioning whoever set the date; a page with a Must read list and no change is on the left list as "N of M still to read · by <date>".
68. Must read: "Add a group by name" expands the group to people (new scope read:group:confluence; both installs need the upgrade); a group already fully listed says so.
69. Audit register: from and to dates cut the rows by `at`; the toast counts by type ("29 rows · 8 approval · 6 must read · 4 receipt"); header reads `wording`, no row says revision or merge.
70. Copy: a ticked sentence's notes list as they land; "Object with my notes" is gone while an objection stands; the earlier-wording fold reads "Earlier wording · approved <date>" with the changed words struck; the popup shows "Since version N · M sentences changed"; the report footer reads "Late after seven days · reminded weekly"; the empty board reads "No changes yet · start from a page byline"; on Current the top bar shows "You must read version N by <date>" when you are listed and unread; a page with no draft shows "No unpublished edits yet" and an "Edit the page" button at step 1; usual approvers fall back to the space's.
71. As an approver with sentences still to read: the rail shows the change's facts first, then a plain "YOUR APPROVAL" block with a grey "Approve · N of M" button; nothing tints or jumps until every sentence has a verdict, then the block turns to the tinted one, the button goes primary, and the strip offers "Approve this wording" as a link; on a phone the last tick does not scroll the page.
72. Quiet throughline: the board opens at the top of the page (no jump to the first unreviewed sentence; the focus ring and the strip mark it); other approvers' verdicts sit behind one folded line "Legal and CFO have answered ›"; a page with versions published around the app shows one line in the page ("N versions published without approval · see the rail") and the block in the rail only; the top-bar "You must read version N by <date>" is grey until the date is past.
73. Round four fixes: after Approve the strip has no "Approve this wording"; a scheduled change shows no strip; the sentence card ends "… (CFO, <date>)." with no brace; the Reword count matches "Approvals · N of M"; a page editor sees "Replace <name>" on someone else's change and cannot pick someone already on it; "Usual approvers" note clears when one is removed; an objection quotes the sentence ("“<sentence>”: <reason>") on the page comment.
74. Must read: the line is grey until the due date, then "Version N · overdue since <date>"; the popup carries it; a read keeps the earlier read in the register ("read … older version" row) and the version is the page's own.
75. Quiet, round four: the "have answered" line adds "· 1 not this" or "· 1 suggestion" and is open for the proposer; Why shows once; the Until field appears only after "Delegate to…"; "Withdraw my objection" is a link and the block stays grey; a reader sees "Waiting on …" as text, no disabled button, and no focus ring; a change tab says "Proposed · not in force"; the late count is grey; the report reads "Waiting on you" with "Show everyone · N".
76. Phone: "Propose your edits" scrolls to the form; the ?sentence deep link opens with the card in view; the toast sits at the bottom; "Show N sentences" and the tabs are 32px. Landscape 844x390: the page list and tabs are one scrolling row each and the money line is on the first screen.
77. Register with a date range: undated current-state rows are left out, the in-force version row stays; "read" with no due date reads "read".
78. Round five fixes: "You objected · <date>" with no doubled quote, the notes once on the sentence rows; an objector's Approvals row reads "objected · notes on the sentences"; the toast sits at the bottom on a laptop too; Replace refuses the proposer ("… proposed this change and cannot approve it."); a dated register keeps the must read rows.
79. Usual approvers (Current rail): an editor removes or adds a person, presses Save usual approvers, reloads; the list holds and step 3 of a new change on a page with no change yet starts from it. A non-editor sees the list and "Set by whoever can edit this page".
80. Replace someone everywhere: as an editor, replace a departed approver; the toast reads "Replaced on N changes · skipped M"; each touched change names the new person in the same role and a page comment mentions them; a change on a page you cannot edit, or where the new person proposed it or already approves, is skipped; scheduled changes are untouched.
81. Must read snapshot: set a due date of yesterday on a page with a list; after the next hourly run the register has "must read at due date" rows dated that day with "read on time" or "not read"; remove a person and change the date; their snapshot row is still there. A ranged register outside today keeps snapshot rows and drops live "must read" rows.
82. Report: the Amount column shows "RM 40 → RM 60" style values and sorts on a header click; "Sent by you · N" lists your live changes across pages and flags "Can't publish" when you sit in a pending approver slot or an objection stands.
83. Download signed copy on an approval saves a .txt with page, change, wording, the exact sentences, approver, role, account id and time; the earlier-wording fold shows the signed text struck and a "Now" line with additions marked.
84. Current: a sentence an open change edits reads "change under review ›" under it and the click opens that change.
85. Must read snapshot (live): publish a new version just after midnight UTC on the day after a due date; the next hourly snapshot carries the version in force when the due date ended, and anyone who read it by then is "read on time".
86. Usual approvers (live): save the space list on a page that already had a change; step 3 on that page starts from the space list ("Usual approvers for this space"); send a change and the page list wins again. "Replace someone everywhere" also swaps the person on every page and space usual list (check step 3 on another page).
87. Re-reading the same version (live): press "I've read version N" twice; the register keeps both reads.
88. Replace everywhere toast (live) names the proposers of the changed changes when three or fewer; Remove from Must read asks "Remove <name> from Must read?" first.
89. Signed copy (live, published change): "Published as: page version N"; the SHA-256 line matches `printf '%s' "<sentences joined by newline>" | shasum -a 256`.
90. Publish keeps inline markup (live): a paragraph with a link, a bold word and an inline Jira macro; change one number in it, approve and publish; the published version still has the link, the bold and the macro, and Confluence's compare shows only the number changed. A removed sentence's paragraph is gone, not left empty.
91. Permissions (live): a user who cannot view a restricted page sees neither the page nor its changes in the board list, "Waiting on someone", "Publishes soon" or "Sent by you"; the Rovo "where did this sentence come from" action on that page answers "You cannot view that page."
92. Two approvers press Approve within the same second (two browsers): both approvals are on the change afterwards. Two changes proposed at the same moment get different ids.
93. Board with more than 50 pages holding changes: every page appears, and weekly reminders and Replace everywhere reach page 51 onward.
94. Reword with the same draft twice: the second answers "Same wording as now · nothing to reword" and no approver is pinged.
95. Judges' path (live): follow JUDGES.md from "Create a sample page" on a clean site; every expected line appears; page history version 2 carries the approval message.
96. Theme (live): switch Confluence to dark; the board, popup and settings follow it (Atlassian tokens through view.theme.enable); back to light follows too.
97. Evidence pack (live): includes "page version" rows for versions published outside the app (from page history), and its cover hash matches `tail -n +2 file | shasum -a 256` (no trailing newline).
98. Name (live): the byline shows "Policy Approvals", the Apps menu, the settings page and the Rovo agent read "Policy Approvals for Confluence" ("Policy Approvals" for the agent, 30-character limit).
99. Required approvers (live): tick "Required on every change" and save; a new change on another page in the space starts step 3 with those people marked "Required for this space"; a direct `propose` without one of them is refused "Required for this space: …"; the register's "approvers" row for that change reads "required by the space: … · named: …".
100. Review cycle (live): set "Every 3 months", then move `cycle:<pageId>.next` to today (or wait); the next hourly run opens "Periodic review · version N", mentions the approvers in one page comment, and each "Still correct" lands; the last closes it ("Last confirmed <date>") and the register has "periodic review" rows.
101. Channels off (live): with no webhook saved, approve, publish and remind; no Slack or Teams post appears and `forge logs` shows no outbound fetch.
102. Hourly job (live): `forge logs` shows publishDue finishing under 900 s; with a stored `job:<name>:after` cursor the next run resumes after that page; a change due today publishes before any reminder runs.
103. Page comments (live): withdraw a change and send a "Not this" on a sentence: no page comment appears, both show on the board; propose, object, ask, answer, ready to publish still comment. Turn on Settings → "Post every event as a page comment": the withdraw comment appears again.
104. Identical paragraphs (live): a page with the same paragraph under two headings; edit the second copy in a draft, propose, approve, publish; only the second copy changes. A change written before this release on such a page is refused with "… appears more than once on the page · reword it from your edits …".
105. Jira decision flag (live): with Flora, mark a Decided on an issue linked to the page after its current version; Current shows "Decided in <KEY> after this version · <date> ›"; "Still correct" clears it; publishing a new version clears it too.
106. Receipts property (live): as a page editor, PUT a changed `policy-review-receipts` property through the v2 REST API (it needs only edit permission on the page); the rail shows "Receipts on the page edited · N differ from the app’s record" and the register's "receipts property" row reads "mismatch" with the receipt ids.
107. Evidence pack (live): "page version" rows include versions published outside the app (from history) and "no receipt" for older ones; a dated pack's cover lists what it excludes.
