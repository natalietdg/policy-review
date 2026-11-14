// A proposal is a pull request for a policy page: exact sentence changes, reviewers, approvals bound to a revision,
// and one merge that writes the page, the receipt and the effective date. Pure functions; the Forge side only stores.
export const newProposal = ({ id, pageId, baseVersion, title, author, authorId, changes, reviewers, effectiveDate, reason, held = false, at }) => ({
  id, pageId, baseVersion, title, author, authorId, reason: reason ?? '',
  changes, // [{ oldText, newText, after? }]
  reviewers, // [{ name, accountId, role }]
  effectiveDate: effectiveDate ?? null,
  revision: 1,
  approvals: {}, // accountId -> { name, revision, at }
  objections: {}, // accountId -> { name, role, reason, at }: a reviewer's no, which holds the merge until withdrawn
  held, // true for AI drafts: never merges until a person edits or approves it
  createdAt: at,
  scheduled: null, // { at: effective date, by, byId }: approved to merge, written on that date by the app
  merged: null, // { version, at, by, byId }
});

// Editing the wording makes a new revision; every approval was for the old wording, so none carries over.
export function revise(proposal, changes, at) {
  return { ...proposal, changes, revision: proposal.revision + 1, approvals: {}, objections: {}, held: false, revisedAt: at };
}

// Approving withdraws your own objection: the two are answers to the same question about this wording.
export function approve(proposal, reviewer, at) {
  const objections = { ...(proposal.objections ?? {}) };
  delete objections[reviewer.accountId];
  return { ...proposal, objections, approvals: { ...proposal.approvals, [reviewer.accountId]: { name: reviewer.name, revision: proposal.revision, at } } };
}

export function object(proposal, reviewer, reason, at) {
  const approvals = { ...proposal.approvals };
  delete approvals[reviewer.accountId];
  return { ...proposal, approvals, objections: { ...(proposal.objections ?? {}), [reviewer.accountId]: { name: reviewer.name, role: reviewer.role, reason, at } } };
}

export function withdrawObjection(proposal, accountId) {
  const objections = { ...(proposal.objections ?? {}) };
  delete objections[accountId];
  return { ...proposal, objections };
}

// Who has approved this revision, who is still pending, and whether the proposal can merge.
export function reviewState(proposal) {
  const approved = proposal.reviewers.filter((r) => proposal.approvals[r.accountId]?.revision === proposal.revision);
  const pending = proposal.reviewers.filter((r) => proposal.approvals[r.accountId]?.revision !== proposal.revision);
  const objected = proposal.reviewers.filter((r) => proposal.objections?.[r.accountId]);
  return { approved, pending, objected, ready: pending.length === 0 && objected.length === 0 && !proposal.held && !proposal.merged && !proposal.scheduled };
}

// The receipt written at merge: one per change, so a sentence on the page can be traced to who proposed it,
// who approved that exact wording, when it merged, and from when it applies.
export function receiptsFor(proposal, { version, at, by, byId }) {
  const { approved } = reviewState(proposal);
  return proposal.changes.map((change, i) => ({
    id: `${proposal.id}:${i}`,
    proposalId: proposal.id,
    pageId: proposal.pageId,
    version,
    oldText: change.oldText ?? null,
    newText: change.newText,
    proposedBy: proposal.author,
    approvedBy: approved.map((r) => ({ name: r.name, role: r.role, at: proposal.approvals[r.accountId].at })),
    mergedBy: by,
    mergedById: byId,
    mergedAt: at,
    effectiveDate: proposal.effectiveDate,
    revision: proposal.revision,
  }));
}

// Blame: the receipt that put this exact sentence on the page, newest first.
export function blame(receipts, text) {
  return receipts.filter((r) => r.newText === text).sort((a, b) => b.version - a.version)[0] ?? null;
}

// Which proposals are stale: based on a page version older than the one now in force.
export const isStale = (proposal, currentVersion) => !proposal.merged && proposal.baseVersion < currentVersion;
