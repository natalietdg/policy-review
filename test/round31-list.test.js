// Round 31: a bullet added in the editor publishes as a bullet.
import { describe, expect, it } from 'vitest';
import { applyChanges, blocksOf, diffBlocks } from '../src/storage-text.js';
describe('I: an added bullet', () => {
  it('is written as a list item, inside the list', () => {
    const page = '<p>Claims need:</p><ul><li>a receipt</li><li>a project code</li></ul><p>End.</p>';
    const draft = '<p>Claims need:</p><ul><li>a receipt</li><li>a project code</li><li>a manager sign-off</li></ul><p>End.</p>';
    const changes = diffBlocks(blocksOf(page), blocksOf(draft));
    const { storage, conflicts } = applyChanges(page, changes);
    expect(conflicts).toEqual([]);
    expect(storage).toBe(draft);
  });
  it('an added table row stays a row', () => {
    const page = '<table><tbody><tr><td><p>Meals</p></td><td><p>RM 50</p></td></tr></tbody></table>';
    const draft = '<table><tbody><tr><td><p>Meals</p></td><td><p>RM 50</p></td></tr><tr><td><p>Taxi</p></td><td><p>RM 80</p></td></tr></tbody></table>';
    const { storage } = applyChanges(page, diffBlocks(blocksOf(page), blocksOf(draft)));
    expect(storage).not.toMatch(/<\/td><p>/);
  });
});
