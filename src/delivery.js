// What reaches a person: the first line of every channel post, and the words of the page comment that mentions
// whoever must act. The line answers three questions in order: what changed, what is needed from whom, by when.
import { moneyChanges, reviewState } from './proposals.js';

export const who = (r) => (r.role ? `${r.role} (${r.name})` : r.name); // a reviewer with no role is named instead
export const names = (people) => people.map(who).join(', ');
const people = (n) => (n === 1 ? '1 person' : `${n} people`);

// "RM 40 → RM 60 (+50%) · RM 90 new": the amounts that moved, the same words the board shows; otherwise a count.
export function whatChanged(changes) {
  const money = moneyChanges(changes).map((m) => (m.from ? `${m.from} → ${m.to}${m.pct === null ? '' : ` (${m.pct > 0 ? '+' : ''}${m.pct}%)`}` : `${m.to} new`));
  return money.length ? money.join(' · ') : `${changes.length} sentence${changes.length === 1 ? '' : 's'} changed`;
}

// The money line for one event on a change. `p` is the change as it stands after the event.
export function headline(event, p, { version = null, audience = 0, dueDate = null } = {}) {
  const what = whatChanged(p.changes);
  const { pending, objected } = reviewState(p);
  const when = p.effectiveDate ? `effective ${p.effectiveDate}` : 'goes live once approved and published';
  if (event === 'proposed' || event === 'reworded') return `${what} · needs ${names(pending)} · ${when}`;
  if (event === 'approved') return pending.length ? `${what} · still needs ${names(pending)} · ${when}` : `${what} · approved by everyone · needs ${p.author} to press Publish · ${p.effectiveDate ? `effective ${p.effectiveDate}` : 'goes live on publish'}`;
  if (event === 'objection') return `${what} · objection from ${names(objected)} · needs ${p.author} to reword or answer`;
  if (event === 'scheduled') return `${what} · approved by everyone · nothing needed · goes live ${p.effectiveDate}`;
  if (event === 'published') return `${what} · now version ${version} · ${audience ? `${people(audience)} must read${dueDate ? ` by ${dueDate}` : ''}` : 'nothing needed'}`;
  throw new Error(`unknown event ${event}`);
}

// The people one event needs, once each: the proposer and every approver, in that order.
export const proposerAndApprovers = (p) => [...new Set([p.authorId, ...p.reviewers.map((r) => r.accountId)].filter((id) => id && id !== 'rovo'))];
