// Round 14 · persona walk on the development site, 2026-11-24. Each test failed before its fix.
import { describe, expect, it } from 'vitest';
import { reminderDue } from '../src/proposals.js';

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
