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

// The block's inner storage read as the text a reader sees, character by character, each character knowing the
// source span it came from. Tags, placeholders and hidden macro settings are kept apart so a write can leave them alone.
function textMap(inner) {
  const SKIP = new RegExp(`${PLACEHOLDER.source}|${HIDDEN_PARAMETER.source}|<[^>]+>|&#x[0-9a-f]+;|&#\\d+;|&(?:amp|lt|gt|quot|nbsp|rsquo|lsquo|rdquo|ldquo|hellip|ndash|mdash);`, 'gi');
  const raw = []; // { ch, from, to, tag }
  let at = 0;
  for (const m of inner.matchAll(SKIP)) {
    for (let k = at; k < m.index; k++) raw.push({ ch: inner[k], from: k, to: k + 1, tag: false });
    const tok = m[0];
    if (tok.startsWith('<ac:placeholder') || tok.startsWith('<ac:parameter')) raw.push({ ch: '', from: m.index, to: m.index + tok.length, tag: true });
    else if (tok.startsWith('<')) raw.push({ ch: ' ', from: m.index, to: m.index + tok.length, tag: true });
    else raw.push({ ch: decode(tok) || ' ', from: m.index, to: m.index + tok.length, tag: false });
    at = m.index + tok.length;
  }
  for (let k = at; k < inner.length; k++) raw.push({ ch: inner[k], from: k, to: k + 1, tag: false });
  // Whitespace runs collapse to one character and the ends are trimmed, as decode does; each kept character spans its run.
  const out = [];
  for (const r of raw) {
    if (r.ch === '') continue;
    const space = /\s/.test(r.ch);
    const last = out[out.length - 1];
    if (space && last?.space) { last.to = r.to; continue; }
    out.push({ ch: space ? ' ' : r.ch, from: r.from, to: r.to, space });
  }
  while (out[0]?.space) out.shift();
  while (out[out.length - 1]?.space) out.pop();
  return out;
}
// The new inner storage with only the changed run of text replaced: links, bold and inline macros around it stay.
// Null when the text cannot be mapped back exactly; the caller then writes the plain text.
export function replaceRun(inner, oldText, newText) {
  const map = textMap(inner);
  if (map.map((c) => c.ch).join('') !== oldText) return null;
  let p = 0;
  while (p < oldText.length && p < newText.length && oldText[p] === newText[p]) p++;
  let q = 0;
  while (q < oldText.length - p && q < newText.length - p && oldText[oldText.length - 1 - q] === newText[newText.length - 1 - q]) q++;
  const middle = encode(newText.slice(p, newText.length - q));
  const end = oldText.length - q;
  if (p === end) { const at = p > 0 ? map[p - 1].to : map[0]?.from ?? 0; const candidate = inner.slice(0, at) + middle + inner.slice(at); return decode(candidate) === newText ? candidate : null; }
  const a = map[p].from, b = map[end - 1].to;
  // Inside the replaced run, tags stay where they are and only the words go.
  const kept = [...inner.slice(a, b).matchAll(/<[^>]+>/g)].map((m) => m[0]).join('');
  // The page must read exactly the approved words, so the tags go after the run, or before it, whichever reads true.
  for (const candidate of [inner.slice(0, a) + middle + kept + inner.slice(b), inner.slice(0, a) + kept + middle + inner.slice(b)]) if (decode(candidate) === newText) return candidate;
  return null;
}

const cellsIn = (html) => (html.match(/<t[dh]\b/g) ?? []).length;
// An added block shaped like the one it follows: a bullet after a bullet, a cell after a cell, and after the last cell
// of a full row a new row. Anything else is a paragraph after the anchor.
function addedBlock(storage, anchor, close, text) {
  if (anchor.tag === 'li') return { at: close, block: `<li>${text}</li>` };
  if (anchor.tag !== 'td' && anchor.tag !== 'th') return { at: close, block: `<p>${text}</p>` };
  const rowStart = storage.lastIndexOf('<tr', anchor.index);
  const rowEnd = storage.indexOf('</tr>', close);
  const tableStart = storage.lastIndexOf('<table', anchor.index);
  const firstRow = storage.slice(storage.indexOf('<tr', tableStart), storage.indexOf('</tr>', tableStart));
  const lastInRow = storage.slice(close, rowEnd).trim() === '';
  const rowFull = cellsIn(storage.slice(rowStart, rowEnd)) >= cellsIn(firstRow);
  const cell = `<td><p>${text}</p></td>`;
  return lastInRow && rowFull ? { at: rowEnd + '</tr>'.length, block: `<tr>${cell}</tr>` } : { at: close, block: cell };
}

// Apply changes to the storage body. A change names the exact current text; if that text is no longer on the page,
// the change conflicts and nothing is written. The caller shows the conflict instead of merging.
export function applyChanges(storage, changes) {
  let out = storage;
  const conflicts = [];
  for (const change of changes) {
    const blocks = blocksOf(out);
    // Two identical paragraphs: the change says which one by its place among them; without that, it is refused.
    const same = change.oldText ? blocks.filter((b) => b.text === change.oldText) : [];
    if (same.length > 1 && change.occurrence === undefined) { conflicts.push({ ...change, reason: 'ambiguous' }); continue; }
    const hit = change.oldText ? same[change.occurrence ?? 0] : null;
    if (change.oldText && !hit) { conflicts.push(change); continue; }
    if (hit) {
      const open = out.indexOf('>', hit.index) + 1;
      const close = out.indexOf(`</${hit.tag}>`, open);
      const cell = hit.tag === 'td' || hit.tag === 'th';
      if (!change.newText) {
        // A removed paragraph goes; a removed cell keeps its place in the table, empty.
        out = cell ? out.slice(0, open) + '<p></p>' + out.slice(close) : out.slice(0, hit.index) + out.slice(close + hit.tag.length + 3);
        continue;
      }
      const kept = replaceRun(out.slice(open, close), change.oldText, change.newText);
      // A cell keeps a paragraph inside it, as Confluence writes cells.
      const inner = kept ?? (cell ? `<p>${encode(change.newText)}</p>` : encode(change.newText));
      out = out.slice(0, open) + inner + out.slice(close);
    } else if (change.after) {
      // An added sentence goes in a new paragraph after the block it follows.
      const anchor = blocks.find((b) => b.text === change.after);
      if (!anchor) { conflicts.push(change); continue; }
      const close = out.indexOf(`</${anchor.tag}>`, anchor.index) + anchor.tag.length + 3;
      const { at, block } = addedBlock(out, anchor, close, encode(change.newText));
      out = out.slice(0, at) + block + out.slice(at);
    } else if (change.atStart) {
      // Above the first block, inside the first layout cell when the page uses Confluence page layouts.
      const cell = /<ac:layout-cell[^>]*>/.exec(out);
      const at = cell && out.slice(0, cell.index).replace(/<[^>]+>/g, '').trim() === '' ? cell.index + cell[0].length : 0;
      out = out.slice(0, at) + `<p>${encode(change.newText)}</p>` + out.slice(at);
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
  // Where a paragraph's text appears more than once on the page, a change records which one it is (0 = first).
  const occurrence = (k) => { const t = a[k]; let n = 0; for (let x = 0; x < k; x++) if (a[x] === t) n++; return a.filter((y) => y === t).length > 1 ? { occurrence: n } : {}; };
  const flush = () => {
    while (removed.length && added.length) { const k = removed.shift(); changes.push({ oldText: a[k], newText: added.shift(), ...occurrence(k) }); }
    for (const k of removed) changes.push({ oldText: a[k], newText: '', ...occurrence(k) });
    for (const text of added) { changes.push({ oldText: null, newText: text, ...(anchor === null ? { atStart: true } : { after: anchor }) }); anchor = text; }
    removed = [];
    added = [];
  };
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { flush(); anchor = a[i]; i++; j++; }
    else if (j < m && (i >= n || lcs[i][j + 1] >= lcs[i + 1][j])) { added.push(b[j]); j++; }
    else { removed.push(i); i++; }
  }
  flush();
  return changes;
}

// Jira issues the page names through Jira macros: the page's own evidence of which work it governs.
const JIRA_MACRO = /<ac:structured-macro[^>]*ac:name="jira"[\s\S]*?<ac:parameter ac:name="key">([A-Z][A-Z0-9]+-\d+)<\/ac:parameter>/g;
// The page with each Jira issue macro replaced by its key, so a printed copy reads "tracked in KAN-12", not "tracked in ."
export const withJiraKeys = (storageFormat) => storageFormat.replace(/<ac:structured-macro[^>]*ac:name="jira"[\s\S]*?<\/ac:structured-macro>/g, (m) => /<ac:parameter ac:name="key">([^<]+)</.exec(m)?.[1] ?? '');
export const issueKeysOn = (storageFormat) => [...new Set([...storageFormat.matchAll(JIRA_MACRO)].map((m) => m[1]))];
