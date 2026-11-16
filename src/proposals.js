// A proposal is a pull request for a page people are bound by: exact sentence changes, reviewers, approvals bound to a revision,
// and one merge that writes the page, the receipt and the effective date. Pure functions; the Forge side only stores.
import { applyChanges } from './storage-text.js';

export const newProposal = ({ id, pageId, baseVersion, title, author, authorId, changes, reviewers, effectiveDate, reason, notify = [], held = false, at }) => ({
  id, pageId, baseVersion, title, author, authorId, reason: reason ?? '',
  changes, // [{ oldText, newText, after? }]
  reviewers, // [{ name, accountId, role }]
  notify, // [{ type: 'issue', key } | { type: 'user', accountId, name }]: told at each step, never asked to approve
  effectiveDate: effectiveDate ?? null,
  revision: 1,
  approvals: {}, // accountId -> { name, revision, at }
  objections: {}, // accountId -> { name, role, reason, at }: a reviewer's no, which holds the merge until withdrawn
  held, // true for AI drafts: never merges until a person edits or approves it
  createdAt: at,
  clashes: [], // [{ proposalId, title, sentence }]: other live proposals that change the same sentence
  scheduled: null, // { at: effective date, since: when it was scheduled, by, byId }: approved to merge, written on that date by the app
  merged: null, // { version, at, by, byId }
  withdrawn: null, // { at, by, byId }: the proposer took it back; it stays in the list, closed
});

// The proposer takes it back. Nothing else changes, so the record shows what was asked and who dropped it.
export const withdraw = (proposal, { at, by, byId }) => ({ ...proposal, scheduled: null, withdrawn: { at, by, byId } });
export const isOpen = (proposal) => !proposal.merged && !proposal.withdrawn;

// Editing the wording makes a new revision. Approvals stay on the record, pinned to the revision they were given for,
// so the rail can say "approved revision 1, not this one"; objections were about the old wording and are cleared.
export function revise(proposal, changes, at) {
  return { ...proposal, changes, revision: proposal.revision + 1, objections: {}, held: false, revisedAt: at };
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

// The proposer may approve their own change only when nobody else is named: a one-person team, not a shortcut past others.
export const selfApprovalBlocked = (proposal, accountId) => proposal.authorId === accountId && proposal.reviewers.length > 1;

// A clash resolved by the proposer: drop the sentence the other change also edits (a new revision), or keep it and say so.
export function resolveClash(proposal, otherId, action, at) {
  const clash = (proposal.clashes ?? []).find((c) => c.proposalId === otherId);
  if (!clash) return proposal;
  if (action === 'drop') return revise(proposal, proposal.changes.filter((c) => c.oldText !== clash.sentence), at);
  return { ...proposal, clashes: proposal.clashes.map((c) => (c.proposalId === otherId ? { ...c, kept: at } : c)) };
}

// Open changes still waiting on someone, across pages, oldest wait first; late after `days` since sent or reworded.
export function waitingReport(pages, now, days = 7) {
  const rows = [];
  for (const { pageId, title, proposals } of pages) {
    for (const p of proposals) {
      if (!isOpen(p) || p.held || p.scheduled) continue;
      const { pending } = reviewState(p);
      if (!pending.length) continue;
      const since = p.revisedAt ?? p.createdAt;
      const waitingDays = Math.floor((Date.parse(now) - Date.parse(since)) / 86400000);
      rows.push({ pageId, pageTitle: title, proposalId: p.id, title: p.title, author: p.author, pending: pending.map((r) => ({ name: r.name, role: r.role })), since, days: waitingDays, late: waitingDays >= days });
    }
  }
  return rows.sort((a, b) => b.days - a.days);
}

// Who has approved this revision, who is still pending, and whether the proposal can merge.
export function reviewState(proposal) {
  const approved = proposal.reviewers.filter((r) => proposal.approvals[r.accountId]?.revision === proposal.revision);
  const pending = proposal.reviewers.filter((r) => proposal.approvals[r.accountId]?.revision !== proposal.revision);
  const objected = proposal.reviewers.filter((r) => proposal.objections?.[r.accountId]);
  return { approved, pending, objected, ready: pending.length === 0 && objected.length === 0 && !proposal.held && !proposal.merged && !proposal.scheduled && !proposal.withdrawn };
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
    title: proposal.title,
    reason: proposal.reason ?? '',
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

// Carry a proposal onto the page as it is now. Clean means every sentence it changes is still there, so the wording the
// reviewers approved lands unchanged on the newer version: the base moves, the revision and the approvals stay.
// A sentence that is gone is a conflict; the proposal comes back untouched and the caller stops.
export function rebaseClean(proposal, page) {
  const { conflicts } = applyChanges(page.storage, proposal.changes);
  if (conflicts.length) return { proposal, conflicts };
  return { proposal: { ...proposal, baseVersion: page.version }, conflicts: [] };
}

// Waiting for its date; a stopped publish (scheduled.error) is out of the queue until someone reschedules it.
export const isQueued = (proposal) => Boolean(proposal.scheduled) && !proposal.scheduled.error && !proposal.merged && !proposal.withdrawn;

// The publish queue for one page: by effective date, then by when it was scheduled. Position 1 publishes first and each
// later one is written onto the version the one before it produced.
export function queueFor(proposals) {
  const key = (p) => `${p.scheduled.at}|${p.scheduled.since ?? ''}`;
  return proposals
    .filter(isQueued)
    .sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0))
    .map((p, i) => ({ proposalId: p.id, title: p.title, effectiveDate: p.scheduled.at, position: i + 1 }));
}

// Two proposals clash when they change the same sentence: whichever publishes second finds it gone and stops.
// Said at propose time, not discovered on the effective date.
export function clashesFor(proposal, others) {
  const mine = new Set(proposal.changes.map((c) => c.oldText).filter(Boolean));
  const out = [];
  for (const o of others) {
    if (o.id === proposal.id || !isOpen(o)) continue;
    for (const sentence of new Set(o.changes.map((c) => c.oldText).filter((t) => t && mine.has(t)))) out.push({ proposalId: o.id, title: o.title, sentence });
  }
  return out;
}

// After one proposal is created or reworded: its clash list from scratch, and its entry on every other proposal
// replaced, so both sides of a clash say so.
export function withClashes(proposals, id) {
  const p = proposals.find((x) => x.id === id);
  const clashes = clashesFor(p, proposals);
  return proposals.map((o) => {
    if (o.id === id) return { ...o, clashes };
    const theirs = (o.clashes ?? []).filter((c) => c.proposalId !== id);
    const mine = clashes.filter((c) => c.proposalId === o.id).map((c) => ({ proposalId: p.id, title: p.title, sentence: c.sentence }));
    if (!theirs.length && !mine.length && !(o.clashes ?? []).length) return o;
    return { ...o, clashes: [...theirs, ...mine] };
  });
}

// The sign-offs behind the version in force: the last merged proposal, or null when the page has never merged one.
export function inForce(proposals) {
  const last = proposals.filter((p) => p.merged).sort((a, b) => b.merged.version - a.merged.version)[0];
  if (!last) return null;
  const { approved } = reviewState(last);
  return { version: last.merged.version, title: last.title, effectiveDate: last.effectiveDate, approvals: approved.map((r) => ({ name: r.name, role: r.role, at: last.approvals[r.accountId].at })) };
}

// Page versions written outside a proposal: newer than the last receipt and not the version any merge produced.
// With no receipts every version is outside, including the first.
export function outsideVersions(versions, receipts, proposals) {
  const floor = Math.max(0, ...receipts.map((r) => r.version));
  const merged = new Set([...receipts.map((r) => r.version), ...proposals.filter((p) => p.merged).map((p) => p.merged.version)]);
  return versions.filter((v) => v.version > floor && !merged.has(v.version)).sort((a, b) => a.version - b.version);
}
