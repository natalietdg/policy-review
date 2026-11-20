// Round 10 · outcome lens, item 3, after the UX review: the board opens on where the viewer stands, by role, before
// any queue, with a noun on every count, a year on every date, and never "live" while approvals are missing.
import { describe, expect, it } from 'vitest';
import { approve, newProposal, object, sentBy, statusLine } from '../src/proposals.js';

const today = '2026-11-20'; // a Friday
const reviewers = [{ name: 'Lim Wei', accountId: 'lim', role: 'Legal' }, { name: 'Dana Ong', accountId: 'dana', role: 'HR' }];
const fee = (over = {}) => ({ ...newProposal({ id: 'p1', pageId: '1', baseVersion: 7, title: 'Fee', author: 'Priya', authorId: 'priya', changes: [{ oldText: 'a', newText: 'b' }], reviewers, effectiveDate: '2026-12-01', at: '2026-11-18T09:00:00.000Z' }), ...over });
const mine = (proposals, me = 'priya') => sentBy([{ pageId: '1', title: 'Fees', proposals }], me);

describe('reader', () => {
  it('one policy says its due day; several say the first due day', () => {
    expect(statusLine({ toRead: [{ title: 'Travel', dueDate: '2026-11-27' }], today })).toEqual(['1 policy to read, due 27 Nov 2026']);
    expect(statusLine({ toRead: [{ title: 'Travel', dueDate: '2026-12-01' }, { title: 'Leave', dueDate: '2026-11-24' }], today })).toEqual(['2 policies to read, first due Tue']);
    expect(statusLine({ toRead: [{ title: 'Travel', dueDate: '2026-11-20' }], today })).toEqual(['1 policy to read, due today']);
    expect(statusLine({ toRead: [{ title: 'Travel', dueDate: '2026-11-03' }], today })).toEqual(['1 policy to read, overdue since 3 Nov 2026']);
    expect(statusLine({ toRead: [{ title: 'Travel', dueDate: null }], today })).toEqual(['1 policy to read']);
  });
});

describe('approver', () => {
  it('counts changes to approve, with the oldest wait', () => {
    expect(statusLine({ waiting: [{ days: 3 }, { days: 1 }], today })).toEqual(['2 changes to approve, oldest 3 days']);
    expect(statusLine({ waiting: [{ days: 0 }], today })).toEqual(['1 change to approve, since today']);
  });
});

describe('owner', () => {
  it('names who a change still needs and its effective date with the year, never "live" before approval', () => {
    expect(statusLine({ mine: mine([approve(fee(), reviewers[0], 't')]), today })).toEqual(['“Fee” needs HR · effective 1 Dec 2026']);
    expect(statusLine({ mine: mine([fee()]), today })).toEqual(['“Fee” needs Legal and HR · effective 1 Dec 2026']);
    expect(statusLine({ mine: mine([fee({ effectiveDate: null })]), today })).toEqual(['“Fee” needs Legal and HR']);
  });
  it('says "Live on" only once it is scheduled', () => {
    const scheduled = { ...approve(approve(fee(), reviewers[0], 't'), reviewers[1], 't'), scheduled: { at: '2026-12-01' } };
    expect(statusLine({ mine: mine([scheduled]), today })).toEqual(['“Fee” live on 1 Dec 2026']);
    expect(statusLine({ mine: mine([fee({ id: 'p0', effectiveDate: null }), { ...scheduled, id: 'p2' }]), today })).toEqual(['“Fee” live on 1 Dec 2026 · 1 more of yours']);
  });
  it('a change the owner must approve themselves says so', () => {
    const solo = fee({ reviewers: [{ name: 'Priya', accountId: 'priya', role: 'Owner' }] });
    expect(statusLine({ mine: mine([solo]), today })).toEqual(['“Fee” needs your approval']);
  });
  it('an objection is the owner\'s move, said once, and never counted as a change to approve', () => {
    const objected = object(fee(), reviewers[0], 'too high', 't');
    expect(statusLine({ mine: mine([objected]), today })).toEqual(['“Fee” has an objection from Legal, your move']);
  });
});

describe('several roles', () => {
  it('reader first, then approver, then owner; nothing waits when nothing does', () => {
    expect(statusLine({ toRead: [{ title: 'T', dueDate: '2026-11-27' }], waiting: [{ days: 3 }], today })).toEqual(['1 policy to read, due 27 Nov 2026', '1 change to approve, oldest 3 days']);
    expect(statusLine({ today })).toEqual(['Nothing waits on you']);
  });
});
