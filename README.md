# Policy Approvals for Confluence

- Policies go live on their effective date, with signed approval of the exact wording.
- Every reader is told once and tracked.
- The audit evidence, a receipt per sentence, is already on the page.

Changes reach only the people who must act, and each of them once. Nobody is notified about something they do not have to do.

A changed policy goes live on its effective date and not before. The published page stays in force until every reviewer has signed off and the effective date arrives. On that date the app publishes the change and notes who approved it, and why, in Confluence page history.

They hear where they already work. Each approver is mentioned on the page once, when the change asks for their approval. The proposer is mentioned once, when everyone has approved, and that comment carries the SHA-256 of what each approver signed. Every Must read reader is mentioned once, when the version goes live. Confluence's own notifications deliver each mention. Events that need nobody (a publish scheduled, a publish done) go to the channel and the change's record, not to anyone's notifications. The Slack or Teams post opens with the money line: what changed, what is needed and by when.

What reviewers approve is the exact sentences that changed, shown as a diff. If anyone rewords them, the old approval stays on record as stale and the new wording asks again.

Every live sentence has a receipt showing who proposed it, who approved it, from what date and why. The receipt stays on the page even if the app is removed. After each Must read due date the result is posted to whoever set the date, and each quarter's evidence pack is saved as a page in the space.

Read-and-confirm apps record that people have read a page. Atlassian's native Approvals beta (Premium and Enterprise) approves a whole page. This app approves the exact sentences that changed before they take effect, and keeps the record per sentence.

Built on Forge for Codegeist 2026 (Business Teams). Judges: [JUDGES.md](JUDGES.md) is the ten-minute path on a live site, starting from one click that creates a sample page.

## What is in the app

- **A status line by role** above the board: "2 policies to read, first due Tue", "2 changes to approve, oldest 3 days", "“Training fee” needs CFO · effective 1 Dec 2026", or "“Training fee” needs your approval".
- **Proposals**, a byline item on every page: which version is in force, "I've read version N" for readers, who last read an older version, and each proposal with where it stands.
- **A proposal page** opens with its status: Waiting on HR, Ready to publish, Approved · publishes December 1, Published as version 8. Then the reviewer's own sign-off box, the changes as before/after diffs, the sign-offs, and the merge.
- **Propose from a draft.** Tickable changes from your unpublished draft, or one sentence by hand. Reviewers are real accounts found by name. One page comment mentions them, in your words. A Why line goes into the page history at merge.
- **Effective date.** A merge approved before its date is held and written by the app on that date, in the approver's timezone, with the same checks; it can be cancelled until then.
- **Where did this sentence come from?** Pick a live sentence and read its receipt. Receipts also sit on the page as a content property, so they stay if the app goes.
- **Print** for approvers outside Confluence.
- **Rovo.** Agent "Policy Approvals" drafts a proposal from an exact sentence; drafts are held until a person edits them, and the agent never merges. `get-sentence-receipt` answers provenance. Both over Rovo MCP too.

- **Required approvers.** On the Usual approvers block an editor can mark the space's list "Required on every change": step 3 adds them, their chips read "Required for this space", and a change without them is refused at send. The register and the evidence pack show required, named and actual approvers per change.
- **Review cycles.** "Every 3, 6 or 12 months": when a cycle comes due, the hourly job opens a periodic review for the required (or usual) approvers. Each presses "Still correct"; the last one closes it into a review receipt and a "periodic review" row in the register. No wording is proposed.

## Install

```
nvm use 22
npm install && npm --prefix static/panel install
npm test                                   # vitest: the draft diff and storage text, proposals and receipts, the queue, channels
npm run build
forge register "Policy Approvals for Confluence" --accept-terms
forge lint && forge deploy && forge install      # Confluence, your dev site
```


Demo without Confluence: `cd static/panel && npx vite preview` then `/?demo` (the board) or `/?demo&view=popup` (the byline popup).

## Scopes

From `manifest.yml`, every scope the consent screen asks for, and why:

| Scope | Used for |
|---|---|
| `read:confluence-user`, `read:user:confluence` | Your name and account id on approvals; the people search for approvers and Must read |
| `read:content-details:confluence` | Whether you can edit the page (`/operations`), which gates Must read, usual approvers and Replace |
| `read:page:confluence` | Reading the page, its draft and its version history |
| `write:page:confluence` | Publishing an approved change; the receipts content property; the quarterly evidence pack page |
| `delete:page:confluence` | Discarding the editor's stale draft after a publish, so it cannot put the old wording back. Nothing else is deleted; without it the board shows "Old draft still open · discard it" instead |
| `write:comment:confluence` | Page comments that tell approvers, proposers and Must read readers |
| `write:content.restriction:confluence` | Page lock while a change is under review: only the app and the proposers can edit the page. Off unless a space turns it on |
| `read:group:confluence` | Adding a group to Must read (expanded to its people when added) |
| `storage:app` | Changes, receipts, reads and settings in Forge storage |
| `report:personal-data` | The weekly personal data report: closed Atlassian accounts are erased, changed names refreshed |

The page itself is written only at merge, as the user, with a version message that says what changed, why, who approved it and from when. The app is Confluence-only and writes nothing to Jira.

## Personal data

Once a week the app reports every Atlassian account it stores to Atlassian's personal data reporting API. A closed account is erased everywhere the app wrote it: its name becomes "Former user", its account ID a stand-in, and its delegate, signing code and Slack pairing are deleted. The receipts property on each page is rewritten and the page's audit chain is re-sealed, with a record saying how many entries changed. A changed display name replaces the stored one.

People outside Confluence who approve through a one-time link are not Atlassian accounts. Someone who can edit the page removes their email, or erases their name and email together, under the page's settings on the board; the approval date and the SHA-256 of the wording stay.

## Licensing

Paid listing (`app.licensing.enabled`). With an inactive licence the app keeps working on the first space that used it and refuses changes in a second one; reading never stops. Development, staging and sharing-link installs have no licence and are never limited.

## Storage

Proposals, receipts, read receipts, the publish queue, the channel webhooks, the Slack signing secret and Slack pairings live in Forge storage on your site. Webhooks and the signing secret are kept as a Forge secret.

## What goes out

The only outbound addresses in the manifest are the webhooks. Nothing else is fetched.

```yaml
permissions:
  external:
    fetch:
      backend:
        - address: https://hooks.slack.com
        - address: '*.webhook.office.com'
        - address: '*.logic.azure.com'
```

Every proposal, approval, rewording, merge and scheduled publish posts one line to the Slack and Teams webhooks you pasted, headed by the money line: what changed, what is needed and by when. Inbound is one Slack-signed web trigger (`slack-events`) for the Approve button; a request that fails the signature is not read.

## Page comments

Page comments are how the app reaches a person: each one mentions only the people the event needs, so Confluence's own notifications deliver it, and each is posted once per event. A comment goes to approvers asked to approve (a new change, with or without a message, a reword, a replacement or a delegation), to the proposer on an objection, a question or "approved by everyone" (that comment carries the SHA-256 of what each approver signed, which is also kept on the receipts on the page), to the Must read list when a version goes live, to whoever set a Must read due date with the result after it, and for a publish that did not run, reminders, Must read due dates and a periodic review. The "due soon" reminder skips readers the publish comment reached in the last 3 days. Everything else (a single approval, a publish scheduled or done, a withdrawal, a "not this" or a suggested wording on one sentence) needs nobody, so it stays on the change's own record on the board and in the channel. A site admin can turn on "Post every event as a page comment", or turn off "Tell Must read readers on the page when a version goes live", under Settings.

Each quarter the hourly job also saves an evidence pack page, "Evidence pack Q3 2026 · Policy Approvals", in every space with events that quarter.

## Slack and Teams

Off until a site admin turns them on by pasting a webhook under Settings → Policy Approvals for Confluence. With no webhook set the app posts nothing and makes no call outside Atlassian; `test/channels.test.js` checks that no outside request is made. The manifest still declares the Slack and Teams addresses and the web trigger behind Slack's Approve button, so Forge's eligibility check (`forge eligibility`) does not list the app as Runs on Atlassian.


Out: one line per event to both channels. The Slack post for a proposal carries the changed sentences and an Approve button for that exact revision; a press after a rewording is refused. Slack shows at most five changes; past that the post says how many are missing and sends the reviewer to the board instead of offering the button.

In, Slack only: the Approve button. Slack signs the press, the presser must have paired their own Slack identity, and must be a named reviewer. The approval binds to the revision like on the board. Teams is outbound only.

Pairing, once per person, on the board under Channels: press Approve in Slack once and it answers with a 6-character code; type the code on the board and that approval is recorded. The code lasts 15 minutes. Or paste your member ID (profile → ⋯ → Copy member ID). Already linked in Flora? Paste the same member ID. Nothing is matched by name or email.

## Slack app setup

Once per site, by an admin, under Settings → Policy Approvals for Confluence: paste the Slack incoming webhook, the Teams workflow webhook, and the Slack signing secret. A newly saved webhook gets one test line.

One Slack app serves both apps:

- This app's "Slack request URL", shown on that settings page, goes under **Interactivity** in the Slack app.
- Flora's URL goes under **Slash Commands** (the `/decided` command belongs to Flora).
- The same signing secret is saved on both admin pages.

## How publishing works

Approved proposals on one page form a queue in effective-date order. Each is written onto the version the one before it produced; sign-offs stand across that re-base, and only a sentence that is no longer on the page stops a publish. Rewording a proposal clears every sign-off.

Approving from the Slack post counts as having read the changes, the same as scrolling past them on the board. Receipts are also kept on the page as a content property, so they stay if the app is removed.

One Slack app serves this app and Flora: this app's URL goes under Interactivity, Flora's under Slash Commands, and the same signing secret is pasted on both admin pages.

## Queue

Several proposals on one page form a queue, in effective-date order. Each is written onto the version the one before it produced; sign-offs stand across that re-base, and only a sentence that is no longer on the page stops a publish. Two proposals that change the same sentence are told so when the second is opened.

A Jira decision that Flora pinned to this page (a page property Flora writes) shows on the board as "Decisions touching this page".

## Links

- Atlassian Community thread: <Community thread URL>
- Demo site: <demo site URL>
