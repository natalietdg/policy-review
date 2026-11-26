// The approved version as a file: the page's sentences, then a last page that says who approved each one and when.
import { Document, HeadingLevel, Packer, PageBreak, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { blame, selfApproved } from './proposals.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso) => { if (!iso) return ''; const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
// `made` is the receipt or change the signoff belongs to, so a proposer approving their own change is named as such.
const signer = (a, made) => `${a.role || 'Approver'} (${a.name}${a.for ? ` for ${a.for}` : ''}) · ${day(a.at)}${a.via === 'slack' ? ' · from Slack' : ''}${selfApproved(made, a) ? ' · self-approved' : ''}`;

const isHeading = (b) => /^h[1-6]$/.test(b.tag);

// The text the wording hash covers: every block of the version, one per line, in page order.
export const versionText = (blocks) => blocks.map((b) => b.text).join('\n');

// Everything both files print, decided once. `sha256` is the hex SHA-256 of versionText(page.blocks).
export function approvedVersionRecord({ page, inForce, receipts, readCount, chain, sha256, generatedAt }) {
  const published = receipts.filter((r) => r.version === page.version).map((r) => r.mergedAt).sort().at(-1) ?? null;
  const body = page.blocks.filter((b) => !isHeading(b));
  const rows = body.flatMap((b) => {
    const r = blame(receipts, b.text);
    return r ? [{ sentence: b.text, version: r.version, approvedBy: r.approvedBy.map((a) => signer(a, r)).join('; ') || 'nobody on record', published: day(r.mergedAt) }] : [];
  });
  return {
    fileBase: `${page.title.replace(/[^\w]+/g, '-')}-version-${page.version}`,
    title: page.title,
    // A change with no effective date applied when it was published: say that date, not "on publish".
    subtitle: `Version ${page.version} · ${inForce?.effectiveDate ? `effective ${day(inForce.effectiveDate)}` : published ? `in force since ${day(published)}` : 'in force'} · Confluence page ${page.id}`,
    blocks: page.blocks.map((b) => ({ heading: isHeading(b), text: b.text })),
    record: {
      heading: `Approval record · version ${page.version}`,
      lines: [
        inForce ? `Change in force: “${inForce.title}” · approved by ${inForce.approvals.map((a) => signer(a, inForce)).join(', ') || 'nobody on record'}` : 'No approved change on record for this version.',
        `${rows.length} of ${body.length} sentences carry an approval receipt${rows.length < body.length ? ' · the rest have no receipt: written before tracking, or edited outside a proposal' : ''}`,
        `Read and confirmed by ${readCount} ${readCount === 1 ? 'person' : 'people'}`,
        ...(chain ? [chain] : []),
        `Wording SHA-256: ${sha256}`,
        `To check: hash the text of version ${page.version} of Confluence page ${page.id}, one block per line; it must equal the value above.`,
        `Generated ${day(generatedAt)} by Policy Approvals for Confluence`,
      ],
      rows,
    },
  };
}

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
        ...record.blocks.map((b) => new Paragraph(b.heading ? { heading: HeadingLevel.HEADING_2, children: [new TextRun(b.text)] } : { children: [new TextRun(b.text)] })),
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
const winAnsi = (font, text) => [...text].map((ch) => { try { font.encodeText(ch); return ch; } catch { return '?'; } }).join('');
export async function recordPdf(record) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const [W, H, M] = [595, 842, 56]; // A4 in points, 56pt margins
  let page = pdf.addPage([W, H]);
  let y = H - M;
  const write = (raw, { font = regular, size = 11, gap = 4 } = {}) => {
    const words = winAnsi(font, raw).split(' ');
    let line = '';
    const flush = () => { if (y < M + size) { page = pdf.addPage([W, H]); y = H - M; } page.drawText(line, { x: M, y: y - size, size, font, color: rgb(0.1, 0.1, 0.1) }); y -= size + gap; line = ''; };
    for (const w of words) { const next = line ? `${line} ${w}` : w; if (font.widthOfTextAtSize(next, size) > W - 2 * M && line) { flush(); line = w; } else line = next; }
    if (line) flush();
  };
  write(record.title, { font: bold, size: 20, gap: 6 });
  write(record.subtitle, { size: 10, gap: 14 });
  for (const b of record.blocks) write(b.text, b.heading ? { font: bold, size: 13, gap: 8 } : { gap: 8 });
  page = pdf.addPage([W, H]); y = H - M;
  write(record.record.heading, { font: bold, size: 16, gap: 10 });
  for (const l of record.record.lines) write(l, { size: 10 });
  y -= 8;
  for (const r of record.record.rows) {
    write(r.sentence, { font: bold, size: 10, gap: 2 });
    write(`Version ${r.version} · ${r.approvedBy} · published ${r.published}`, { size: 9, gap: 10 });
  }
  return pdf.save();
}
