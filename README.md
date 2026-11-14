# Policy review

Edit a policy page the way you always have. The edit becomes the review; the live page stays in force until it is approved and its date arrives. Built on Forge for Codegeist 2026 (Business Teams).

Edit the page as usual and save it as a draft. The app reads the draft, shows the sentences that differ from the published page, and opens them as a proposal with named reviewers. The published page stays the policy in force while the proposal is reviewed. Approvals bind to that exact wording; editing the proposal asks everyone again. Merge happens once, only when every reviewer has approved and the page has not moved, and it writes a receipt for every sentence: who proposed it, who approved it, when it merged, and from when it applies.

## What is in the app

- **Proposals**, a byline item on every page: which version is in force, "I've read version N" for readers, who last read an older version, and each proposal with where it stands.
- **A proposal page** opens with its status: Waiting on HR, Ready to merge, Approved · publishes December 1, Merged as version 8. Then the reviewer's own sign-off box, the changes as before/after diffs, the sign-offs, and the merge.
- **Propose from a draft.** Tickable changes from your unpublished draft, or one sentence by hand. Reviewers are real accounts found by name. One page comment mentions them, in your words. A Why line goes into the page history at merge.
- **Effective date.** A merge approved before its date is held and written by the app on that date, in the approver's timezone, with the same checks; it can be cancelled until then.
- **Where did this sentence come from?** Pick a live sentence and read its receipt.
- **Print** for approvers outside Confluence.
- **Rovo.** Agent "Policy review" drafts a proposal from an exact sentence; drafts are held until a person edits them. `get-sentence-receipt` answers provenance. Both over Rovo MCP too.

## Run

```
nvm use 22
npm install && npm --prefix static/panel install
npm test                                   # 13 tests: proposals, receipts, blame, the draft diff
npm run build
forge register "Policy review" --accept-terms
forge lint && forge deploy && forge install      # Confluence, your dev site
```

With no proposals on a page the app offers "Create a sample policy page in this space".

Demo without Confluence: `cd static/panel && npx vite preview` then `/?demo`, `/?demo&view=propose`, `/?demo&view=blame`.

## Scopes and storage

`read:page:confluence`, `write:page:confluence`, `write:comment:confluence`, `read:user:confluence`, `storage:app`. Proposals, receipts, read receipts and the publish queue live in Forge storage on your site. The page itself is written only at merge, with a version message that says what changed, why, who approved it and from when. No outbound calls.
