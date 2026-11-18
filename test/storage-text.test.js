import { describe, expect, it } from 'vitest';
import { applyChanges, blocksOf, diffBlocks } from '../src/storage-text.js';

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

describe('decode on real page markup', () => {
  it('reads a status macro as its title only, never its colour', () => {
    expect(blocksOf('<p><ac:structured-macro ac:name="status"><ac:parameter ac:name="colour">Yellow</ac:parameter><ac:parameter ac:name="title">in progress</ac:parameter></ac:structured-macro></p>')[0].text).toBe('in progress');
  });
  it('drops editor placeholders, which are not on the published page', () => {
    expect(blocksOf('<p><ac:placeholder>Add a timeline link here</ac:placeholder></p><p>Real text</p>').map((b) => b.text)).toEqual(['Real text']);
  });
  it('keeps a space where a tag separated two words', () => {
    expect(blocksOf('<p><strong>Milestones and deadlines</strong><em>Milestone</em></p>')[0].text).toBe('Milestones and deadlines Milestone');
  });
  it('reads the same text from a draft that serialises the same macro with its parameters in another order', () => {
    const a = blocksOf('<p><ac:structured-macro ac:name="status"><ac:parameter ac:name="colour">Green</ac:parameter><ac:parameter ac:name="title">complete</ac:parameter></ac:structured-macro></p>');
    const b = blocksOf('<p><ac:structured-macro ac:name="status"><ac:parameter ac:name="title">complete</ac:parameter><ac:parameter ac:name="colour">Green</ac:parameter></ac:structured-macro></p>');
    expect(diffBlocks(a, b)).toEqual([]);
  });
});

describe('tables', () => {
  const table = '<table><tbody><tr><th><p>Item</p></th><th><p>Limit</p></th></tr><tr><td><p>Meals</p></td><td><p>RM 40</p></td></tr></tbody></table>';
  it('reads each cell once, as one block', () => {
    expect(blocksOf(table).map((b) => b.text)).toEqual(['Item', 'Limit', 'Meals', 'RM 40']);
  });
  it('replaces a cell and keeps the paragraph inside it', () => {
    const { storage, conflicts } = applyChanges(table, [{ oldText: 'RM 40', newText: 'RM 60' }]);
    expect(conflicts).toEqual([]);
    expect(storage).toContain('<td><p>RM 60</p></td>');
    expect(storage).not.toContain('RM 40');
  });
  it('diffs a cell edit as one change', () => {
    expect(diffBlocks(blocksOf(table), blocksOf(table.replace('RM 40', 'RM 60')))).toEqual([{ oldText: 'RM 40', newText: 'RM 60' }]);
  });
});

import { issueKeysOn } from '../src/storage-text.js';
describe('issueKeysOn', () => {
  it('reads Jira macro keys once each, ignoring plain text keys', () => {
    const page = '<p>See KAN-1 in text.</p><ac:structured-macro ac:name="jira" ac:schema-version="1"><ac:parameter ac:name="server">Jira</ac:parameter><ac:parameter ac:name="key">KAN-9</ac:parameter></ac:structured-macro><ac:structured-macro ac:name="jira"><ac:parameter ac:name="key">KAN-9</ac:parameter></ac:structured-macro><ac:structured-macro ac:name="jira"><ac:parameter ac:name="key">PAY-431</ac:parameter></ac:structured-macro>';
    expect(issueKeysOn(page)).toEqual(['KAN-9', 'PAY-431']);
  });
});

describe('publishing keeps inline markup', () => {
  it('replaces only the changed words inside a paragraph with a link and a bold word', () => {
    const page = '<p>The <strong>allowance</strong> is RM 40 per day, claimed in <a href="https://exp.example/tool">the expenses tool</a>.</p>';
    expect(blocksOf(page)[0].text).toBe('The allowance is RM 40 per day, claimed in the expenses tool .');
    const { storage, conflicts } = applyChanges(page, [{ oldText: 'The allowance is RM 40 per day, claimed in the expenses tool .', newText: 'The allowance is RM 60 per day, claimed in the expenses tool .' }]);
    expect(conflicts).toEqual([]);
    expect(storage).toBe('<p>The <strong>allowance</strong> is RM 60 per day, claimed in <a href="https://exp.example/tool">the expenses tool</a>.</p>');
  });
  it('keeps an inline macro and entities when the words around them change', () => {
    const page = '<p>See <ac:structured-macro ac:name="jira"><ac:parameter ac:name="key">PAY-1</ac:parameter></ac:structured-macro> &amp; claim within 30 days.</p>';
    const text = blocksOf(page)[0].text;
    const { storage } = applyChanges(page, [{ oldText: text, newText: text.replace('30', '10') }]);
    expect(storage).toBe(page.replace('30', '10'));
  });
  it('keeps tags inside a rewritten run and removes a deleted paragraph', () => {
    const page = '<p>Pay <strong>within</strong> five days.</p><p>Gone.</p>';
    const { storage } = applyChanges(page, [{ oldText: 'Pay within five days.', newText: 'Pay by Friday.' }, { oldText: 'Gone.', newText: '' }]);
    expect(storage).toBe('<p>Pay <strong></strong>by Friday.</p>');
    expect(blocksOf(storage).map((b) => b.text)).toEqual(['Pay by Friday.']);
  });
});

describe('identical paragraphs', () => {
  const page = '<h2>Gold</h2><p>RM 50 per month.</p><h2>Silver</h2><p>RM 50 per month.</p>';
  it('a draft edit to the second copy records which one, and publishing changes that one only', () => {
    const changes = diffBlocks(blocksOf(page), blocksOf(page.replace(/RM 50 per month\.<\/p>$/, 'RM 40 per month.</p>')));
    expect(changes).toEqual([{ oldText: 'RM 50 per month.', newText: 'RM 40 per month.', occurrence: 1 }]);
    expect(applyChanges(page, changes).storage).toBe('<h2>Gold</h2><p>RM 50 per month.</p><h2>Silver</h2><p>RM 40 per month.</p>');
  });
  it('a change that does not say which copy is refused, not guessed', () => {
    const { conflicts, storage } = applyChanges(page, [{ oldText: 'RM 50 per month.', newText: 'RM 40 per month.' }]);
    expect(conflicts[0].reason).toBe('ambiguous');
    expect(storage).toBe(page);
  });
});
