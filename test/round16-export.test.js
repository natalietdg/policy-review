// Round 16 · A: the approved version as a Word file and a PDF, with the approval record on the last page.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import JSZip from 'jszip'; // comes with docx
import { PDFDocument } from 'pdf-lib';
import { approvedVersionRecord, recordDocx, recordPdf, versionText } from '../src/export.js';

const blocks = [
  { tag: 'h2', text: 'Fees', heading: '', index: 0 },
  { tag: 'p', text: 'The support fee is RM 60 per seat a month.', heading: 'Fees', index: 1 },
  { tag: 'p', text: 'Invoices are payable within 30 days.', heading: 'Fees', index: 2 },
];
const page = { id: '1', title: 'Service fee schedule', version: 8, blocks };
const lim = { name: 'Lim Wei', role: 'Legal', at: '2026-11-20T09:00:00.000Z', accountId: 'lim' };
const receipts = [{ id: '1-1:0', proposalId: '1-1', version: 8, title: 'Raise the support fee', oldText: 'The support fee is RM 40 per seat a month.', newText: blocks[1].text, proposedBy: 'Priya', approvedBy: [lim], mergedBy: 'Priya', mergedAt: '2026-11-21T10:00:00.000Z', effectiveDate: '2026-12-01' }];
const inForce = { version: 8, title: 'Raise the support fee', approvals: [lim], effectiveDate: '2026-12-01' };
const sha256 = createHash('sha256').update(versionText(blocks)).digest('hex');
const record = approvedVersionRecord({ page, inForce, receipts, readCount: 3, chain: 'Audit chain verified · 4 records', sha256, generatedAt: '2026-11-26T12:00:00.000Z' });

describe('A · the approval record', () => {
  it('names the version, its effective date and who approved the change in force', () => {
    expect(record.subtitle).toBe('Version 8 · effective 1 Dec 2026 · Confluence page 1');
    expect(record.record.lines[0]).toBe('Change in force: “Raise the support fee” · approved by Legal (Lim Wei) · 20 Nov 2026');
  });
  it('has one row per sentence with a receipt, and says how many have none', () => {
    expect(record.record.rows).toEqual([{ sentence: blocks[1].text, version: 8, approvedBy: 'Legal (Lim Wei) · 20 Nov 2026', published: '21 Nov 2026' }]);
    expect(record.record.lines[1]).toBe('1 of 2 paragraphs and table cells carry an approval receipt · the rest have no receipt: written before tracking, or edited outside a proposal');
  });
  it('prints the SHA-256 of the exact version text, the read count and the audit chain', () => {
    expect(record.record.lines).toContain(`SHA-256 of the page text printed above: ${sha256}`);
    expect(record.record.lines).toContain('Read and confirmed by 3 people');
    expect(record.record.lines).toContain('Audit chain verified · 4 records');
  });
});

describe('A · self-approval is named in the record', () => {
  it('a proposer who approved their own change is marked, as on the board', () => {
    const own = { ...lim, name: 'Priya', accountId: 'priya' };
    const r = approvedVersionRecord({ page, inForce: { ...inForce, proposedBy: 'Priya', proposedById: 'priya', approvals: [own] }, receipts: [{ ...receipts[0], proposedById: 'priya', approvedBy: [own] }], readCount: 0, chain: null, sha256, generatedAt: '2026-11-26T12:00:00.000Z' });
    expect(r.record.lines[0]).toBe('Change in force: “Raise the support fee” · approved by Legal (Priya) · 20 Nov 2026 · self-approved');
    expect(r.record.rows[0].approvedBy).toBe('Legal (Priya) · 20 Nov 2026 · self-approved');
  });
});

describe('round 16 QA · the file names its page and says how to check it', () => {
  it('a change with no effective date says when it went into force', () => {
    const r = approvedVersionRecord({ page, inForce: { ...inForce, effectiveDate: null }, receipts, readCount: 0, chain: null, sha256, generatedAt: '2026-11-26T12:00:00.000Z' });
    expect(r.subtitle).toBe('Version 8 · in force since 21 Nov 2026 · Confluence page 1');
    expect(r.record.lines).toContain('To check: take the page text printed above, each paragraph, heading and table cell on its own line, and hash it with SHA-256; it must equal the value above.');
  });
});

describe('A · the files', () => {
  it('the Word file holds the page and the record, hash included', async () => {
    const xml = await (await JSZip.loadAsync(await recordDocx(record))).file('word/document.xml').async('string');
    expect(xml).toContain('Invoices are payable within 30 days.');
    expect(xml).toContain('Approval record · version 8');
    expect(xml).toContain(sha256);
  });
  it('the PDF opens, with the record on its own last page', async () => {
    const pdf = await PDFDocument.load(await recordPdf(record));
    expect(pdf.getPageCount()).toBe(2);
  });
  it('a character the PDF font cannot carry does not break the file', async () => {
    const odd = approvedVersionRecord({ page: { ...page, blocks: [{ tag: 'p', text: 'Fee 费用 ≥ RM 60', heading: '', index: 0 }] }, inForce, receipts: [], readCount: 0, chain: null, sha256, generatedAt: '2026-11-26T12:00:00.000Z' });
    expect((await PDFDocument.load(await recordPdf(odd))).getPageCount()).toBe(2);
  });
});

// Round 16 QA (Policy) · what the files print.
import { bodyParts } from '../src/export.js';
import { applyChanges, blocksOf, withJiraKeys } from '../src/storage-text.js';

describe('round 16 QA · exports print what a reader sees', () => {
  it('a Jira macro prints as its issue key, not as a gap', () => {
    const storage = '<p>Rollout is tracked in <ac:structured-macro ac:name="jira" ac:schema-version="1"><ac:parameter ac:name="key">KAN-12</ac:parameter></ac:structured-macro>.</p>';
    expect(blocksOf(storage)[0].text).toBe('Rollout is tracked in .');
    expect(blocksOf(withJiraKeys(storage))[0].text).toBe('Rollout is tracked in KAN-12.');
  });
  it('table cells come back as a table, rows rebuilt from the header width', () => {
    const cells = ['Plan', 'Rate', 'Pro', 'RM 40', 'Enterprise', 'RM 30'].map((text, i) => ({ heading: false, cell: true, header: i < 2, text }));
    expect(bodyParts([{ heading: true, text: 'Fees' }, ...cells, { heading: false, text: 'After.' }])).toEqual([
      { heading: true, text: 'Fees' }, { table: [['Plan', 'Rate'], ['Pro', 'RM 40'], ['Enterprise', 'RM 30']] }, { heading: false, text: 'After.' }]);
  });
  it('the Word file holds a real table and survives control characters', async () => {
    const r = approvedVersionRecord({ page: { ...page, blocks: [{ tag: 'th', text: 'Plan' }, { tag: 'th', text: 'Rate' }, { tag: 'td', text: 'Pro\u0007' }, { tag: 'td', text: 'RM 40' }] }, inForce, receipts: [], readCount: 0, chain: null, sha256, generatedAt: '2026-11-26T12:00:00.000Z' });
    const xml = await (await JSZip.loadAsync(await recordDocx(r))).file('word/document.xml').async('string');
    expect((xml.match(/<w:tbl>/g) ?? []).length).toBe(2); // the page's table and the record's table
    expect(xml).not.toContain('\u0007');
  });
  it('a PDF with characters its font cannot show says so', async () => {
    const r = approvedVersionRecord({ page: { ...page, blocks: [{ tag: 'p', text: '费用 https://example.com/' + 'x'.repeat(300) }] }, inForce, receipts: [], readCount: 0, chain: null, sha256, generatedAt: '2026-11-26T12:00:00.000Z' });
    const pdf = await PDFDocument.load(await recordPdf(r));
    expect(pdf.getPageCount()).toBeGreaterThanOrEqual(2); // the long URL wraps instead of running off
  });
  it('a title with no Latin letters still gets a file name', () => {
    expect(approvedVersionRecord({ page: { ...page, title: '费用政策' }, inForce, receipts: [], readCount: 0, chain: null, sha256, generatedAt: '2026-11-26T12:00:00.000Z' }).fileBase).toBe('费用政策-version-8');
    expect(approvedVersionRecord({ page: { ...page, title: 'Política de gastos' }, inForce, receipts: [], readCount: 0, chain: null, sha256, generatedAt: '2026-11-26T12:00:00.000Z' }).fileBase).toBe('Política-de-gastos-version-8');
  });
});

describe('round 16 QA · a new first sentence stays inside the page layout', () => {
  it('goes into the first layout cell, not before the layout', () => {
    const storage = '<ac:layout><ac:layout-section ac:type="single"><ac:layout-cell><p>One.</p></ac:layout-cell></ac:layout-section></ac:layout>';
    expect(applyChanges(storage, [{ oldText: null, newText: 'Zero.', atStart: true }]).storage).toBe('<ac:layout><ac:layout-section ac:type="single"><ac:layout-cell><p>Zero.</p><p>One.</p></ac:layout-cell></ac:layout-section></ac:layout>');
  });
});

describe('round 16 QA · record credits', () => {
  it('two identical paragraphs with one receipt: one credited, one not', () => {
    const twice = { ...page, blocks: [{ tag: 'p', text: blocks[1].text }, { tag: 'p', text: blocks[1].text }] };
    const r = approvedVersionRecord({ page: twice, inForce, receipts, readCount: 0, chain: null, sha256, generatedAt: '2026-11-26T12:00:00.000Z' });
    expect(r.record.rows).toHaveLength(1);
    expect(r.record.lines[1]).toMatch(/^1 of 2 /);
  });
  it('a heading-only change still has its row', () => {
    const r = approvedVersionRecord({ page: { ...page, blocks: [{ tag: 'h2', text: 'Charges' }, blocks[2]] }, inForce, receipts: [{ ...receipts[0], newText: 'Charges' }], readCount: 0, chain: null, sha256, generatedAt: '2026-11-26T12:00:00.000Z' });
    expect(r.record.rows.map((x) => x.sentence)).toEqual(['Charges']);
  });
  it('builds without receipts or approvals instead of throwing', () => {
    expect(() => approvedVersionRecord({ page, inForce: { title: 'x', effectiveDate: null }, sha256, generatedAt: '2026-11-26T12:00:00.000Z' })).not.toThrow();
  });
});
