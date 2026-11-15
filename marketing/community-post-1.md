# Codegeist build log 2: who approved this sentence, and from when?

Draft for the Atlassian Community (category Confluence; tags codegeist-2026, forge, confluence-cloud, rovo).
Check the exact category and tag on the Codegeist 2026 kickoff thread before posting. Placeholders at the end.

---

The expense page says meals are reimbursed up to RM 60. Last quarter it said RM 40. Finance asks who approved the change and from which date it applied. Page history says: edited, by a name, on a Tuesday.

That is the whole record. No reason. No sign-off. No date the words took effect. Anyone with edit rights can change a sentence on the page people are bound by and press publish, and it is in force for everyone a second later.

Teams have been working around this for years. A Community champion's advice in January 2024 was to "ask users to leave a comment like I approve this page, DATE, version 3" (Atlassian Community, Jan 2024). A 2020 Marketplace review of Comala Document Approval puts the other failure in one line: "any change will remove all the reviewers". Fix a typo after Legal signed and you are asking Legal again. On Hacker News in June 2024: "the only way to work on the next version is a separate working copy which pollutes the search".

The public version of this story is Unity's Runtime Fee in September 2023. The backlash took ten days and the policy was rewritten. What hurt developers most was not the fee. It was that nobody could prove which terms applied to them, because the public record of each change had been deleted. Our Codegeist video re-enacts that policy on a demo page. Unity is not a user. The shape of the problem is the same on any page: which sentence, approved by whom, from when.

Software teams solved it a long time ago. Nobody edits main. You open a pull request, a reviewer reads the diff, the approval is for that commit, and the merge carries a message. Policy review is that shape on Confluence.

You edit the page's draft and close it without publishing. The app compares the draft with the live page and lists the sentences that differ. You tick the ones to propose, give the change a title, a reason, an effective date and reviewers by name with their role. The live page does not move.

Reviewers have to scroll past each change before Approve unlocks. An objection blocks. The approval binds to that revision. If the author rewords, the approval stays on record, marked "approved revision 1, not this one", and the reviewer is asked again. On the effective date the app writes the page itself, and every sentence it wrote carries a receipt: proposed by, approved by with role, version, effective date, reason. The same receipt goes into Confluence's own version comment, readable with the app uninstalled. The board flags versions published outside a proposal.

Most of this exists somewhere. Comala and AppFox bind approval to a page version. GitBook has change requests. Google Docs has Approvals. Confluence's own Approvals beta from July 2026 is page-level, with no diff and no effective date. The pieces we could not find anywhere were the receipt per sentence, the read-before-approve gate, an approval kept and marked stale after a reword, and Jira being told which sentence changed. Those four are what we built.

The word "policy" is only the app's name. The page can be terms, an SOP, a contract, a price list.

When someone asks you which version of a page was in force on a given date, and who approved the sentence that applied, how do you answer today? A comment convention, a Marketplace app, a working copy, or the history tab and a shrug?

Demo: <demo site URL> · Devpost: <Devpost URL> · Source: https://github.com/natalietdg/policy-review
