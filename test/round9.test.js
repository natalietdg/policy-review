// Round 9: each test names the finding it guards and failed before its fix.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { lockPlan, receiptsFor, approve, cancelSchedule, chainAppend, dueDateResults, effectiveAudience, keepInPeriod, mustReadChange, mustReadSnapshot, mustReadState, newProposal, overdueTone, railWarnings, receiptsCheckText, receiptsPropertyState, review, sentBy, signedCopy, signedSentences, unrecordedVersionLabel, verifyChain, withdraw } from '../src/proposals.js';

const reviewers = [{ name: 'Lim Wei', accountId: 'lim', role: 'Legal' }, { name: 'Dana Ong', accountId: 'dana', role: 'HR' }];
const base = () => newProposal({ id: 'p1', pageId: '1', baseVersion: 7, title: 'Raise the meal allowance', author: 'Priya', authorId: 'priya', changes: [{ oldText: 'The allowance is RM 40 per day.', newText: 'The allowance is RM 60 per day.' }], reviewers, effectiveDate: '2026-12-01', at: '2026-11-10T09:00:00.000Z' });
const sha = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

describe('B3 · receipts warning with an outside version', () => {
  it('shows both the edited receipts and the versions published outside', () => {
    const w = railWarnings({ receiptsCheck: { state: 'mismatch', differing: ['1-2:0'] }, outside: [{ version: 8 }] });
    expect(w.receipts).toEqual(['1-2:0']);
    expect(w.outside).toEqual([{ version: 8 }]);
  });
  it('shows nothing when the copy matches and no version was published outside', () => {
    expect(railWarnings({ receiptsCheck: { state: 'match', differing: [] }, outside: [] })).toEqual({ receipts: null, outside: [] });
    expect(railWarnings({ receiptsCheck: null, outside: [] })).toEqual({ receipts: null, outside: [] });
  });
});

describe('B4 · a page with no receipts on either side', () => {
  it('reads "none", not "match"', () => {
    expect(receiptsPropertyState({ stored: [], ok: true, property: null }).state).toBe('none');
    expect(receiptsCheckText({ state: 'none', differing: [] })).toBe('no receipts yet');
  });
  it('still reads missing when the app has receipts and the page has no copy, unknown on a failed read', () => {
    expect(receiptsPropertyState({ stored: [{ id: 'a' }], ok: true, property: null }).state).toBe('missing');
    expect(receiptsPropertyState({ stored: [], ok: false, property: null }).state).toBe('unknown');
  });
  it('an empty copy on the page with no receipts in the app matches', () => {
    expect(receiptsPropertyState({ stored: [], ok: true, property: { value: { receipts: [] } } }).state).toBe('match');
  });
});

describe('B5 · a failed property read', () => {
  it('says the copy could not be read, never that there is none', () => {
    expect(receiptsCheckText({ state: 'unknown', differing: [] })).toBe('couldn’t read the copy on the page');
    expect(receiptsCheckText({ state: 'missing', differing: [] })).toBe('no copy on the page');
    expect(receiptsCheckText({ state: 'match', differing: [] })).toBe('the copy on the page matches the app record');
    expect(receiptsCheckText({ state: 'mismatch', differing: ['a', 'b'] })).toBe('the copy on the page differs from the app record: a, b');
  });
});

describe('B6 · a version with no receipt between tracked versions', () => {
  it('is edited outside the app once tracking started', () => {
    expect(unrecordedVersionLabel(6, [4, 5, 7])).toBe('edited outside the app, no receipt');
  });
  it('is before tracking below the first receipt, or with no receipts at all', () => {
    expect(unrecordedVersionLabel(2, [4, 5, 7])).toBe('no receipt on record (before tracking)');
    expect(unrecordedVersionLabel(1, [])).toBe('no receipt on record (before tracking)');
  });
});

describe('C7 · overdue tone', () => {
  it('is amber in the first week past the date and red after', () => {
    expect(overdueTone('2026-11-18', '2026-11-19')).toBe('warn');
    expect(overdueTone('2026-11-12', '2026-11-19')).toBe('warn');
    expect(overdueTone('2026-11-11', '2026-11-19')).toBe('error');
  });
  it('is nothing on or before the date, or with no date', () => {
    expect(overdueTone('2026-11-19', '2026-11-19')).toBeNull();
    expect(overdueTone(null, '2026-11-19')).toBeNull();
    expect(overdueTone('2026-02-30', '2026-11-19')).toBeNull();
  });
});

describe('C9 · withdraw and cancel keep a reason', () => {
  it('withdraw keeps the reason on the record', () => {
    expect(withdraw(base(), { at: 't', by: 'Priya', byId: 'priya', reason: 'Budget moved to Q2' }).withdrawn).toEqual({ at: 't', by: 'Priya', byId: 'priya', reason: 'Budget moved to Q2' });
  });
  it('cancel appends a reason to the cancelled list and keeps the approvals', () => {
    const p = { ...approve(base(), reviewers[0], 't'), scheduled: { at: '2026-12-01', by: 'Priya', byId: 'priya' } };
    const next = cancelSchedule(p, { at: 'u', by: 'Lim Wei', byId: 'lim', reason: 'Legal wants a January date' });
    expect(next.scheduled).toBeNull();
    expect(next.cancelled).toEqual([{ at: 'u', by: 'Lim Wei', byId: 'lim', was: '2026-12-01', reason: 'Legal wants a January date' }]);
    expect(next.approvals.lim).toBeDefined();
  });
  it('refuses an empty reason', () => {
    expect(() => cancelSchedule({ ...base(), scheduled: { at: 'x' } }, { at: 'u', by: 'a', byId: 'a', reason: '  ' })).toThrow('Say why');
    expect(() => withdraw(base(), { at: 't', by: 'a', byId: 'a', reason: '' })).toThrow('Say why');
  });
});

describe('C10 · Must read per reader', () => {
  const today = '2026-11-19';
  it('says on time, late, not read and overdue', () => {
    expect(mustReadState({ version: 7, at: '2026-10-02T09:00:00Z' }, 7, '2026-10-15', today)).toBe('read on time');
    expect(mustReadState({ version: 7, at: '2026-10-20T09:00:00Z' }, 7, '2026-10-15', today)).toBe('read late');
    expect(mustReadState({ version: 6, at: '2026-08-20T09:00:00Z' }, 7, '2026-12-01', today)).toBe('not read');
    expect(mustReadState(undefined, 7, '2026-11-01', today)).toBe('not read · overdue');
    expect(mustReadState({ version: 7, at: '2026-10-20T09:00:00Z' }, 7, null, today)).toBe('read');
  });
  it('names the latest change to the list after it was first set', () => {
    const log = [{ at: '2026-10-05T09:00:00Z', by: 'Dana', added: ['Lim', 'Sam'], removed: [] }, { at: '2026-10-10T09:00:00Z', by: 'Dana', added: [], removed: [], dueDate: '2027-05-01' }, { at: '2026-10-20T09:00:00Z', by: 'Dana', added: [], removed: ['Farah'] }];
    expect(mustReadChange(log)).toEqual({ at: '2026-10-20T09:00:00Z', by: 'Dana', added: [], removed: ['Farah'] });
  });
  it('is null when the list was only set once, or never', () => {
    expect(mustReadChange([{ at: 't', by: 'D', added: ['Lim'], removed: [] }, { at: 'u', by: 'D', added: [], removed: [], dueDate: 'x' }])).toBeNull();
    expect(mustReadChange([])).toBeNull();
    expect(mustReadChange(undefined)).toBeNull();
  });
});

describe('C11 · the signed copy names the wording version', () => {
  it('says Version, not Revision', () => {
    const p = { ...approve(base(), reviewers[0], 't'), revision: 2, history: [{ revision: 1, changes: base().changes, at: 't' }] };
    const text = signedCopy({ pageTitle: 'P', proposal: p, accountId: 'lim' });
    expect(text).toContain('Version: 1 of the wording (current is 2)');
    expect(text).not.toContain('Revision:');
  });
});

describe('D12 · dated packs', () => {
  it('leave out undated rows, including page versions with no receipt', () => {
    const range = { from: '2026-07-01', to: '2026-09-30' };
    expect(keepInPeriod({ type: 'page version', at: '' }, range, '2026-11-19')).toBe(false);
    expect(keepInPeriod({ type: 'page version', at: '2026-09-30T09:00:00Z' }, range, '2026-11-19')).toBe(true);
    expect(keepInPeriod({ type: 'version', at: '' }, range, '2026-11-19')).toBe(true);
    expect(keepInPeriod({ type: 'must read', at: '' }, range, '2026-11-19')).toBe(false);
    expect(keepInPeriod({ type: 'must read', at: '' }, { from: '2026-11-01', to: '' }, '2026-11-19')).toBe(true);
  });
  it('keep everything with no range', () => {
    expect(keepInPeriod({ type: 'page version', at: '' }, { from: '', to: '' }, '2026-11-19')).toBe(true);
  });
});

describe('D13 · Remind on the proposer’s own rows', () => {
  it('a row waiting on approvers can be reminded and carries when it last was', () => {
    const p = { ...base(), remindedAt: '2026-11-18T09:00:00Z' };
    const [row] = sentBy([{ pageId: '1', title: 'Expenses', proposals: [p] }], 'priya');
    expect(row.remindable).toBe(true);
    expect(row.remindedAt).toBe('2026-11-18T09:00:00Z');
  });
  it('a scheduled or fully approved row cannot', () => {
    const done = reviewers.reduce((q, r) => approve(q, r, 't'), base());
    const sched = { ...done, scheduled: { at: '2026-12-01' } };
    const rows = sentBy([{ pageId: '1', title: 'E', proposals: [{ ...done, id: 'a' }, { ...sched, id: 'b' }] }], 'priya');
    expect(rows.map((r) => r.remindable)).toEqual([false, false]);
  });
});

describe('E16 · signing code on the record', () => {
  const signed = () => approve(review(base(), reviewers[0], 0, { verdict: 'ok' }, 't'), reviewers[0], 't', null, { method: 'signing code', intent: 'I approve this wording as Legal' });
  it('the approval keeps the method and the intent line', () => {
    expect(signed().approvals.lim.signature).toEqual({ method: 'signing code', intent: 'I approve this wording as Legal' });
  });
  it('the hashed text and the copy carry both', () => {
    expect(signedSentences(signed(), 'lim')).toBe('The allowance is RM 60 per day.\nSigned with signing code: I approve this wording as Legal');
    const copy = signedCopy({ pageTitle: 'P', proposal: signed(), accountId: 'lim', sha256: 'abc' });
    expect(copy).toContain('Signed: with signing code · “I approve this wording as Legal”');
    expect(copy).toContain('SHA-256 of the sentences signed and the intent line');
  });
  it('an approval with no signing code hashes only the sentences and says so', () => {
    const p = approve(base(), reviewers[0], 't');
    expect(signedSentences(p, 'lim')).toBe('The allowance is RM 60 per day.');
    expect(signedCopy({ pageTitle: 'P', proposal: p, accountId: 'lim' })).toContain('Signed: no signing code');
  });
  it('the receipt written at publish records the method and the intent line', () => {
    const both = approve(review(signed(), reviewers[1], 0, { verdict: 'ok' }, 't'), reviewers[1], 't');
    const [r2] = receiptsFor(both, { version: 8, at: 'm', by: 'Priya', byId: 'priya' });
    expect(r2.approvedBy[0]).toMatchObject({ name: 'Lim Wei', signature: { method: 'signing code', intent: 'I approve this wording as Legal' } });
    expect(r2.approvedBy[1].signature).toBeUndefined();
  });
  it('a signature without an intent line is not recorded', () => {
    const p = approve(base(), reviewers[0], 't', null, { method: 'signing code' });
    expect(p.approvals.lim.signature).toBeUndefined();
  });
});

describe('E18 · Must read results at each due date', () => {
  it('summarises each snapshot: on time, and who was late or did not read', () => {
    const snap = { dueDate: '2026-10-15', version: 7, takenAt: 't', people: [{ name: 'Lim', state: 'read on time' }, { name: 'Sam', state: 'not read' }, { name: 'Dana', state: 'not read' }] };
    expect(dueDateResults([{ pageId: '1', pageTitle: 'Fees', snapshot: snap }])).toEqual([{ pageId: '1', pageTitle: 'Fees', dueDate: '2026-10-15', version: 7, total: 3, onTime: 1, notRead: ['Sam', 'Dana'], notReadCount: 2, groups: [] }]);
  });
  it('orders newest due date first and survives no snapshots', () => {
    const s = (d) => ({ pageId: '1', pageTitle: 'F', snapshot: { dueDate: d, version: 1, people: [] } });
    expect(dueDateResults([s('2026-01-01'), s('2026-06-01')]).map((r) => r.dueDate)).toEqual(['2026-06-01', '2026-01-01']);
    expect(dueDateResults([])).toEqual([]);
    expect(dueDateResults(undefined)).toEqual([]);
  });
});

describe('E20b · audit hash chain', () => {
  const build = async (entries) => { let chain = []; for (const e of entries) chain = await chainAppend(chain, e, sha); return chain; };
  it('verifies an intact chain and counts its records', async () => {
    const chain = await build([{ type: 'approval', at: 't1' }, { type: 'receipt', at: 't2' }, { type: 'withdrawn', at: 't3' }]);
    expect(await verifyChain(chain, sha)).toEqual({ ok: true, count: 3, brokenAt: null, earlier: 0 });
    expect(chain[1].prev).toBe(chain[0].hash);
    expect(chain[0].n).toBe(1);
  });
  it('detects an edited record, a removed record and a reordered record', async () => {
    const chain = await build([{ type: 'a', at: '1' }, { type: 'b', at: '2' }, { type: 'c', at: '3' }]);
    const edited = chain.map((r, i) => (i === 1 ? { ...r, entry: { ...r.entry, type: 'x' } } : r));
    expect(await verifyChain(edited, sha)).toEqual({ ok: false, count: 3, brokenAt: 2, earlier: 0 });
    expect((await verifyChain([chain[0], chain[2]], sha)).brokenAt).toBe(2);
    expect((await verifyChain([chain[1], chain[0], chain[2]], sha)).brokenAt).toBe(1);
  });
  it('an empty chain verifies with zero records', async () => {
    expect(await verifyChain([], sha)).toEqual({ ok: true, count: 0, brokenAt: null, earlier: 0 });
    expect(await verifyChain(undefined, sha)).toEqual({ ok: true, count: 0, brokenAt: null, earlier: 0 });
  });
});

describe('E20c · Must read against a group', () => {
  it('joins named people and group members once each, a person named and in a group counted once', () => {
    const out = effectiveAudience([{ accountId: 'lim', name: 'Lim' }], [{ id: 'g', name: 'Sales', members: [{ accountId: 'lim', name: 'Lim' }, { accountId: 'mei', name: 'Mei' }] }]);
    expect(out.map((p) => p.accountId)).toEqual(['lim', 'mei']);
    expect(out[1].via).toBe('Sales');
  });
  it('a group whose members could not be read adds nobody', () => {
    expect(effectiveAudience([], [{ id: 'g', name: 'Sales', members: null }])).toEqual([]);
    expect(effectiveAudience(undefined, undefined)).toEqual([]);
  });
  it('the due-date snapshot keeps each group and its membership on that day', () => {
    const snap = mustReadSnapshot({ audience: [{ accountId: 'mei', name: 'Mei' }], acks: {}, version: 3, dueDate: '2026-10-15', takenAt: 't', groups: [{ id: 'g', name: 'Sales', members: [{ accountId: 'mei', name: 'Mei' }] }] });
    expect(snap.groups).toEqual([{ id: 'g', name: 'Sales', members: ['mei'], read: true }]);
  });
  it('a group that failed to read is kept in the snapshot as not read, never as empty', () => {
    const snap = mustReadSnapshot({ audience: [], acks: {}, version: 3, dueDate: 'd', takenAt: 't', groups: [{ id: 'g', name: 'Sales', members: null }] });
    expect(snap.groups).toEqual([{ id: 'g', name: 'Sales', members: [], read: false }]);
  });
});

describe('E19 · lock the page while a change is under review', () => {
  const open = base(); const merged = { ...base(), id: 'm', merged: { version: 8 } }; const held = { ...base(), id: 'h', held: true };
  it('locks when an open change exists, keeping the app and the proposer able to edit, and records who it added', () => {
    expect(lockPlan({ on: true, proposals: [open, merged], lock: null, appId: 'app', before: ['boss'] })).toEqual({ action: 'lock', users: ['app', 'priya'], added: ['app', 'priya'] });
  });
  it('a person already in the edit restriction is kept and not recorded as added', () => {
    expect(lockPlan({ on: true, proposals: [open], lock: null, appId: 'app', before: ['priya'] }).added).toEqual(['app']);
  });
  it('unlocks only the users it added once nothing is under review, or the setting is off', () => {
    const lock = { added: ['app', 'priya'] };
    expect(lockPlan({ on: true, proposals: [merged, held], lock, appId: 'app', before: [] })).toEqual({ action: 'unlock', remove: ['app', 'priya'] });
    expect(lockPlan({ on: false, proposals: [open], lock, appId: 'app', before: [] })).toEqual({ action: 'unlock', remove: ['app', 'priya'] });
  });
  it('does nothing when the state already matches, or with no app account to keep', () => {
    expect(lockPlan({ on: true, proposals: [open], lock: { added: ['app'] }, appId: 'app', before: [] })).toEqual({ action: 'none' });
    expect(lockPlan({ on: false, proposals: [], lock: null, appId: 'app', before: [] })).toEqual({ action: 'none' });
    expect(lockPlan({ on: true, proposals: [open], lock: null, appId: null, before: [] })).toEqual({ action: 'none' });
  });
});
