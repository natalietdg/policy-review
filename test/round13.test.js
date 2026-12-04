// Round 13 · live findings on the development site, 2026-11-22. Each test failed before its fix.
import { describe, expect, it } from 'vitest';
import { sentBy, statusLine } from '../src/proposals.js';

const today = '2026-11-22';
// The live Expense policy change: titled for RM 60, its sentences reworded to hours.
const stale = {
  id: '294942-6', pageId: '294942', title: 'Raise the meal allowance to RM 60', author: 'Natalie', authorId: 'nat', revision: 2,
  createdAt: '2026-11-14T03:44:00.000Z', revisedAt: '2026-11-21T02:00:00.000Z', approvals: {}, objections: {},
  reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }],
  changes: [{ oldText: 'Staff may claim meals while travelling for work.', newText: 'Staff may claim meals while travelling for work of more than four hours.' }],
};
const coherent = { ...stale, id: '294942-1', title: 'Meals only on trips over four hours', createdAt: '2026-11-01T00:00:00.000Z', revisedAt: undefined };
const mine = (proposals) => sentBy([{ pageId: '294942', title: 'Expense policy', proposals }], 'nat');

describe('item 3 · a stale title is the proposer\'s action on the status line', () => {
  it('names the amount and asks for a retitle', () => {
    expect(statusLine({ mine: mine([stale]), today })).toEqual(['“Raise the meal allowance to RM 60” names RM 60 but no changed sentence does, retitle it']);
  });
  it('wins over an older change of theirs that is only waiting', () => {
    expect(statusLine({ mine: mine([coherent, stale]), today })).toEqual(['“Raise the meal allowance to RM 60” names RM 60 but no changed sentence does, retitle it · 1 more of yours']);
  });
  it('a coherent title keeps the usual line', () => {
    expect(statusLine({ mine: mine([coherent]), today })).toEqual(['“Meals only on trips over four hours” needs Legal']);
  });
  it('a scheduled change is not asked to retitle, since it can no longer be reworded', () => {
    expect(statusLine({ mine: mine([{ ...stale, scheduled: { at: '2026-12-01' } }]), today })).toEqual(['“Raise the meal allowance to RM 60” live on 1 Dec 2026']);
  });
  it('a merged or withdrawn change is not flagged', () => {
    expect(statusLine({ mine: mine([{ ...stale, withdrawn: { at: 't' } }]), today })).toEqual(['Nothing waits on you']);
  });
});
