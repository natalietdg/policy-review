# Judges' path · Policy Approvals for Confluence

Ten minutes on a live Confluence site with the app installed. Everything below happens on a real page through the app; nothing is mocked.

1. Open **Apps → Policy Approvals for Confluence** (or Settings → Policy Approvals for Confluence) and press **Create a sample page**.
   Expect: "Sample page created · one change waits on you". The app creates "Service fee schedule (sample <date>)" in the first space you can add pages to, publishes one approved change on it, and opens the board.
2. Left list. Expect: "Service fee schedule (sample <date>)" with "1 open · 1 queued".
3. Open the tab "“Raise the support fee” · waiting on Finance". Expect the page as it would read, with "was: The support fee is RM 40 per seat a month." under the changed sentence, and the line "RM 40 → RM 60 (+50%) · RM 90 new · you are the last approver".
4. Press **Looks right** on the sentence, then **Approve this wording** in the rail. (To try signing codes first, see "Signing codes" below.) Expect: "Approved · ready to publish, effective <date in two weeks>". Press **Publish on <date>**. Expect "Publishes <date> · approvals stand until then". Nothing on the live page has changed yet.
5. Open the tab "“Premium tickets within two hours” · effective <date>". Expect "Approved · in force from <date>" over the page and "Publishes as version 3 on <date>." in the rail. The app writes it on that date.
6. Press **Current**, then click "Support is available on working days, 9am to 6pm." Expect the receipt: "Support on working days", "Version 2, published <date> by <you>", "Approved by <you> (Owner, <date>)".
7. In Confluence, open the sample page's **Page history**. Expect version 2's message: "Support on working days · Clients asked for help on Saturdays · proposal 1, approved by Owner (<you>), effective on publish". This is Confluence's own record, not the app's.
8. Back on Current, the **Must read** block. Expect "Must read · 1 · by <date>". Press **I’ve read version 2**. Expect "Read version 2 · recorded <date>".
9. **Audit register → Download evidence pack**. Expect a file named `evidence-pack-all-time.csv` whose first line starts "# Evidence pack · 1 page" and ends with "SHA-256 of the lines below: <hash>"; rows include "page version", "approvers … all required approved", "receipt" and "must read".
10. **Effective today: watch the app write a real Confluence version.** On Current, press **Edit the page**, change one sentence (for example "Invoices are payable within 30 days." to "within 14 days"), close the editor without publishing, and come back. Press **Propose your edits**, give it a title, set the effective date to **today**, name yourself as the only approver, and send. Tick the sentence, sign, approve, then press **Publish as version 3**. Expect "Published as version 3". In Confluence, open **Page history**: version 3 is written by the app, with the title, approver and "effective <today>" in its message. A date in the future waits for the hourly job instead (step 5).
11. Left list **Waiting on someone** (shown while something waits; before step 4 it lists the support-fee change with Amount "RM 40 → RM 60"). After step 4, "Publishes soon · 2" lists both scheduled changes.

To see the reviewer side with two people, propose a change from a page draft (edit, close without publishing, then **Propose your edits** on Current) and name a colleague as approver.

## Signing codes (optional, two minutes)

On Current, under **Usual approvers**, tick **Approvals need a signing code**. In **Your signing code** press **Set up your signing code**, scan the QR with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password), type the code it shows and press **Validate**. Now an approval in this space asks for the intent line ("I approve this wording as <role>") and the current six-digit code. The server checks the code with one step of clock drift either side and refuses a code that was already used. The signed copy and the evidence pack record "signed with signing code" and the intent line, and both are inside the signed copy's SHA-256. A Confluence admin can reset a person's setup, or set when it expires, under Settings → Policy Approvals for Confluence.

This matches the method Comala Cloud's e-signature uses: a per-person code from an authenticator app, set up once by scanning a QR. Forge apps never see Atlassian passwords, so password re-entry is not offered.

## Where it differs from AURA, Approval Path and AppFox

AURA Workflow & Approval keeps a separate reader space and freezes owner, effective date and version onto the published copy. Approval Path keeps approved versions live while drafts evolve, re-approves on change, and has sequential stages. AppFox Approvals sends sections of a page to different approvers. This app differs in three places only: the diff is sentence by sentence from Confluence's own draft; an approval stays on record pinned to the exact wording, with unchanged ticks carried over a reword; and the Jira issues a page names are asked whether they still comply. Listings: https://marketplace.atlassian.com/apps/1237745/aura-workflow-approval-for-confluence-page-publishing · https://marketplace.atlassian.com/apps/1226381/approval-path-for-confluence-document-approval-workflows · https://marketplace.atlassian.com/apps/1216387/approvals-for-confluence-page-review-sign-off
