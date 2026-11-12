// The page body in Confluence storage format, read as paragraphs and written back with one exact sentence replaced.
// Nothing is reflowed: a change is a paragraph's text swapped for another, so the diff is exactly what the author typed.
const BLOCK = /<(p|h[1-6]|li)\b[^>]*>([\s\S]*?)<\/\1>/g;
const TAG = /<[^>]+>/g;
const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };

export const decode = (html) => html.replace(TAG, '').replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m]).replace(/\s+/g, ' ').trim();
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
      out = out.slice(0, open) + encode(change.newText) + out.slice(close);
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
