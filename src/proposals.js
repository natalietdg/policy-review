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
  verdicts: {}, // accountId -> { revision, sentences: { [changeIndex]: { verdict: 'ok'|'no'|'wording'|'ask', reason?, wording?, question?, at } } }
  history: [], // [{ revision, changes, at }]: the wording of each earlier revision, so an old approval can show what it signed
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
  const revision = proposal.revision + 1;
  const history = [...(proposal.history ?? []), { revision: proposal.revision, changes: proposal.changes, at: proposal.revisedAt ?? proposal.createdAt }];
  return { ...proposal, changes, revision, history, objections: {}, held: false, revisedAt: at, verdicts: carryVerdicts(proposal, changes, revision) };
}
// The sentences as they read at one revision; null when that wording was not kept (changes made before history existed).
export const wordingAt = (proposal, revision) => (revision === proposal.revision ? proposal.changes : ((proposal.history ?? []).find((h) => h.revision === revision)?.changes ?? null));
// Whole days since it was sent or last reworded.
export const waitingDays = (proposal, now) => Math.floor((Date.parse(now) - Date.parse(proposal.revisedAt ?? proposal.createdAt)) / 86400000);

// ---- Per-sentence review. One reviewable part is one entry in `changes`; a verdict is the record, never "seen".
const sentenceKey = (c) => `${c.oldText ?? ''}\u0000${c.newText ?? ''}`;

// On a reword, a verdict on a sentence that reads the same carries to its new index; changed sentences start over.
export function carryVerdicts(proposal, changes, revision) {
  const indexOf = new Map(changes.map((c, i) => [sentenceKey(c), i]));
  const out = {};
  for (const [accountId, v] of Object.entries(proposal.verdicts ?? {})) {
    if (v.revision !== proposal.revision) continue;
    const sentences = {};
    for (const [i, verdict] of Object.entries(v.sentences)) { const j = indexOf.get(sentenceKey(proposal.changes[Number(i)] ?? {})); if (j !== undefined) sentences[j] = verdict; }
    if (Object.keys(sentences).length) out[accountId] = { revision, sentences };
  }
  return out;
}

// 'clear' takes a verdict back. A question asked earlier stays on the sentence when a verdict lands on it.
// An approval stands only while every sentence is ticked, so a verdict changed after approving takes the approval back.
export function review(proposal, reviewer, index, { verdict, reason, wording }, at) {
  if (!['ok', 'no', 'wording', 'ask', 'clear'].includes(verdict)) throw new Error('unknown verdict');
  if (index < 0 || index >= proposal.changes.length) throw new Error('no such sentence');
  const mine = proposal.verdicts?.[reviewer.accountId];
  const sentences = mine && mine.revision === proposal.revision ? { ...mine.sentences } : {};
  const before = sentences[index];
  if (verdict === 'clear') delete sentences[index];
  else {
    const question = verdict !== 'ask' && before?.verdict === 'ask' ? before.reason : before?.question;
    sentences[index] = { verdict, ...(reason ? { reason } : {}), ...(wording ? { wording } : {}), ...(question ? { question } : {}), at };
  }
  const next = { ...proposal, verdicts: { ...(proposal.verdicts ?? {}), [reviewer.accountId]: { revision: proposal.revision, sentences } } };
  if (next.approvals[reviewer.accountId]?.revision === proposal.revision && !allOk(next, reviewer.accountId)) {
    const approvals = { ...next.approvals }; delete approvals[reviewer.accountId]; next.approvals = approvals;
  }
  return next;
}

// Reviewed, unreviewed and total for one approver; a question is not a verdict, so it does not count.
export function reviewProgress(proposal, accountId) {
  const mine = proposal.verdicts?.[accountId];
  const sentences = mine && mine.revision === proposal.revision ? mine.sentences : {};
  const entries = Object.values(sentences);
  const counted = entries.filter((v) => v.verdict !== 'ask');
  return {
    total: proposal.changes.length,
    reviewed: counted.length,
    unreviewed: proposal.changes.length - counted.length,
    ok: counted.filter((v) => v.verdict === 'ok').length,
    no: counted.filter((v) => v.verdict === 'no').length,
    wording: counted.filter((v) => v.verdict === 'wording').length,
    asked: entries.filter((v) => v.verdict === 'ask' || v.question).length,
    sentences,
  };
}
// Every sentence ticked "Looks right" at this revision: the only state that approves.
export const allOk = (proposal, accountId) => { const p = reviewProgress(proposal, accountId); return p.total > 0 && p.ok === p.total; };
// The reasons and wordings an approver gave, one note per sentence; the rail lists them, the objection joins them.
export const objectionNotes = (proposal, accountId) => Object.entries(reviewProgress(proposal, accountId).sentences)
  .filter(([, v]) => v.verdict === 'no' || v.verdict === 'wording')
  .map(([i, v]) => ({ index: Number(i), verdict: v.verdict, text: v.verdict === 'no' ? v.reason ?? 'not this' : `suggested “${v.wording}”` }));
export const objectionText = (proposal, accountId) => objectionNotes(proposal, accountId).map((n) => `sentence ${n.index + 1}: ${n.text}`).join('; ');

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
      const waited = waitingDays(p, now);
      rows.push({ pageId, pageTitle: title, proposalId: p.id, title: p.title, author: p.author, pending: pending.map((r) => ({ name: r.name, role: r.role })), since, days: waited, late: waited >= days });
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
    approvedBy: approved.map((r) => ({ name: r.name, role: r.role, at: proposal.approvals[r.accountId].at, ...(proposal.approvals[r.accountId].via ? { via: proposal.approvals[r.accountId].via } : {}) })),
    reviewedBy: proposal.reviewers.filter((r) => proposal.verdicts?.[r.accountId]?.revision === proposal.revision && proposal.verdicts[r.accountId].sentences[i]?.verdict === 'ok').map((r) => ({ name: r.name, role: r.role, at: proposal.verdicts[r.accountId].sentences[i].at })),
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
  return { version: last.merged.version, title: last.title, effectiveDate: last.effectiveDate, approvals: approved.map((r) => ({ name: r.name, role: r.role, at: last.approvals[r.accountId].at, ...(last.approvals[r.accountId].via ? { via: last.approvals[r.accountId].via } : {}) })) };
}

// Page versions written outside a proposal: newer than the last receipt and not the version any merge produced.
// With no receipts every version is outside, including the first.
export function outsideVersions(versions, receipts, proposals) {
  const floor = Math.max(0, ...receipts.map((r) => r.version));
  const merged = new Set([...receipts.map((r) => r.version), ...proposals.filter((p) => p.merged).map((p) => p.merged.version)]);
  return versions.filter((v) => v.version > floor && !merged.has(v.version)).sort((a, b) => a.version - b.version);
}
