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
9. `forge logs`: no `error`, no `discardDraft` warning after a publish, and one `publishDue:` line per hour.
