// Round 10 · outcome lens, item 6: README, SUBMISSION and JUDGES may only claim what the code does. Each claim below
// is a phrase the docs use and the code that makes it true; a claim in the docs with no matching code fails, and a
// claim no doc makes any more fails too, so this list cannot go stale in either direction.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const docs = ['README.md', 'SUBMISSION.md', 'JUDGES.md'].map((path) => ({ path, text: read(path) }));

const CLAIMS = [
  { claim: 'go live on their effective date', code: 'src/index.js', has: /export async function publishDue\(\)[\s\S]*?publishScheduled\(deadline\)/ },
  { claim: 'Every reader is told once', code: 'src/index.js', has: /tellReadersAtPublish\(\)\) \? audience[\s\S]*?deliverOnce\(`\$\{p\.pageId\}:readers:v/ },
  { claim: 'Changes reach only the people who must act, and each of them once', code: 'src/index.js', has: /await postEvent\(p\.pageId, `<p>“\$\{encode\(p\.title\)\}” · \$\{encode\(head\)\}/ },
  { claim: 'a test counts 6 page comments over its whole life and 1 mention per approver', code: 'test/lifecycle.test.js', has: /expect\(total\)\.toBeLessThanOrEqual\(7\);\s*expect\(perApprover\)\.toEqual\(\[1, 1, 1\]\)/ },
  { claim: 'skips readers the publish comment reached in the last 3 days', code: 'src/index.js', has: /stage === 'soon' \? await readReadersTold\(pageId, page\.version, 3 \* DAY\)/ },
  { claim: 'Tell Must read readers on the page when a version goes live', code: 'static/panel/src/main.ts', has: /Tell Must read readers on the page when a version goes live/ },
  { claim: 'mentioned on the page', code: 'src/index.js', has: /export async function deliverOnce[\s\S]*?postComment\(pageId, value, client\)/ },
  { claim: 'posted once per event', code: 'src/index.js', has: /keyPolicy: 'FAIL_IF_EXISTS'[\s\S]*?postComment\(pageId, value, client\)/ },
  { claim: 'signed SHA-256', code: 'src/index.js', has: /const deliverReady = [\s\S]*?signatureLines\(p\)/ },
  { claim: 'also kept on the receipts on the page', code: 'src/index.js', has: /receiptsFor\(p, merged\)\.map\(\(r\) => \(\{ \.\.\.r, signed \}\)\)/ },
  { claim: 'what changed, what is needed and by when', code: 'src/delivery.js', has: /export function headline\(event, p/ },
  { claim: 'money line', code: 'src/index.js', has: /notify\(withHead\(head,/ },
  { claim: '2 changes to approve, oldest 3 days', code: 'src/proposals.js', has: /to approve, \$\{oldest \? `oldest/ },
  { claim: '“Training fee” needs CFO · effective 1 Dec 2026', code: 'src/proposals.js', has: /needs \$\{andWords\(r\.needs\)\}\$\{r\.effectiveDate \? ` · effective \$\{fullDate/ },
  { claim: 'needs your approval', code: 'src/proposals.js', has: /if \(r\.needsMe\) return `\$\{t\} needs your approval`/ },
  { claim: '2 policies to read, first due Tue', code: 'src/proposals.js', has: /first \? 'first due' : 'due'/ },
  { claim: 'first due 22 Dec 2026', code: 'src/proposals.js', has: /\$\{n < 7 \? WEEKDAYS\[[^\n]*: fullDate\(d\)\}`/ },
  { claim: '1 policy to read', code: 'src/proposals.js', has: /`\$\{toRead\.length\} polic\$\{toRead\.length === 1 \? 'y' : 'ies'\} to read/ },
  { claim: 'A status line by role** at the top of All open changes', code: 'static/panel/src/main.ts', has: /\.\.\.\(boardMode\.kind === 'report' && !boardMode\.register \? \[statusBar\(\)\] : \[\]\), \.\.\.boardView\(\)/ },
  { claim: 'Your to-do line is at the top of **All open changes**', code: 'static/panel/src/main.ts', has: /\.\.\.\(boardMode\.kind === 'report' && !boardMode\.register \? \[statusBar\(\)\] : \[\]\), \.\.\.boardView\(\)/ },
  { claim: 'with "waiting on you" (one change waits on you', code: 'static/panel/src/main.ts', has: /row\.open && !waits \? `\$\{row\.open\} in review`[\s\S]*?\[waits \? 'waiting on you'/ },
  { claim: 'Left list **Audit**. It opens on the **Audit register**', code: 'static/panel/src/main.ts', has: /button\('Audit', showRegister, `nav-row audit-row[\s\S]*?el\('h1', 'title', 'Audit register'\), registerBlock\(\)/ },
  { claim: 'press **Propose a change** (it opens the Confluence editor)', code: 'static/panel/src/main.ts', has: /button\('Propose a change', openEditor,/ },
  { claim: 'Left list **All open changes · 0**. The row stays while a change is scheduled', code: 'static/panel/src/main.ts', has: /\(openChangesCount\(\) \|\| calendar\.length\)[\s\S]*?button\(`All open changes · \$\{openChangesCount\(\)\}`/ },
  { claim: 'After each Must read due date the result is posted', code: 'src/index.js', has: /await postDueResults\(pageId, review\)/ },
  { claim: 'Evidence pack Q3 2026 · Policy Approvals', code: 'src/index.js', has: /title: `Evidence pack \$\{quarter\.label\} · Policy Approvals`/ },
  { claim: 'evidence pack is saved as a page', code: 'src/index.js', has: /await saveEvidencePacks\(deadline\)/ },
  { claim: 'SHA-256 of the lines below', code: 'static/panel/src/main.ts', has: /SHA-256 of the lines below: \$\{sha\}/ },
  { claim: 'chain verified', code: 'src/evidence.js', has: /chain verified · / },
  { claim: 'receipt per sentence', code: 'src/proposals.js', has: /export function receiptsFor[\s\S]*?proposal\.changes\.map/ },
  { claim: 'content property', code: 'src/index.js', has: /const RECEIPTS_PROPERTY = 'policy-review-receipts'/ },
  { claim: 'page history', code: 'src/index.js', has: /version: \{ number: page\.version \+ 1, message: / },
  { claim: 'approver\'s timezone', code: 'src/index.js', has: /today\(stored\.scheduled\.tzOffsetMinutes/ },
  { claim: 'in the timezone of whoever pressed Publish', code: 'src/index.js', has: /const tz = clampTz\(payload\.tzOffsetMinutes\);[\s\S]*?byId: me\.accountId, tzOffsetMinutes: tz \}/ },
  { claim: 'refused after a reword', code: 'src/index.js', has: /revision !== p\.revision\) \{\s*const board/ },
  { claim: 'at most five changes', code: 'src/index.js', has: /const SHOWN_CHANGES = 5;/ },
  { claim: 'The code lasts 15 minutes', code: 'src/channels.js', has: /const CODE_TTL_MS = 15 \* 60 \* 1000;/ },
  { claim: 'one step of drift either side', code: 'src/signing.js', has: /\[step - 1, step, step \+ 1\]/ },
  { claim: 'Still correct', code: 'src/index.js', has: /resolver\.define\('confirmReview'/ },
  { claim: 'Lock the page while a change is under review', code: 'manifest.yml', has: /write:content\.restriction:confluence/ },
  { claim: 'Rovo MCP', code: 'manifest.yml', has: /rovo:mcp:/ },
  { claim: 'still complies', code: 'src/index.js', has: /Confirm this issue still complies/ },
  { claim: 'Required on every change', code: 'src/index.js', has: /missingRequired\(required, reviewers, me\.accountId\)/ },
];

describe('the docs claim only what the code does', () => {
  for (const { claim, code, has } of CLAIMS) {
    it(`“${claim}” is in a doc and in ${code}`, () => {
      expect(docs.filter((d) => d.text.includes(claim)).map((d) => d.path), 'no doc makes this claim any more · drop it from the list').not.toEqual([]);
      expect(read(code), `the docs claim “${claim}” but ${code} has no ${has}`).toMatch(has);
    });
  }
});
