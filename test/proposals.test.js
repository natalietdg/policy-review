import { describe, expect, it } from 'vitest';
import { answer, delegateActive, moneyChanges, publishCalendar, questions, replaceReviewer, reviewerFor, object, withdrawObjection, approve, blame, inForce, isOpen, isStale, newProposal, outsideVersions, receiptsFor, resolveClash, review, reviewProgress, reviewState, revise, selfApprovalBlocked, allOk, objectionNotes, objectionText, sentDays, waitingReport, withdraw, wordingAt, largestMoneyChange, sentBy, replaceEverywhere, signedCopy, mustReadSnapshot, signedSentences, versionInForceAt, swapInList, mergeLists, newProposalId, missingRequired, addMonths, periodicDue, newPeriodicReview, confirmPeriodic, decisionsAfter, compareReceipts } from '../src/proposals.js';
import { applyChanges, blocksOf } from '../src/storage-text.js';
// The page these tests edit; the judges' sample page is a fee schedule, this fixture keeps the original wording.
const SAMPLE_PAGE = { storage: ['<p>This policy covers expenses claimed by staff while working away from their usual place of work.</p>', '<h2>Meals</h2>', '<p>Staff may claim meals while travelling for work.</p>', '<p>The allowance is RM 40 per day.</p>', '<h2>Receipts</h2>', '<p>Claims are submitted in the expenses tool within 30 days.</p>', '<p>A card statement line is accepted as proof of payment.</p>', '<h2>Travel</h2>', '<p>Economy class applies to flights under six hours.</p>'].join('') };

const reviewers = [{ name: 'Lim Wei', accountId: 'lim', role: 'Legal' }, { name: 'Dana Ong', accountId: 'dana', role: 'HR' }];
const base = () => newProposal({ id: 'p1', pageId: '1', baseVersion: 7, title: 'Raise the meal allowance', author: 'Priya', authorId: 'priya', changes: [{ oldText: 'The allowance is RM 40 per day.', newText: 'The allowance is RM 60 per day, or RM 90 in Singapore.' }], reviewers, effectiveDate: '2026-12-01', at: '2026-11-10T09:00:00.000Z' });

describe('storage text', () => {
  it('reads paragraphs with their headings', () => {
    const blocks = blocksOf(SAMPLE_PAGE.storage);
    expect(blocks.find((b) => b.text.startsWith('The allowance'))?.heading).toBe('Meals');
    expect(blocks).toHaveLength(9);
  });
  it('replaces exactly one sentence and leaves the rest byte for byte', () => {
    const { storage, conflicts } = applyChanges(SAMPLE_PAGE.storage, base().changes);
    expect(conflicts).toHaveLength(0);
    expect(storage).toContain('<p>The allowance is RM 60 per day, or RM 90 in Singapore.</p>');
    expect(storage.replace('The allowance is RM 60 per day, or RM 90 in Singapore.', 'The allowance is RM 40 per day.')).toBe(SAMPLE_PAGE.storage);
  });
  it('conflicts when the sentence is no longer there, and writes nothing for it', () => {
    const { storage, conflicts } = applyChanges(SAMPLE_PAGE.storage, [{ oldText: 'The allowance is RM 50 per day.', newText: 'x' }]);
    expect(conflicts).toHaveLength(1);
    expect(storage).toBe(SAMPLE_PAGE.storage);
  });
  it('adds a sentence after an anchor, escaped', () => {
    const { storage } = applyChanges(SAMPLE_PAGE.storage, [{ after: 'Claims are submitted in the expenses tool within 30 days.', newText: 'Any single claim above RM 50 needs an itemised receipt & a reason.' }]);
    expect(storage).toContain('within 30 days.</p><p>Any single claim above RM 50 needs an itemised receipt &amp; a reason.</p>');
  });
});

describe('proposals', () => {
  it('approval binds to the revision; an edit clears it', () => {
    let p = approve(base(), reviewers[0], '2026-11-11T09:00:00.000Z');
    expect(reviewState(p).approved.map((r) => r.name)).toEqual(['Lim Wei']);
    expect(reviewState(p).ready).toBe(false);
    p = revise(p, [{ oldText: 'The allowance is RM 40 per day.', newText: 'The allowance is RM 65 per day.' }], '2026-11-12T09:00:00.000Z');
    expect(p.revision).toBe(2);
    expect(reviewState(p).approved).toHaveLength(0);
  });
  it('is ready only when every reviewer approved the current revision and it is not held', () => {
    let p = approve(approve(base(), reviewers[0], 't'), reviewers[1], 't');
    expect(reviewState(p).ready).toBe(true);
    expect(reviewState({ ...p, held: true }).ready).toBe(false);
  });
  it('writes one receipt per change with proposer, approvers, version and effective date, and blame finds it', () => {
    const p = approve(approve(base(), reviewers[0], '2026-11-11T09:00:00.000Z'), reviewers[1], '2026-11-12T09:00:00.000Z');
    const receipts = receiptsFor(p, { version: 8, at: '2026-11-13T09:00:00.000Z', by: 'Priya', byId: 'priya' });
    expect(receipts[0]).toMatchObject({ version: 8, effectiveDate: '2026-12-01', proposedBy: 'Priya', approvedBy: [{ name: 'Lim Wei', role: 'Legal' }, { name: 'Dana Ong', role: 'HR' }] });
    expect(receipts[0]).toMatchObject({ title: 'Raise the meal allowance', reason: '' });
    expect(receiptsFor({ ...p, reason: 'Singapore costs more' }, { version: 8, at: 't', by: 'Priya', byId: 'priya' })[0].reason).toBe('Singapore costs more');
    expect(blame(receipts, 'The allowance is RM 60 per day, or RM 90 in Singapore.')?.version).toBe(8);
    expect(blame(receipts, 'The allowance is RM 40 per day.')).toBeNull();
  });
  it('is stale once the page moves past its base version', () => {
    expect(isStale(base(), 7)).toBe(false);
    expect(isStale(base(), 8)).toBe(true);
  });
  it('carries the notify list, empty by default', () => {
    expect(base().notify).toEqual([]);
    expect(newProposal({ id: 'p2', pageId: '1', baseVersion: 1, title: 't', author: 'a', authorId: 'a', changes: [], reviewers: [], notify: [{ type: 'issue', key: 'PAY-512' }], at: 'now' }).notify).toEqual([{ type: 'issue', key: 'PAY-512' }]);
  });
});

describe('withdraw and reword', () => {
  it('withdrawing closes the proposal, drops its schedule, and it is never ready again', () => {
    let p = base();
    for (const r of reviewers) p = approve(p, r, 't');
    const scheduled = { ...p, scheduled: { at: '2026-12-01', by: 'Priya', byId: 'priya' } };
    const w = withdraw(scheduled, { at: '2026-11-14T09:00:00.000Z', by: 'Priya', byId: 'priya', reason: 'Not needed' });
    expect(w.withdrawn).toEqual({ at: '2026-11-14T09:00:00.000Z', by: 'Priya', byId: 'priya', reason: 'Not needed' });
    expect(w.scheduled).toBeNull();
    expect(w.approvals).toEqual(p.approvals);
    expect(reviewState(w).ready).toBe(false);
    expect(isOpen(base())).toBe(true);
    expect(isOpen(w)).toBe(false);
    expect(isOpen({ ...base(), merged: { version: 8 } })).toBe(false);
  });
  it('rewording bumps the revision, keeps approvals pinned to the old revision, clears objections', () => {
    let p = approve(object(base(), reviewers[1], 'too high', 't'), reviewers[0], 't');
    p = revise(p, [{ oldText: 'The allowance is RM 40 per day.', newText: 'The allowance is RM 55 per day.' }], 'later');
    expect(p).toMatchObject({ revision: 2, objections: {}, title: 'Raise the meal allowance', effectiveDate: '2026-12-01', reviewers, revisedAt: 'later' });
    expect(p.approvals.lim.revision).toBe(1);   // kept, and no longer counts
    expect(reviewState(p).ready).toBe(false);
    expect(reviewState(p).pending).toHaveLength(2);
  });
});

describe('in force and integrity', () => {
  const merged = (id, version, at) => { let p = approve(approve({ ...base(), id }, reviewers[0], at), reviewers[1], at); return { ...p, merged: { version, at, by: 'Priya', byId: 'priya' } }; };
  it('in force is the last merged proposal with its sign-offs, or null', () => {
    expect(inForce([base()])).toBeNull();
    const state = inForce([merged('p1', 8, 'a'), base(), merged('p2', 9, 'b')]);
    expect(state).toMatchObject({ version: 9, title: 'Raise the meal allowance', effectiveDate: '2026-12-01' });
    expect(state.approvals).toEqual([{ name: 'Lim Wei', role: 'Legal', at: 'b', accountId: 'lim' }, { name: 'Dana Ong', role: 'HR', at: 'b', accountId: 'dana' }]);
  });
  it('outside versions are the ones past the last receipt that no merge wrote; with no receipts, every version', () => {
    const versions = [{ version: 10, by: 'x' }, { version: 7, by: 'x' }, { version: 8, by: 'x' }, { version: 9, by: 'x' }];
    const receipts = receiptsFor(merged('p1', 8, 'a'), { version: 8, at: 'a', by: 'Priya', byId: 'priya' });
    expect(outsideVersions(versions, receipts, [merged('p1', 8, 'a'), merged('p2', 10, 'b')]).map((v) => v.version)).toEqual([9]);
    expect(outsideVersions(versions, [], []).map((v) => v.version)).toEqual([7, 8, 9, 10]);
  });
});

describe('scheduled merge', () => {
  it('is not ready to merge again once the approval is waiting for its effective date', () => {
    let p = base();
    for (const r of reviewers) p = approve(p, r, '2026-11-11T10:00:00.000Z');
    expect(reviewState(p).ready).toBe(true);
    expect(reviewState({ ...p, scheduled: { at: '2026-12-01', by: 'Priya', byId: 'priya' } }).ready).toBe(false);
  });
  it('an objection holds the merge, drops that approval, and approving again withdraws it', () => {
    const p = newProposal({ id: '1-9', pageId: '1', baseVersion: 1, title: 't', author: 'a', authorId: 'a', changes: [], reviewers: [{ name: 'Nat', accountId: 'n', role: 'HR' }], at: 'now' });
    const approved = approve(p, p.reviewers[0], 'now');
    expect(reviewState(approved).ready).toBe(true);
    const objected = object(approved, p.reviewers[0], 'wrong number', 'later');
    expect(reviewState(objected)).toMatchObject({ ready: false, objected: [p.reviewers[0]] });
    expect(objected.approvals.n).toBeUndefined();
    expect(reviewState(withdrawObjection(objected, 'n')).objected).toEqual([]);
    expect(reviewState(approve(objected, p.reviewers[0], 'again')).ready).toBe(true);
  });
});

const make = (id, oldText, newText) => newProposal({ id, pageId: '1', baseVersion: 1, title: `Change ${id}`, author: 'Sam', authorId: 'sam', changes: [{ oldText, newText }], reviewers, at: '2026-11-10T09:00:00.000Z' });
const approved = (p) => reviewers.reduce((q, r) => approve(q, r, '2026-11-11T09:00:00.000Z'), p);

describe('selfApprovalBlocked', () => {
  it('lets a sole proposer-approver through and blocks the proposer when others are named', () => {
    const solo = newProposal({ id: '1-9', pageId: '1', baseVersion: 1, title: 'Solo', author: 'Lim Wei', authorId: 'lim', changes: [], reviewers: [reviewers[0]], at: '2026-11-10T09:00:00.000Z' });
    expect(selfApprovalBlocked(solo, 'lim')).toBe(false);
    const withOthers = { ...solo, reviewers };
    expect(selfApprovalBlocked(withOthers, 'lim')).toBe(true);
    expect(selfApprovalBlocked(withOthers, 'dana')).toBe(false);
  });
});

describe('resolveClash', () => {
  const mine = { ...make('1-1', 'Beta two.', 'Beta changed.'), changes: [{ oldText: 'Beta two.', newText: 'Beta changed.' }, { oldText: 'Gamma three.', newText: 'Gamma changed.' }], clashes: [{ proposalId: '1-2', title: 'Theirs', sentence: 'Beta two.' }] };
  it('drop removes the clashing sentence as a new revision', () => {
    const next = resolveClash(approved(mine), '1-2', 'drop', '2026-11-12T09:00:00.000Z');
    expect(next.changes).toEqual([{ oldText: 'Gamma three.', newText: 'Gamma changed.' }]);
    expect(next.revision).toBe(2);
  });
  it('keep marks the clash and changes nothing else', () => {
    const next = resolveClash(mine, '1-2', 'keep', '2026-11-12T09:00:00.000Z');
    expect(next.changes).toHaveLength(2);
    expect(next.clashes[0].kept).toBe('2026-11-12T09:00:00.000Z');
  });
  it('ignores an unknown clash', () => { expect(resolveClash(mine, 'nope', 'drop', 'x')).toBe(mine); });
});

describe('waitingReport', () => {
  it('lists open changes with pending approvers, oldest first, and marks late after seven days', () => {
    const fresh = make('1-1', 'Alpha one.', 'Alpha new.');
    const old = { ...make('1-2', 'Beta two.', 'Beta new.'), createdAt: '2026-10-20T09:00:00.000Z' };
    // First sent 1 Nov, reworded 15 Nov: Days counts from the first send (round 12), so it is still 15 and late.
    const half = { ...approve(make('1-3', 'Gamma three.', 'Gamma new.'), reviewers[0], '2026-11-10T10:00:00.000Z'), createdAt: '2026-11-01T09:00:00.000Z', revisedAt: '2026-11-15T09:00:00.000Z' };
    const done = approved(make('1-4', 'Alpha one.', 'Alpha done.'));
    const rows = waitingReport([{ pageId: '1', title: 'Expense policy', proposals: [fresh, old, half, done] }], '2026-11-16T09:00:00.000Z');
    expect(rows.map((r) => r.proposalId)).toEqual(['1-2', '1-3', '1-1']);
    expect(rows[0]).toMatchObject({ pageTitle: 'Expense policy', days: 27, late: true, pending: [{ name: 'Lim Wei', role: 'Legal' }, { name: 'Dana Ong', role: 'HR' }] });
    expect(rows[1]).toMatchObject({ days: 15, late: true, pending: [{ name: 'Dana Ong', role: 'HR' }] });
    expect(rows[2]).toMatchObject({ days: 6, late: false });
  });
});

describe('per-sentence review', () => {
  const two = { ...make('1-7', 'Alpha one.', 'Alpha new.'), changes: [{ oldText: 'Alpha one.', newText: 'Alpha new.' }, { oldText: 'Beta two.', newText: 'Beta new.' }] };
  const lim = reviewers[0];
  it('counts verdicts, not questions, and approves only when every sentence is ok', () => {
    let p = review(two, lim, 0, { verdict: 'ok' }, 't1');
    p = review(p, lim, 1, { verdict: 'ask', reason: 'claims in flight?' }, 't2');
    expect(reviewProgress(p, 'lim')).toMatchObject({ total: 2, reviewed: 1, unreviewed: 1, ok: 1, asked: 1 });
    expect(allOk(p, 'lim')).toBe(false);
    p = review(p, lim, 1, { verdict: 'ok' }, 't3');
    expect(allOk(p, 'lim')).toBe(true);
    expect(reviewProgress(p, 'dana')).toMatchObject({ total: 2, reviewed: 0 });
  });
  it('collects the no reasons and suggested wordings as the objection text', () => {
    let p = review(two, lim, 0, { verdict: 'no', reason: 'too absolute' }, 't1');
    p = review(p, lim, 1, { verdict: 'wording', wording: 'Beta newer.' }, 't2');
    expect(objectionText(p, 'lim')).toBe('“Alpha new.”: too absolute; “Beta new.”: suggested “Beta newer.”');
  });
  it('carries a verdict across a reword only for the sentence that reads the same', () => {
    let p = review(two, lim, 0, { verdict: 'ok' }, 't1');
    p = review(p, lim, 1, { verdict: 'ok' }, 't2');
    const next = revise(p, [{ oldText: 'Beta two.', newText: 'Beta new.' }, { oldText: 'Alpha one.', newText: 'Alpha newer.' }], 't3');
    expect(next.revision).toBe(2);
    expect(reviewProgress(next, 'lim')).toMatchObject({ total: 2, reviewed: 1, ok: 1 });
    expect(next.verdicts.lim.sentences[0].verdict).toBe('ok');   // Beta moved to index 0 and kept its tick
    expect(next.verdicts.lim.sentences[1]).toBeUndefined();
  });
  it('writes who ticked each sentence onto the receipt', () => {
    let p = review(two, lim, 0, { verdict: 'ok' }, 't1');
    p = approved(p);
    const r = receiptsFor(p, { version: 2, at: 't9', by: 'Sam', byId: 'sam' });
    // Lim ticked sentence 1 only; the second approver approved with no ticks on record, which counts as every sentence ticked.
    expect(r[0].reviewedBy.map((x) => x.name)).toEqual(['Lim Wei', reviewers[1].name]);
    expect(r[0].reviewedBy[0]).toEqual({ name: 'Lim Wei', role: 'Legal', at: 't1' });
    expect(r[1].reviewedBy.map((x) => x.name)).toEqual([reviewers[1].name]);
  });
});

describe('persona fixes', () => {
  const two = { ...base(), changes: [{ oldText: 'Alpha one.', newText: 'Alpha two.' }, { oldText: 'Beta one.', newText: 'Beta two.' }] };
  const lim = reviewers[0];
  it('clear takes a verdict back', () => {
    let p = review(two, lim, 0, { verdict: 'ok' }, 't1');
    p = review(p, lim, 0, { verdict: 'clear' }, 't2');
    expect(reviewProgress(p, 'lim')).toMatchObject({ reviewed: 0, unreviewed: 2 });
  });
  it('a verdict changed after approving takes the approval back', () => {
    let p = review(review(two, lim, 0, { verdict: 'ok' }, 't1'), lim, 1, { verdict: 'ok' }, 't2');
    p = approve(p, lim, 't3');
    expect(reviewState(p).approved.map((r) => r.accountId)).toEqual(['lim']);
    p = review(p, lim, 1, { verdict: 'no', reason: 'too absolute' }, 't4');
    expect(reviewState(p).approved).toHaveLength(0);
    p = review(approve(review(p, lim, 1, { verdict: 'ok' }, 't5'), lim, 't6'), lim, 0, { verdict: 'clear' }, 't7');
    expect(reviewState(p).approved).toHaveLength(0);
  });
  it('a question survives a tick and still counts as asked', () => {
    let p = review(two, lim, 1, { verdict: 'ask', reason: 'claims in flight?' }, 't1');
    p = review(p, lim, 1, { verdict: 'ok' }, 't2');
    expect(p.verdicts.lim.sentences[1]).toMatchObject({ verdict: 'ok', question: 'claims in flight?' });
    expect(reviewProgress(p, 'lim')).toMatchObject({ reviewed: 1, ok: 1, asked: 1 });
    expect(allOk(p, 'lim')).toBe(false);
  });
  it('a reword keeps the earlier wording on the record', () => {
    const p = revise(two, [{ oldText: 'Alpha one.', newText: 'Alpha three.' }], '2026-11-12T09:00:00.000Z');
    expect(wordingAt(p, 1)).toEqual(two.changes);
    expect(wordingAt(p, 2)).toEqual(p.changes);
    expect(wordingAt(p, 3)).toBeNull();
    expect(wordingAt(two, 0)).toBeNull();
  });
  it('counts whole days since first sent; a reword does not reset the count', () => {
    expect(sentDays(two, '2026-11-13T08:00:00.000Z')).toBe(2);
    expect(sentDays(revise(two, two.changes, '2026-11-12T09:00:00.000Z'), '2026-11-13T08:00:00.000Z')).toBe(2);
  });
  it('carries a Slack approval onto the receipt and the in-force record', () => {
    let p = review(review(two, lim, 0, { verdict: 'ok' }, 't1'), lim, 1, { verdict: 'ok' }, 't2');
    p = approve(p, lim, 't3'); p.approvals.lim.via = 'slack';
    p = approve(review(review(p, reviewers[1], 0, { verdict: 'ok' }, 't4'), reviewers[1], 1, { verdict: 'ok' }, 't5'), reviewers[1], 't6');
    const r = receiptsFor(p, { version: 2, at: 't9', by: 'Sam', byId: 'sam' });
    expect(r[0].approvedBy[0]).toMatchObject({ name: 'Lim Wei', via: 'slack' });
    expect(r[0].approvedBy[1].via).toBeUndefined();
    expect(inForce([{ ...p, merged: { version: 2 } }]).approvals[0].via).toBe('slack');
  });
});

describe('objection notes', () => {
  const two = { ...base(), changes: [{ oldText: 'Alpha one.', newText: 'Alpha two.' }, { oldText: 'Beta one.', newText: 'Beta two.' }] };
  it('keeps one note per sentence even when the wording holds a semicolon', () => {
    let p = review(two, reviewers[0], 0, { verdict: 'no', reason: 'too absolute' }, 't1');
    p = review(p, reviewers[0], 1, { verdict: 'wording', wording: 'Beta newer; beta best.' }, 't2');
    expect(objectionNotes(p, 'lim')).toEqual([{ index: 0, verdict: 'no', text: 'too absolute' }, { index: 1, verdict: 'wording', text: 'suggested “Beta newer; beta best.”' }]);
    expect(objectionText(p, 'lim')).toBe('“Alpha two.”: too absolute; “Beta two.”: suggested “Beta newer; beta best.”');
  });
});

describe('round three', () => {
  const two = () => newProposal({ id: 'p3', pageId: '1', baseVersion: 7, title: 'Two sentences', author: 'Priya', authorId: 'priya', changes: [{ oldText: 'A old.', newText: 'A new.' }, { oldText: 'B old.', newText: 'B new.' }], reviewers, effectiveDate: null, at: '2026-11-10T09:00:00.000Z' });
  it('a suggested wording taken verbatim becomes that reviewer\'s tick, marked as used', () => {
    let p = review(two(), reviewers[0], 0, { verdict: 'ok' }, 't1');
    p = review(p, reviewers[0], 1, { verdict: 'wording', wording: 'B better.' }, 't2');
    p = revise(p, [{ oldText: 'A old.', newText: 'A new.' }, { oldText: 'B old.', newText: 'B better.' }], 't3');
    expect(reviewProgress(p, 'lim')).toMatchObject({ ok: 2, reviewed: 2 });
    expect(p.verdicts.lim.sentences[1]).toMatchObject({ verdict: 'ok', used: true });
    expect(p.approvals).toEqual({});
  });
  it('a question stays on its sentence through a reword of that sentence', () => {
    let p = review(two(), reviewers[0], 1, { verdict: 'ask', reason: 'Does B include tax?' }, 't1');
    p = revise(p, [{ oldText: 'A old.', newText: 'A new.' }, { oldText: 'B old.', newText: 'B newer.' }], 't2');
    expect(questions(p)).toEqual([{ index: 1, by: reviewers[0], question: 'Does B include tax?', answer: null }]);
  });
  it('the proposer answers a question and the row reads answered', () => {
    let p = review(two(), reviewers[0], 1, { verdict: 'ask', reason: 'Does B include tax?' }, '2026-11-11T09:00:00.000Z');
    p = answer(p, 1, 'Yes, tax included.', { by: 'Priya', byId: 'priya' }, '2026-11-12T09:00:00.000Z');
    expect(questions(p)[0].answer).toMatchObject({ text: 'Yes, tax included.', by: 'Priya' });
    expect(() => answer(p, 5, 'x', { by: 'Priya', byId: 'priya' }, 't')).toThrow('no such sentence');
  });
  it('a standing delegate reviews and approves under the reviewer\'s slot, in their own name, for the reviewer, until the date', () => {
    const standing = { lim: { accountId: 'farah', name: 'Farah Lim', until: '2026-11-30' } };
    let p = two();
    const slot = reviewerFor(p, 'farah', standing, '2026-11-20');
    expect(slot).toMatchObject({ reviewer: reviewers[0], delegate: standing.lim });
    expect(reviewerFor(p, 'farah', standing, '2026-12-01')).toBeNull();
    expect(reviewerFor(p, 'nobody', standing)).toBeNull();
    expect(delegateActive({ accountId: 'x', until: null }, '2027-01-01')).toBe(true);
    p = review(p, slot.reviewer, 0, { verdict: 'ok' }, 't1'); p = review(p, slot.reviewer, 1, { verdict: 'ok' }, 't2');
    p = approve(p, slot.reviewer, 't3', { accountId: 'farah', name: 'Farah Lim' });
    expect(p.approvals.lim).toEqual({ name: 'Farah Lim', byId: 'farah', for: 'Lim Wei', revision: 1, at: 't3' });
    expect(reviewState(p).approved.map((r) => r.accountId)).toEqual(['lim']);
    expect(receiptsFor(p, { version: 8, at: 'm', by: 'Priya', byId: 'priya' })[0].approvedBy).toEqual([{ name: 'Farah Lim', role: 'Legal', at: 't3', accountId: 'farah', for: 'Lim Wei' }]);
  });
  it('an objection moves the report row to the proposer', () => {
    const p = object(base(), reviewers[0], 'no source', '2026-11-12T09:00:00.000Z');
    const [row] = waitingReport([{ pageId: '1', title: 'P', proposals: [p] }], '2026-11-20T09:00:00.000Z');
    expect(row.pending).toEqual([{ name: 'Priya', role: 'proposer', accountId: 'priya', delegate: null }]);
    expect(row.objectedBy).toEqual(['Legal']);
  });
  it('replacing an approver keeps the role and the other approvals, drops what the old one said', () => {
    let p = review(two(), reviewers[0], 0, { verdict: 'no', reason: 'x' }, 't1');
    p = review(p, reviewers[1], 0, { verdict: 'ok' }, 't2'); p = review(p, reviewers[1], 1, { verdict: 'ok' }, 't3'); p = approve(p, reviewers[1], 't4');
    p = replaceReviewer(p, 'lim', { accountId: 'farah', name: 'Farah Lim' });
    expect(p.reviewers[0]).toEqual({ name: 'Farah Lim', accountId: 'farah', role: 'Legal' });
    expect(p.verdicts.lim).toBeUndefined();
    expect(p.approvals.dana).toBeDefined();
    expect(() => replaceReviewer(p, 'lim', { accountId: 'x', name: 'X' })).toThrow('not an approver');
    expect(() => replaceReviewer(p, 'farah', { accountId: 'dana', name: 'Dana Ong' })).toThrow('already an approver');
    expect(() => replaceReviewer(p, 'farah', { accountId: 'priya', name: 'Priya' })).toThrow('cannot approve it');
  });
  it('round 22 · an approver who objected cannot be replaced until they withdraw it (Grace, Rashid)', () => {
    const p = object(two(), reviewers[0], 'not this rate', 't1');
    expect(() => replaceReviewer(p, 'lim', { accountId: 'farah', name: 'Farah Lim' })).toThrow('objection stands');
  });
  it('notices money: each amount against the one in its place before', () => {
    expect(moneyChanges([{ oldText: 'The allowance is RM 40 per day.', newText: 'The allowance is RM 60 per day, or RM 90 in Singapore.' }])).toEqual([{ from: 'RM 40', to: 'RM 60', pct: 50 }, { from: null, to: 'RM 90', pct: null }]);
    expect(moneyChanges([{ oldText: 'Claims within 30 days.', newText: 'Claims within 10 days.' }])).toEqual([]);
    expect(moneyChanges([{ oldText: null, newText: 'A $1,250.50 cap applies.' }])).toEqual([{ from: null, to: '$1,250.50', pct: null }]);
  });
  it('lists scheduled changes across pages, soonest first', () => {
    const a = { ...base(), id: 'a', scheduled: { at: '2027-02-01', by: 'x', byId: 'x' } };
    const b = { ...base(), id: 'b', scheduled: { at: '2027-01-01', by: 'x', byId: 'x' } };
    expect(publishCalendar([{ pageId: '1', title: 'P', proposals: [a, base()] }, { pageId: '2', title: 'Q', proposals: [b] }]).map((r) => r.proposalId)).toEqual(['b', 'a']);
  });
  it('the waiting report names each pending approver by account id', () => {
    const rows = waitingReport([{ pageId: '1', title: 'P', proposals: [base()] }], '2026-11-20T09:00:00.000Z');
    expect(rows[0].pending).toEqual([{ name: 'Lim Wei', role: 'Legal', accountId: 'lim', delegate: null }, { name: 'Dana Ong', role: 'HR', accountId: 'dana', delegate: null }]);
  });
});

describe('round six', () => {
  it('ranks a report row by its largest moved amount, a new figure only when nothing moved', () => {
    expect(largestMoneyChange([{ oldText: 'The allowance is RM 40 per day.', newText: 'The allowance is RM 60 per day, or RM 90 in Singapore.' }])).toEqual({ text: 'RM 40 → RM 60', delta: 20 });
    expect(largestMoneyChange([{ oldText: 'No figure.', newText: 'Above RM 50 needs a receipt.' }])).toEqual({ text: 'RM 50 new', delta: 50 });
    expect(largestMoneyChange([{ oldText: 'Claims within 30 days.', newText: 'Claims within 10 days.' }])).toBeNull();
    expect(waitingReport([{ pageId: '1', title: 'P', proposals: [base()] }], '2026-11-20T09:00:00.000Z')[0].amount).toEqual({ text: 'RM 40 → RM 60', delta: 20 });
  });
  it('lists the proposer’s own live changes and flags the ones that can never publish', () => {
    const stuck = { ...base(), id: 'p2', authorId: 'dana', author: 'Dana Ong' };
    const objected = object({ ...base(), id: 'p3', authorId: 'dana', author: 'Dana Ong', reviewers: [reviewers[0]] }, reviewers[0], 'no', 't');
    const scheduled = { ...base(), id: 'p4', authorId: 'dana', scheduled: { at: '2027-01-01', by: 'x', byId: 'x' } };
    const rows = sentBy([{ pageId: '1', title: 'P', proposals: [base(), stuck, objected, scheduled, withdraw({ ...base(), id: 'p5', authorId: 'dana' }, { at: 't', by: 'x', byId: 'x', reason: 'r' })] }], 'dana');
    expect(rows.map((r) => r.proposalId)).toEqual(['p2', 'p3', 'p4']);
    expect(rows[0]).toMatchObject({ stuck: 'you are an approver on it', state: 'waiting on Legal, HR' });
    expect(rows[1]).toMatchObject({ stuck: 'an objection stands', state: 'objection from Legal' });
    expect(rows[2]).toMatchObject({ stuck: null, state: 'publishes 2027-01-01' });
  });
  it('replaces a departed approver on every open unscheduled change, skipping the ones it may not touch', () => {
    const farah = { accountId: 'farah', name: 'Farah Lim' };
    const own = { ...base(), id: 'a2', authorId: 'farah' };
    const already = { ...base(), id: 'a3', reviewers: [...reviewers, { name: 'Farah Lim', accountId: 'farah', role: 'CFO' }] };
    const scheduled = { ...base(), id: 'a4', scheduled: { at: '2027-01-01', by: 'x', byId: 'x' } };
    const pages = [{ pageId: '1', title: 'P', proposals: [base(), own, already, scheduled] }, { pageId: '2', title: 'Q', proposals: [{ ...base(), id: 'b1', pageId: '2' }] }];
    const res = replaceEverywhere(pages, 'lim', farah, (id) => id === '1');
    expect(res.replaced.map((r) => r.proposalId)).toEqual(['p1']);
    expect(res.replaced[0].role).toBe('Legal');
    expect(res.skipped).toBe(3);
    expect(res.pages[0].proposals[0].reviewers[0]).toEqual({ name: 'Farah Lim', accountId: 'farah', role: 'Legal' });
    expect(res.pages[0].proposals[3]).toBe(scheduled);
    expect(res.pages[1].proposals[0].reviewers[0].accountId).toBe('lim');
  });
  it('a signed copy carries the exact sentences of the wording approved, and who signed when', () => {
    let p = approve(base(), reviewers[0], '2026-11-11T10:00:00.000Z');
    p = revise(p, [{ oldText: 'The allowance is RM 40 per day.', newText: 'The allowance is RM 70 per day.' }], 't');
    const text = signedCopy({ pageTitle: 'Expense policy', proposal: p, accountId: 'lim' });
    expect(text).toContain('Page: Expense policy');
    expect(text).toContain('Version: 1 of the wording (current is 2)');
    expect(text).toContain('1. The allowance is RM 60 per day, or RM 90 in Singapore.');
    expect(text).toContain('Account id: lim');
    expect(text).toContain('Role: Legal');
    expect(text).toContain('Approved at: 2026-11-11T10:00:00.000Z');
    expect(signedCopy({ pageTitle: 'x', proposal: p, accountId: 'dana' })).toBeNull();
  });
  it('a must read snapshot fixes each verdict against the due date', () => {
    const snap = mustReadSnapshot({ audience: [{ accountId: 'a', name: 'A' }, { accountId: 'b', name: 'B' }, { accountId: 'c', name: 'C' }, { accountId: 'd', name: 'D' }], acks: { a: { version: 7, at: '2026-10-02T09:00:00.000Z' }, b: { version: 6, at: '2026-08-01T09:00:00.000Z' }, c: { version: 7, at: '2026-10-16T09:00:00.000Z' } }, version: 7, dueDate: '2026-10-15', takenAt: '2026-10-16T01:00:00.000Z' });
    expect(snap.people.map((p) => p.state)).toEqual(['read on time', 'not read', 'not read', 'not read']);
    expect(snap).toMatchObject({ dueDate: '2026-10-15', version: 7 });
    expect(snap.people[0].readAt).toBe('2026-10-02T09:00:00.000Z');
  });
});

describe('round seven', () => {
  it('the signed copy names the published version and carries the hash it is given', () => {
    const p = { ...approve({ ...base(), reviewers: [reviewers[0]] }, reviewers[0], 't'), merged: { version: 8, at: 'm', by: 'x' } };
    expect(signedSentences(p, 'lim')).toBe('The allowance is RM 60 per day, or RM 90 in Singapore.');
    const text = signedCopy({ pageTitle: 'P', proposal: p, accountId: 'lim', sha256: 'abc' });
    expect(text).toContain('Published as: page version 8');
    expect(text).toContain('SHA-256 of the sentences signed (one per line, UTF-8): abc');
    expect(signedCopy({ pageTitle: 'P', proposal: approve(base(), reviewers[0], 't'), accountId: 'lim' })).toContain('Published as: not published yet');
  });
  it('finds the version in force at the end of a day', () => {
    const versions = [{ version: 6, at: '2026-08-01T09:00:00Z' }, { version: 7, at: '2026-10-15T23:00:00Z' }, { version: 8, at: '2026-10-16T00:30:00Z' }];
    expect(versionInForceAt(versions, '2026-10-15')).toBe(7);
    expect(versionInForceAt(versions, '2026-01-01')).toBeNull();
  });
  it('swaps a person on a usual list, keeping the role, without duplicates', () => {
    const list = [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }, { accountId: 'dana', name: 'Dana Ong', role: 'HR' }];
    expect(swapInList(list, 'lim', { accountId: 'farah', name: 'Farah Lim' })[0]).toEqual({ accountId: 'farah', name: 'Farah Lim', role: 'Legal' });
    expect(swapInList(list, 'lim', { accountId: 'dana', name: 'Dana Ong' })).toEqual([list[1]]);
    expect(swapInList(list, 'x', { accountId: 'y', name: 'Y' })).toBe(list);
  });
});

describe('round eight', () => {
  it('two approvals pressed at the same moment both land', () => {
    const p = { ...base(), reviewers: [...reviewers, { name: 'Mei Tan', accountId: 'mei', role: 'CFO' }] };
    const withLim = approve(p, reviewers[0], 't1');
    const withDana = approve(p, reviewers[1], 't2');
    const [merged] = mergeLists([p], [withDana], [withLim]);
    expect(Object.keys(merged.approvals).sort()).toEqual(['dana', 'lim']);
  });
  it('a merge keeps a new change from the other writer, and a withdrawn verdict stays withdrawn', () => {
    const p = review(base(), reviewers[0], 0, { verdict: 'ok' }, 't');
    const cleared = review(p, reviewers[0], 0, { verdict: 'clear' }, 't2');
    const other = { ...base(), id: 'p9' };
    const merged = mergeLists([p], [cleared], [p, other]);
    expect(merged.map((x) => x.id)).toEqual(['p1', 'p9']);
    expect(merged[0].verdicts.lim.sentences).toEqual({});
  });
  it('change ids cannot collide and keep the running number second', () => {
    expect(newProposalId('12', 3, 'abc')).toBe('12-4-abc');
    expect(newProposalId('12', 3)).not.toBe(newProposalId('12', 3));
  });
});

describe('approval templates and review cycles', () => {
  it('names the required approvers a change leaves out, never the proposer', () => {
    const required = [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }, { accountId: 'priya', name: 'Priya', role: 'HR' }];
    expect(missingRequired(required, [{ accountId: 'dana', name: 'Dana Ong', role: 'HR' }], 'priya').map((r) => r.accountId)).toEqual(['lim']);
    expect(missingRequired(required, required, 'x')).toEqual([]);
  });
  it('steps a cycle by calendar months, clamped to the month end', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-11-18', 12)).toBe('2027-11-18');
    expect(periodicDue({ months: 12, next: '2026-11-18' }, '2026-11-18')).toBe(true);
    expect(periodicDue({ months: 12, next: '2026-11-19' }, '2026-11-18')).toBe(false);
  });
  it('closes a periodic review once every named approver says it is still correct', () => {
    let r = newPeriodicReview({ pageId: '1', version: 7, reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }, { accountId: 'mei', name: 'Mei Tan', role: 'CFO' }], at: 't0' });
    r = confirmPeriodic(r, { accountId: 'lim', name: 'Lim Wei' }, 't1');
    expect(r.closedAt).toBeNull();
    r = confirmPeriodic(r, { accountId: 'mei', name: 'Mei Tan' }, 't2');
    expect(r.closedAt).toBe('t2');
    expect(() => confirmPeriodic(r, { accountId: 'x', name: 'X' }, 't3')).toThrow('named approver');
  });
});

describe('Jira decisions newer than the page', () => {
  const decisions = [{ issueKey: 'PAY-1', at: '2026-09-01T00:00:00Z' }, { issueKey: 'PAY-2', at: '2026-11-04T10:00:00Z' }];
  it('flags only decisions after the version in force, newest first', () => {
    expect(decisionsAfter(decisions, { version: 7, versionAt: '2026-09-30T09:00:00Z', check: null }).map((d) => d.issueKey)).toEqual(['PAY-2']);
  });
  it('clears after a Still correct on this version, and comes back for a later decision', () => {
    expect(decisionsAfter(decisions, { version: 7, versionAt: '2026-09-30T09:00:00Z', check: { version: 7, at: '2026-11-05T00:00:00Z' } })).toEqual([]);
    expect(decisionsAfter(decisions, { version: 8, versionAt: '2026-09-30T09:00:00Z', check: { version: 7, at: '2026-11-05T00:00:00Z' } }).length).toBe(1);
  });
});

describe('receipts property integrity', () => {
  const r = { id: 'p1:0', version: 8, newText: 'A', oldText: 'B', approvedBy: [{ name: 'Lim Wei', role: 'Legal', at: 't', accountId: 'lim' }] };
  it('matches an untouched copy and flags an edited, added or missing one', () => {
    expect(compareReceipts([r], [r])).toEqual({ state: 'match', differing: [] });
    expect(compareReceipts([r], [{ ...r, approvedBy: [] }])).toEqual({ state: 'mismatch', differing: ['p1:0'] });
    expect(compareReceipts([r], [r, { ...r, id: 'x:0' }]).differing).toEqual(['x:0']);
    expect(compareReceipts([r], null).state).toBe('missing');
  });
});
