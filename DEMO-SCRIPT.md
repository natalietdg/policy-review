# Demo script · Policy review · under 5 minutes

Verify the 2026 limit on the Devpost rules page before cutting.

Record on the dev site, on the sample Expense policy page the app creates. Three people would be ideal; one person with two roles is fine if you say so. Admin setup (webhooks, signing secret, Slack pairing) is done off camera before recording. The Slack Approve beat at 0:10 is pre-recorded from a proposal that already has every other sign-off, so the press completes the approvals and the merge follows on screen.

## 0:00 Catch the wrong detail (20 s)

An auditor's question on screen: "Who approved RM 60 a day, and when?"
Open the Expense policy. Click the sentence: its receipt says who approved that exact wording, on which date, in which version.
Press Download this version · Word. Scroll to the last page: the approval record and the wording's SHA-256.
"Answered in two clicks, in the file the auditor wanted. No pop-ups, no chasing."

## 0:20 The pain (10 s)

Open the Expense policy page. Hover Edit.
"This is the policy in force. If I change RM 40 to RM 60 here and press publish, it is in force for everyone, with no sign-off, and the history says 'edited'."

## 0:10 The hero (30 s)

Cut to the pre-recorded Slack post: the changed sentences, "waiting on CFO", the Approve button. Press it as the CFO. The channel answers "approved by CFO".
Cut to the board: the banner reads "Ready to merge". Click Approve the merge.
Open Page history. The new version has a message: the title, the why, who approved, from when. The version above it, edited by hand, says "edited" and nothing else.
"That is the whole app. Approve the exact wording from Slack, merge once, and Confluence's own history keeps the receipt."

## 0:40 Where the proposal came from (50 s)

Back on the page. Click Edit. Change RM 40 to RM 60. Add one sentence under Meals. Close the editor without publishing.
Open Proposals under the title, then Propose a change.
"The app read my draft. These are the two sentences that differ from the published page."
Add two reviewers by name, set roles, a title, one line of why, effective date December 1. Open the proposal.
"The published page has not changed. Reviewers got one comment, in my words, mentioning them."

## 1:30 Review and the refused press (40 s)

Show the Slack post for this proposal: the two sentences, "waiting on HR and CFO", the Approve button.
As the HR reviewer (second account or say so): open the page, Proposals, the proposal. Point at the banner: "Waiting on HR and CFO". The review box: "Your sign-off is the one missing". Approve.
"Approval is for this exact wording. If the proposer edits a word, every approval drops and they are asked again."
Show it: as the proposer, edit the proposal wording; the sign-offs reset. Press the old Slack button. It is refused.

## 2:10 Merge and the effective date (40 s)

With all approvals: the banner reads "Ready to merge · effective December 1". Click Approve the merge.
"It is approved, and it is not published. The app writes the page on December 1, in my timezone, with the same checks. Until then version 7 stays the policy."
Show the banner: "Approved · publishes December 1", and Cancel.

## 2:50 Receipts (40 s)

Use a proposal with a past date, or merge one with no date. The page updates; open Page history: the version message reads the title, the why, who approved, from when.
Open Where did this sentence come from, pick the new sentence: proposed by, approved by with roles and dates, version, effective date.
"Every sentence on the page has a receipt. An auditor reads it here, or in Confluence's own history."

## 3:30 Readers and Jira (30 s)

Back on Proposals: "Version 8 is the policy in force". Click I've read version 8. Show "1 person has read it · last read an older version: Sam (v7)".
Open a Jira issue the page names. Show the comment: the change title, the version, who approved it, "confirm this issue still complies".

## 4:00 Rovo (30 s)

Rovo chat: "Draft a proposal to change 'Economy class applies to flights under six hours' to eight hours." The draft appears under Held for human review.
"Rovo can draft. It can never merge. A person edits it, and then it is theirs."
Rovo: "Where did the sentence 'The allowance is RM 60 per day' come from?" It answers with the receipt.

## 4:30 Close (20 s)

"Approvals bound to the wording, from the board or from the Slack button, a receipt per sentence, and an effective date that is not the approval date. What leaves your site is one line per event to the channel you chose."

End card: demo site <demo site URL> · Atlassian Community thread <Community thread URL>.
