// The quarterly evidence pack, built on the server from what the app stored, so it can be saved as a Confluence page
// on a schedule. The board's "Download evidence pack" stays the full register; this is the quarter's events per page.
import { createHash } from 'node:crypto';
import { encode } from './storage-text.js';
import { AUDIT_RECORD_LINE, changeEvents, selfApproved } from './proposals.js';

export const PACK_HEAD = ['type', 'page', 'version', 'proposal', 'title', 'detail', 'person', 'at', 'state', 'control'];

// The quarter that ended most recently before `now`, as calendar dates (UTC).
export function previousQuarter(now) {
  const d = new Date(now);
  let year = d.getUTCFullYear();
  let q = Math.floor(d.getUTCMonth() / 3); // the current quarter, 0-based; the previous one is q - 1
  if (q === 0) { q = 4; year -= 1; }
  const startMonth = (q - 1) * 3;
  const pad = (n) => String(n).padStart(2, '0');
  const lastDay = new Date(Date.UTC(year, startMonth + 3, 0)).getUTCDate();
  return { label: `Q${q} ${year}`, from: `${year}-${pad(startMonth + 1)}-01`, to: `${year}-${pad(startMonth + 3)}-${pad(lastDay)}` };
}

// This quarter from its first day to today, for a pack saved on demand before the quarter ends.
export function quarterSoFar(now) {
  const d = new Date(now);
  const year = d.getUTCFullYear();
  const startMonth = Math.floor(d.getUTCMonth() / 3) * 3;
  const day = now.slice(0, 10);
  const short = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return { label: `Q${startMonth / 3 + 1} ${year} to ${short}`, from: `${year}-${String(startMonth + 1).padStart(2, '0')}-01`, to: day };
}

const signer = (a, self = false) => `${a.name}${a.for ? ` for ${a.for}` : ''}${a.role ? ` (${a.role})` : ''}${self ? ' · self-approved' : ''}${a.via === 'slack' ? ' · from Slack' : ''}${a.signature ? ` · signed with ${a.signature.method}: ${a.signature.intent}` : ''}`;
// Every event on one page, one row each: [type, page, version, proposal, title, detail, person, at, state].
function pageRows({ title, receipts = [], proposals = [], snapshots = [], audienceLog = [], outside = [] }) {
  const rows = [];
  // A carry-over is one row for the version, dated when it was recorded, so it lands in the pack of the quarter it entered Policy.
  const carried = receipts.find((r) => r.carriedOver);
  if (carried) { const c = carried.carriedOver; rows.push(['carried over', title, String(carried.version), '', carried.title, `version ${carried.version} as approved in ${c.from} on ${c.approvedOn}${c.link ? ` · ${c.link}` : ''} · SHA-256 of the page's storage XML when recorded: ${c.storageSha}`, `approved by ${carried.approvedBy.map((a) => signer(a)).join('; ')}; recorded by ${c.recordedBy} · ${c.recordedById}`, c.recordedAt, 'carried over · not approved in Policy']); }
  for (const r of receipts.filter((x) => !x.carriedOver)) rows.push(['receipt', title, String(r.version), r.proposalId, r.title ?? '', `${r.newText}${r.oldText ? ` · replaces: ${r.oldText}` : ''}${r.reverts ? ` · reverts version ${r.reverts.version} “${r.reverts.title}”` : ''}`, `proposed by ${r.proposedBy} · approved by ${(r.approvedBy ?? []).map((a) => signer(a, selfApproved(r, a))).join('; ') || 'nobody'}`, r.mergedAt, `published · effective ${r.effectiveDate ?? `${String(r.mergedAt ?? '').slice(0, 10)} (on publish)`}`]);
  for (const p of proposals) {
    for (const [id, a] of Object.entries(p.approvals ?? {})) rows.push(['approval', title, String(p.merged?.version ?? ''), p.id, p.title, `wording ${a.revision}${a.revision !== p.revision ? ' (earlier)' : ''}`, `${signer({ ...a, role: p.reviewers.find((r) => r.accountId === id)?.role }, (a.byId ?? id) === p.authorId)} · ${a.byId ?? id}`, a.at, p.merged ? 'published' : 'approved']);
    // Proposed, reworded, every objection ever raised, the schedule and outside approvals: kept through a reword.
    for (const e of changeEvents(p)) rows.push([e.type, title, '', p.id, p.title, e.type === 'objection' ? `${e.detail} · wording ${e.revision}` : e.detail, e.type === 'objection' ? `${e.by} (${e.role || 'approver'}) · ${e.byId}` : e.byId ? `${e.by} · ${e.byId}` : e.by, e.at, e.type === 'objection' ? `objected · ${e.state}` : e.state || e.type]);
    if (p.withdrawn) rows.push(['withdrawn', title, '', p.id, p.title, p.withdrawn.reason ?? '', `${p.withdrawn.by} · ${p.withdrawn.byId}`, p.withdrawn.at, 'withdrawn']);
    for (const r of p.reminders ?? []) rows.push(['reminder', title, '', p.id, p.title, `waiting ${r.days} days${r.commentId ? ` · page comment ${r.commentId}` : ''}`, `to ${r.to}`, r.at, 'reminded']);
    for (const c of p.cancelled ?? []) rows.push(['publish cancelled', title, '', p.id, p.title, `was to publish ${c.was}${c.reason ? ` · ${c.reason}` : ''}`, `${c.by} · ${c.byId}`, c.at, 'cancelled']);
  }
  // Must read as of each due date: the frozen verdict per person, dated by the due date.
  for (const s of snapshots) for (const x of s.people) rows.push(['must read at due date', title, String(s.version), '', '', `due ${s.dueDate}`, `${x.name} · ${x.accountId}`, s.dueDate, x.state]);
  for (const s of snapshots.filter((x) => AUDIT_RECORD_LINE[x.auditRecord])) rows.push(['must read result', title, String(s.version), '', '', `due ${s.dueDate} · ${AUDIT_RECORD_LINE[s.auditRecord]}`, '', s.dueDate, s.auditRecord]);
  for (const e of audienceLog) rows.push(['must read changed', title, '', '', '', [e.added?.length ? `added ${e.added.join(', ')}` : '', e.removed?.length ? `removed ${e.removed.join(', ')}` : '', e.dueDate ? `due date ${e.dueDate}` : ''].filter(Boolean).join(' · '), `${e.by} · ${e.byId}`, e.at, '']);
  for (const o of outside) rows.push(['outside', title, String(o.version), '', o.message ?? '', 'published without approval', o.by && o.byId && o.by !== o.byId ? `${o.by} · ${o.byId}` : o.byId ?? '', o.at, 'in history']);
  return rows;
}

const earlierNote = (pages) => { const n = pages.reduce((k, pg) => k + (pg.chain?.earlier ?? 0), 0); return n ? ` · ${n} in the older format` : ''; };
const formulaSafe = (v) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v); // Excel runs a cell starting = + - @ as a formula
const quote = (v) => `"${formulaSafe(String(v ?? '')).replace(/"/g, '""')}"`;
// The pack for one quarter: rows dated inside it, a body in the same CSV shape the board downloads, and a cover line
// carrying the SHA-256 of that body, so a copy taken from the page can be checked against it.
export function evidencePack({ quarter, generatedAt, pages, savedBy = null, restricted = 0 }) {
  const inQuarter = (at) => { const day = String(at ?? '').slice(0, 10); return day >= quarter.from && day <= quarter.to; };
  const rows = pages.flatMap((pg) => pageRows(pg).filter((r) => inQuarter(r[7])).map((r) => [...r, pg.controlId ?? '']));
  const body = [PACK_HEAD, ...rows].map((r) => r.map(quote).join(',')).join('\n');
  const sha = createHash('sha256').update(body, 'utf8').digest('hex');
  const counts = new Map(); for (const r of rows) counts.set(r[0], (counts.get(r[0]) ?? 0) + 1);
  const broken = pages.filter((pg) => pg.chain && !pg.chain.ok);
  const unread = pages.filter((pg) => !pg.chain).length;
  const records = pages.reduce((n, pg) => n + (pg.chain?.count ?? 0), 0);
  const unreadNote = unread ? ` · ${unread} page${unread === 1 ? '' : 's'} not read` : '';
  const chainLine = broken.length ? `chain BROKEN: ${broken.map((pg) => `${pg.title} at record ${pg.chain.brokenAt} of ${pg.chain.count}`).join('; ')}` : records ? `chain verified · ${records} record${records === 1 ? '' : 's'}${earlierNote(pages)}${unreadNote}` : `no chain records yet${unreadNote}`;
  const leftOut = restricted ? ` (${restricted} restricted page${restricted === 1 ? '' : 's'} left out)` : '';
  const cover = `# Evidence pack · ${quarter.label} · ${pages.length} page${pages.length === 1 ? '' : 's'}${leftOut} · period ${quarter.from} to ${quarter.to} · generated ${generatedAt} by ${savedBy ? `${savedBy} via Policy Approvals` : 'Policy Approvals (scheduled)'} · ${rows.length} rows: ${[...counts].map(([t, n]) => `${n} ${t}`).join(', ')} · ${chainLine} · SHA-256 of the rows below: ${sha}`;
  return { rows, body, cover, sha };
}

// The pack as a Confluence page body: the cover line, a table people can read, and the exact CSV the hash covers.
export function packStorage(pack) {
  const cell = (tag, v) => `<${tag}>${encode(String(v ?? ''))}</${tag}>`;
  const table = `<table><tbody><tr>${PACK_HEAD.map((h) => cell('th', h)).join('')}</tr>${pack.rows.map((r) => `<tr>${r.map((v) => cell('td', v)).join('')}</tr>`).join('')}</tbody></table>`;
  return `<p>${encode(pack.cover)}</p>${table}<ac:structured-macro ac:name="code"><ac:plain-text-body><![CDATA[${pack.body.replace(/]]>/g, ']]]]><![CDATA[>')}]]></ac:plain-text-body></ac:structured-macro>`;
}
