Pull requests for Confluence policy pages. Edit the draft, reviewers approve the exact wording, it publishes on the date, and every sentence keeps a receipt.

Policy review · a Forge app for Confluence · Codegeist 2026, Business Teams · bonus: Rovo agent, Rovo MCP · working draft

## The pain

The same threads repeat on Reddit and Atlassian Community: "approved" is a label on a page, not on a version, nothing stops an edit after sign-off, and page history says "edited" with no what or why. The only way to propose a change is to change the live page, and Confluence's own suggested-edits request has sat unanswered for years.

## The hero moment

A reviewer presses Approve on the Slack post. The button is bound to the revision it was posted for, so it approves that wording and nothing else. When every reviewer has approved and the page has not moved, the merge writes the page once, and the version message in Confluence history carries the title, the why, who approved it and from when it applies.

## What a judge can verify on screen

All three are in Atlassian's own UI, not in a panel the app draws.

- **Page history.** The merged version has a message: title, why, approvers, effective date. The version next to it, edited by hand, says nothing.
- **The refused press.** Reword the proposal, then press the old Slack button. It is refused, not applied. The channel says so.
- **The Jira comment.** Every issue the page names through a Jira macro gets one comment at merge, quoting the change title, the new version, the effective date and who approved it, and asking the issue to confirm it still complies.

## How a change moves

Edit the page as usual and save a draft. The app reads the draft, shows the sentences that differ from the published page, and opens them as a proposal with named reviewers found by name. Reviewers are told once, by a page comment in your words. The published page stays the policy in force the whole time.

Approvals bind to the exact wording. Editing the proposal drops every approval and asks everyone again. Merge happens once, only when every reviewer approved and the page has not moved; every old sentence is checked byte for byte before the write, and a conflict is shown, never overwritten.

A merge approved before its effective date is held and written on that date, in the approver's timezone, with the same checks. It can be cancelled until then.

Every merged sentence gets a receipt: who proposed it, who approved it with their role, when it merged, from when it applies. Pick any live sentence and read where it came from. Readers sign the version they read; owners see who last read an older one. Print for approvers outside Confluence.

## Slack and Teams

Out: every proposal, approval, rewording, merge and scheduled publish posts one line to the Slack and Teams webhooks an admin pasted. The Slack post carries the changed sentences and an Approve button for that exact revision. Slack shows at most five changes; past that the post says how many are missing and sends the reviewer to the board instead of offering the button.

In, Slack only: the Approve button. Slack signs the press. The presser must be a named reviewer who paired their own Slack identity, from a code Slack gave them or their member ID. Nothing is matched by name or email. Teams is outbound only.

What leaves your site is one line per event to the channel you chose.

## Rovo

The agent "Policy review" drafts a proposal from an exact sentence. The draft is held until a person edits it; the agent never merges. "Where did this sentence come from" answers from the receipt and returns nothing when there is none. Rovo answers from records and never invents a state. Both actions are also tools over Rovo MCP.

## How it is built

Forge: a content byline item opening a Custom UI modal, a resolver over the Confluence REST v2 API as the user (page and draft reads, one page write at merge, a footer comment to reviewers), an hourly scheduled trigger for merges waiting on their date, Forge storage for proposals and receipts, Slack and Teams webhooks for the outbound line, and one Slack-signed web trigger for the Approve button. A sentence-level diff over storage format, with tests. A Rovo agent with two actions, also over Rovo MCP. Receipts are also written to the page as a content property, so they stay if the app goes.

Version-bound approval already exists on the Marketplace. The parts that did not were the draft-to-diff proposal, the receipt per sentence, and the effective date separate from the approval.

```mermaid
flowchart LR
  C[Confluence page: published + draft] -->|REST v2, as the user| R[Forge resolver]
  R --> P[Byline modal: proposals, propose, blame]
  R --> S[(Forge storage: proposals, receipts, read receipts, queue)]
  R -->|one PUT at merge, version message| C
  R -->|footer comment to reviewers| C
  R -->|one line per event| W[Slack and Teams webhooks]
  K[Slack Approve button] -->|signed web trigger| R
  R -->|comment + issue property at merge| J[Jira issues the page names]
  T[Hourly trigger: publish on the effective date] --> R
  A[Rovo agent: draft, sentence receipt] --> R
  M[Rovo MCP] --> A
```

## What's next

Pages that link to the policy marked "needs review" after a merge, with their owners named. A word-level redline for boards.

## And the Jira side answers back

A decision in Jira writes to the policy page; a policy change flags the Jira work. The glue job nobody owns, done two ways.

Policy review is the first chapter. Petal for Jira, the sister entry in the Software track, is the second. When a policy merges, each Jira issue the page names gets the comment above and an issue property that Petal for Jira shows as "Policy changed". The other way, a decision pinned to this page from Jira shows on the board as "Decisions touching this page". One Slack app serves both.

## Links

- Install: <install link>
- Demo site, no Confluence needed: <demo site URL>
- Atlassian Community thread: <Community thread URL>
- Source: <GitHub URL>
