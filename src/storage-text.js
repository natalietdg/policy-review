// The page body in Confluence storage format, read as paragraphs and written back with one exact sentence replaced.
// Nothing is reflowed: a change is a paragraph's text swapped for another, so the diff is exactly what the author typed.
// A table cell is a block too, so a rate inside a table is diffed and marked like a paragraph. A cell's own <p> is
// inside the cell match, so it is never counted twice.
const BLOCK = /<(td|th|p|h[1-6]|li)\b[^>]*>([\s\S]*?)<\/\1>/g;
const TAG = /<[^>]+>/g;
const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ', '&rsquo;': '\u2019', '&lsquo;': '\u2018', '&rdquo;': '\u201d', '&ldquo;': '\u201c', '&hellip;': '\u2026', '&ndash;': '\u2013', '&mdash;': '\u2014' };
// numeric references (&#8217; or &#x2019;) decode to their character; named ones come from the table above

// Editor-only placeholders and macro settings are not words on the page: a status macro's colour, a layout's options,
// a "type / to add" hint. Only a macro's title parameter and its rich-text body are what a reader sees.
const PLACEHOLDER = /<ac:placeholder\b[^>]*>[\s\S]*?<\/ac:placeholder>/g;
const HIDDEN_PARAMETER = /<ac:parameter\b(?![^>]*ac:name="title")[^>]*>[\s\S]*?<\/ac:parameter>/g;
// Tags become spaces, not nothing, so two cells or two inline nodes never glue into one word.
export const decode = (html) => html.replace(PLACEHOLDER, '').replace(HIDDEN_PARAMETER, '').replace(TAG, ' ').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&(amp|lt|gt|quot|nbsp|rsquo|lsquo|rdquo|ldquo|hellip|ndash|mdash);/g, (m) => ENTITIES[m]).replace(/\s+/g, ' ').trim();
export const encode = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Every paragraph, heading and list item of the page, with the heading it sits under, in page order.
export function blocksOf(storage) {
  const blocks = [];
  let heading = '';
  for (const m of storage.matchAll(BLOCK)) {
    const text = decode(m[2]);
    if (!text) continue;
    if (/^h[1-6]$/.test(m[1])) heading = text;
    blocks.push({ tag: m[1], text, heading, index: m.index });
  }
  return blocks;
}

// Apply changes to the storage body. A change names the exact current text; if that text is no longer on the page,
// the change conflicts and nothing is written. The caller shows the conflict instead of merging.
export function applyChanges(storage, changes) {
  let out = storage;
  const conflicts = [];
  for (const change of changes) {
    const blocks = blocksOf(out);
    const hit = change.oldText ? blocks.find((b) => b.text === change.oldText) : null;
    if (change.oldText && !hit) { conflicts.push(change); continue; }
    if (hit) {
      const open = out.indexOf('>', hit.index) + 1;
      const close = out.indexOf(`</${hit.tag}>`, open);
      // A cell keeps a paragraph inside it, as Confluence writes cells.
      const inner = hit.tag === 'td' || hit.tag === 'th' ? `<p>${encode(change.newText)}</p>` : encode(change.newText);
      out = out.slice(0, open) + inner + out.slice(close);
    } else if (change.after) {
      // An added sentence goes in a new paragraph after the block it follows.
      const anchor = blocks.find((b) => b.text === change.after);
      if (!anchor) { conflicts.push(change); continue; }
      const close = out.indexOf(`</${anchor.tag}>`, anchor.index) + anchor.tag.length + 3;
      out = out.slice(0, close) + `<p>${encode(change.newText)}</p>` + out.slice(close);
    } else {
      out += `<p>${encode(change.newText)}</p>`;
    }
  }
  return { storage: out, conflicts };
}

// The sentence-level diff between the published page and a draft of it. A block replaced in the same gap is one change
// (old for new); a block with nothing to replace is an addition placed after the block it follows; a block that is gone
// is a removal (new text empty). Blocks are matched by exact text, so nothing is guessed about what the author meant.
export function diffBlocks(before, after) {
  const a = before.map((b) => b.text);
  const b = after.map((x) => x.text);
  const n = a.length;
  const m = b.length;
  const lcs = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const changes = [];
  let i = 0;
  let j = 0;
  let anchor = null;
  let removed = [];
  let added = [];
  const flush = () => {
    while (removed.length && added.length) changes.push({ oldText: removed.shift(), newText: added.shift() });
    for (const text of removed) changes.push({ oldText: text, newText: '' });
    for (const text of added) { changes.push({ oldText: null, newText: text, after: anchor ?? undefined }); anchor = text; }
    removed = [];
    added = [];
  };
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { flush(); anchor = a[i]; i++; j++; }
    else if (j < m && (i >= n || lcs[i][j + 1] >= lcs[i + 1][j])) { added.push(b[j]); j++; }
    else { removed.push(a[i]); i++; }
  }
  flush();
  return changes;
}

// Jira issues the page names through Jira macros: the page's own evidence of which work it governs.
const JIRA_MACRO = /<ac:structured-macro[^>]*ac:name="jira"[\s\S]*?<ac:parameter ac:name="key">([A-Z][A-Z0-9]+-\d+)<\/ac:parameter>/g;
export const issueKeysOn = (storageFormat) => [...new Set([...storageFormat.matchAll(JIRA_MACRO)].map((m) => m[1]))];
