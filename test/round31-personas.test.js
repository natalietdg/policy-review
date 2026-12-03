// Round 31 personas: a Mandarin page gets sentence receipts, and regional currencies reach the money line.
import { describe, expect, it } from 'vitest';
import { diffTokens, moneyChanges, receiptOnPage, titleAmountMismatch } from '../src/proposals.js';

describe('M2: a Chinese sentence inside an approved paragraph', () => {
  it('finds its receipt, with no space after 。', () => {
    const zh = '每位员工每日餐费上限为60令吉。超过上限需要部门主管批准。';
    expect(receiptOnPage([{ newText: zh, version: 3 }], [zh], '超过上限需要部门主管批准。').receipt?.version).toBe(3);
  });
  it('still refuses half a Chinese sentence', () => {
    const zh = '每位员工每日餐费上限为60令吉。超过上限需要部门主管批准。';
    expect(receiptOnPage([{ newText: zh, version: 3 }], [zh], '超过上限').receipt).toBeNull();
  });
});

describe('M3: the money line in the region’s currencies', () => {
  const moved = (from, to) => moneyChanges([{ oldText: `The allowance is ${from} a day.`, newText: `The allowance is ${to} a day.` }]);
  it.each([['Rp 50.000', 'Rp 75.000'], ['₱500', '₱750'], ['100.000 ₫', '150.000 ₫'], ['100元', '150元'], ['₹500', '₹750'], ['40 ringgit', '60 ringgit']])('%s → %s', (from, to) => {
    expect(moved(from, to)).toEqual([{ from, to, pct: 50 }]);
  });
  it('keeps the ones that already worked, without a trailing full stop', () => {
    expect(moved('RM 40', 'RM 60.')).toEqual([{ from: 'RM 40', to: 'RM 60', pct: 50 }]);
  });
  it('a title naming a rupiah amount no sentence carries is flagged', () => {
    expect(titleAmountMismatch({ title: 'Raise meal allowance to Rp 75.000', changes: [{ oldText: 'a', newText: 'b' }] })).toEqual(['Rp 75.000']);
  });
});

describe('L2: the board’s diff on a Chinese sentence', () => {
  it('marks the number, not the whole sentence', () => {
    expect(diffTokens('餐费上限为100元。')).toEqual(['餐', '费', '上', '限', '为', '100', '元', '。']);
  });
  it('still splits a spaced sentence on spaces', () => {
    expect(diffTokens('RM 40 a day')).toEqual(['RM', ' ', '40', ' ', 'a', ' ', 'day']);
  });
});
