// A fake Forge runtime for driving src/index.js end to end: app storage, one Confluence site and the webhooks.
// Each test file mocks @forge/api, @forge/kvs and @forge/resolver with these, then resets them per test.
export const state = { plain: {}, secrets: {}, pages: {}, versions: {}, comments: [], created: [], posts: [], properties: {}, me: { accountId: 'priya', displayName: 'Priya' } };

export function reset() {
  state.plain = {}; state.secrets = { channels: { slackUrl: 'https://hooks.slack.com/services/T/B/x', siteUrl: 'https://x.atlassian.net', homeUrl: 'https://x.atlassian.net/wiki/apps/a/b/board' } }; // a board link puts ?page=…&change= in comments
  state.pages = {}; state.versions = {}; state.commentsFail = false; state.comments = []; state.properties = {}; state.created = []; state.posts = [];
  state.me = { accountId: 'priya', displayName: 'Priya' };
  state.userProperties = {}; state.privacyStatus = {}; state.privacyCalls = []; state.readOnly = false; state.cannotEdit = []; state.readRestricted = []; state.groupReads = 0; state.groups = {}; state.names = {};
}

const clone = (v) => (v === undefined ? undefined : structuredClone(v));
// Forge KVS returns objects with their keys in alphabetical order (seen live on 2026-11-21); stored values do here too.
const sortedKeys = (v) => (Array.isArray(v) ? v.map(sortedKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortedKeys(v[k])])) : v);
export const kvs = {
  get: async (k) => clone(state.plain[k]),
  set: async (k, v, options) => {
    if (options?.keyPolicy === 'FAIL_IF_EXISTS' && state.plain[k] !== undefined) { const e = new Error('key exists'); e.code = 'KEY_ALREADY_EXISTS'; throw e; }
    state.plain[k] = sortedKeys(clone(v));
  },
  delete: async (k) => { delete state.plain[k]; },
  getSecret: async (k) => clone(state.secrets[k]),
  setSecret: async (k, v) => { state.secrets[k] = clone(v); },
  deleteSecret: async (k) => { delete state.secrets[k]; },
  query: () => {
    let prefix = '';
    const q = { where: (_f, p) => { prefix = p; return q; }, limit: () => q, cursor: () => q, getMany: async () => ({ results: Object.keys(state.plain).filter((k) => k.startsWith(prefix)).map((key) => ({ key, value: clone(state.plain[key]) })) }) };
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
  if ((m = /^\/wiki\/api\/v2\/pages\/(\d+)\/properties/.exec(path))) { if (method === 'GET') return json(200, { results: [] }); state.properties[m[1]] = body; return json(200, {}); }
  if ((m = /^\/wiki\/api\/v2\/pages\/(\d+)\?draft=true/.exec(path))) return json(204, {});
  if ((m = /^\/wiki\/api\/v2\/pages\/(\d+)\?body-format=storage&get-draft=true/.exec(path))) return json(404, {});
  if ((m = /^\/wiki\/rest\/api\/content\/(\d+)\/restriction\/byOperation\/read/.exec(path))) return json(200, { operation: 'read', restrictions: { user: { results: state.readRestricted.includes(m[1]) ? [{ accountId: 'grace' }] : [] }, group: { results: [] } } }); // readRestricted: pages only some people can read
  if ((m = /^\/wiki\/rest\/api\/group\/([^/]+)\/membersByGroupId/.exec(path))) { state.groupReads++; return json(200, { results: state.groups[m[1]] ?? [], size: 0 }); }
  if ((m = /^\/wiki\/rest\/api\/content\/(\d+)\/permission\/check/.exec(path))) return json(200, { hasPermission: !(state.cannotEdit ?? []).includes(JSON.parse(init?.body ?? '{}').subject?.identifier) }); // cannotEdit: accounts that lost edit rights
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
// Jira: only the petal-slack-member user property, kept per account in state.userProperties; anything else is a 404.
async function jira(path, init = {}) {
  const m = /^\/rest\/api\/3\/user\/properties\/petal-slack-member\?accountId=(.+)$/.exec(path);
  if (!m) return json(404, {});
  const method = init.method ?? 'GET';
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
  // Personal data reporting: answers from state.privacyStatus (accountId → 'closed' | 'updated'); every call is kept.
  privacy: { reportPersonalData: async (accounts) => { state.privacyCalls.push(accounts); return accounts.filter((a) => state.privacyStatus[a.accountId]).map((a) => ({ accountId: a.accountId, status: state.privacyStatus[a.accountId] })); } },
};

// The resolver keeps each definition so a test calls it by name, the way the panel's invoke does.
export const resolverModule = { default: class { constructor() { this.defs = {}; } define(name, fn) { this.defs[name] = fn; } getDefinitions() { return this.defs; } } };

// A page and its first version in the fake site.
export function addPage({ id = '1', title = 'Service fee schedule', version = 7, storage = '<p>The support fee is RM 40 per seat a month.</p><p>Invoices are payable within 30 days.</p>', spaceId = 'S1' } = {}) {
  state.pages[id] = { id, title, version, storage, spaceId };
  return state.pages[id];
}
// Every comment posted on a page, as text with mentions shown as @accountId.
export const commentsOn = (pageId) => state.comments.filter((c) => c.pageId === pageId).map((c) => c.body.value.replace(/<ac:link><ri:user ri:account-id="([^"]+)" \/><\/ac:link>/g, '@$1').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
export const slackTexts = () => state.posts.filter((p) => p.url.includes('hooks.slack.com')).map((p) => p.body.text);
