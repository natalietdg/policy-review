// Round 10 · outcome lens, item 3: the board opens on where the viewer stands, by role, before any queue.
import { describe, expect, it } from 'vitest';
import { approve, newProposal, sentBy, statusLine } from '../src/proposals.js';

const today = '2026-11-20'; // a Friday
const reviewers = [{ name: 'Lim Wei', accountId: 'lim', role: 'Legal' }, { name: 'Dana Ong', accountId: 'dana', role: 'HR' }];

describe('status line by role', () => {
  it('a reader sees how many policies to read and the soonest due day', () => {
    expect(statusLine({ toRead: [{ title: 'Travel', dueDate: '2026-11-27' }], waiting: [], mine: [], today })).toEqual(['You have 1 policy to read, due 27 Nov']);
    expect(statusLine({ toRead: [{ title: 'Travel', dueDate: '2026-12-01' }, { title: 'Leave', dueDate: '2026-11-24' }], waiting: [], mine: [], today })).toEqual(['You have 2 policies to read, due Tue']);
    expect(statusLine({ toRead: [{ title: 'Travel', dueDate: '2026-11-20' }], waiting: [], mine: [], today })).toEqual(['You have 1 policy to read, due today']);
    expect(statusLine({ toRead: [{ title: 'Travel', dueDate: '2026-11-03' }], waiting: [], mine: [], today })).toEqual(['You have 1 policy to read, overdue since 3 Nov']);
    expect(statusLine({ toRead: [{ title: 'Travel', dueDate: null }], waiting: [], mine: [], today })).toEqual(['You have 1 policy to read']);
  });
  it('an approver sees how many wait on them and the oldest wait', () => {
    expect(statusLine({ toRead: [], waiting: [{ days: 3 }, { days: 1 }], mine: [], today })).toEqual(['2 waiting on you, oldest 3 days']);
    expect(statusLine({ toRead: [], waiting: [{ days: 0 }], mine: [], today })).toEqual(['1 waiting on you, since today']);
  });
  it('an owner sees when their change goes live and what it still needs', () => {
    const p = newProposal({ id: 'p1', pageId: '1', baseVersion: 7, title: 'Fee', author: 'Priya', authorId: 'priya', changes: [{ oldText: 'a', newText: 'b' }], reviewers, effectiveDate: '2026-12-01', at: '2026-11-18T09:00:00.000Z' });
    const one = sentBy([{ pageId: '1', title: 'Fees', proposals: [approve(p, reviewers[0], 't')] }], 'priya');
    expect(statusLine({ toRead: [], waiting: [], mine: one, today })).toEqual(['Live on 1 Dec, 1 approval to go']);
    const scheduled = { ...approve(approve(p, reviewers[0], 't'), reviewers[1], 't'), scheduled: { at: '2026-12-01' } };
    expect(statusLine({ toRead: [], waiting: [], mine: sentBy([{ pageId: '1', title: 'Fees', proposals: [scheduled] }], 'priya'), today })).toEqual(['Live on 1 Dec']);
    const undated = { ...p, effectiveDate: null };
    expect(statusLine({ toRead: [], waiting: [], mine: sentBy([{ pageId: '1', title: 'Fees', proposals: [undated, { ...scheduled, id: 'p2' }] }], 'priya'), today })).toEqual(['Live on 1 Dec · 1 more of yours']);
  });
  it('says each role a person holds, reader first, and nothing waits when nothing does', () => {
    expect(statusLine({ toRead: [{ title: 'T', dueDate: '2026-11-27' }], waiting: [{ days: 3 }], mine: [], today })).toEqual(['You have 1 policy to read, due 27 Nov', '1 waiting on you, oldest 3 days']);
    expect(statusLine({ toRead: [], waiting: [], mine: [], today })).toEqual(['Nothing waits on you']);
  });
});
