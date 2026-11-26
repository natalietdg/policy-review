// Round 15 · remaining bugs from the round-14 walk, 2026-11-26. Each test failed before its fix.
import { describe, expect, it } from 'vitest';
import { inForce, selfApproved } from '../src/proposals.js';

const solo = {
  id: '294942-3', title: 'Travel meals', author: 'Natalie', authorId: 'nat', createdAt: '2026-11-09T09:00:00.000Z', revision: 1, objections: {},
  reviewers: [{ accountId: 'nat', name: 'Natalie', role: 'HR' }],
  approvals: { nat: { revision: 1, at: '2026-11-10T09:00:00.000Z', name: 'Natalie' } },
  changes: [{ oldText: 'a', newText: 'b' }], merged: { version: 5, at: '2026-11-10T10:00:00.000Z' },
};

describe('A1 · the version box marks a self-approval', () => {
  it('in force keeps who proposed it, so the box can mark the proposer signing off', () => {
    const f = inForce([solo]);
    expect(selfApproved(f, f.approvals[0])).toBe(true);
  });
  it('someone else signing is not marked', () => {
    const f = inForce([{ ...solo, reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }], approvals: { lim: { revision: 1, at: '2026-11-10T09:00:00.000Z', name: 'Lim Wei' } } }]);
    expect(selfApproved(f, f.approvals[0])).toBe(false);
  });
});
