# Judges' path · Policy Approvals for Confluence

Ten minutes on a live Confluence site with the app installed. Everything below happens on a real page through the app; nothing is mocked.

1. Open **Apps → Policy Approvals for Confluence** (or Settings → Policy Approvals for Confluence) and press **Create a sample page**.
   Expect: "Sample page created · one change waits on you". The app creates "Expense policy (sample <date>)" in the first space you can add pages to, publishes one approved change on it, and opens the board.
2. Left list. Expect: "Expense policy (sample <date>)" with "1 open · 1 queued".
3. Open the tab "“Raise the meal allowance” · waiting on Finance". Expect the page as it would read, with "was: The allowance is RM 40 per day." under the changed sentence, and the line "RM 40 → RM 60 (+50%) · RM 90 new · you are the last approver".
4. Press **Looks right** on the sentence, then **Approve this wording** in the rail. Expect: "Approved · ready to publish, effective <date in two weeks>". Press **Publish on <date>**. Expect "Publishes <date> · approvals stand until then". Nothing on the live page has changed yet.
5. Open the tab "“Eight-hour flights in economy” · effective <date>". Expect "Approved · in force from <date>" over the page and "Publishes as version 3 on <date>." in the rail. The app writes it on that date.
6. Press **Current**, then click "Staff may claim meals while travelling for work." Expect the receipt: "Day trips count as travel", "Version 2, published <date> by <you>", "Approved by <you> (Owner, <date>)".
7. In Confluence, open the sample page's **Page history**. Expect version 2's message: "Day trips count as travel · Staff on day trips were paying for their own lunches · proposal 1, approved by Owner (<you>), effective on publish". This is Confluence's own record, not the app's.
8. Back on Current, the **Must read** block. Expect "Must read · 1 · by <date>". Press **I’ve read version 2**. Expect "Read version 2 · recorded <date>".
9. **Audit register → Download evidence pack**. Expect a file named `evidence-pack-all-time.csv` whose first line starts "# Evidence pack · 1 page" and ends with "SHA-256 of the lines below: <hash>"; rows include "page version", "approvers … all required approved", "receipt" and "must read".
10. Left list **Waiting on someone** (shown while something waits; before step 4 it lists the meal change with Amount "RM 40 → RM 60"). After step 4, "Publishes soon · 2" lists both scheduled changes.

To see the reviewer side with two people, propose a change from a page draft (edit, close without publishing, then **Propose your edits** on Current) and name a colleague as approver.
