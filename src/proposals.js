// A proposal is a pull request for a page people are bound by: exact sentence changes, reviewers, approvals bound to a revision,
// and one merge that writes the page, the receipt and the effective date. Pure functions; the Forge side only stores.
import { applyChanges } from './storage-text.js';

export const newProposal = ({ id, pageId, baseVersion, title, author, authorId, changes, reviewers, effectiveDate, reason, notify = [], held = false, at }) => ({
  id, pageId, baseVersion, title, author, authorId, reason: reason ?? '',
  changes, // [{ oldText, newText, after? }]
  reviewers, // [{ name, accountId, role }]
  notify, // [{ type: 'issue', key } | { type: 'user', accountId, name }]: told at each step, never asked to approve
  effectiveDate: effectiveDate ?? null,
  revision: 1,
  approvals: {}, // accountId -> { name, revision, at }
  objections: {}, // accountId -> { name, role, reason, at, revision }: a reviewer's no, which holds the merge until withdrawn
  pastObjections: [], // [{ accountId, name, role, reason, at, revision, ended: 'reworded'|'withdrawn'|'approved', endedAt }]
  held, // true for AI drafts: never merges until a person edits or approves it
  verdicts: {}, // accountId -> { revision, sentences: { [changeIndex]: { verdict: 'ok'|'no'|'wording'|'ask', reason?, wording?, question?, used?, at } } }
  answers: {}, // changeIndex -> { text, by, byId, at }: the proposer's reply to the question on that sentence
  cancelled: [], // [{ at, by, byId }]: each time a scheduled publish was cancelled, so the register keeps it
  history: [], // [{ revision, changes, at }]: the wording of each earlier revision, so an old approval can show what it signed
  createdAt: at,
  clashes: [], // [{ proposalId, title, sentence }]: other live proposals that change the same sentence
  scheduled: null, // { at: effective date, since: when it was scheduled, by, byId }: approved to merge, written on that date by the app
  merged: null, // { version, at, by, byId }
  withdrawn: null, // { at, by, byId }: the proposer took it back; it stays in the list, closed
});

// The proposer takes it back. Nothing else changes, so the record shows what was asked and who dropped it.
// A withdrawal and a cancelled publish each carry one line of why: the register and the pack quote it.
const reasonOf = (reason) => { const r = String(reason ?? '').trim(); if (!r) throw new Error('Say why, in one line.'); return r; };
// A YYYY-MM-DD that names a real calendar day: 2026-02-30 and 2026-1-5 are refused.
export const isCalendarDate = (day) => {
  if (!/^\d{4}-\d\d-\d\d$/.test(String(day ?? ''))) return false;
  const at = Date.parse(`${day}T00:00:00Z`);
  return !Number.isNaN(at) && new Date(at).toISOString().slice(0, 10) === day;
};
export const withdraw = (proposal, { at, by, byId, reason }) => ({ ...proposal, scheduled: null, withdrawn: { at, by, byId, reason: reasonOf(reason) } });
// Cancel a scheduled publish: the approvals stand, the cancel and its reason are kept.
export const cancelSchedule = (proposal, { at, by, byId, reason }) => ({ ...proposal, scheduled: null, cancelled: [...(proposal.cancelled ?? []), { at, by, byId, was: proposal.scheduled?.at ?? null, reason: reasonOf(reason) }] });
export const isOpen = (proposal) => !proposal.merged && !proposal.withdrawn;

// Editing the wording makes a new revision. Approvals stay on the record, pinned to the revision they were given for,
// so the rail can say "approved revision 1, not this one"; objections were about the old wording and are cleared.
// A reword may also restate the title and reason; the ones it replaced stay in the history entry.
// A cleared objection moves to pastObjections, and a stopped publish to cancelled, so the register still lists both.
export function revise(proposal, changes, at, { title = proposal.title, reason = proposal.reason } = {}) {
  const revision = proposal.revision + 1;
  const history = [...(proposal.history ?? []), { revision: proposal.revision, changes: proposal.changes, title: proposal.title, reason: proposal.reason ?? '', at: proposal.revisedAt ?? proposal.createdAt }];
  const pastObjections = [...(proposal.pastObjections ?? []), ...Object.entries(proposal.objections ?? {}).map(([id, o]) => endedObjection(proposal, id, o, 'reworded', at))];
  const { cancelled } = clearStopped(proposal, { at, by: proposal.author, byId: proposal.authorId }, 'reworded');
  return { ...proposal, title, reason, changes, revision, history, objections: {}, pastObjections, scheduled: null, cancelled: cancelled ?? [], held: false, revisedAt: at, verdicts: creditUsedWordings(proposal, changes, carryVerdicts(proposal, changes, revision), at) };
}
// A stopped publish set aside (reworded, published by hand, scheduled again) moves to cancelled, so the register keeps it.
export const clearStopped = (proposal, { at, by, byId }, how) => (proposal.scheduled?.error
  ? { ...proposal, scheduled: null, cancelled: [...(proposal.cancelled ?? []), { at, by, byId, was: proposal.scheduled.at, reason: `publish stopped: ${proposal.scheduled.error} · ${how}` }] }
  : proposal);
const endedObjection = (proposal, accountId, o, ended, endedAt) => ({ accountId, name: o.name, role: o.role ?? '', reason: o.reason, at: o.at, revision: o.revision ?? proposal.revision, ended, endedAt });
// A suggested wording taken verbatim is that reviewer's tick: the sentence now reads exactly what they asked for.
function creditUsedWordings(proposal, changes, verdicts, at) {
  const out = { ...verdicts };
  for (const [accountId, v] of Object.entries(proposal.verdicts ?? {})) {
    if (v.revision !== proposal.revision) continue;
    for (const [i, verdict] of Object.entries(v.sentences)) {
      const c = changes[Number(i)];
      if (verdict.verdict !== 'wording' || !c || c.newText !== verdict.wording || c.oldText !== proposal.changes[Number(i)]?.oldText) continue;
      const mine = out[accountId] ?? { revision: verdicts[accountId]?.revision ?? proposal.revision + 1, sentences: {} };
      out[accountId] = { ...mine, sentences: { ...mine.sentences, [i]: { verdict: 'ok', used: true, ...(verdict.question ? { question: verdict.question } : {}), at } } };
    }
  }
  return out;
}
// The sentences as they read at one revision; null when that wording was not kept (changes made before history existed).
export const wordingAt = (proposal, revision) => (revision === proposal.revision ? proposal.changes : ((proposal.history ?? []).find((h) => h.revision === revision)?.changes ?? null));
// Whole days since it was first sent: the report's Days and its late mark.
export const sentDays = (proposal, now) => Math.floor((Date.parse(now) - Date.parse(proposal.createdAt)) / 86400000);
// Late approvers are chased on the report's clock (days since first sent), then once a week after each reminder.
const REMIND_AFTER_DAYS = 7;
export const reminderDue = (proposal, now) => isOpen(proposal) && !proposal.held && !proposal.scheduled && reviewState(proposal).pending.length > 0
  && sentDays(proposal, now) >= REMIND_AFTER_DAYS && (!proposal.remindedAt || sentDays({ createdAt: proposal.remindedAt }, now) >= REMIND_AFTER_DAYS);

// ---- Per-sentence review. One reviewable part is one entry in `changes`; a verdict is the record, never "seen".
const sentenceKey = (c) => `${c.oldText ?? ''}\u0000${c.newText ?? ''}`;

// On a reword, a verdict on a sentence that reads the same carries to its new index; changed sentences start over.
// A question stays on its sentence through a reword of that sentence: it was asked about the rule, not the wording.
export function carryVerdicts(proposal, changes, revision) {
  const indexOf = new Map(changes.map((c, i) => [sentenceKey(c), i]));
  const out = {};
  // An approval with no ticks on record (an older Slack press) carries as every sentence ticked.
  for (const accountId of new Set([...Object.keys(proposal.verdicts ?? {}), ...Object.keys(proposal.approvals ?? {})])) {
    const sentences = {};
    for (const [i, verdict] of Object.entries(verdictsAt(proposal, accountId))) {
      const was = proposal.changes[Number(i)] ?? {};
      const j = indexOf.get(sentenceKey(was));
      if (j !== undefined) sentences[j] = verdict;
      else if (verdict.verdict === 'ask' && changes[Number(i)]?.oldText === was.oldText) sentences[i] = verdict;
    }
    if (Object.keys(sentences).length) out[accountId] = { revision, sentences };
  }
  return out;
}
// The proposer's reply to the question on one sentence. The question stays; the row reads "answered".
export function answer(proposal, index, text, { by, byId }, at) {
  if (index < 0 || index >= proposal.changes.length) throw new Error('no such sentence');
  if (!text) throw new Error('Type the answer first.');
  return { ...proposal, answers: { ...(proposal.answers ?? {}), [index]: { text, by, byId, at } } };
}
// Every question on the change: who asked, on which sentence, and the answer when there is one.
export function questions(proposal) {
  const out = [];
  for (const r of proposal.reviewers) {
    const v = proposal.verdicts?.[r.accountId];
    if (!v || v.revision !== proposal.revision) continue;
    for (const [i, s] of Object.entries(v.sentences)) {
      const question = s.verdict === 'ask' ? s.reason : s.question;
      if (!question) continue;
      const a = proposal.answers?.[i];
      out.push({ index: Number(i), by: r, question, answer: a && a.at > s.at ? a : null });
    }
  }
  return out;
}

// A named reviewer, or the person standing in for them. Delegation is per person, not per change: `standing` maps a
// reviewer's account id to { accountId, name, until } and holds for every change until the date. The record stays under
// the reviewer's name.
// A delegation runs to the end of its last day where the person who set it is: their offset is stored with it, so
// server, panel and the waiting report agree. `now` is an instant (ms or ISO); a bare date reads as that UTC midnight.
export const clampTz = (minutes) => Math.min(720, Math.max(-840, Number(minutes) || 0)); // UTC+14 to UTC-12
export const dateAt = (now, tzOffsetMinutes = 0) => new Date((typeof now === 'number' ? now : Date.parse(now)) - clampTz(tzOffsetMinutes) * 60000).toISOString().slice(0, 10);
export const delegateActive = (d, now = Date.now()) => Boolean(d && d.accountId && (!d.until || d.until >= dateAt(now, d.tzOffsetMinutes)));
export function reviewerFor(proposal, accountId, standing = {}, now = Date.now()) {
  const own = proposal.reviewers.find((r) => r.accountId === accountId);
  if (own) return { reviewer: own, delegate: null };
  const r = proposal.reviewers.find((x) => delegateActive(standing[x.accountId], now) && standing[x.accountId].accountId === accountId);
  return r ? { reviewer: r, delegate: standing[r.accountId] } : null;
}
// A space's required approver leaves a change only for someone else on that required list.
const requiredSwap = (proposal, fromId, to) => {
  const required = proposal.required ?? [];
  return required.some((r) => r.accountId === fromId) && !required.some((r) => r.accountId === to.accountId);
};
// One approver swapped for another, same role; what the old one said is dropped, everyone else's record stays.
export function replaceReviewer(proposal, fromId, to) {
  const from = proposal.reviewers.find((r) => r.accountId === fromId);
  if (!from) throw new Error('That person is not an approver on this change.');
  // A "no" is never swapped away: it stands until the person who objected withdraws it.
  if (proposal.objections?.[fromId]) throw new Error(`${from.name} objected. Their objection stands until they withdraw it; reword the change or withdraw it instead.`);
  if (proposal.reviewers.some((r) => r.accountId === to.accountId)) throw new Error(`${to.name} is already an approver.`);
  // The proposer cannot sit in an approver's slot: they could never approve it, and the change could never publish.
  if (to.accountId === proposal.authorId) throw new Error(`${to.name} proposed this change and cannot approve it.`);
  if (requiredSwap(proposal, fromId, to)) throw new Error(`${from.name} is required on every change in this space and stays on it.`);
  const drop = (map) => { const out = { ...(map ?? {}) }; delete out[fromId]; return out; };
  return { ...proposal, reviewers: proposal.reviewers.map((r) => (r.accountId === fromId ? { ...r, accountId: to.accountId, name: to.name } : r)), approvals: drop(proposal.approvals), verdicts: drop(proposal.verdicts), objections: drop(proposal.objections), delegates: drop(proposal.delegates) };
}
// Amounts that moved: each currency figure in a changed sentence against the one in the same place before it.
// A symbol before the figure (RM 40, Rp 50.000, ₱500) or after it (100元, 100.000 ₫, 40 ringgit).
const AMOUNT = /(RMB|RM|SGD|USD|US\$|S\$|IDR|Rp|PHP|₱|VND|INR|₹|THB|฿|CNY|¥|\$|€|£)\s?(\d(?:[\d,.]*\d)?)|(\d(?:[\d,.]*\d)?)\s?(元|₫|ringgit\b)/gi;
// Rupiah and dong write thousands with a dot ("75.000"); everywhere else a comma groups and a dot is the decimal.
const DOT_THOUSANDS = new Set(['IDR', 'RP', 'VND', '₫']);
const figure = (digits, currency) => Number(DOT_THOUSANDS.has(currency.toUpperCase()) ? digits.replace(/\./g, '').replace(/,/g, '.') : digits.replace(/,/g, ''));
const amounts = (text) => [...(text ?? '').matchAll(AMOUNT)].map((m) => {
  const currency = m[1] ?? m[4];
  return { currency, value: figure(m[2] ?? m[3], currency), text: m[0] };
});
export function moneyChanges(changes) {
  const out = [];
  for (const c of changes) {
    const before = amounts(c.oldText), after = amounts(c.newText);
    after.forEach((a, k) => {
      const b = before[k];
      if (b && b.value === a.value && b.currency === a.currency) return;
      out.push({ from: b ? b.text : null, to: a.text, pct: b && b.value ? Math.round(((a.value - b.value) / b.value) * 100) : null });
    });
  }
  return out;
}
// "RM 40 → RM 60 (+50%) · RM 90 new": the amounts that moved, in the words the board shows; '' when none moved.
export const moneyLine = (changes) => moneyChanges(changes).map((m) => (m.from ? `${m.from} → ${m.to}${m.pct === null ? '' : ` (${m.pct > 0 ? '+' : ''}${m.pct}%)`}` : `${m.to} new`)).join(' · ');
// The amounts that moved, otherwise a count of changed sentences.
export function whatChanged(changes) {
  return moneyLine(changes) || `${changes.length} sentence${changes.length === 1 ? '' : 's'} changed`;
}
// Amounts the title names that no changed sentence carries, before or after: a title gone stale after a reword.
export function titleAmountMismatch(proposal) {
  const carried = new Set(proposal.changes.flatMap((c) => [...amounts(c.oldText), ...amounts(c.newText)]).map((a) => `${a.currency}${a.value}`));
  return amounts(proposal.title).filter((a) => !carried.has(`${a.currency}${a.value}`)).map((a) => a.text);
}
// The one amount a report row ranks by: the biggest move of an existing figure; a brand-new figure only when nothing moved.
export function largestMoneyChange(changes) {
  let best = null;
  for (const c of changes) {
    const before = amounts(c.oldText), after = amounts(c.newText);
    after.forEach((a, k) => {
      const b = before[k];
      if (b && b.value === a.value && b.currency === a.currency) return;
      const moved = Boolean(b);
      const delta = moved ? Math.abs(a.value - b.value) : a.value;
      if (!best || (moved && !best.moved) || (moved === best.moved && delta > best.delta)) best = { text: moved ? `${b.text} → ${a.text}` : `${a.text} new`, delta, moved };
    });
  }
  return best ? { text: best.text, delta: best.delta } : null;
}

// 'clear' takes a verdict back. A question asked earlier stays on the sentence when a verdict lands on it.
// An approval stands only while every sentence is ticked, so a verdict changed after approving takes the approval back.
export function review(proposal, reviewer, index, { verdict, reason, wording }, at) {
  if (!['ok', 'no', 'wording', 'ask', 'clear'].includes(verdict)) throw new Error('unknown verdict');
  if (index < 0 || index >= proposal.changes.length) throw new Error('no such sentence');
  const sentences = { ...verdictsAt(proposal, reviewer.accountId) };
  const before = sentences[index];
  if (verdict === 'clear') delete sentences[index];
  else {
    const question = verdict !== 'ask' && before?.verdict === 'ask' ? before.reason : before?.question;
    sentences[index] = { verdict, ...(reason ? { reason } : {}), ...(wording ? { wording } : {}), ...(question ? { question } : {}), at };
  }
  const next = { ...proposal, verdicts: { ...(proposal.verdicts ?? {}), [reviewer.accountId]: { revision: proposal.revision, sentences } } };
  if (next.approvals[reviewer.accountId]?.revision === proposal.revision && !allOk(next, reviewer.accountId)) {
    const approvals = { ...next.approvals }; delete approvals[reviewer.accountId]; next.approvals = approvals;
    next.pastApprovals = retireApproval(proposal, reviewer.accountId, 'unticked', at);
  }
  return next;
}

// One approver's verdicts at this revision. An approval here with no ticks (an older Slack press) counts as every sentence ticked.
export function verdictsAt(proposal, accountId) {
  const mine = proposal.verdicts?.[accountId];
  if (mine && mine.revision === proposal.revision) return mine.sentences;
  const approval = proposal.approvals?.[accountId];
  if (approval?.revision === proposal.revision) return Object.fromEntries(proposal.changes.map((_, i) => [i, { verdict: 'ok', at: approval.at }]));
  return {};
}

// Reviewed, unreviewed and total for one approver; a question is not a verdict, so it does not count.
export function reviewProgress(proposal, accountId) {
  const sentences = verdictsAt(proposal, accountId);
  const entries = Object.values(sentences);
  const counted = entries.filter((v) => v.verdict !== 'ask');
  return {
    total: proposal.changes.length,
    reviewed: counted.length,
    unreviewed: proposal.changes.length - counted.length,
    ok: counted.filter((v) => v.verdict === 'ok').length,
    no: counted.filter((v) => v.verdict === 'no').length,
    wording: counted.filter((v) => v.verdict === 'wording').length,
    asked: entries.filter((v) => v.verdict === 'ask' || v.question).length,
    sentences,
  };
}
// Every sentence ticked "Looks right" at this revision: the only state that approves.
export const allOk = (proposal, accountId) => { const p = reviewProgress(proposal, accountId); return p.total > 0 && p.ok === p.total; };
// The reasons and wordings an approver gave, one note per sentence; the rail lists them, the objection joins them.
export const objectionNotes = (proposal, accountId) => Object.entries(reviewProgress(proposal, accountId).sentences)
  .filter(([, v]) => v.verdict === 'no' || v.verdict === 'wording')
  .map(([i, v]) => ({ index: Number(i), verdict: v.verdict, text: v.verdict === 'no' ? v.reason ?? 'not this' : `suggested “${v.wording}”` }));
// Each note quotes the sentence it is about, so the objection reads on its own in a comment or the register.
export const objectionText = (proposal, accountId) => objectionNotes(proposal, accountId).map((n) => `“${proposal.changes[n.index]?.newText ?? `sentence ${n.index + 1}`}”: ${n.text}`).join('; ');

// An approval that is replaced or dropped moves to pastApprovals with how it ended, so History still shows it.
const retireApproval = (proposal, accountId, ended, endedAt) => [...(proposal.pastApprovals ?? []), { accountId, ...proposal.approvals[accountId], ended, endedAt }];

// Approving withdraws your own objection: the two are answers to the same question about this wording.
// A delegate's press is recorded under the reviewer's slot, in the delegate's name, "for" the reviewer.
export function approve(proposal, reviewer, at, by = null, signature = null) {
  const { objections, pastObjections } = withdrawObjection(proposal, reviewer.accountId, at, 'approved');
  const acting = by && by.accountId !== reviewer.accountId ? { name: by.name, byId: by.accountId, for: reviewer.name } : { name: reviewer.name, byId: reviewer.accountId };
  const earlier = proposal.approvals?.[reviewer.accountId];
  const pastApprovals = earlier && earlier.revision !== proposal.revision ? { pastApprovals: retireApproval(proposal, reviewer.accountId, 'approved again', at) } : {};
  return { ...proposal, objections, pastObjections, ...pastApprovals, approvals: { ...proposal.approvals, [reviewer.accountId]: { ...acting, revision: proposal.revision, at, ...(signature?.intent ? { signature: { method: signature.method ?? 'signing code', intent: signature.intent } } : {}) } } };
}

// One press that approves the whole change (Slack): every sentence is ticked "Looks right" first, so a later tick keeps the approval.
export function approveAllSentences(proposal, reviewer, at, by = null) {
  const ticked = proposal.changes.reduce((p, _, i) => review(p, reviewer, i, { verdict: 'ok' }, at), proposal);
  return approve(ticked, reviewer, at, by);
}

export function object(proposal, reviewer, reason, at) {
  const approvals = { ...proposal.approvals };
  delete approvals[reviewer.accountId];
  const pastApprovals = proposal.approvals?.[reviewer.accountId] ? { pastApprovals: retireApproval(proposal, reviewer.accountId, 'objected', at) } : {};
  return { ...proposal, approvals, ...pastApprovals, objections: { ...(proposal.objections ?? {}), [reviewer.accountId]: { name: reviewer.name, role: reviewer.role, reason, at, revision: proposal.revision } } };
}

// The objection leaves the live list and stays in pastObjections with how it ended.
export function withdrawObjection(proposal, accountId, at = new Date().toISOString(), how = 'withdrawn') {
  const o = proposal.objections?.[accountId];
  if (!o) return { ...proposal, objections: { ...(proposal.objections ?? {}) }, pastObjections: proposal.pastObjections ?? [] };
  const objections = { ...proposal.objections };
  delete objections[accountId];
  return { ...proposal, objections, pastObjections: [...(proposal.pastObjections ?? []), endedObjection(proposal, accountId, o, how, at)] };
}

// Every event on one change that the register and the evidence pack list, in one shape, oldest first per kind:
// proposed, each reword, every objection ever raised (with how it ended), the schedule, and outside approvals.
const ENDED = { reworded: 'cleared by a reword', withdrawn: 'withdrawn', approved: 'withdrawn by approving' };
export function changeEvents(p) {
  const events = [{ type: 'proposed', at: p.createdAt, revision: 1, by: p.author, byId: p.authorId, detail: p.reason ?? '', state: '' }];
  for (const h of p.history ?? []) {
    const to = h.revision + 1;
    events.push({ type: 'reworded', at: (p.history.find((x) => x.revision === to)?.at ?? p.revisedAt) || '', revision: to, by: p.author, byId: p.authorId, detail: `wording ${h.revision} → ${to}`, state: '' });
  }
  for (const o of p.pastObjections ?? []) events.push({ type: 'objection', at: o.at, revision: o.revision, by: o.name, byId: o.accountId, role: o.role, detail: o.reason, state: `${ENDED[o.ended] ?? o.ended} ${String(o.endedAt ?? '').slice(0, 10)}`.trim(), ended: o.ended, endedAt: o.endedAt ?? '' });
  for (const [id, o] of Object.entries(p.objections ?? {})) events.push({ type: 'objection', at: o.at, revision: o.revision ?? p.revision, by: o.name, byId: id, role: o.role, detail: o.reason, state: 'stands' });
  if (p.scheduled) events.push({ type: 'scheduled', at: p.scheduled.since ?? '', revision: p.revision, by: p.scheduled.by, byId: p.scheduled.byId, detail: `to publish ${p.scheduled.at}`, state: p.scheduled.error ? `publish stopped: ${p.scheduled.error}` : 'scheduled', publishAt: p.scheduled.at });
  for (const x of p.externalApprovals ?? []) events.push({ type: 'outside approval', at: x.at, revision: x.revision, by: outsideWho(x), byId: '', detail: `through a one-time link ${x.sentBy} sent · SHA-256 of the wording ${x.sha256}`, state: x.revision === p.revision ? 'approved' : 'earlier wording' });
  return events;
}

// History for the card: every step oldest first, dates read like the rest of the card, and a last open step for what happens next.
const PAST_APPROVAL_ENDED = { 'approved again': 'approved again later', objected: 'replaced by an objection', unticked: 'withdrawn when a sentence was unticked' };
const asCalendarDay = (iso) => fullDate(String(iso).slice(0, 10));
export function historySteps(p, { now = new Date().toISOString(), dayOf = asCalendarDay } = {}) {
  const approvalDetail = (a, ended) => (a.revision !== p.revision ? `wording ${a.revision} · earlier wording, no longer counts` : `wording ${a.revision}${ended ? ` · ${PAST_APPROVAL_ENDED[ended] ?? ended}` : ''}`);
  const approver = (a) => `${a.name}${a.for ? ` for ${a.for}` : ''}`;
  const eventDetail = (e) => {
    if (e.type === 'scheduled') return [`to publish ${dayOf(e.publishAt)}`, e.state].join(' · ');
    if (e.type === 'objection' && e.ended) return [e.detail, `${ENDED[e.ended] ?? e.ended}${e.endedAt ? ` ${dayOf(e.endedAt)}` : ''}`].filter(Boolean).join(' · ');
    return [e.detail, e.state].filter(Boolean).join(' · ');
  };
  const steps = [
    ...changeEvents(p).map((e) => ({ type: e.type, at: e.at, by: e.by, detail: eventDetail(e) })),
    ...(p.pastApprovals ?? []).map((a) => ({ type: 'approved', at: a.at, by: approver(a), detail: approvalDetail(a, a.ended) })),
    ...Object.values(p.approvals ?? {}).map((a) => ({ type: 'approved', at: a.at, by: approver(a), detail: approvalDetail(a) })),
    ...(p.merged ? [{ type: 'published', at: p.merged.at, by: p.merged.by, detail: `version ${p.merged.version}` }] : []),
  ].filter((e) => e.at).sort((a, b) => a.at.localeCompare(b.at)).map((e) => ({ ...e, when: dayOf(e.at) }));
  const openStep = nowStep(p, now, dayOf);
  return openStep ? [...steps, openStep] : steps;
}
// The step still open on a change: who it waits on, or when it publishes. None once published or withdrawn.
function nowStep(p, now, dayOf) {
  if (p.merged || p.withdrawn || p.held) return null;
  const open = (detail) => ({ type: 'now', at: now, by: '', when: '', detail, open: true });
  if (p.scheduled) return open(p.scheduled.error ? `waiting on ${p.author} to reword · publish stopped` : `publishes ${dayOf(p.scheduled.at)}`);
  const { pending, objected, ready } = reviewState(p);
  const who = (r) => (r.role ? `${r.role} (${r.name})` : r.name);
  if (objected.length) return open(`waiting on ${p.author} to answer the objection from ${andWords(objected.map(who))}`);
  if (ready) return open(p.effectiveDate && p.effectiveDate > now.slice(0, 10) ? `ready to publish on ${dayOf(p.effectiveDate)}` : 'ready to publish');
  const days = sentDays(p, now); // counted from sending, as the Approvals card's "waiting N days"
  return open(`waiting on ${andWords(pending.map(who))}${days >= 1 ? ` · ${days} day${days === 1 ? '' : 's'}` : ''}`);
}

// The page draft against the approved wording, per sentence: what differs, what the draft adds, what it leaves out.
// Sentences match on the text they replace, or for an added sentence on the one it follows. No draft: nothing differs.
const changeKey = (c) => (c.oldText == null ? `after:${c.after ?? (c.atStart ? '^' : '')}` : `replaces:${c.oldText}#${c.occurrence ?? 0}`);
export function draftDrift(approvedChanges, draftChanges) {
  if (!draftChanges?.length) return [];
  const draftByKey = new Map(draftChanges.map((c) => [changeKey(c), c]));
  const approvedKeys = new Set(approvedChanges.map(changeKey));
  const drift = [];
  for (const a of approvedChanges) {
    const d = draftByKey.get(changeKey(a));
    if (!d) drift.push({ kind: 'missing', oldText: a.oldText ?? null, approved: a.newText });
    else if (d.newText !== a.newText) drift.push({ kind: 'differs', oldText: a.oldText ?? null, approved: a.newText, draft: d.newText });
  }
  for (const d of draftChanges) if (!approvedKeys.has(changeKey(d))) drift.push({ kind: 'extra', oldText: d.oldText ?? null, draft: d.newText });
  return drift;
}
// The words two sentences do not share once the common start and end are cut: "within 60 days." / "within 45 days." → ["60", "45"].
export function differingWords(a, b) {
  const x = diffTokens(a);
  const y = diffTokens(b);
  let start = 0;
  while (start < x.length && start < y.length && x[start] === y[start]) start++;
  let end = 0;
  while (end < x.length - start && end < y.length - start && x[x.length - 1 - end] === y[y.length - 1 - end]) end++;
  return [x.slice(start, x.length - end).join('').trim(), y.slice(start, y.length - end).join('').trim()];
}
// The drift in one warning that names each difference and the two ways on.
const quoted = (t) => `“${t.length > 70 ? `${t.slice(0, 69)}…` : t}”`;
export function driftLine(drift) {
  if (!drift.length) return '';
  const said = drift.map((d) => {
    if (d.kind === 'differs') {
      if (!d.draft) return `Your draft removes ${quoted(d.approved)}, which was approved.`;
      const [draftWords, approvedWords] = differingWords(d.draft, d.approved);
      return draftWords && approvedWords && draftWords.length <= 40 && approvedWords.length <= 40 ? `Your draft says ${draftWords}; the approved wording says ${approvedWords}.` : `Your draft says ${quoted(d.draft)}; the approved wording says ${quoted(d.approved)}.`;
    }
    if (d.kind === 'extra') return d.oldText == null ? `Your draft also adds ${quoted(d.draft)}, which nobody approved.` : d.draft ? `Your draft also changes ${quoted(d.oldText)}, which nobody approved.` : `Your draft also removes ${quoted(d.oldText)}, which nobody approved.`;
    if (d.oldText != null && !d.approved) return `Your draft still says ${quoted(d.oldText)}; the approved wording removes it.`;
    return d.oldText == null ? `Your draft leaves out ${quoted(d.approved)}, which was approved.` : `Your draft still says ${quoted(d.oldText)}; the approved wording is ${quoted(d.approved)}.`; // draft first, as the other lines read
  });
  return `${said.join(' ')} Publish the approved wording, or propose your edits.`;
}

// The proposer may approve their own change only when nobody else is named: a one-person team, not a shortcut past others.
export const selfApprovalBlocked = (proposal, accountId) => proposal.authorId === accountId && proposal.reviewers.length > 1;
// Standing in for an approver never lets the proposer sign their own change: the approver they replace would be them.
export const delegateSelfApproval = (proposal, accountId, found) => Boolean(found?.delegate) && proposal.authorId === accountId;
// The proposer signed off their own change. Receipts written before proposedById was kept compare names.
export const selfApproved = (receipt, signoff) => (receipt.proposedById && signoff.accountId
  ? receipt.proposedById === signoff.accountId
  : signoff.name === receipt.proposedBy);

// A clash resolved by the proposer: drop the sentence the other change also edits (a new revision), or keep it and say so.
export function resolveClash(proposal, otherId, action, at) {
  const clash = (proposal.clashes ?? []).find((c) => c.proposalId === otherId);
  if (!clash) return proposal;
  if (action === 'drop') return revise(proposal, proposal.changes.filter((c) => c.oldText !== clash.sentence), at);
  return { ...proposal, clashes: proposal.clashes.map((c) => (c.proposalId === otherId ? { ...c, kept: at } : c)) };
}

// Open changes still waiting on someone, across pages, oldest wait first; days and late count from the first send,
// so a reword does not reset the clock the proposal card shows as "first sent N days ago".
// An objection moves the ball to the proposer: the row then waits on them, not on the approver who said no.
export function waitingReport(pages, now, days = 7, standing = {}) {
  const rows = [];
  for (const { pageId, title, proposals } of pages) {
    for (const p of proposals) {
      if (!isOpen(p) || p.held || p.scheduled) continue;
      const { pending, objected } = reviewState(p);
      if (!pending.length) continue;
      const since = p.createdAt;
      const waited = sentDays(p, now);
      const waitingOn = objected.length
        ? [{ name: p.author, role: 'proposer', accountId: p.authorId, delegate: null }]
        : pending.map((r) => ({ name: r.name, role: r.role, accountId: r.accountId, delegate: delegateActive(standing[r.accountId], now) ? standing[r.accountId].accountId : null }));
      rows.push({ pageId, pageTitle: title, proposalId: p.id, title: p.title, author: p.author, authorId: p.authorId, pending: waitingOn, objectedBy: objected.map((r) => r.role || r.name), since, days: waited, late: waited >= days, remindedAt: p.remindedAt ?? null, remindedCommentId: p.remindedCommentId ?? null, reminderFailedAt: p.reminderFailedAt ?? null, amount: largestMoneyChange(p.changes), what: whatChanged(p.changes), authorMayApprove: !selfApprovalBlocked(p, p.authorId) });
    }
  }
  return rows.sort((a, b) => b.days - a.days);
}
// The proposer's own live changes across pages, with why one can never publish: they sit in a pending approver slot
// beside others (they may not approve), or an objection stands.
export function sentBy(pages, accountId) {
  const rows = [];
  for (const { pageId, title, proposals } of pages) {
    for (const p of proposals) {
      if (p.authorId !== accountId || p.merged || p.withdrawn || p.held) continue;
      const { pending, objected, ready } = reviewState(p);
      const selfSlot = p.reviewers.length > 1 && pending.some((r) => r.accountId === accountId);
      const state = p.scheduled ? (p.scheduled.error ? 'publish stopped' : `publishes ${p.scheduled.at}`) : objected.length ? `objection from ${objected.map((r) => r.role || r.name).join(', ')}` : ready ? 'ready to publish' : `waiting on ${pending.map((r) => r.role || r.name).join(', ')}`;
      const stuck = !p.scheduled && (selfSlot || objected.length > 0) ? (selfSlot ? 'you are an approver on it' : 'an objection stands') : null;
      // Remind is the same nudge the report gives: only while someone else still has to answer.
      const remindable = !p.scheduled && pending.length > 0 && !ready;
      rows.push({ pageId, pageTitle: title, proposalId: p.id, title: p.title, state, stuck, publishesAt: p.scheduled && !p.scheduled.error ? p.scheduled.at : null, effectiveDate: p.effectiveDate ?? null, needs: pending.filter((r) => r.accountId !== accountId).map((r) => r.role || r.name), needsMe: !selfSlot && pending.some((r) => r.accountId === accountId), selfSlot, objectedBy: objected.map((r) => r.role || r.name), since: p.revisedAt ?? p.createdAt, sentAt: p.createdAt, remindable, remindedAt: p.remindedAt ?? null, remindedCommentId: p.remindedCommentId ?? null, staleTitle: isQueued(p) ? [] : titleAmountMismatch(p) }); // revise refuses a queued change, so no retitle to ask for
    }
  }
  return rows.sort((a, b) => (a.since < b.since ? -1 : a.since > b.since ? 1 : 0));
}
// Where the viewer stands, one phrase per role they hold, reader first: what to read and by when, what they must
// approve, and what their own change needs. Every count has a noun and every date its year; a change is "live on" a
// date only once it is scheduled. `today` is a calendar date; dates are read as UTC days.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const fullDate = (d) => { const x = new Date(`${d}T00:00:00Z`); return `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
const daysUntil = (d, today) => Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
function dueWord(d, today, first) {
  const n = daysUntil(d, today);
  if (n < 0) return `overdue since ${fullDate(d)}`;
  const due = first ? 'first due' : 'due';
  if (n === 0) return `${due} today`;
  if (n === 1) return `${due} tomorrow`;
  return `${due} ${n < 7 ? WEEKDAYS[new Date(`${d}T00:00:00Z`).getUTCDay()] : fullDate(d)}`; // a weekday only inside the coming week
}
const andWords = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const ownLine = (r) => {
  const t = `“${r.title}”`;
  if (r.staleTitle?.length) return `${t} names ${andWords(r.staleTitle)} but no changed sentence does, retitle it`;
  if (r.publishesAt) return `${t} live on ${fullDate(r.publishesAt)}`;
  if (r.objectedBy?.length) return `${t} has an objection from ${andWords(r.objectedBy)}, your move`;
  if (r.needsMe) return `${t} needs your approval`;
  if (r.selfSlot) return `${t} can’t publish while you approve it, replace yourself`;
  if (!r.needs?.length) return `${t} is ready to publish`;
  return `${t} needs ${andWords(r.needs)}${r.effectiveDate ? ` · effective ${fullDate(r.effectiveDate)}` : ''}`;
};
export function statusLine({ toRead = [], waiting = [], mine = [], today }) {
  const parts = [];
  if (toRead.length) {
    const due = toRead.map((r) => r.dueDate).filter(Boolean).sort()[0];
    parts.push(`${toRead.length} polic${toRead.length === 1 ? 'y' : 'ies'} to read${due ? `, ${dueWord(due, today, toRead.length > 1)}` : ''}`);
  }
  // A change of my own that waits on me is said once, in the "mine" part that follows.
  const others = waiting.filter((r) => !mine.some((m) => m.proposalId === r.proposalId));
  if (others.length) {
    const oldest = Math.max(...others.map((r) => r.days));
    parts.push(`${others.length} change${others.length === 1 ? '' : 's'} to approve, ${oldest ? `oldest ${oldest} day${oldest === 1 ? '' : 's'}` : 'since today'}`);
  }
  if (mine.length) {
    const live = (r) => r.publishesAt ?? r.effectiveDate ?? '9999';
    // A stale title is the proposer's own fix to make, so it goes first.
    const first = mine.find((r) => r.staleTitle?.length) ?? [...mine].sort((a, b) => (live(a) < live(b) ? -1 : live(a) > live(b) ? 1 : 0))[0];
    parts.push(`${ownLine(first)}${mine.length > 1 ? ` · ${mine.length - 1} more of yours` : ''}`);
  }
  return parts.length ? parts : ['Nothing waits on you'];
}
// One departed approver swapped on every open, unscheduled change. A page the person cannot edit, a change where the
// new person proposed it or already approves, one the departed person objected to, or one they are required on, is skipped and counted.
export function replaceEverywhere(pages, fromId, to, canEdit) {
  const replaced = [];
  let skipped = 0;
  const out = pages.map(({ pageId, proposals, ...rest }) => ({ pageId, ...rest, proposals: proposals.map((p) => {
    if (!isOpen(p) || p.held || p.scheduled || !p.reviewers.some((r) => r.accountId === fromId)) return p;
    if (!canEdit(pageId) || p.authorId === to.accountId || p.reviewers.some((r) => r.accountId === to.accountId) || p.objections?.[fromId] || requiredSwap(p, fromId, to)) { skipped++; return p; }
    const next = replaceReviewer(p, fromId, to);
    replaced.push({ pageId, proposalId: p.id, revision: p.revision, title: p.title, author: p.author, from: p.reviewers.find((r) => r.accountId === fromId)?.name ?? '', role: next.reviewers.find((r) => r.accountId === to.accountId)?.role ?? '' });
    return next;
  }) }));
  return { pages: out, replaced, skipped };
}
// The sentences an approver signed, one per line: the exact text the signed copy's SHA-256 is taken over.
// A signing-code approval adds its intent line last, so the hash covers what was stated as well as what was signed.
export function signedSentences(proposal, accountId) {
  const a = proposal.approvals?.[accountId];
  const signed = a ? wordingAt(proposal, a.revision) : null;
  if (!signed) return null;
  const lines = signed.map((c) => c.newText ?? '');
  if (a.signature?.intent) lines.push(`Signed with ${a.signature.method}: ${a.signature.intent}`);
  return lines.join('\n');
}
// Per approver of the current wording, the SHA-256 of the sentences they signed; sha256 is a sync function passed in.
export function signedHashes(proposal, sha256) {
  return proposal.reviewers.filter((r) => proposal.approvals?.[r.accountId]?.revision === proposal.revision).map((r) => ({ for: r.accountId, name: proposal.approvals[r.accountId].name, role: r.role ?? '', sha256: sha256(signedSentences(proposal, r.accountId)) }));
}
// The approver's own copy of what they signed: the sentences of the wording they approved, word for word.
export function signedCopy({ pageTitle, proposal, accountId, sha256 = null }) {
  const a = proposal.approvals?.[accountId];
  if (!a) return null;
  const r = proposal.reviewers.find((x) => x.accountId === accountId);
  const signed = wordingAt(proposal, a.revision);
  const lines = [
    `Page: ${pageTitle}`,
    `Change: ${proposal.title} (${proposal.id})`,
    `Version: ${a.revision} of the wording${a.revision !== proposal.revision ? ` (current is ${proposal.revision})` : ''}`,
    `Approver: ${a.name}${a.for ? ` for ${a.for}` : ''}`,
    `Role: ${r?.role || 'none'}`,
    `Account id: ${a.byId ?? accountId}`,
    `Approved at: ${a.at}${a.via === 'slack' ? ' (from Slack)' : ''}`,
    `Signed: ${a.signature?.intent ? `with ${a.signature.method} · “${a.signature.intent}”` : 'no signing code'}`,
    `Published as: ${proposal.merged && a.revision === proposal.revision ? `page version ${proposal.merged.version}` : 'not published yet'}`,
    ...(sha256 ? [`SHA-256 of the sentences signed${a.signature?.intent ? ' and the intent line' : ''} (one per line, UTF-8): ${sha256}`] : []),
    '',
    'Sentences signed:',
  ];
  if (!signed) lines.push('(that wording was not kept)');
  else signed.forEach((c, i) => { lines.push(`${i + 1}. ${c.newText || '(removed)'}`); if (c.oldText) lines.push(`   replaces: ${c.oldText}`); });
  return `${lines.join('\n')}\n`;
}
// The page version in force at the end of a day: the newest version created on or before it; null when none is known.
export function versionInForceAt(versions, day) {
  const before = versions.filter((v) => v.at && v.at.slice(0, 10) <= day).map((v) => v.version);
  return before.length ? Math.max(...before) : null;
}
// A usual-approvers list with one person swapped for another in the same role; if the new person is already on it, the old one just goes.
export function swapInList(list, fromId, to) {
  if (!list.some((r) => r.accountId === fromId)) return list;
  if (list.some((r) => r.accountId === to.accountId)) return list.filter((r) => r.accountId !== fromId);
  return list.map((r) => (r.accountId === fromId ? { ...r, accountId: to.accountId, name: to.name } : r));
}
// Must read as of the due date: the list on that day and each person's verdict, written once and never rewritten.
// Groups are kept with the members they had that day; a group that could not be read is marked, never shown as empty.
// A person's reads, latest first: { version, at, history } as the panel gets them, flattened.
export const readsIn = (ack) => (ack ? [{ version: ack.version, at: ack.at }, ...(ack.history ?? [])] : []);
// Must read as of a due date, one row per person. `readOf(accountId)` lists that person's reads, latest first;
// `acks` (the panel's map) is the short way to give it.
export function mustReadSnapshot({ audience, acks, readOf = (accountId) => readsIn(acks?.[accountId]), version, dueDate, takenAt, groups = [] }) {
  return {
    dueDate, version, takenAt,
    groups: groups.map((g) => ({ id: g.id, name: g.name, members: (g.members ?? []).map((m) => m.accountId), read: Array.isArray(g.members) })),
    people: audience.map((p) => {
      const reads = readOf(p.accountId);
      // A later read of a newer version keeps the earlier one in history; any read of this version by the date counts.
      const hit = reads.find((r) => r.version === version && r.at.slice(0, 10) <= dueDate);
      return { accountId: p.accountId, name: p.name, state: hit ? 'read on time' : 'not read', readVersion: hit ? version : reads[0]?.version ?? null, readAt: hit ? hit.at : null };
    }),
  };
}
const NOT_READ_NAMED = 100; // the header names this many people not read; the rows hold everyone
const readOnTime = (row) => row.state === 'read on time';
const byAccountId = (a, b) => (a.accountId < b.accountId ? -1 : a.accountId > b.accountId ? 1 : 0);
// Members of each group as the rows record them (`g`: the groups a person was in that day), sorted.
const membersFromRows = (rows, groupId) => rows.filter((r) => r.g?.includes(groupId)).map((r) => r.accountId).sort();
const membersSha256 = (members, sha256) => sha256(canonicalJson([...members].sort()));
// A due-date result split for storage: rows sorted by account id, each with the groups the person was in, and a header
// with the counts, the first 100 not read, and the SHA-256s its audit chain record carries. `sha256` is synchronous.
export function snapshotForStorage(snap, sha256) {
  const groupsOf = new Map();
  for (const g of snap.groups) for (const id of g.members) groupsOf.set(id, [...(groupsOf.get(id) ?? []), g.id]);
  const rows = [...snap.people].sort(byAccountId).map((p) => ({ ...p, g: groupsOf.get(p.accountId) ?? [] }));
  const notRead = rows.filter((r) => !readOnTime(r));
  const header = {
    dueDate: snap.dueDate, version: snap.version, takenAt: snap.takenAt,
    total: rows.length, onTime: rows.length - notRead.length, notRead: notRead.slice(0, NOT_READ_NAMED).map((r) => r.name), notReadCount: notRead.length,
    groups: snap.groups.map((g) => ({ id: g.id, name: g.name, read: g.read, count: g.members.length, membersSha256: membersSha256(g.members, sha256) })),
    peopleSha256: sha256(canonicalJson(rows)),
  };
  return { header, rows };
}
// The audit chain record for a stored result: counts and hashes, not the list, so it fits however many people.
export function snapshotChainEntry(header) {
  return { type: 'must read at due date', dueDate: header.dueDate, version: header.version, total: header.total, onTime: header.onTime, people: { count: header.total, sha256: header.peopleSha256, parts: header.parts ?? 0 }, groups: header.groups.map(({ id, name, read, count, membersSha256: sha }) => ({ id, name, read, count, membersSha256: sha })) };
}
// Whether a stored result still says what its audit record says. A record from before parts lists [accountId, state]
// per person in order; a newer one carries the SHA-256 of the sorted rows, the counts and each group's members.
export function snapshotMatchesChain(header, rows, record, sha256) {
  const e = record?.entry;
  if (!e || e.type !== 'must read at due date' || e.dueDate !== header.dueDate || e.version !== header.version) return false;
  if (Array.isArray(e.people)) return canonicalJson(e.people) === canonicalJson(rows.map((r) => [r.accountId, r.state]));
  const sorted = [...rows].sort(byAccountId);
  if (e.total !== sorted.length || e.people?.count !== sorted.length || e.onTime !== sorted.filter(readOnTime).length) return false;
  if (e.people.sha256 !== sha256(canonicalJson(sorted))) return false;
  return (e.groups ?? []).every((g) => !g.read || (g.count === membersFromRows(sorted, g.id).length && g.membersSha256 === membersSha256(membersFromRows(sorted, g.id), sha256)));
}
// Approved changes waiting for their date, across pages, soonest first: the month's publish calendar.
export function publishCalendar(pages) {
  const rows = [];
  for (const { pageId, title, proposals } of pages) for (const p of proposals) if (isQueued(p)) rows.push({ pageId, pageTitle: title, proposalId: p.id, title: p.title, author: p.author, at: p.scheduled.at });
  return rows.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}

// Who has approved this revision, who is still pending, and whether the proposal can merge.
export function reviewState(proposal) {
  const approved = proposal.reviewers.filter((r) => proposal.approvals[r.accountId]?.revision === proposal.revision);
  const pending = proposal.reviewers.filter((r) => proposal.approvals[r.accountId]?.revision !== proposal.revision);
  const objected = proposal.reviewers.filter((r) => proposal.objections?.[r.accountId]);
  // A stopped publish is out of the queue, so it is ready again: publish it by hand or schedule it again.
  return { approved, pending, objected, ready: proposal.reviewers.length > 0 && pending.length === 0 && objected.length === 0 && !proposal.held && !proposal.merged && !(proposal.scheduled && !proposal.scheduled.error) && !proposal.withdrawn };
}

// An outside approver by name and email; once a page owner removes the email, the name, date and wording hash stay.
export const outsideWho = (x) => (x.email ? `${x.name} (${x.email})` : `${x.name} (email removed)`);
// One outside approver's email blanked on a list of stamps; `removed` says who removed it and when.
export const withoutEmail = (stamps, email, removed) => (stamps ?? []).map((x) => (x.email && x.email === email ? { ...x, email: '', emailRemoved: removed } : x));

// The receipt written at merge: one per change, so a sentence on the page can be traced to who proposed it,
// who approved that exact wording, when it merged, and from when it applies.
export function receiptsFor(proposal, { version, at, by, byId }) {
  const { approved } = reviewState(proposal);
  return proposal.changes.map((change, i) => ({
    id: `${proposal.id}:${i}`,
    proposalId: proposal.id,
    pageId: proposal.pageId,
    version,
    title: proposal.title,
    reason: proposal.reason ?? '',
    oldText: change.oldText ?? null,
    newText: change.newText,
    proposedBy: proposal.author,
    proposedById: proposal.authorId, ...(proposal.reverts ? { reverts: proposal.reverts } : {}),
    // Outside approvals of this exact wording, through one-time links.
    ...(proposal.externalApprovals?.some((x) => x.revision === proposal.revision) ? { external: proposal.externalApprovals.filter((x) => x.revision === proposal.revision) } : {}),
    approvedBy: approved.map((r) => signoff(proposal, r)),
    reviewedBy: proposal.reviewers.map((r) => ({ r, v: verdictsAt(proposal, r.accountId)[i] })).filter(({ v }) => v?.verdict === 'ok').map(({ r, v }) => ({ name: r.name, role: r.role, at: v.at })),
    mergedBy: by,
    mergedById: byId,
    mergedAt: at,
    effectiveDate: proposal.effectiveDate,
    revision: proposal.revision,
  }));
}

// Words for the board's diff: split on spaces, or for a sentence with none (Chinese, Japanese) each character, with a
// run of digits or Latin letters kept whole, so 100元 → 150元 marks the number, not the sentence.
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const CJK_TOKEN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\s]+|\s+/gu;
export const diffTokens = (text) => (!/\s/.test(text.trim()) && CJK.test(text) ? text.match(CJK_TOKEN) ?? [text] : text.split(/(\s+)/));
// Blame: the receipt that put this exact sentence on the page, newest first.
export function blame(receipts, text) {
  return receipts.filter((r) => r.newText === text).sort((a, b) => b.version - a.version)[0] ?? null;
}
// The receipt for a sentence as the page reads now: a receipt is per paragraph, so a whole sentence inside an approved
// paragraph finds it. A fragment ("RM") or a sentence that also sits in an unapproved paragraph gets no receipt.
// `gone` when no paragraph on the page holds the text any more.
// Never the end of a sentence: a title before a name ("Dr. Lim") or "e.g. Grab".
const NEVER_ENDS = /\b(?:mr|mrs|ms|dr|e\.g|i\.e|vs|approx|incl)\.$/i;
// Can end one ("trains, etc. Receipts…") unless the sentence goes on in lowercase ("etc. and more").
const MAY_END = /\b(?:etc|no)\.$/i;
const sentenceGoesOn = (piece, rest) => NEVER_ENDS.test(piece) || (MAY_END.test(piece) && /^[a-z0-9(]/.test(rest));
// Split after . ! ? (and a closing quote or bracket after it), or after 。！？ with no space needed; a piece the sentence goes on after joins the next one.
const sentencesOf = (t) => t.split(/(?<=[.!?]["'”’)\]]?)\s+|(?<=[。！？][」』”’）)]?)\s*/).reduce((out, piece) => (out.length && sentenceGoesOn(out[out.length - 1], piece) ? [...out.slice(0, -1), `${out[out.length - 1]} ${piece}`] : [...out, piece]), []).map((s) => s.trim());
const CJK_END = /[。！？][」』”’）)]?\s*$/; // Chinese and Japanese full stops end a sentence with no space after
// Text that starts where a sentence starts and ends where one ends, so "e.g." inside it can't cut it short.
const spansSentences = (paragraph, text) => {
  const at = paragraph.indexOf(text);
  if (at < 0 || !(/[.!?]["'”’)\]]?$/.test(text) || CJK_END.test(text))) return false;
  const before = paragraph.slice(0, at), after = paragraph.slice(at + text.length);
  const startsClean = before === '' || CJK_END.test(before) || (/[.!?]["'”’)\]]?\s+$/.test(before) && !sentenceGoesOn(before.trimEnd(), text));
  return startsClean && (after === '' || /^\s/.test(after) || CJK_END.test(text)) && !sentenceGoesOn(text, after.trimStart());
};
export function receiptOnPage(receipts, paragraphs, text) {
  if (!paragraphs.some((t) => t.includes(text))) return { receipt: null, gone: true };
  const newest = (texts) => receipts.filter((r) => texts.has(r.newText)).sort((a, b) => b.version - a.version)[0] ?? null;
  const exact = newest(new Set(paragraphs.filter((t) => t === text)));
  if (exact) return { receipt: exact, gone: false };
  // A whole sentence, or text an abbreviation ("e.g.") split: approved when every paragraph holding it was approved.
  const holders = paragraphs.filter((t) => sentencesOf(t).includes(text) || spansSentences(t, text));
  const wholeSentence = holders.length > 0;
  if (!wholeSentence) return { receipt: null, gone: false, partOfSentence: true };
  if (holders.some((t) => !receipts.some((r) => r.newText === t))) return { receipt: null, gone: false };
  return { receipt: newest(new Set(holders)), gone: false };
}
// One sentence swapped inside the paragraph that holds it, for a caller who quotes a sentence, not the paragraph.
export function sentenceChange(paragraphs, oldText, newText) {
  if (paragraphs.includes(oldText)) return { change: { oldText, newText } };
  const holders = paragraphs.filter((t) => t.includes(oldText));
  if (!holders.length) return { error: 'That sentence is not on the page exactly as given; quote it exactly.' };
  if (holders.length > 1 || holders[0].split(oldText).length > 2) return { error: 'That sentence appears more than once on the page; quote the whole paragraph.' };
  return { change: { oldText: holders[0], newText: holders[0].replace(oldText, () => newText) } };
}

// Which proposals are stale: based on a page version older than the one now in force.
export const isStale = (proposal, currentVersion) => !proposal.merged && proposal.baseVersion < currentVersion;

// Carry a proposal onto the page as it is now. Clean means every sentence it changes is still there, so the wording the
// reviewers approved lands unchanged on the newer version: the base moves, the revision and the approvals stay.
// A sentence that is gone is a conflict; the proposal comes back untouched and the caller stops.
export function rebaseClean(proposal, page) {
  const { conflicts } = applyChanges(page.storage, proposal.changes);
  if (conflicts.length) return { proposal, conflicts };
  return { proposal: { ...proposal, baseVersion: page.version }, conflicts: [] };
}

// Waiting for its date; a stopped publish (scheduled.error) is out of the queue until someone reschedules it.
export const isQueued = (proposal) => Boolean(proposal.scheduled) && !proposal.scheduled.error && !proposal.merged && !proposal.withdrawn;

// The publish queue for one page: by effective date, then by when it was scheduled. Position 1 publishes first and each
// later one is written onto the version the one before it produced.
export function queueFor(proposals) {
  const key = (p) => `${p.scheduled.at}|${p.scheduled.since ?? ''}`;
  return proposals
    .filter(isQueued)
    .sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0))
    .map((p, i) => ({ proposalId: p.id, title: p.title, effectiveDate: p.scheduled.at, position: i + 1 }));
}

// Two proposals clash when they change the same sentence: whichever publishes second finds it gone and stops.
// Said at propose time, not discovered on the effective date.
export function clashesFor(proposal, others) {
  const mine = new Set(proposal.changes.map((c) => c.oldText).filter(Boolean));
  const out = [];
  for (const o of others) {
    if (o.id === proposal.id || !isOpen(o)) continue;
    for (const sentence of new Set(o.changes.map((c) => c.oldText).filter((t) => t && mine.has(t)))) out.push({ proposalId: o.id, title: o.title, sentence });
  }
  return out;
}

// After one proposal is created or reworded: its clash list from scratch, and its entry on every other proposal
// replaced, so both sides of a clash say so. A published or withdrawn change clashes with nothing, on either side.
export function withClashes(proposals, id) {
  const p = proposals.find((x) => x.id === id);
  const clashes = isOpen(p) ? clashesFor(p, proposals) : [];
  return proposals.map((o) => {
    if (o.id === id) return { ...o, clashes };
    const theirs = (o.clashes ?? []).filter((c) => c.proposalId !== id);
    const mine = clashes.filter((c) => c.proposalId === o.id).map((c) => ({ proposalId: p.id, title: p.title, sentence: c.sentence }));
    if (!theirs.length && !mine.length && !(o.clashes ?? []).length) return o;
    return { ...o, clashes: [...theirs, ...mine] };
  });
}

// The sign-offs behind the version in force: the last merged proposal, or null when the page has never merged one.
// A revert: back to the page as it was before the merged change, allowed only while its version is the one in force.
// The caller diffs the page in force against `beforeVersion`, so removed sentences return to their place.
export function revertOf(proposals, proposalId, pageVersion, reason) {
  const merged = proposals.find((p) => p.id === proposalId && p.merged);
  if (!merged) return { error: 'That change was never published, so there is nothing to revert.' };
  if (!String(reason ?? '').trim()) return { error: 'Say why this version is being reverted.' };
  if (merged.merged.version !== pageVersion) return { error: `Only the version in force can be reverted: version ${merged.merged.version} has been replaced by version ${pageVersion}.` };
  return {
    title: `Revert “${merged.title}”`,
    beforeVersion: merged.merged.version - 1,
    reverts: { proposalId: merged.id, version: merged.merged.version, title: merged.title },
  };
}
export function inForce(proposals) {
  const last = proposals.filter((p) => p.merged).sort((a, b) => b.merged.version - a.merged.version)[0];
  if (!last) return null;
  const { approved } = reviewState(last);
  return { version: last.merged.version, proposalId: last.id, title: last.title, effectiveDate: last.effectiveDate, publishedAt: last.merged.at, proposedBy: last.author, proposedById: last.authorId, ...(last.reverts ? { reverts: last.reverts } : {}), approvals: approved.map((r) => signoff(last, r)) };
}
// One sign-off as the record keeps it: the reviewer's role, the account that pressed, and whom they pressed for.
function signoff(proposal, r) {
  const a = proposal.approvals[r.accountId];
  return { name: a.name ?? r.name, role: r.role, at: a.at, accountId: a.byId ?? r.accountId, ...(a.for ? { for: a.for } : {}), ...(a.via ? { via: a.via } : {}), ...(a.signature ? { signature: a.signature } : {}) };
}

// Page versions written outside a proposal: newer than the last receipt and not the version any merge produced.
// With no receipts every version is outside, including the first.
export function outsideVersions(versions, receipts, proposals) {
  const floor = Math.max(0, ...receipts.map((r) => r.version));
  const merged = new Set([...receipts.map((r) => r.version), ...proposals.filter((p) => p.merged).map((p) => p.merged.version)]);
  return versions.filter((v) => v.version > floor && !merged.has(v.version)).sort((a, b) => a.version - b.version);
}

// Two writers on one page's list: each read the list, changed it, and writes back. Without a transaction the second
// write would drop the first, so the writer merges onto the list as it is now: per change, what this writer changed wins,
// what it left alone comes from the fresh list; inside approvals, verdicts, objections and answers, per person.
const same = (a, b) => canonicalJson(a) === canonicalJson(b); // key order differs between storage and fresh objects
const PER_PERSON = ['approvals', 'verdicts', 'objections', 'answers'];
export const REMINDERS_KEPT = 20; // newest reminders kept on a change
// History lists only ever grow, so both writers' new entries are kept, each entry once by its identity.
const APPEND_ONLY = {
  pastObjections: (e) => `${e.accountId}|${e.at}|${e.endedAt}`,
  pastApprovals: (e) => `${e.accountId}|${e.at}|${e.endedAt}`,
  cancelled: (e) => `${e.at}|${e.byId}`,
  retitles: (e) => `${e.at}|${e.byId}`,
  history: (e) => `${e.revision}`,
  externalApprovals: (e) => `${e.at}|${e.email}|${e.sha256}`,
  reminders: (e) => `${e.at}`,
};
function unionHistory(key, base, ours, theirs) {
  const id = APPEND_ONLY[key];
  const seen = new Set((theirs ?? []).map(id));
  const before = new Set((base ?? []).map(id));
  const added = (ours ?? []).filter((e) => !before.has(id(e)) && !seen.has(id(e)));
  if (key !== 'reminders') return [...(theirs ?? []), ...added];
  // Reminders are kept newest first and capped, as remembered() writes them.
  return [...(theirs ?? []), ...added].sort((a, b) => b.at.localeCompare(a.at)).slice(0, REMINDERS_KEPT);
}
export function mergeProposal(base, ours, theirs) {
  const out = { ...theirs };
  for (const key of new Set([...Object.keys(ours), ...Object.keys(base)])) {
    if (same(ours[key], base[key])) continue;
    if (APPEND_ONLY[key] && Array.isArray(ours[key])) out[key] = unionHistory(key, base[key], ours[key], theirs[key]);
    else if (PER_PERSON.includes(key) && ours[key] && typeof ours[key] === 'object') {
      const merged = { ...(theirs[key] ?? {}) };
      for (const k of new Set([...Object.keys(ours[key]), ...Object.keys(base[key] ?? {})])) {
        if (same(ours[key][k], base[key]?.[k])) continue;
        if (ours[key][k] === undefined) delete merged[k]; else merged[k] = ours[key][k];
      }
      out[key] = merged;
    } else if (ours[key] === undefined) delete out[key];
    else out[key] = ours[key];
  }
  return out;
}
export function mergeLists(base, ours, theirs) {
  const byId = (list) => new Map(list.map((p) => [p.id, p]));
  const b = byId(base), o = byId(ours);
  const out = theirs.map((t) => {
    const mine = o.get(t.id), was = b.get(t.id);
    if (!mine || !was || same(mine, was)) return t;
    if (same(t, was)) return mine;
    return mergeProposal(was, mine, t);
  });
  for (const p of ours) if (!b.has(p.id) && !theirs.some((t) => t.id === p.id)) out.push(p);
  return out;
}
// A change id no two writers can share: the page, a running number for people, and a random tail.
export const newProposalId = (pageId, count, random = Math.random().toString(36).slice(2, 8)) => `${pageId}-${count + 1}-${random}`;
// Changes read one key at a time come back in key order; the board lists them as the old one-list layout did:
// oldest first, by when each was proposed, then by its running number.
const runningNumber = (id) => Number(String(id).split('-').at(-2)) || 0;
export const inCreationOrder = (proposals) => [...proposals].sort((a, b) => String(a.createdAt ?? '').localeCompare(String(b.createdAt ?? '')) || runningNumber(a.id) - runningNumber(b.id) || String(a.id).localeCompare(String(b.id)));
// Receipts in the order they were written: by version, then by sentence within the change.
const sentenceNumber = (id) => Number(String(id).split(':').at(-1)) || 0;
export const inReceiptOrder = (receipts) => [...receipts].sort((a, b) => (a.version ?? 0) - (b.version ?? 0) || sentenceNumber(a.id) - sentenceNumber(b.id));

// Required approvers for a space: the people every new change must name. The proposer is never required on their own change.
export const missingRequired = (required, reviewers, authorId) => (required ?? []).filter((r) => r.accountId !== authorId && !reviewers.some((x) => x.accountId === r.accountId));
// A review cycle: every N months the page's approvers confirm the wording still holds. No wording is proposed.
export function addMonths(day, months) {
  const d = new Date(`${day}T00:00:00Z`);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d.getUTCDate(), last));
  return target.toISOString().slice(0, 10);
}
export const periodicDue = (cycle, today) => Boolean(cycle?.months && cycle.next && cycle.next <= today);
export const newPeriodicReview = ({ pageId, version, reviewers, at }) => ({ pageId, version, reviewers: reviewers.map((r) => ({ accountId: r.accountId, name: r.name, role: r.role ?? '' })), confirmations: {}, openedAt: at, closedAt: null });
// One approver's "Still correct". When every named approver has said it, the review closes and becomes a receipt.
export function confirmPeriodic(review, reviewer, at) {
  if (!review.reviewers.some((r) => r.accountId === reviewer.accountId)) throw new Error('Only a named approver confirms this review.');
  const confirmations = { ...review.confirmations, [reviewer.accountId]: { name: reviewer.name, at } };
  const done = review.reviewers.every((r) => confirmations[r.accountId]);
  return { ...review, confirmations, closedAt: done ? at : null };
}
// Jira decisions newer than the version in force: a quiet flag that the page may need a change. It clears when a newer
// version publishes, or when someone confirms this version still holds after reading them. Plain date comparison.
export function decisionsAfter(decisions, { version, versionAt, check }) {
  const since = [versionAt, check && check.version === version ? check.at : null].filter(Boolean).sort().pop();
  if (!since) return [];
  return (decisions ?? []).filter((d) => d.at > since).sort((a, b) => (a.at < b.at ? 1 : -1));
}
// The receipts copied onto the page as a content property can be edited by anyone who can edit the page; the app's
// own copy cannot. Compared per receipt id on what a receipt proves: the sentence, the version and who approved it.
export function compareReceipts(stored, onPage) {
  if (!Array.isArray(onPage)) return { state: 'missing', differing: [] };
  const key = (r) => JSON.stringify([r.id, r.version, r.newText, r.oldText ?? null, (r.approvedBy ?? []).map((a) => [a.name, a.role, a.at, a.accountId ?? null])]);
  const theirs = new Map(onPage.map((r) => [r.id, key(r)]));
  const ours = new Map(stored.map((r) => [r.id, key(r)]));
  const differing = [...new Set([...ours.keys(), ...theirs.keys()])].filter((id) => ours.get(id) !== theirs.get(id));
  return { state: differing.length ? 'mismatch' : 'match', differing };
}

// ---- Round 9: the record says what it knows, and only that.
// The receipts property against the app's copy. No receipts anywhere is "none", not a match; a failed read is unknown.
export function receiptsPropertyState({ stored, ok, property }) {
  if (!ok) return { state: 'unknown', differing: [] };
  if (!property) return { state: stored.length ? 'missing' : 'none', differing: [] };
  return compareReceipts(stored, property.value?.receipts ?? null);
}
export function receiptsCheckText(check) {
  return {
    match: 'the copy on the page matches the app record',
    mismatch: `the copy on the page differs from the app record: ${(check.differing ?? []).join(', ')}`,
    missing: 'no copy on the page',
    unknown: 'couldn’t read the copy on the page',
    none: 'no receipts yet',
  }[check.state] ?? check.state;
}
// The rail's warnings: edited receipts and versions published outside are separate facts and both show.
export const railWarnings = ({ receiptsCheck, outside }) => ({ receipts: receiptsCheck?.state === 'mismatch' ? receiptsCheck.differing : null, outside: outside ?? [] });
// A version with no receipt: before the first receipt the app was not tracking yet; after it, someone edited around the app.
export function unrecordedVersionLabel(version, receiptVersions) {
  const first = receiptVersions.length ? Math.min(...receiptVersions) : Infinity;
  return version > first ? 'edited outside the app, no receipt' : 'no receipt on record (before tracking)';
}
// Overdue Must read: amber for the first week past the date, red after.
export function overdueTone(dueDate, today) {
  if (!dueDate || dueDate >= today) return null;
  const days = Math.round((Date.parse(today) - Date.parse(dueDate)) / 86400000);
  const real = (d) => { const t = Date.parse(d); return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === d.slice(0, 10); };
  if (!real(dueDate) || !real(today)) return null; // an impossible date (Feb 30) is not an overdue one
  return days <= 7 ? 'warn' : 'error';
}
// One reader against the version in force and the due date.
export function mustReadState(ack, version, due, today) {
  const read = ack?.version === version;
  if (read) return !due ? 'read' : ack.at.slice(0, 10) > due ? 'read late' : 'read on time';
  return due && due < today ? 'not read · overdue' : 'not read';
}
// The newest edit to the Must read people after the list was first set; null when it never changed.
export function mustReadChange(log) {
  const edits = (log ?? []).filter((e) => e.added?.length || e.removed?.length);
  return edits.length > 1 ? edits[edits.length - 1] : null;
}
// Whether a register row belongs in a dated file. The version in force always does; live Must read only when the
// period includes today; any other undated row is current state and stays out.
export function keepInPeriod({ type, at }, { from, to }, today) {
  if (!from && !to) return true;
  if (type === 'version') return true;
  const day = type === 'must read' ? today : (at ?? '').slice(0, 10);
  if (!day) return false;
  return (!from || day >= from) && (!to || day <= to);
}
// Must read at each due date across pages, newest first: on time, and who had not read by then.
// Whether a due-date result still matches the audit record taken with it, as the evidence pack and the register say it.
export const AUDIT_RECORD_LINE = { matches: 'matches its audit record', differs: 'does NOT match its audit record', missing: 'no audit record found' };
// A result stored before parts carries its full list; a newer header carries the counts and the first 100 not read.
export function dueDateResults(items) {
  return (items ?? []).map(({ pageId, pageTitle, snapshot: s }) => {
    const people = s.people ?? [];
    const notRead = s.notRead ?? people.filter((p) => !readOnTime(p)).map((p) => p.name);
    return { pageId, pageTitle, dueDate: s.dueDate, version: s.version, total: s.total ?? people.length, onTime: s.onTime ?? people.filter(readOnTime).length, notRead, notReadCount: s.notReadCount ?? notRead.length, groups: (s.groups ?? []).map((g) => ({ ...g, count: g.count ?? g.members?.length ?? 0 })) };
  }).sort((a, b) => (a.dueDate < b.dueDate ? 1 : a.dueDate > b.dueDate ? -1 : 0));
}
// Named people plus the members of each group, once each; a group read that failed adds nobody.
export function effectiveAudience(named, groups) {
  const out = [...(named ?? [])];
  const seen = new Set(out.map((p) => p.accountId));
  for (const g of groups ?? []) for (const m of g.members ?? []) if (!seen.has(m.accountId)) { seen.add(m.accountId); out.push({ accountId: m.accountId, name: m.name, via: g.name }); }
  return out;
}
// The audit chain: each record carries the hash of the one before it, so an edit, a removal or a reorder breaks the
// chain at that record. `sha256` is passed in (node crypto on the server, Web Crypto in the browser) and may be async.
// Keys sorted at every depth: Forge storage returns objects with their keys in alphabetical order, so a hash over
// the order the app wrote them in cannot be recomputed from what storage hands back.
export const canonicalJson = (v) => JSON.stringify(sortKeys(v));
const sortKeys = (v) => (Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v);
const CHAIN_FORMAT = 2; // records before format 2 hashed the entry in the order the app wrote its keys
const chainBody = (r) => canonicalJson({ v: CHAIN_FORMAT, n: r.n, prev: r.prev, entry: r.entry });
const earlierChainBody = (r, entry) => JSON.stringify({ n: r.n, prev: r.prev, entry });
export async function chainAppend(chain, entry, sha256) {
  const last = chain[chain.length - 1];
  const record = { v: CHAIN_FORMAT, n: (last?.n ?? 0) + 1, prev: last?.hash ?? null, entry };
  return [...chain, { ...record, hash: await sha256(chainBody(record)) }];
}
// `earlierEntries(entry)` lists the key orders an earlier-format entry may have been written in; one must match.
// `earlier` counts the records verified that way.
export async function verifyChain(chain, sha256, earlierEntries = (entry) => [entry]) {
  const list = chain ?? [];
  let earlier = 0;
  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    const prev = i ? list[i - 1].hash : null;
    if (r.n !== i + 1 || r.prev !== prev) return { ok: false, count: list.length, brokenAt: i + 1, earlier };
    if (r.v === CHAIN_FORMAT ? r.hash === await sha256(chainBody(r)) : await matchesAny(r, earlierEntries(r.entry), sha256)) { if (r.v !== CHAIN_FORMAT) earlier += 1; continue; }
    return { ok: false, count: list.length, brokenAt: i + 1, earlier };
  }
  return { ok: true, count: list.length, brokenAt: null, earlier };
}
async function matchesAny(r, entries, sha256) {
  for (const entry of entries) if (r.hash === await sha256(earlierChainBody(r, entry))) return true;
  return false;
}
// Page lock while a change is under review: only the app and the open changes' proposers keep edit rights, so nobody
// publishes around the review. Unlock removes only the people the lock added. No app account: never lock (it would
// lock the app out of its own publish).
export function lockPlan({ on, proposals, lock, appId, before }) {
  const open = proposals.filter((p) => isOpen(p) && !p.held);
  const wanted = on && open.length > 0;
  if (wanted && !lock) {
    if (!appId) return { action: 'none' };
    const users = [...new Set([appId, ...open.map((p) => p.authorId).filter((id) => id && id !== 'rovo')])];
    return { action: 'lock', users, added: users.filter((id) => !(before ?? []).includes(id)) };
  }
  if (!wanted && lock) return { action: 'unlock', remove: lock.added ?? [] };
  return { action: 'none' };
}
// Whether a report row waits on this person: a pending slot they hold or stand in for. The proposer's own slot counts
// only when they may approve it (sole approver); beside others it can never be pressed, so it is not theirs to act on.
export const waitsOn = (row, accountId) => row.pending.some((x) => (x.accountId === accountId && (row.authorId !== accountId || row.authorMayApprove)) || x.delegate === accountId);
// The audit chain in one line, as the board and the evidence pack say it; null when there is nothing to vouch for yet.
export function chainLine(check) {
  if (!check || !check.count) return null;
  if (!check.ok) return `Audit chain broken at record ${check.brokenAt} of ${check.count}`;
  return `Audit chain verified · ${check.count} record${check.count === 1 ? '' : 's'}${check.earlier ? ` · ${check.earlier} in the older format` : ''}`;
}

// Carried over: a page approved in another app before Policy Approvals, recorded once by a page editor as its starting
// point. Policy did not see that approval, so every receipt and line says so; the record is who typed it, when, and the
// SHA-256 of the version it covers.
export const CARRY_SOURCES = ['Comala Document Management', 'AppFox Approvals', 'Page Approval', 'Other'];
export function carryOverError({ receipts, proposals, source, approvers, approvedOn, today }) {
  if (receipts.length || proposals.some((p) => p.merged)) return 'This page already has approvals recorded in Policy Approvals, so there is nothing to carry over.';
  if (!String(source ?? '').trim()) return 'Say which app it was approved in.';
  if (!approvers?.length) return 'Add who approved it.';
  if (!/^\d{4}-\d\d-\d\d$/.test(approvedOn ?? '') || approvedOn > today) return 'Give the date it was approved, today or earlier.';
  return null;
}
export function carriedOverReceipts({ pageId, version, blocks, source, approvers, approvedOn, link, by, byId, at, storageSha }) {
  const carriedOver = { from: source.trim(), approvedOn, link: String(link ?? '').trim(), recordedBy: by, recordedById: byId, recordedAt: at, storageSha };
  return blocks.map((b, i) => ({
    id: `carried:${version}:${i}`, proposalId: null, pageId, version, title: `Carried over from ${carriedOver.from}`, reason: '', oldText: null, newText: b.text,
    proposedBy: '', approvedBy: approvers.map((a) => ({ name: a.name, role: String(a.role ?? '').trim(), at: approvedOn, accountId: a.accountId })),
    mergedBy: by, mergedById: byId, mergedAt: at, effectiveDate: approvedOn, carriedOver,
  }));
}
const isoDay = (d) => { const [y, m, day] = d.slice(0, 10).split('-').map(Number); return `${day} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1]} ${y}`; };
// "Carried over from Comala Document Management · approved by Head of Risk (Aida) on 3 March 2025 · recorded by Ben on 29 November 2026 · not approved in Policy"
// `dayOf` turns the recorded time into a calendar day; the browser passes the viewer's local day.
export function carriedOverLine(r, dayOf = (iso) => iso.slice(0, 10)) {
  const c = r.carriedOver;
  const who = r.approvedBy.map((a) => (a.role ? `${a.role} (${a.name})` : a.name)).join(', ');
  return `Carried over from ${c.from} · approved by ${who} on ${isoDay(c.approvedOn)} · recorded by ${c.recordedBy} on ${isoDay(dayOf(c.recordedAt))} · not approved in Policy`;
}
