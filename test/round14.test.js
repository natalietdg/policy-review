// Round 14 · persona walk on the development site, 2026-11-24. Each test failed before its fix.
import { describe, expect, it } from 'vitest';
import { receiptsFor, reminderDue, selfApproved } from '../src/proposals.js';
import { evidencePack } from '../src/evidence.js';

// The live Expense policy change: first sent 14 Nov, reworded 21 Nov, shown "10 · late" by the report on 24 Nov.
const meal = {
  id: '294942-6', revision: 2, createdAt: '2026-11-14T03:44:00.000Z', revisedAt: '2026-11-21T02:00:00.000Z', approvals: {}, objections: {},
  reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }],
  changes: [{ oldText: 'Staff may claim meals while travelling for work.', newText: 'Staff may claim meals while travelling for work of more than four hours.' }],
};
const now = '2026-11-24T08:00:00.000Z';

describe('item 1 · the weekly reminder runs on the same clock as the report', () => {
  it('chases a change the report marks late, even after a reword', () => {
    expect(reminderDue(meal, now)).toBe(true);
  });
  it('waits a week after the last reminder', () => {
    expect(reminderDue({ ...meal, remindedAt: '2026-11-20T08:00:00.000Z' }, now)).toBe(false);
    expect(reminderDue({ ...meal, remindedAt: '2026-11-17T08:00:00.000Z' }, now)).toBe(true);
  });
  it('leaves a change under a week old, a held one and a scheduled one alone', () => {
    expect(reminderDue({ ...meal, createdAt: '2026-11-20T00:00:00.000Z' }, now)).toBe(false);
    expect(reminderDue({ ...meal, held: true }, now)).toBe(false);
    expect(reminderDue({ ...meal, scheduled: { at: '2026-12-01' } }, now)).toBe(false);
  });
});

// Natalie proposing and approving her own change, the way every approval on the dev site reads today.
const solo = {
  id: '294942-3', pageId: '294942', title: 'Travel cap', author: 'Natalie', authorId: 'nat', revision: 1, effectiveDate: null,
  reviewers: [{ accountId: 'nat', name: 'Natalie', role: 'Owner' }], approvals: { nat: { revision: 1, at: '2026-11-10T09:00:00.000Z', name: 'Natalie' } },
  changes: [{ oldText: 'Hotels up to RM 300.', newText: 'Hotels up to RM 350.' }],
};

describe('item 2 · a self-approval is marked on every record', () => {
  it('the receipt keeps who proposed it, so the mark can be checked by account', () => {
    const [r] = receiptsFor(solo, { version: 5, at: '2026-11-10T10:00:00.000Z', by: 'Natalie', byId: 'nat' });
    expect(r.proposedById).toBe('nat');
    expect(selfApproved(r, r.approvedBy[0])).toBe(true);
  });
  it('an approval by someone else is not marked', () => {
    const two = { ...solo, reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }], approvals: { lim: { revision: 1, at: '2026-11-10T09:00:00.000Z', name: 'Lim Wei' } } };
    const [r] = receiptsFor(two, { version: 5, at: '2026-11-10T10:00:00.000Z', by: 'Natalie', byId: 'nat' });
    expect(selfApproved(r, r.approvedBy[0])).toBe(false);
  });
  it('a receipt written before the proposer id was kept falls back to the name', () => {
    expect(selfApproved({ proposedBy: 'Natalie' }, { name: 'Natalie', accountId: 'nat' })).toBe(true);
    expect(selfApproved({ proposedBy: 'Natalie' }, { name: 'Lim Wei', accountId: 'lim' })).toBe(false);
  });
  it('the quarterly pack says self-approved on the receipt and the approval rows', () => {
    const receipts = receiptsFor(solo, { version: 5, at: '2026-11-10T10:00:00.000Z', by: 'Natalie', byId: 'nat' });
    const pack = evidencePack({ quarter: { label: 'Q4 2026', from: '2026-10-01', to: '2026-12-31' }, generatedAt: now, pages: [{ title: 'Travel policy', receipts, proposals: [{ ...solo, merged: { version: 5 } }] }] });
    expect(pack.rows.find((r) => r[0] === 'receipt')[6]).toContain('self-approved');
    expect(pack.rows.find((r) => r[0] === 'approval')[6]).toContain('self-approved');
  });
});
