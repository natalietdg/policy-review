# Policy Approvals for Confluence

The approved version is the official one, and anyone can see why.

- Every sentence carries who approved that exact wording, and when. Click a sentence and its receipt opens.
- Policies go live on their effective date, never before the last sign-off.
- Every reader is told once and tracked; nobody hears about something they do not have to do.
- The approved version downloads as Word or PDF with its approval record on the last page, so legal and auditors keep working in the files they use.

Codegeist 2026 · "Build with context. Ship with confidence." · Business Teams track · bonus: Rovo agent, Rovo MCP · built on Forge.

## Summary

Changes reach only the people who must act, and each of them once. Nobody is notified about something they do not have to do.

A changed policy goes live on its effective date and not before. The published page stays in force until every reviewer has signed off and the effective date arrives. On that date the app publishes the change and notes who approved it, and why, in Confluence page history.

They hear where they already work. Each approver is mentioned on the page once, when the change asks for their approval. The proposer is mentioned once, when everyone has approved, and that comment carries the SHA-256 of what each approver signed. Every Must read reader is mentioned once, when the version goes live. Confluence's own notifications deliver each mention. Events that need nobody (a publish scheduled, a publish done) go to the channel and the change's record, not to anyone's notifications. The Slack or Teams post opens with the money line: what changed, what is needed and by when.

What reviewers approve is the exact sentences that changed, shown as a diff. If anyone rewords them, the old approval stays on record as stale and the new wording asks again.

Every live sentence has a receipt showing who proposed it, who approved it, from what date and why. The receipt stays on the page even if the app is removed. After each Must read due date the result is posted to whoever set the date, and each quarter's evidence pack is saved as a page in the space, so an auditor reads one page instead of waiting for a download.

Read-and-confirm apps record that people have read a page. Confluence's own approvals (Premium and Enterprise) approve a whole page. AURA, Approval Path and AppFox approve pages or sections. This app approves the exact sentences that changed before they take effect, and keeps the record per sentence.

## Inspiration

Confluence page history says who edited and when. Not why, not who signed off, not from when the words apply.

A Community champion's advice in January 2024 was to "ask users to leave a comment like I approve this page, DATE, version 3" (Atlassian Community, Jan 2024). A Marketplace review of Comala Document Approval from 2020 says "any change will remove all the reviewers". On Hacker News in June 2024: "the only way to work on the next version is a separate working copy which pollutes the search".

Software teams solved the same problem with pull requests. Nobody edits main. A reviewer reads the diff, approval is for that commit, and the merge carries the message. Policy Approvals for Confluence brings that shape to the pages people are bound by: policies, terms, SOPs, contracts, price lists. The word "policy" is only the app's name. It works on any page.

## What it does

Edit the page's draft and close it without publishing. The app compares the draft with the live page and lists the differing sentences, each tickable. Pick the ones to propose, add a title, a reason, an effective date, reviewers with roles, and a "who else should hear" list. The live page does not move.

Reviewers scroll past each change before Approve unlocks. An objection blocks. An approval binds to that revision; a reword keeps it on record as "approved revision 1, not this one" and asks again. The author can reword or withdraw.

On the effective date the app writes the page itself, or at once when the date is today. Every sentence gets a receipt (proposed by, approved by with role, version, effective date, reason), also written as the Confluence version comment. The board flags versions published outside a proposal. Must-read readers get a due date, are told on the page when the version goes live, and get reminders; after the due date the result goes to whoever set it.

The board opens on where you stand, one line per role, before any queue: "2 policies to read, first due Tue" for a reader, "2 changes to approve, oldest 3 days" for an approver, "“Training fee” needs CFO · effective 1 Dec 2026" for an owner, or "“Training fee” needs your approval" when the owner is the approver.

## How we built it

Forge, on Confluence. A content byline item opens a Custom UI board. A resolver reads the page and its draft over Confluence REST v2 as the user, and writes the page once at merge, with a version message.

Proposals, receipts, read receipts and Slack pairings live in Forge storage. Receipts are also a page content property, so they survive uninstall. An hourly scheduled trigger publishes merges due that day, posts Must read results after each due date, and saves each quarter's evidence pack as a page.

Each event that needs someone is a page comment that mentions only them, posted once per event, so Confluence notifies them without a bot token or a new outbound address. Slack and Teams get one line per event through pasted webhooks, headed by what changed, what is needed and by when. One Slack-signed web trigger takes the Approve button, bound to the revision and refused after a reword.

A Rovo agent drafts a held proposal and answers "where did this sentence come from", also over Rovo MCP.

Jira issues named on the page, or listed by the proposer, get a comment and an issue property that Flora shows as a card with scheduled, published and cancelled states.

## Challenges

The diff. Confluence storage format is XHTML, and a sentence-level diff that reads naturally and survives a reword took the most rewrites. One bug is still open: overlapping words garble the word-level view.

The read gate. A change counts as read only after it has sat in view. A fast scroll past it does not count.

Approval after a reword. The first version dropped every approval, which is the Comala complaint. The current version keeps each approval pinned to its revision and names the stale ones.

The effective date apart from the approval. A merge approved in November and due December 1 must not touch the page until then, in the approver's timezone, and must re-check the live page before it writes. Every old sentence is compared before the write; a conflict is shown, never overwritten.

## Accomplishments

Three things a judge can verify in Atlassian's own UI, not in a panel the app draws. Page history: the merged version carries the title, reason, approvers and effective date, next to hand-edited versions that say nothing. The refused press: reword the proposal, press the old Slack button, and it is refused. The Jira comment: every issue the page names gets one, quoting the change and asking the issue to confirm it still complies.

## Where we differ from the apps already on the Marketplace

Three listed apps do parts of this well, and a judge will find them in a minute. What each one claims, from its own listing (checked 2026-11-19):

- **AURA Workflow & Approval for Confluence** copies "only the approved version … into the reader-facing space", freezes "owner, effective date and version" onto the published copy, records read confirmations per version, offers optional 2FA sign-off, and works on every plan. https://marketplace.atlassian.com/apps/1237745/aura-workflow-approval-for-confluence-page-publishing
- **Approval Path for Confluence** runs "unlimited sequential or parallel steps", keeps "approved versions live while drafts evolve" and triggers "re-approval on change", approves from Slack or Rovo, and exports CSV audit records. https://marketplace.atlassian.com/apps/1226381/approval-path-for-confluence-document-approval-workflows
- **AppFox Approvals for Confluence** has Section Approvals, which "send different parts of a page to different people or teams", plus expiry on edit and CSV export, on Free and Standard too. https://marketplace.atlassian.com/apps/1216387/approvals-for-confluence-page-review-sign-off

Where this app differs, and only there:

1. **The diff is sentence by sentence, built from Confluence's own draft.** The proposer edits the page as usual; the app lists the sentences that differ and the approver ticks each one. None of the three listings claims a sentence-level diff. AppFox's sections are parts of a page the owner marks out in advance, not the sentences that changed.
2. **An approval is pinned to the exact wording, and a reword keeps it on record as earlier wording.** Approval Path also re-asks on change, so going stale is not ours alone. What is ours: the old approval stays visible with the sentences it signed, struck where they changed, and a tick on a sentence that did not change carries over.
3. **The Jira issues a page names are asked "still complies".** On schedule and on publish each named issue gets a comment quoting the change and asking the issue to confirm it still complies; a Jira decision newer than the version in force flags the page. None of the three listings, nor Confluence's own approvals, claims a Jira loop.

They do things this app does not. AURA keeps a separate reader space; Approval Path has sequential stages; AppFox and AURA have years of reviews. Comala Document Management has e-signatures with a one-time code from an authenticator app (https://appfire.atlassian.net/wiki/spaces/CDML/pages/649661179/E-Signatures). This app now uses the same method, behind a space setting (below).

## Against Confluence's own approvals

From Atlassian's documentation, https://support.atlassian.com/confluence-cloud/docs/request-and-manage-approvals-in-confluence/ (checked 2026-11-19):

| | Confluence approvals | Policy Approvals |
|---|---|---|
| Plans | "Premium and Enterprise plans" only | Any plan that runs Forge apps |
| What is approved | The page | Each changed sentence, ticked one by one |
| Required approvers | A space-admin list, "maximum of five" | A space list, required on every change, no fixed cap |
| Before publishing | "new pages must have approval before publishing" when turned on | The live page stays in force; the change publishes on its effective date |
| After an edit | Re-asks for approval on the new page version (October 2026 update) | Earlier approval kept as earlier wording; unchanged ticks carry |
| Diff | Not mentioned | Sentence diff from the page draft |
| Record | An activity log; no export mentioned | Audit register CSV and an evidence pack with SHA-256 and a hash chain |
| Jira | Not mentioned | Named issues asked "still complies" |

If a team is on Premium and the wording, amount and date do not matter, Confluence's own approvals are free and good enough.

## Against past Codegeist winners

| Past winner | What it does | How Policy Approvals differs |
|---|---|---|
| Frank. (2025, 1st Business) | Rovo answers HR questions from approved Confluence policy | Frank answers from approved policy. Policy Approvals is how the wording gets approved. They work together |
| Immutable Ledger for Jira (2025 winner) | Hash-chained log of every Jira issue change, with a Verify button | Same kind of chain, but here it backs up the product. The product is approving a change before it goes live |
| File Approvals for Jira (2024, 2nd) | Feedback and sign-off on files attached in Jira | Approves a whole file in Jira. Policy Approvals approves each sentence of a live Confluence page |
| Compliant Workflows for Jira (2025, 3rd) | Checks Jira workflow settings against FDA/ISO rules | Checks Jira configuration. Policy Approvals governs the text of documents |
| Comala Read Confirmations (2020, honourable mention) | Assign readers, track who has read a page | Read receipts are one feature here, tied to the exact approved version |

## What we learned

The pull request shape works for prose only when nothing is inferred. Reviewers are named by a person. Read is a dwell. Approval is a press on one revision. Publish is a date someone typed. Each time an early build guessed (which sentences mattered, whether a reword was small enough to keep approvals) a reviewer stopped trusting it.

The second lesson came from the video. It re-enacts Unity's public 2023 Runtime Fee policy on a demo page; Unity is not a user. What hurt developers was not the fee. It was that nobody could prove which terms applied to them, because the record of each change was gone. A receipt per sentence answers that question.

The third: Atlassian's mention-search request took twelve years and 993 votes (Atlassian issue tracker). "Who said what, where" stays open a long time. A receipt on the sentence is cheaper than a search.

## What's next

The first observed run of the hourly publish on the dev site. Pages that link to a merged page marked "needs review", with their owners named. A word-level redline for boards, and the fix for the overlapping-word bug. Community posts 2 and 3: why approval binds to the revision, and the Jira side answering back.

## What is real today

Built and deployed to the dev site:

- Draft-to-diff proposals with tickable sentences, title, reason, effective date, reviewers with roles, "who else should hear".
- The read gate before Approve, objections that block, approvals bound to the revision, reword that keeps approvals on record as stale, withdraw.
- Merge that writes the page once with the version comment; the draft discarded after merge; the board flagging versions published outside a proposal.
- A receipt per sentence, on the board, in the version comment and as a content property.
- Delivery to the person, once: approvers are mentioned when a change asks for them; the proposer is mentioned when everyone has approved, in a comment that carries each approver's signed SHA-256 (also kept on the receipts on the page); Must read readers are mentioned when the version goes live, and the "due soon" reminder skips anyone that comment reached in the last 3 days. A scheduled or finished publish needs nobody, so it goes to the channel and the record, and to a page comment only when the site posts every event. For a 3-approver policy with 40 readers, a test counts 6 page comments over its whole life and 1 mention per approver. Channel posts open with the money line.
- A status line above the board, by role: what you have to read and by when, what waits on you, when your own change goes live.
- Must-read audience with due date and reminders; readers are told on the page when the version goes live (a site admin can turn this off); the result after each due date goes to whoever set it and to the channel; a Confluence group stays a group and its members are kept as of each due date; on time or late per reader on screen, and Must read at each due date in the report.
- Signing codes, behind a space setting: each person sets up once by scanning a QR into an authenticator app; an approval then takes the intent line ("I approve this wording as <role>") and the current six-digit code (RFC 6238, one step of drift either side, a used code refused). The secret is kept in Forge secret storage and shown only once. A site admin resets a setup or sets an expiry. The receipt, the signed copy's SHA-256 and the evidence pack record "signed with signing code" and the intent line. Forge apps never see Atlassian passwords, so password re-entry is not offered.
- Each quarter's evidence pack saved as a page in every space with events that quarter ("Evidence pack Q3 2026 · Policy Approvals"): receipts, approvals, objections, withdrawals, cancelled publishes, Must read at each due date and list changes, outside versions, the chain check, and a SHA-256 over the rows. The board's "Download evidence pack" stays the full register.
- A control ID per page on every register and evidence-pack row; a hash chain over each page's audit records in Forge app storage, which page editors cannot reach, verified in the evidence pack ("chain verified · N records", or where it breaks).
- Withdraw and cancel take a one-line reason, kept on the change, in the register and in the pack.
- A space setting, "Lock the page while a change is under review", narrows edit rights to the app and the proposer. It needs one new Forge scope (write:content.restriction:confluence), so it works only after an admin approves the app's new permissions.
- Slack post with the revision-bound Approve button, refused after a reword; Teams outbound; Slack pairing by code or member ID.
- Rovo agent: draft a held proposal, sentence receipt; both over Rovo MCP.
- Jira comment and issue property at merge; the Flora card with scheduled, published and cancelled states.
- A merge queue per page: approved proposals publish in effective-date order, each written onto the version the one before it produced; sign-offs stand across a clean re-base, and two proposals that touch the same sentence are told so when the second is opened.
- Vitest suites for the draft diff and storage text, proposals and receipts, the queue, and channels and Slack signing.

Planned:

- The hourly publish job has been exercised against an in-memory site in tests; its first run on the dev site is still to be observed.
- Linked pages marked "needs review" after a merge.
- Word-level redline and the overlapping-word fix.

## One family

Flora, the sister entry in the Software Teams track, reads a Jira thread as Decided, Next and Waiting on. Both apps hold the same rule: a state is placed by a person, nothing is inferred, and every state carries a receipt. Policy Approvals for Confluence is the business-team expression of that idea. When a page merges, the Jira issues it names get a card; when a Jira decision touches a page, the board lists it. One Slack app serves both.

## Links

- Video: https://youtu.be/r9iC89p4St0
- Demo site, no Confluence needed: <demo site URL>
- Atlassian Community thread: <Community thread URL>
- Source: https://github.com/natalietdg/policy-review
- Sister entry: https://github.com/natalietdg/flora-for-jira
