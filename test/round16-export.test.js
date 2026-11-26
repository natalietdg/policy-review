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
    expect(record.record.lines[1]).toBe('1 of 2 sentences carry an approval receipt · the rest have no receipt: written before tracking, or edited outside a proposal');
  });
  it('prints the SHA-256 of the exact version text, the read count and the audit chain', () => {
    expect(record.record.lines).toContain(`Wording SHA-256: ${sha256}`);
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
    expect(r.record.lines).toContain('To check: hash the text of version 8 of Confluence page 1, one block per line; it must equal the value above.');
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
