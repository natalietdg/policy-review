import { describe, expect, it } from 'vitest';
import { object, withdrawObjection, approve, blame, isStale, newProposal, receiptsFor, reviewState, revise } from '../src/proposals.js';
import { applyChanges, blocksOf } from '../src/storage-text.js';
import { SAMPLE_PAGE } from '../src/sample.js';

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
    expect(blame(receipts, 'The allowance is RM 60 per day, or RM 90 in Singapore.')?.version).toBe(8);
    expect(blame(receipts, 'The allowance is RM 40 per day.')).toBeNull();
  });
  it('is stale once the page moves past its base version', () => {
    expect(isStale(base(), 7)).toBe(false);
    expect(isStale(base(), 8)).toBe(true);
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
