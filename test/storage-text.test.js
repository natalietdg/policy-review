import { describe, expect, it } from 'vitest';
import { blocksOf, diffBlocks } from '../src/storage-text.js';

const page = '<h2>Meals</h2><p>Staff may claim meals.</p><p>The allowance is RM 40 per day.</p><h2>Receipts</h2><p>Claims go in the tool.</p>';

describe('diffBlocks', () => {
  it('finds nothing when the draft equals the page', () => {
    expect(diffBlocks(blocksOf(page), blocksOf(page))).toEqual([]);
  });
  it('reads an edited sentence as one replacement of the exact old text', () => {
    const draft = page.replace('RM 40', 'RM 60');
    expect(diffBlocks(blocksOf(page), blocksOf(draft))).toEqual([{ oldText: 'The allowance is RM 40 per day.', newText: 'The allowance is RM 60 per day.' }]);
  });
  it('places an added sentence after the block it follows', () => {
    const draft = page.replace('</p><h2>Receipts</h2>', '</p><p>Breakfast is not claimable.</p><h2>Receipts</h2>');
    expect(diffBlocks(blocksOf(page), blocksOf(draft))).toEqual([{ oldText: null, newText: 'Breakfast is not claimable.', after: 'The allowance is RM 40 per day.' }]);
  });
  it('reads a deleted sentence as a removal', () => {
    const draft = page.replace('<p>Claims go in the tool.</p>', '');
    expect(diffBlocks(blocksOf(page), blocksOf(draft))).toEqual([{ oldText: 'Claims go in the tool.', newText: '' }]);
  });
});
