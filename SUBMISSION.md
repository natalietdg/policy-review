# Devpost submission · Policy review

Category: Business Teams. Bonus: Rovo agent, Rovo MCP.

## Inspiration

HR and compliance people told the same story on Atlassian Community and Reddit: "approved" is a label on a page, not on a version, and nothing stops edits after sign-off. There is no way to propose a change without editing the live page, and no redlines to send a board. Nobody knows which page is current. Page history cannot say what changed or why. Readers cannot say "I read version 8". Approvers are never told. Pages go live before the go-live date. Confluence's own suggested-edits request has sat unanswered.

## What it does

You change a policy by editing the page like you always have, and the edit becomes the review. Edit the page as usual and save a draft; the app shows the sentences that differ from the published page and opens them as a proposal with named reviewers, who are told once by a comment in your words. The published page stays the policy in force while the proposal is reviewed. Approvals bind to the exact wording; editing the proposal asks everyone again. Merge happens once, only when every reviewer approved and the page has not moved. A merge approved before its effective date is written on that date, in the approver's timezone.

Every merged sentence gets a receipt: who proposed it, who approved it with their role, when it merged, from when it applies. Pick any live sentence and read where it came from. The version message in Confluence history carries the title, the why, the approvers and the date. Readers sign the version they read; owners see who last read an older one. Print for approvers outside Confluence. Rovo can draft a proposal, held until a person edits it.

The review reaches people where they are. Every proposal, approval, merge and scheduled publish posts one line to Slack and Teams; the Slack post carries the changed sentences and an Approve button bound to that exact revision, pressed by a named reviewer who paired their own Slack ID. When a policy merges, every Jira issue the page names is told to confirm it still complies.

## How we built it

Forge: a content byline item opening a Custom UI modal, a resolver over the Confluence REST v2 API as the user (page and draft reads, one page write at merge, a footer comment to reviewers), an hourly scheduled trigger for merges waiting on their date, Forge storage for proposals and receipts, Slack and Teams webhooks for the outbound line, and a Slack-signed web trigger for the Approve button. A sentence-level diff over storage format with tests. A Rovo agent with two actions, also over Rovo MCP.

## Challenges

Confluence has no suggested-edits mode, so the proposal had to come from somewhere people already work: the draft. A merge had to be safe against a page that moved underneath it, so every old sentence is checked byte for byte before the write, and a conflict is shown, never overwritten.

## What we learned

Version-bound approval is a commodity on the Marketplace. The parts nobody had were the draft-to-diff proposal, the receipt per sentence, and the effective date separate from approval.

## What's next

Pages that link to the policy marked "needs review" after a merge, with their owners named. A word-level redline for boards.

## Architecture

```mermaid
flowchart LR
  C[Confluence page: published + draft] -->|REST v2, as the user| R[Forge resolver]
  R --> P[Byline modal: proposals, propose, blame]
  R --> S[(Forge storage: proposals, receipts, read receipts, queue)]
  R -->|one PUT at merge, version message| C
  R -->|footer comment to reviewers| C
  T[Hourly trigger: publish on the effective date] --> R
  A[Rovo agent: draft, sentence receipt] --> R
  M[Rovo MCP] --> A
```
