// The approved version as a file: the page's sentences, then a last page that says who approved each one and when.
import { Document, HeadingLevel, Packer, PageBreak, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { carriedOverLine, outsideWho, selfApproved } from './proposals.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso) => { if (!iso) return ''; const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
// `made` is the receipt or change the signoff belongs to, so a proposer approving their own change is named as such.
const signer = (a, made) => `${a.role || 'Approver'} (${a.name}${a.for ? ` for ${a.for}` : ''}) · ${day(a.at)}${a.via === 'slack' ? ' · from Slack' : ''}${selfApproved(made, a) ? ' · self-approved' : ''}`;

const isHeading = (b) => /^h[1-6]$/.test(b.tag);
const isCell = (b) => b.tag === 'td' || b.tag === 'th';
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g; // Word refuses these in its XML
const clean = (text) => text.replace(CONTROL, '');

// The text the wording hash covers: every block of the version, one per line, in page order.
export const versionText = (blocks) => blocks.map((b) => b.text).join('\n');

// Everything both files print, decided once. `sha256` is the hex SHA-256 of versionText(shown): the printed lines.
// `shown`: the same blocks read with Jira issue keys kept (the page's macros), printed instead of `page.blocks` when they line up.
// `dayOf`: a stored time as a calendar day; the browser passes the viewer's local day.
/** @param {{ page: any, inForce: any, receipts: any[], readCount: number, chain: string | null, sha256: string, generatedAt: string, shown?: any[] | null, dayOf?: (iso: string) => string }} args */
export function approvedVersionRecord({ page, inForce, receipts = [], readCount = 0, chain = null, sha256, generatedAt, shown = null, dayOf }) {
  const printed = shown && shown.length === page.blocks.length ? shown : page.blocks;
  const published = receipts.filter((r) => r.version === page.version).map((r) => r.mergedAt).sort().at(-1) ?? null;
  const body = page.blocks.filter((b) => !isHeading(b));
  // One receipt credits one block: two identical paragraphs with one receipt show one approved and one without.
  // Headings count too when a change renamed them, so a heading-only change still has its row.
  const used = new Set();
  const rows = page.blocks.flatMap((b) => {
    const r = receipts.filter((x) => x.newText === b.text && !used.has(x.id)).sort((a, z) => z.version - a.version)[0];
    if (!r) return [];
    used.add(r.id);
    const outside = (r.external ?? []).map((x) => `${outsideWho(x)} · outside, one-time link from ${x.sentBy} · ${day(x.at)}`);
    if (r.carriedOver) return [{ sentence: clean(b.text), version: r.version, approvedBy: carriedOverLine(r, dayOf), published: '', carried: true }]; // approved elsewhere: never a Policy receipt
    return [{ sentence: clean(b.text), version: r.version, approvedBy: [...(r.approvedBy ?? []).map((a) => signer(a, r)), ...outside].join('; ') || 'nobody on record', published: day(r.mergedAt) }];
  });
  const inBody = (r) => body.some((b) => clean(b.text) === r.sentence);
  const bodyRows = rows.filter((r) => !r.carried && inBody(r)).length;
  const carriedRows = rows.filter((r) => r.carried && inBody(r)).length;
  const carried = receipts.find((r) => r.carriedOver && r.version <= page.version);
  return {
    fileBase: `${page.title.normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || `page-${page.id}`}-version-${page.version}`,
    title: page.title,
    // A change with no effective date applied when it was published: say that date, not "on publish".
    // A carried-over version was approved elsewhere: name that date and app, never the day it was recorded here.
    subtitle: `Version ${page.version} · ${inForce?.effectiveDate ? `effective ${day(inForce.effectiveDate)}` : !inForce && carried?.version === page.version ? `approved ${day(carried.carriedOver.approvedOn)} in ${carried.carriedOver.from} · carried over` : published ? `in force since ${day(published)}` : 'in force'} · Confluence page ${page.id}`,
    blocks: printed.map((b) => ({ heading: isHeading(b), cell: isCell(b), header: b.tag === 'th', text: clean(b.text) })),
    record: {
      heading: `Approval record · version ${page.version}`,
      lines: [
        inForce ? `Change in force: “${inForce.title}” · approved by ${(inForce.approvals ?? []).map((a) => signer(a, inForce)).join(', ') || 'nobody on record'}` : carried ? carriedOverLine(carried, dayOf) : 'No approved change on record for this version.',
        ...(carriedRows ? [`${carriedRows} of ${body.length} carried over from ${carried.carriedOver.from}, approved there, not in Policy`] : []),
        ...(bodyRows || !carriedRows ? [`${bodyRows} of ${body.length} paragraphs and table cells carry an approval receipt${bodyRows + carriedRows < body.length ? ' · the rest have no receipt: written before tracking, or edited outside a proposal' : ''}`] : []), // all carried: "0 of N" would read as nothing approved
        `Read and confirmed by ${readCount} ${readCount === 1 ? 'person' : 'people'}`,
        ...(chain ? [chain] : []),
        `SHA-256 of the page text printed above: ${sha256}`,
        `To check: take the page text printed above, each paragraph, heading and table cell on its own line, and hash it with SHA-256; it must equal the value above.`,
        `Generated ${day(generatedAt)} by Policy Approvals for Confluence`,
      ],
      rows,
    },
  };
}

// Consecutive table cells become one table again. Columns = the header cells it starts with (else 2); a page's cells
// arrive row by row, so chunking by that width rebuilds the rows.
export function bodyParts(blocks) {
  const parts = [];
  for (let i = 0; i < blocks.length;) {
    if (!blocks[i].cell) { parts.push(blocks[i]); i += 1; continue; }
    let j = i; while (j < blocks.length && blocks[j].cell) j += 1;
    const cells = blocks.slice(i, j);
    const headers = cells.findIndex((c) => !c.header);
    const width = headers > 0 ? headers : 2;
    const rows = []; for (let k = 0; k < cells.length; k += width) rows.push(cells.slice(k, k + width).map((c) => c.text));
    parts.push({ table: rows });
    i = j;
  }
  return parts;
}
const cellTable = (rows) => new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: rows.map((r, n) => new TableRow({ children: r.map((t) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: t, bold: n === 0, size: 20 })] })] })) })) });

// Word file: the page, a page break, then the record with one table row per sentence.
export async function recordDocx(record) {
  const cell = (text, bold = false) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text, bold, size: 18 })] })] });
  const table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: ['Sentence', 'Version', 'Approved by', 'Published'].map((h) => cell(h, true)) }),
      ...record.record.rows.map((r) => new TableRow({ children: [cell(r.sentence), cell(String(r.version)), cell(r.approvedBy), cell(r.published)] })),
    ],
  });
  const doc = new Document({
    sections: [{
      children: [
        new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(record.title)] }),
        new Paragraph({ children: [new TextRun({ text: record.subtitle, italics: true })] }),
        ...bodyParts(record.blocks).map((part) => (part.table ? cellTable(part.table) : new Paragraph(part.heading ? { heading: HeadingLevel.HEADING_2, children: [new TextRun(part.text)] } : { children: [new TextRun(part.text)] }))),
        new Paragraph({ children: [new PageBreak()] }),
        new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(record.record.heading)] }),
        ...record.record.lines.map((l) => new Paragraph({ children: [new TextRun({ text: l, size: 20 })] })),
        table,
      ],
    }],
  });
  return new Uint8Array(await (await Packer.toBlob(doc)).arrayBuffer());
}

// PDF: the standard fonts only carry WinAnsi, so any other character prints as "?" rather than failing the file.
let missingGlyphs = false;
const winAnsi = (font, text) => [...text].map((ch) => { try { font.encodeText(ch); return ch; } catch { missingGlyphs = true; return '?'; } }).join('');
export async function recordPdf(record) {
  missingGlyphs = false;
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const [W, H, M] = [595, 842, 56]; // A4 in points, 56pt margins
  let page = pdf.addPage([W, H]);
  let y = H - M;
  const write = (raw, { font = regular, size = 11, gap = 4 } = {}) => {
    // A word wider than the line (a long URL) is cut into pieces that fit.
    const fit = (w) => { const out = []; let piece = ''; for (const ch of w) { if (font.widthOfTextAtSize(piece + ch, size) > W - 2 * M && piece) { out.push(piece); piece = ch; } else piece += ch; } return [...out, piece]; };
    const words = winAnsi(font, raw).split(' ').flatMap(fit);
    let line = '';
    const flush = () => { if (y < M + size) { page = pdf.addPage([W, H]); y = H - M; } page.drawText(line, { x: M, y: y - size, size, font, color: rgb(0.1, 0.1, 0.1) }); y -= size + gap; line = ''; };
    for (const w of words) { const next = line ? `${line} ${w}` : w; if (font.widthOfTextAtSize(next, size) > W - 2 * M && line) { flush(); line = w; } else line = next; }
    if (line) flush();
  };
  write(record.title, { font: bold, size: 20, gap: 6 });
  write(record.subtitle, { size: 10, gap: 14 });
  for (const part of bodyParts(record.blocks)) {
    if (part.table) part.table.forEach((r, n) => write(r.join('  ·  '), { font: n === 0 ? bold : regular, size: 10, gap: 4 }));
    else write(part.text, part.heading ? { font: bold, size: 13, gap: 8 } : { gap: 8 });
  }
  page = pdf.addPage([W, H]); y = H - M;
  write(record.record.heading, { font: bold, size: 16, gap: 10 });
  for (const l of record.record.lines) write(l, { size: 10 });
  y -= 8;
  for (const r of record.record.rows) {
    write(r.sentence, { font: bold, size: 10, gap: 2 });
    write(`Version ${r.version} · ${r.approvedBy} · published ${r.published}`, { size: 9, gap: 10 });
  }
  if (missingGlyphs) { y -= 8; write('Some characters cannot be shown in this PDF and print as "?". The Word file has the exact text, and the SHA-256 above covers the exact text.', { size: 9 }); }
  return pdf.save();
}
