// A fake Forge runtime for driving src/index.js end to end: app storage, one Confluence site and the webhooks.
// Each test file mocks @forge/api, @forge/kvs and @forge/resolver with these, then resets them per test.
export const state = { plain: {}, secrets: {}, pages: {}, versions: {}, comments: [], created: [], posts: [], properties: {}, queued: [], me: { accountId: 'priya', displayName: 'Priya' } };

export function reset() {
  state.plain = {}; state.secrets = { channels: { slackUrl: 'https://hooks.slack.com/services/T/B/x', siteUrl: 'https://x.atlassian.net', homeUrl: 'https://x.atlassian.net/wiki/apps/a/b/board' } }; // a board link puts ?page=…&change= in comments
  state.pages = {}; state.versions = {}; state.commentsFail = false; state.comments = []; state.properties = {}; state.pageProperties = {}; state.created = []; state.posts = []; state.queued = [];
  state.me = { accountId: 'priya', displayName: 'Priya' };
  state.userProperties = {}; state.readOnly = false; state.cannotEdit = []; state.cannotView = []; state.cannotCreateIn = []; state.cannotBrowse = {}; state.permissionCheckFails = false; state.permissionChecks = []; state.jiraComments = []; state.jiraFlags = {}; state.readRestricted = []; state.groupReads = 0; state.groups = {}; state.names = {};
  batchGetMissing.as = 'omitted';
}

const clone = (v) => (v === undefined ? undefined : structuredClone(v));
// Forge KVS returns objects with their keys in alphabetical order (seen live on 2026-11-21); stored values do here too.
const sortedKeys = (v) => (Array.isArray(v) ? v.map(sortedKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortedKeys(v[k])])) : v);

// Forge KVS limits (developer.atlassian.com/platform/forge/limits-kvs-ce, kvs-batch, kvs-api-query), enforced here
// so a test that writes what production would refuse fails the same way.
export const VALUE_LIMIT_BYTES = 240 * 1024;
export const BATCH_LIMIT_KEYS = 25;
export const QUERY_DEFAULT_LIMIT = 10, QUERY_MAX_LIMIT = 100;
export const valueBytes = (v) => Buffer.byteLength(JSON.stringify(v) ?? '', 'utf8');
const kvsError = (code, message) => Object.assign(new Error(message), { code });
function refuseOversize(key, value) {
  const bytes = valueBytes(value);
  if (bytes > VALUE_LIMIT_BYTES) throw kvsError('VALUE_TOO_LARGE', `value for ${key} is ${(bytes / 1024).toFixed(1)} KiB, over the 240 KiB limit`);
}
function refuseBadBatch(items) {
  if (items.length > BATCH_LIMIT_KEYS) throw kvsError('BATCH_TOO_LARGE', `batch of ${items.length} keys, over the ${BATCH_LIMIT_KEYS}-key limit`);
  if (new Set(items.map((i) => i.key)).size !== items.length) throw kvsError('DUPLICATE_KEYS', 'a batch names the same key twice');
}
function setPlain(k, v, options) {
  if (options?.keyPolicy === 'FAIL_IF_EXISTS' && state.plain[k] !== undefined) throw kvsError('KEY_ALREADY_EXISTS', 'key exists');
  refuseOversize(k, v);
  state.plain[k] = sortedKeys(clone(v));
}
// Whether batchGet lists a missing key in failedKeys (KEY_NOT_FOUND) or leaves it out: Forge's docs do not say, so tests can flip it.
export const batchGetMissing = { as: 'omitted' };
export const kvs = {
  get: async (k) => clone(state.plain[k]),
  set: async (k, v, options) => setPlain(k, v, options),
  delete: async (k) => { delete state.plain[k]; },
  getSecret: async (k) => clone(state.secrets[k]),
  setSecret: async (k, v) => { state.secrets[k] = clone(v); },
  deleteSecret: async (k) => { delete state.secrets[k]; },
  // Each item lands or fails on its own: a refused value is reported in failedKeys, the rest are written.
  batchSet: async (items) => {
    refuseBadBatch(items);
    const successfulKeys = [], failedKeys = [];
    for (const { key, value, options } of items) {
      try { setPlain(key, value, options); successfulKeys.push({ key }); } catch (e) { failedKeys.push({ key, error: { code: e.code, message: e.message } }); }
    }
    return { successfulKeys, failedKeys };
  },
  batchGet: async (items) => {
    refuseBadBatch(items);
    const successfulKeys = [], failedKeys = [];
    for (const { key } of items) {
      if (state.plain[key] !== undefined) successfulKeys.push({ key, value: clone(state.plain[key]) });
      else if (batchGetMissing.as === 'failed') failedKeys.push({ key, error: { code: 'KEY_NOT_FOUND', message: 'Provided key does not exist' } });
    }
    return { successfulKeys, failedKeys };
  },
  batchDelete: async (items) => {
    refuseBadBatch(items);
    for (const { key } of items) delete state.plain[key];
    return { successfulKeys: items.map(({ key }) => ({ key })), failedKeys: [] };
  },
  // Key order, at most 100 a page, and a cursor to the next page when there is one.
  query: () => {
    let prefix = '', limit = QUERY_DEFAULT_LIMIT, after = null;
    const q = {
      where: (_f, p) => { prefix = p; return q; },
      limit: (n) => { if (n > QUERY_MAX_LIMIT) throw kvsError('INVALID_LIMIT', `query limit ${n} is over ${QUERY_MAX_LIMIT}`); limit = n; return q; },
      cursor: (c) => { after = c; return q; },
      getMany: async () => {
        const keys = Object.keys(state.plain).filter((k) => k.startsWith(prefix) && (after === null || k > after)).sort();
        const page = keys.slice(0, limit);
        return { results: page.map((key) => ({ key, value: clone(state.plain[key]) })), nextCursor: keys.length > limit ? page.at(-1) : undefined };
      },
    };
    return q;
  },
};
export const kvsModule = { default: kvs, kvs, WhereConditions: { beginsWith: (s) => s } };

const json = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
// The Confluence REST calls the app makes, answered from `state`; anything else is a 404.
async function confluence(path, init = {}) {
  const method = init.method ?? 'GET';
  const body = init.body ? JSON.parse(init.body) : null;
  let m;
  if (path.startsWith('/wiki/rest/api/user/current')) return json(200, state.me);
  if ((m = /^\/wiki\/rest\/api\/user\?accountId=(.+)$/.exec(path))) return json(200, { displayName: state.names?.[m[1]] ?? m[1] });
  if (path === '/wiki/api/v2/footer-comments' && method === 'POST' && state.commentsFail) return json(403, {});
  // Confluence parses storage as XHTML: a bare & (not an entity) refuses the whole comment, as the live site does.
  const BARE_AMP = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/i;
  if (path === '/wiki/api/v2/footer-comments' && method === 'POST' && BARE_AMP.test(body.body?.value ?? '')) return json(400, { errors: [{ title: 'Error parsing xhtml' }] });
  if (path === '/wiki/api/v2/footer-comments' && method === 'POST') { state.comments.push(body); return json(200, { id: String(state.comments.length) }); }
  if (path === '/wiki/api/v2/pages' && method === 'POST') {
    if (Object.values(state.pages).some((p) => p.spaceId === body.spaceId && p.title === body.title)) return json(400, { message: 'A page with this title already exists' });
    const id = String(9000 + state.created.length);
    state.created.push({ id, ...body });
    state.pages[id] = { id, title: body.title, version: 1, storage: body.body.value, spaceId: body.spaceId, parentId: body.parentId ?? null };
    return json(200, { id, _links: { webui: `/spaces/x/pages/${id}` } });
  }
  if ((m = /^\/wiki\/api\/v2\/pages\/(\d+)\/versions/.exec(path))) return json(200, { results: state.versions[m[1]] ?? [], _links: {} });
  if ((m = /^\/wiki\/api\/v2\/pages\/(\d+)\/properties/.exec(path))) return contentProperty(m[1], path, method, body);
  if ((m = /^\/wiki\/api\/v2\/pages\/(\d+)\?draft=true/.exec(path))) return json(204, {});
  if ((m = /^\/wiki\/api\/v2\/pages\/(\d+)\?body-format=storage&get-draft=true/.exec(path))) return json(404, {});
  if ((m = /^\/wiki\/rest\/api\/content\/(\d+)\/restriction\/byOperation\/read/.exec(path))) return json(200, { operation: 'read', restrictions: { user: { results: state.readRestricted.includes(m[1]) ? [{ accountId: 'grace' }] : [] }, group: { results: [] } } }); // readRestricted: pages only some people can read
  if ((m = /^\/wiki\/rest\/api\/group\/([^/]+)\/membersByGroupId/.exec(path))) { state.groupReads++; return json(200, { results: state.groups[m[1]] ?? [], size: 0 }); }
  if ((m = /^\/wiki\/rest\/api\/content\/(\d+)\/permission\/check/.exec(path))) return permissionCheck(m[1], body);
  if ((m = /^\/wiki\/api\/v2\/spaces\/([^/]+)\/operations/.exec(path))) return json(200, { operations: [{ operation: 'read', targetType: 'space' }, ...(state.cannotCreateIn.includes(m[1]) ? [] : [{ operation: 'create', targetType: 'page' }])] }); // cannotCreateIn: spaces the viewer can't add pages to
  if ((m = /^\/wiki\/api\/v2\/pages\/(\d+)\/operations/.exec(path))) return json(200, { operations: state.readOnly ? [{ operation: 'read' }] : [{ operation: 'update' }] }); // readOnly: a test's viewer who cannot edit
  if ((m = /^\/wiki\/api\/v2\/pages\/(\d+)(\?|$)/.exec(path))) {
    const page = state.pages[m[1]];
    if (!page) return json(404, {});
    page.bodies ??= { [page.version]: page.storage }; // every published body, so ?version=N reads an older one
    if (method === 'PUT') { page.storage = body.body.value; page.version = body.version.number; page.message = body.version.message; page.bodies[page.version] = page.storage; (state.versions[page.id] ??= []).unshift({ number: page.version, message: page.message }); return json(200, { version: { number: page.version } }); }
    const asked = Number(/[?&]version=(\d+)/.exec(path)?.[1] ?? 0);
    if (asked && asked !== page.version) return page.bodies[asked] === undefined ? json(404, {}) : json(200, { id: page.id, title: page.title, spaceId: page.spaceId, status: 'historical', version: { number: asked }, body: { storage: { value: page.bodies[asked] } } });
    return json(200, { id: page.id, title: page.title, spaceId: page.spaceId, parentId: page.parentId ?? null, parentType: page.parentId ? 'page' : null, status: 'current', version: { number: page.version, createdAt: page.versionAt ?? '2026-11-01T00:00:00.000Z', message: page.message ?? '' }, body: { storage: { value: page.storage } } });
  }
  return json(404, {});
}
// Confluence's permission check for another account, per account: cannotView loses read and update, cannotEdit only update.
function permissionCheck(pageId, body) {
  const accountId = body?.subject?.identifier, operation = body?.operation;
  state.permissionChecks.push({ pageId, accountId, operation });
  if (state.permissionCheckFails) return json(500, {});
  const lost = state.cannotView.includes(accountId) || (operation !== 'read' && state.cannotEdit.includes(accountId));
  return json(200, { hasPermission: !lost });
}
// Content properties per page and key, as Confluence keeps them: a value over 32 KB is refused. `state.properties`
// holds the last body written to the receipts property, as older tests read it.
export const PROPERTY_LIMIT_BYTES = 32 * 1024;
function contentProperty(pageId, path, method, body) {
  const kept = (state.pageProperties[pageId] ??= {});
  const byId = (id) => Object.values(kept).find((p) => p.id === id);
  const id = /\/properties\/([^/?]+)/.exec(path)?.[1];
  if (method === 'GET') { const key = new URL(path, 'https://x').searchParams.get('key'); return json(200, { results: key ? (kept[key] ? [kept[key]] : []) : Object.values(kept) }); }
  if (method === 'DELETE') { const p = byId(id); if (!p) return json(404, {}); delete kept[p.key]; return json(204, {}); }
  if (valueBytes(body.value) > PROPERTY_LIMIT_BYTES) return json(400, { errors: [{ title: 'Content property value too large' }] });
  if (body.key === 'policy-review-receipts') state.properties[pageId] = body;
  if (method === 'PUT') { const p = byId(id); if (!p) return json(404, {}); kept[p.key] = { ...p, value: body.value, version: { number: body.version.number } }; return json(200, kept[p.key]); }
  if (kept[body.key]) return json(409, {});
  kept[body.key] = { id: `prop-${pageId}-${body.key}`, key: body.key, value: body.value, version: { number: 1 } };
  return json(200, kept[body.key]);
}
// Jira: the petal-slack-member user property (state.userProperties), issues by key, their comments and flags, and the
// browse check per account (state.cannotBrowse: accountId → keys). Anything else is a 404.
const issueId = (key) => String(10000 + Number(key.split('-')[1]));
async function jira(path, init = {}) {
  const method = init.method ?? 'GET';
  let i;
  if ((i = /^\/rest\/api\/3\/issue\/([A-Z][A-Z0-9]+-\d+)\?fields=/.exec(path))) return json(200, { id: issueId(i[1]), key: i[1] });
  if ((i = /^\/rest\/api\/3\/issue\/([A-Z][A-Z0-9]+-\d+)\/comment$/.exec(path)) && method === 'POST') { state.jiraComments.push({ key: i[1], body: JSON.parse(init.body) }); return json(201, {}); }
  if ((i = /^\/rest\/api\/3\/issue\/([A-Z][A-Z0-9]+-\d+)\/properties\/policy-review-flags$/.exec(path))) {
    if (method === 'PUT') { state.jiraFlags[i[1]] = JSON.parse(init.body); return json(200, {}); }
    return i[1] in state.jiraFlags ? json(200, { value: state.jiraFlags[i[1]] }) : json(404, {});
  }
  if (path === '/rest/api/3/permissions/check' && method === 'POST') {
    const { accountId, projectPermissions = [] } = JSON.parse(init.body);
    const blocked = (state.cannotBrowse[accountId] ?? []).map(issueId);
    return json(200, { projectPermissions: projectPermissions.map((pp) => ({ permission: pp.permissions[0], issues: (pp.issues ?? []).filter((id) => !blocked.includes(String(id))) })) });
  }
  const m = /^\/rest\/api\/3\/user\/properties\/petal-slack-member\?accountId=(.+)$/.exec(path);
  if (!m) return json(404, {});
  if (method === 'PUT') { state.userProperties[m[1]] = JSON.parse(init.body); return json(200, {}); }
  if (method === 'DELETE') { delete state.userProperties[m[1]]; return json(204, {}); }
  return m[1] in state.userProperties ? json(200, { key: 'petal-slack-member', value: state.userProperties[m[1]] }) : json(404, {});
}
const client = { requestConfluence: async (path, init) => confluence(String(path), init), requestJira: async (path, init) => jira(String(path), init) };
const route = (strings, ...values) => strings.reduce((out, s, i) => out + s + (i < values.length ? values[i] : ''), '');
export const apiModule = {
  default: { asUser: () => client, asApp: () => client, fetch: async (url, init) => { state.posts.push({ url, body: JSON.parse(init.body) }); return { ok: true }; } },
  route,
  webTrigger: { getUrl: async () => 'https://trigger.example/x' },
};

// @forge/events: push records each event in state.queued (body required, 50 events and 200 KB a push, as Forge enforces);
// deliver hands them to the consumer, as Forge would after the trigger has answered.
let jobs = 0;
export const eventsModule = {
  Queue: class {
    constructor({ key }) { this.key = key; }
    async push(events) {
      const list = [].concat(events);
      if (list.length > 50) throw new Error('Too many events');
      if (JSON.stringify(list).length > 200 * 1024) throw new Error('Payload too big');
      if (list.some((e) => !e?.body || typeof e.body !== 'object')) throw new Error('Event body must be an object.');
      const jobId = `job-${++jobs}`;
      for (const e of list) state.queued.push({ queueName: this.key, jobId, body: structuredClone(e.body) });
      return { jobId };
    }
  },
};
// Runs every queued event through the consumer and empties the queue; times > 1 delivers each copy again (at least once).
export async function deliver(consumer, { times = 1 } = {}) {
  const events = state.queued.splice(0);
  for (const event of events) for (let i = 0; i < times; i++) await consumer(structuredClone(event));
  return events.length;
}

// The resolver keeps each definition so a test calls it by name, the way the panel's invoke does.
export const resolverModule = { default: class { constructor() { this.defs = {}; } define(name, fn) { this.defs[name] = fn; } getDefinitions() { return this.defs; } } };

// A page and its first version in the fake site.
export function addPage({ id = '1', title = 'Service fee schedule', version = 7, storage = '<p>The support fee is RM 40 per seat a month.</p><p>Invoices are payable within 30 days.</p>', spaceId = 'S1' } = {}) {
  state.pages[id] = { id, title, version, storage, spaceId };
  return state.pages[id];
}
// Every comment posted on a page, as text with mentions shown as @accountId.
// Edits a page's stored changes in both layouts (one key per change, and the old list kept as a mirror).
// The edit may change its copy in place or return a new one.
export function editChanges(pageId, edit) {
  const apply = (x) => { const copy = clone(x); return edit(copy) ?? copy; };
  const legacyKey = `proposals:${pageId}`;
  if (state.plain[legacyKey]) state.plain[legacyKey] = state.plain[legacyKey].map(apply);
  for (const key of Object.keys(state.plain)) if (key.startsWith(`proposal:${pageId}:`)) state.plain[key] = apply(state.plain[key]);
}
export const commentsOn = (pageId) => state.comments.filter((c) => c.pageId === pageId).map((c) => c.body.value.replace(/<ac:link><ri:user ri:account-id="([^"]+)" \/><\/ac:link>/g, '@$1').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
export const slackTexts = () => state.posts.filter((p) => p.url.includes('hooks.slack.com')).map((p) => p.body.text);
