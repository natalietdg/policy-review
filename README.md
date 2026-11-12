# Policy review for Confluence

Pull requests for policies. A proposal names the exact sentences it changes on a page. The current version stays in force while named reviewers approve that exact wording. One merge writes the page, a receipt per change, and an effective date. Later, any sentence on the page answers "where did this come from?".

Codegeist 2026, Business Teams. Built on Forge: `confluence:contentBylineItem` (Custom UI), a Rovo agent whose drafts are held until a person reviews them.

- `src/proposals.js`: proposals, revisions, approvals, receipts, blame. Pure functions, tested.
- `src/storage-text.js`: the page body as paragraphs; one exact sentence replaced, nothing reflowed.
- `src/index.js`: the Forge resolvers. Approvals bind to a revision; a merge against a page that moved on is a conflict, not an overwrite.
- `static/panel`: the panel, styled with Atlassian Design System tokens. `?demo=1` shows the expense policy demo without Forge.

```sh
npm install && npm --prefix static/panel install
npm test
npm run build
forge register "Policy review" && forge deploy && forge install
```
