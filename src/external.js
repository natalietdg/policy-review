// Outside approval: someone without a Confluence login (outside counsel, an auditor, a board member) approves the exact
// wording through a one-time link the change's owner sends them. The link is the proof of who it went to; the record
// says so plainly ("through a one-time link Natalie sent to j@firm.com"), never "signature".
import { createHash, randomBytes } from 'node:crypto';
import { outsideWho } from './proposals.js';

export const LINK_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;
export const newToken = () => randomBytes(32).toString('base64url'); // 256 bits; only its hash is stored
export const tokenHash = (token) => createHash('sha256').update(String(token)).digest('hex');
export const wordingHash = (changes) => createHash('sha256').update(changes.map((c) => c.newText ?? '').join('\n'), 'utf8').digest('hex');
export const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

export function newLink({ pageId, proposal, name, email, by, now }) {
  return { pageId, proposalId: proposal.id, revision: proposal.revision, name, email, sentBy: by.displayName, sentById: by.accountId, createdAt: now, expires: new Date(Date.parse(now) + LINK_DAYS * DAY).toISOString() };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };

// Why a link cannot approve right now, in words the outside person can act on; null when it can.
export function linkProblem(link, proposal, now) {
  if (!link) return 'This link is not valid. Ask the person who sent it for a new one.';
  if (link.usedAt) return `This link was already used on ${day(link.usedAt)}.`;
  if (now > link.expires) return `This link expired on ${day(link.expires)}. Ask ${link.sentBy} for a new one.`;
  if (!proposal || proposal.merged || proposal.withdrawn) return 'This change is no longer waiting for approval.';
  if (proposal.revision !== link.revision) return `The wording changed after this link was sent. Ask ${link.sentBy} for a new link; this one never approves different words.`;
  return null;
}

// The stamp written on the change: who, how, when, and the hash of the exact sentences they saw.
export const stampOf = (link, proposal, now) => ({ name: link.name, email: link.email, at: now, revision: link.revision, sha256: wordingHash(proposal.changes), via: 'one-time link', sentBy: link.sentBy });
export const stampLine = (s) => `${outsideWho(s)} approved through a one-time link ${s.sentBy} sent · ${day(s.at)} · wording ${s.sha256.slice(0, 12)}`;

const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// The page the outside person sees: plain HTML, no scripts, no images; works on a phone.
export function approvalPage({ pageTitle, proposal, link, problem, done, action }) {
  const rows = (proposal?.changes ?? []).map((c) => `<li>${c.oldText ? `<p class="was">Was: ${esc(c.oldText)}</p>` : '<p class="was">New sentence</p>'}<p class="now">${c.newText ? esc(c.newText) : '<em>Removed</em>'}</p></li>`).join('');
  const body = problem ? `<p class="note">${esc(problem)}</p>`
    : done ? `<h1>Thank you</h1><p>Your approval of “${esc(proposal.title)}” is recorded with the exact wording you saw.</p><p class="small">${esc(stampLine(done))}</p>`
      : `<p class="small">${esc(link.sentBy)} asks ${esc(link.name)} (${esc(link.email)}) to approve this change to “${esc(pageTitle)}”.</p>
<h1>${esc(proposal.title)}</h1>${proposal.reason ? `<p>Why: ${esc(proposal.reason)}</p>` : ''}<ol>${rows}</ol>
<form method="post" action="${esc(action)}"><label><input type="checkbox" name="confirm" value="yes" required> I have read these sentences and approve this wording.</label><button type="submit">I approve this wording</button></form>
<p class="small">This link works once, until ${day(link.expires)}. Approving records your name, this email address, the time and a fingerprint of these exact words.</p>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Approve a policy change</title>
<style>body{font:16px/1.5 -apple-system,system-ui,sans-serif;max-width:640px;margin:0 auto;padding:24px 16px;color:#172b4d;background:#fff}h1{font-size:22px}ol{padding-left:20px}li{margin:12px 0}.was{color:#5e6c84;margin:0;font-size:14px}.now{margin:2px 0 0;font-weight:600}.small{font-size:13px;color:#5e6c84}.note{padding:12px;border:1px solid #dfe1e6;border-radius:6px}button{display:block;margin-top:12px;padding:10px 16px;font-size:16px;background:#0c66e4;color:#fff;border:0;border-radius:4px}label{display:block;margin-top:16px}</style></head><body>${body}</body></html>`;
}
