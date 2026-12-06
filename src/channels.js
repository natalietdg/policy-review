// Channels: one Slack and one Teams webhook per site, pasted once, kept as a Forge secret. Posts go out after the
// write and never fail the action. Slack can also call back in (a slash command, a button) through the web trigger;
// each person pairs their own Slack member ID here, so who-is-who is never inferred from a name or an email.
import api, { route, webTrigger } from '@forge/api';
import { kvs, WhereConditions } from '@forge/kvs'; // named: the default import is undefined once bundled
import { createHmac, timingSafeEqual } from 'node:crypto';

const CHANNELS = 'channels'; // secret: { slackUrl, teamsUrl, signingSecret, siteUrl, homeUrl }
const pairKey = (slackUserId) => `slack:user:${slackUserId}`; // → { accountId, name }
const reverseKey = (accountId) => `slack:pair:${accountId}`; // → slackUserId, so the settings block can show it
const SLACK_HOOK = /^https:\/\/hooks\.slack\.com\/services\/[\w/-]+$/;
const TEAMS_HOOK = /^https:\/\/[\w.-]+\.(webhook\.office\.com|logic\.azure\.com)\/\S+$/;
const SLACK_ID = /^[UW][A-Z0-9]{6,}$/;
const codeKey = (code) => `slack:code:${code}`; // one-time pairing code handed out in Slack → { slackUserId, expires, pending }
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I
const CODE_TTL_MS = 15 * 60 * 1000;

// Site secrets may only be written from the admin surface; Forge supplies the module type, the browser cannot forge it.
const ADMIN_SURFACES = new Set(['jira:adminPage', 'confluence:globalSettings']);
export const isAdminSurface = (context) => ADMIN_SURFACES.has(context?.extension?.type);

const read = async () => (await kvs.getSecret(CHANNELS)) ?? {};

// The pairing is also kept on the person's Jira user property, so the sister app can offer it back with one click
// instead of asking for the member ID a second time. Forge storage is per app; the user property is per person.
const SHARED_PAIR = 'petal-slack-member';
// Off in the Marketplace copy: it is a Confluence-only app without Jira scopes, and a Confluence install cannot call Jira.
// Tests switch it on to keep covering the Jira paths.
export const jira = { calls: false };
const sharedPairRoute = (accountId) => route`/rest/api/3/user/properties/${SHARED_PAIR}?accountId=${accountId}`;
async function readSharedPair(accountId) {
  if (!jira.calls) return null;
  try {
    const res = await api.asUser().requestJira(sharedPairRoute(accountId));
    return res.ok ? (await res.json()).value ?? null : null;
  } catch { return null; }
}
async function writeSharedPair(accountId, value) {
  if (!jira.calls) return;
  try {
    const res = await api.asUser().requestJira(sharedPairRoute(accountId), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) });
    if (!res.ok) console.warn(`shared pairing not written: Jira ${res.status} ${(await res.text()).slice(0, 200)}`);
  } catch (e) { console.warn(`shared pairing not written: ${e.message}`); }
}

// Uninstall clean-up: every Slack pairing and pairing code this app holds, and each person's shared Jira property
// where this app wrote it (one Flora wrote stays for Flora). Stops at the deadline; Forge allows 55 s.
export async function forgetSlackPairings(appName, deadline = Date.now() + 45_000) {
  const counts = { pairings: 0, sharedRemoved: 0, sharedKept: 0, codes: 0, stoppedEarly: false };
  for (const { key, value: slackUserId } of await keysUnder('slack:pair:')) {
    if (Date.now() > deadline) { counts.stoppedEarly = true; break; }
    const accountId = key.slice('slack:pair:'.length);
    const removed = await removeSharedPairIfOurs(accountId, slackUserId, appName);
    counts[removed ? 'sharedRemoved' : 'sharedKept'] += 1;
    await kvs.delete(pairKey(slackUserId));
    await kvs.delete(key);
    counts.pairings += 1;
  }
  for (const { key } of await keysUnder('slack:code:')) { await kvs.delete(key); counts.codes += 1; }
  return counts;
}
async function removeSharedPairIfOurs(accountId, slackUserId, appName) {
  if (!jira.calls) return false;
  try {
    const res = await api.asApp().requestJira(sharedPairRoute(accountId));
    const shared = res.ok ? (await res.json()).value : null;
    if (shared?.from !== appName || shared?.slackUserId !== slackUserId) return false;
    const gone = await api.asApp().requestJira(sharedPairRoute(accountId), { method: 'DELETE' });
    if (!gone.ok) console.warn(`shared pairing not removed: Jira ${gone.status}`);
    return gone.ok;
  } catch (e) { console.warn(`shared pairing not removed: ${e.message}`); return false; }
}
async function keysUnder(prefix) {
  const out = [];
  let cursor;
  do {
    const q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(50);
    const { results = [], nextCursor } = await (cursor ? q.cursor(cursor) : q).getMany();
    out.push(...results);
    cursor = nextCursor;
  } while (cursor);
  return out;
}

export async function channelSettings(accountId, appName = '') {
  const c = await read();
  let inbound = null;
  try { inbound = await webTrigger.getUrl('slack-events'); } catch { inbound = null; }
  const slackUserId = accountId ? (await kvs.get(reverseKey(accountId))) ?? null : null;
  const shared = accountId && !slackUserId ? await readSharedPair(accountId) : null;
  const suggested = shared?.slackUserId && shared.from && shared.from !== appName ? { slackUserId: shared.slackUserId, from: shared.from } : null;
  return { slack: Boolean(c.slackUrl), teams: Boolean(c.teamsUrl), signing: Boolean(c.signingSecret), commentAll: Boolean(c.commentAll), tellReaders: c.tellReaders !== false, inbound, slackUserId, suggested };
}

// Save or clear each field; an empty string clears it. A newly saved webhook gets one test line.
export async function setChannels({ slackUrl, teamsUrl, signingSecret, siteUrl, appName, commentAll, tellReaders }) {
  const c = await read();
  const next = { ...c, siteUrl: siteUrl ?? c.siteUrl ?? null };
  if (slackUrl !== undefined) { if (slackUrl && !SLACK_HOOK.test(slackUrl.trim())) return { error: 'Not a Slack incoming-webhook URL (https://hooks.slack.com/services/…).' }; next.slackUrl = slackUrl.trim() || null; }
  if (teamsUrl !== undefined) { if (teamsUrl && !TEAMS_HOOK.test(teamsUrl.trim())) return { error: 'Not a Teams webhook URL (…webhook.office.com or …logic.azure.com).' }; next.teamsUrl = teamsUrl.trim() || null; }
  if (signingSecret !== undefined) next.signingSecret = signingSecret.trim() || null;
  if (typeof commentAll === 'boolean') next.commentAll = commentAll;
  if (typeof tellReaders === 'boolean') next.tellReaders = tellReaders;
  await kvs.setSecret(CHANNELS, next);
  const delivered = {};
  if (slackUrl && next.slackUrl) delivered.slack = await post(next.slackUrl, { text: `${appName} will post updates here.` });
  if (teamsUrl && next.teamsUrl) delivered.teams = await post(next.teamsUrl, teamsCard(`${appName} will post updates here.`));
  return { slack: Boolean(next.slackUrl), teams: Boolean(next.teamsUrl), signing: Boolean(next.signingSecret), commentAll: Boolean(next.commentAll), tellReaders: next.tellReaders !== false, delivered };
}

// Pairing from Slack: an unpaired person gets a one-time code in Slack (Slack signed the request, so the Slack side is
// proven); they type it here while logged in (Atlassian proves this side). Nothing is matched by name or email.
// `pending` is the Slack action that was refused for want of a pairing; it is replayed the moment the code is typed.
export async function issuePairCode(slackUserId, pending = null) {
  let code = '';
  for (let i = 0; i < 6; i += 1) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  await kvs.set(codeKey(code), { slackUserId, expires: Date.now() + CODE_TTL_MS, pending });
  return code;
}

// One person, one Slack identity, proved by the code Slack sends that person (anyone can copy a member ID). Empty unlinks.
// Returns the action Slack was holding for this code, if any, so the caller can run it now as the paired person.
export async function pairSlack({ accountId, name, slackUserId, appName = '' }) {
  const previous = await kvs.get(reverseKey(accountId));
  const code = (slackUserId ?? '').trim().toUpperCase();
  if (!code) {
    if (previous) await kvs.delete(pairKey(previous));
    await kvs.delete(reverseKey(accountId));
    return { slackUserId: null };
  }
  // The code is checked before the old link goes, so a typo leaves the person linked.
  if (code.length !== 6 || SLACK_ID.test(code)) return { error: 'Paste the 6-character code Slack gave you. Type the Slack command to get one.' };
  const issued = await kvs.get(codeKey(code));
  if (!issued || issued.expires < Date.now()) return { error: 'That code is unknown or older than 15 minutes. Type the Slack command again for a fresh one.' };
  await kvs.delete(codeKey(code));
  const id = issued.slackUserId;
  const pending = issued.pending ?? null;
  if (previous) await kvs.delete(pairKey(previous));
  await kvs.set(pairKey(id), { accountId, name });
  await kvs.set(reverseKey(accountId), id);
  if (appName) await writeSharedPair(accountId, { slackUserId: id, from: appName });
  return pending ? { slackUserId: id, pending } : { slackUserId: id };
}
export const pairedAccount = (slackUserId) => kvs.get(pairKey(slackUserId));

// Post one line everywhere that is set. Slack gets <url|label> links and optional blocks; Teams gets markdown.
// Slack reads & < > as control characters: a page title "<!channel>" would ping everyone. Links stay as built
// (siteLink escapes their labels) only when they point at this site: a typed "<https://evil|Open>" is escaped too.
const SLACK_LINK = /(<https?:[^|>\s]+\|[^>]*>)/;
const escapeSlack = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const originOf = (url) => { try { return new URL(url).origin; } catch { return null; } };
const isSiteLink = (link, site) => Boolean(site) && originOf(link.slice(1, link.indexOf('|'))) === originOf(site);
export const slackSafe = (text, site = '') => String(text).split(SLACK_LINK).map((part, i) => (i % 2 && isSiteLink(part, site) ? part : escapeSlack(part))).join('');
const safeBlocks = (node, site) => (Array.isArray(node) ? node.map((n) => safeBlocks(n, site)) : node && typeof node === 'object' ? Object.fromEntries(Object.entries(node).map(([k, v]) => [k, k === 'text' && typeof v === 'string' && node.type === 'mrkdwn' ? slackSafe(v, site) : safeBlocks(v, site)])) : node);
export async function notify(text, { blocks, skipSlack = false } = {}) {
  const c = await read();
  const out = {};
  if (c.slackUrl && !skipSlack) out.slack = await post(c.slackUrl, blocks ? { text: slackSafe(text, c.siteUrl), blocks: safeBlocks(blocks, c.siteUrl) } : { text: slackSafe(text, c.siteUrl) });
  if (c.teamsUrl) out.teams = await post(c.teamsUrl, teamsCard(toMarkdown(text, c.siteUrl)));
  return out;
}
// Teams: only links to this site become markdown links; a typed "[Approve](https://evil)" loses its link syntax.
const plainMarkdown = (t) => t.replace(/\]\s*\(/g, '] (');
export const toMarkdown = (text, site = '') => String(text).split(SLACK_LINK).map((part, i) => {
  if (!(i % 2) || !isSiteLink(part, site)) return plainMarkdown(part);
  const [, url, label] = part.match(/^<(https?:[^|>]+)\|([^>]*)>$/);
  return `[${label.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/[[\]]/g, '')}](${url})`;
}).join('');
const teamsCard = (text) => ({ type: 'message', attachments: [{ contentType: 'application/vnd.microsoft.card.adaptive', content: { type: 'AdaptiveCard', version: '1.4', body: [{ type: 'TextBlock', text, wrap: true }] } }] });

async function post(url, payload) {
  try {
    const res = await api.fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    return res.ok;
  } catch { return false; }
}

// A Slack link to something on the site, or plain text when the site URL was never stored.
export async function siteLink(path, label) {
  const c = await read();
  return c.siteUrl ? `<${c.siteUrl}${path}|${escapeSlack(label)}>` : label;
}

// Site setting, off by default: page comments for every event, not only the ones that ask someone to act.
export async function commentAll() { return Boolean((await read()).commentAll); }
// Site setting, on by default: Must read readers are mentioned when a version goes live. An admin can turn it off.
export async function tellReadersAtPublish() { return (await read()).tellReaders !== false; }
export async function siteUrl() { return (await read()).siteUrl ?? ''; }

// The person's own page (My focus, the board), learned from the resolver context the first time the panel loads,
// so a Slack reply can link straight to it. Written only when it changes; read by the Slack handlers.
export async function rememberHome(url) {
  if (!url) return;
  const c = await read();
  if (c.homeUrl !== url) await kvs.setSecret(CHANNELS, { ...c, homeUrl: url });
}
export async function homeUrl() { return (await read()).homeUrl ?? ''; }

// Inbound: Slack signs every request with the app's signing secret; nothing is read from a request that fails it.
export async function verifySlack(request) {
  const { signingSecret } = await read();
  if (!signingSecret) return { ok: false, status: 403, reason: 'Slack signing secret not set in the app.' };
  const h = (name) => { const key = Object.keys(request.headers ?? {}).find((k) => k.toLowerCase() === name); const v = key ? request.headers[key] : undefined; return Array.isArray(v) ? v[0] : v; };
  const ts = h('x-slack-request-timestamp'); const sig = h('x-slack-signature');
  if (!ts || !sig || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return { ok: false, status: 401, reason: 'Missing or stale Slack signature.' };
  const expected = 'v0=' + createHmac('sha256', signingSecret).update(`v0:${ts}:${request.body ?? ''}`).digest('hex');
  const a = Buffer.from(expected); const b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, status: 401, reason: 'Bad Slack signature.' };
  return { ok: true };
}
export const parseForm = (body) => Object.fromEntries(new URLSearchParams(body ?? ''));
export const slackResponse = (text, inChannel = false, status = 200) => ({ statusCode: status, headers: { 'Content-Type': ['application/json'] }, body: JSON.stringify({ response_type: inChannel ? 'in_channel' : 'ephemeral', text }) });
export const respond = (responseUrl, payload) => post(responseUrl, payload);
