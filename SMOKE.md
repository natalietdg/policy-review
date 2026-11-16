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
15. `forge logs`: no `error`, no `discardDraft` warning after a publish, and one `publishDue:` line per hour.
